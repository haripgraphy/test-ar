import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '@google/model-viewer';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Ruler,
  Scan,
  Smartphone,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { DimensionUnit, Product } from '../types/product';
import type { ModelViewerElement } from '../types/model-viewer';
import { resolveAssetUrl } from '../services/blobStore';
import { formatDimensionsSummary, formatDimensionValue } from '../utils/units';
import { buildClientProductUrl } from '../utils/urls';

type CameraPreset = 'free' | 'front' | 'side' | 'back';

interface ProductViewer3DProps {
  product: Product;
  unit?: DimensionUnit;
  heightClass?: string;
  showArButton?: boolean;
  onShareClick?: () => void;
  onModelDimensionsMeasured?: (dims: { width: number; height: number; depth: number }) => void;
  viewerRefCallback?: (el: ModelViewerElement | null) => void;
}

const CAMERA_ORBITS: Record<CameraPreset, string> = {
  free: '28deg 72deg auto',
  front: '0deg 78deg auto',
  side: '90deg 78deg auto',
  back: '180deg 78deg auto',
};

export function ProductViewer3D({
  product,
  unit,
  heightClass = 'h-[420px] sm:h-[520px] lg:h-[580px]',
  showArButton = true,
  onShareClick,
  onModelDimensionsMeasured,
  viewerRefCallback,
}: ProductViewer3DProps) {
  const activeUnit: DimensionUnit = unit ?? product.display_unit ?? 'cm';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const dimsCallbackRef = useRef(onModelDimensionsMeasured);
  const viewerCallbackRef = useRef(viewerRefCallback);
  dimsCallbackRef.current = onModelDimensionsMeasured;
  viewerCallbackRef.current = viewerRefCallback;

  const [glbUrl, setGlbUrl] = useState<string>('');
  const [usdzUrl, setUsdzUrl] = useState<string>('');
  const [thumbUrl, setThumbUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showDimensions, setShowDimensions] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('free');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [arScaleMode, setArScaleMode] = useState<'fixed' | 'auto'>('fixed');
  const [arSupported, setArSupported] = useState<boolean>(false);
  const [arStatus, setArStatus] = useState<'not-presenting' | 'session-started' | 'object-placed' | 'failed'>('not-presenting');
  const [showArUnavailableModal, setShowArUnavailableModal] = useState<boolean>(false);
  const [handoffQrDataUrl, setHandoffQrDataUrl] = useState<string>('');

  const [hotspots, setHotspots] = useState<{
    height: string;
    width: string;
    depth: string;
  } | null>(null);

  const scaleString = useMemo(() => {
    const s = product.model_scale && product.model_scale > 0 ? product.model_scale : 1;
    return `${s} ${s} ${s}`;
  }, [product.model_scale]);

  // Resolve GLB, USDZ, and poster URLs (supports ./paths, https://, and idb:// blobs)
  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError('');

    Promise.all([
      resolveAssetUrl(product.model_glb),
      product.model_usdz ? resolveAssetUrl(product.model_usdz) : Promise.resolve(''),
      product.thumbnail ? resolveAssetUrl(product.thumbnail) : Promise.resolve(''),
    ])
      .then(([glb, usdz, thumb]) => {
        if (!active) return;
        if (!glb) {
          setLoadError('3D model file is unavailable or missing.');
          setIsLoading(false);
          return;
        }
        setGlbUrl(glb);
        setUsdzUrl(usdz);
        setThumbUrl(thumb);
      })
      .catch(() => {
        if (active) {
          setLoadError('Failed to resolve 3D model asset.');
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [product.model_glb, product.model_usdz, product.thumbnail]);

  const computeHotspots = useCallback(() => {
    const el = viewerRef.current;
    if (!el || typeof el.getDimensions !== 'function') return;
    try {
      const dims = el.getDimensions();
      const center = el.getBoundingBoxCenter();
      if (!dims || !center) return;

      dimsCallbackRef.current?.({
        width: dims.x,
        height: dims.y,
        depth: dims.z,
      });

      const hPos = `${(center.x + dims.x / 2 + 0.015).toFixed(4)}m ${center.y.toFixed(4)}m ${center.z.toFixed(4)}m`;
      const wPos = `${center.x.toFixed(4)}m ${(center.y - dims.y / 2 + 0.005).toFixed(4)}m ${(center.z + dims.z / 2 + 0.018).toFixed(4)}m`;
      const dPos = `${(center.x - dims.x / 2 - 0.018).toFixed(4)}m ${(center.y - dims.y / 2 + 0.005).toFixed(4)}m ${center.z.toFixed(4)}m`;

      setHotspots({ height: hPos, width: wPos, depth: dPos });
      el.updateHotspot?.({ name: 'hotspot-height', position: hPos });
      el.updateHotspot?.({ name: 'hotspot-width', position: wPos });
      el.updateHotspot?.({ name: 'hotspot-depth', position: dPos });
    } catch {
      // Ignore before model geometry is ready
    }
  }, []);

  // Attach model-viewer event listeners
  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;
    viewerCallbackRef.current?.(el);

    const handleLoad = () => {
      setIsLoading(false);
      setLoadError('');
      setArSupported(Boolean(el.canActivateAR));
      computeHotspots();
    };

    const handleError = () => {
      setIsLoading(false);
      setLoadError('Unable to parse or render this 3D model. Verify it is a valid GLB/glTF file.');
    };

    const handleArStatus = (ev: Event) => {
      const detail = (ev as CustomEvent<{ status?: 'not-presenting' | 'session-started' | 'object-placed' | 'failed' }>).detail;
      if (detail?.status) {
        setArStatus(detail.status);
        if (detail.status === 'failed') {
          setShowArUnavailableModal(true);
        }
      }
    };

    el.addEventListener('load', handleLoad);
    el.addEventListener('error', handleError);
    el.addEventListener('ar-status', handleArStatus);

    if (el.loaded) {
      handleLoad();
    }

    return () => {
      el.removeEventListener('load', handleLoad);
      el.removeEventListener('error', handleError);
      el.removeEventListener('ar-status', handleArStatus);
    };
  }, [glbUrl, computeHotspots]);

  // Recompute hotspots if scale changes
  useEffect(() => {
    const timer = setTimeout(() => {
      if (viewerRef.current?.loaded) {
        computeHotspots();
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [scaleString, computeHotspots]);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Generate QR code for desktop AR handoff modal + Escape handler
  useEffect(() => {
    if (!showArUnavailableModal) return;
    const url = buildClientProductUrl(product.product_id);
    QRCode.toDataURL(url, {
      width: 240,
      margin: 2,
      color: { dark: '#131313', light: '#FFFFFF' },
    })
      .then(setHandoffQrDataUrl)
      .catch(() => setHandoffQrDataUrl(''));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowArUnavailableModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showArUnavailableModal, product.product_id]);

  const handlePresetChange = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const el = viewerRef.current;
    if (!el) return;
    el.cameraOrbit = CAMERA_ORBITS[preset];
    el.cameraTarget = 'auto auto auto';
  };

  const handleZoom = (delta: number) => {
    const el = viewerRef.current;
    if (!el || typeof el.zoom !== 'function') return;
    el.zoom(delta);
  };

  const handleResetCamera = () => {
    setCameraPreset('free');
    setAutoRotate(false);
    const el = viewerRef.current;
    if (!el) return;
    el.cameraOrbit = CAMERA_ORBITS.free;
    el.cameraTarget = 'auto auto auto';
    el.fieldOfView = 'auto';
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen denied by browser policy
    }
  };

  const handleActivateAR = async () => {
    const el = viewerRef.current;
    if (!el) return;
    if (el.canActivateAR) {
      try {
        await el.activateAR();
      } catch {
        setShowArUnavailableModal(true);
      }
    } else {
      setShowArUnavailableModal(true);
    }
  };

  const platformHints = useMemo(() => {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    const isAndroid = /Android/i.test(ua);
    return { isIOS, isAndroid };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-(--r-card) border border-(--line) bg-(--surface) leroc-card flex flex-col ${
        isFullscreen ? 'h-screen rounded-none border-0' : ''
      }`}
    >
      {/* Top Studio Header Bar inside Viewer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--line) bg-(--surface) px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1.5">
          {(['free', 'front', 'side', 'back'] as CameraPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handlePresetChange(preset)}
              className={`px-3 py-1 text-xs font-semibold tracking-[0.04em] rounded-full transition-colors capitalize cursor-pointer ${
                cameraPreset === preset
                  ? 'bg-(--ink) text-(--on-ink)'
                  : 'text-(--ink-2) hover:text-(--ink) hover:bg-(--surface-2)'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDimensions((v) => !v)}
            aria-pressed={showDimensions}
            title="Toggle physical dimensions"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              showDimensions
                ? 'border-(--brand) bg-(--brand)/10 text-(--brand)'
                : 'border-(--line-2) bg-(--surface) text-(--ink) hover:border-(--ink) hover:bg-(--surface-2)'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Dimensions</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
            title="Toggle auto-rotate"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              autoRotate
                ? 'border-(--ink) bg-(--ink) text-(--on-ink)'
                : 'border-(--line-2) bg-(--surface) text-(--ink) hover:border-(--ink) hover:bg-(--surface-2)'
            }`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Auto Rotate</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        className={`relative w-full min-h-[380px] ${isFullscreen ? 'flex-1 h-full' : heightClass}`}
        style={{
          minHeight: isFullscreen ? undefined : '380px',
          background: 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #F5F5F5 72%, #EBEBEB 100%)',
        }}
      >
        {glbUrl && !loadError && (
          <model-viewer
            ref={(node) => {
              viewerRef.current = node;
            }}
            src={glbUrl}
            ios-src={usdzUrl || undefined}
            poster={thumbUrl || undefined}
            alt={`${product.product_name} 3D model`}
            camera-controls
            touch-action="pan-y"
            auto-rotate={autoRotate || undefined}
            auto-rotate-delay={1000}
            rotation-per-second="18deg"
            shadow-intensity="1.15"
            shadow-softness="0.85"
            exposure="1.05"
            environment-image="neutral"
            loading="eager"
            scale={scaleString}
            camera-orbit={CAMERA_ORBITS[cameraPreset]}
            ar
            ar-modes="scene-viewer quick-look webxr"
            ar-scale={arScaleMode}
            ar-placement="floor"
            style={{ width: '100%', height: '100%', display: 'block' }}
          >
            {/* 3D CAD Dimension Hotspots pinned to actual bounding box */}
            {showDimensions && hotspots && (
              <>
                <div
                  slot="hotspot-height"
                  data-position={hotspots.height}
                  data-normal="1 0 0"
                  className="dim-hotspot"
                >
                  <span className="dim-hotspot-label">H</span>
                  {formatDimensionValue(product.dimensions.height, activeUnit)}
                </div>
                <div
                  slot="hotspot-width"
                  data-position={hotspots.width}
                  data-normal="0 0 1"
                  className="dim-hotspot"
                >
                  <span className="dim-hotspot-label">W</span>
                  {formatDimensionValue(product.dimensions.width, activeUnit)}
                </div>
                <div
                  slot="hotspot-depth"
                  data-position={hotspots.depth}
                  data-normal="-1 0 0"
                  className="dim-hotspot"
                >
                  <span className="dim-hotspot-label">D</span>
                  {formatDimensionValue(product.dimensions.depth, activeUnit)}
                </div>
              </>
            )}

            {/* WebXR AR DOM Overlay (shown on supported WebXR browsers during AR session) */}
            <div slot="ar-overlay" className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="pointer-events-auto rounded-[14px] border border-white/15 bg-[#131313]/90 px-4 py-2.5 text-white shadow-lg backdrop-blur-md">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2 w-2 rounded-full bg-(--dot)" />
                    <span className="text-xs font-semibold uppercase tracking-[0.1em]">
                      {arScaleMode === 'fixed' ? 'Actual Size (1:1)' : 'Free Scale'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#999999] tabular-nums">
                    {formatDimensionsSummary(product.dimensions, activeUnit)}
                  </p>
                </div>

                <div className="pointer-events-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setArScaleMode((m) => (m === 'fixed' ? 'auto' : 'fixed'))}
                    className="rounded-full border border-white/20 bg-[#131313]/90 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md"
                  >
                    {arScaleMode === 'fixed' ? 'Lock: 1:1 Size' : 'Mode: Free Scale'}
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-2 pb-4">
                <div className="rounded-full border border-white/15 bg-[#131313]/92 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
                  {arStatus === 'object-placed'
                    ? 'Placed at physical dimensions — walk around to inspect'
                    : 'Move phone slowly to detect a surface · Tap to place the product'}
                </div>
              </div>
            </div>
          </model-viewer>
        )}

        {/* Loading Overlay */}
        {isLoading && !loadError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F5F5F5]/85 backdrop-blur-[2px]">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DDDDDD] border-t-[#131313]" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#767676]">
              Loading 3D Studio Model…
            </p>
          </div>
        )}

        {/* Error Overlay */}
        {loadError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#F5F5F5]">
            <AlertCircle className="w-8 h-8 text-(--dot) stroke-[1.5]" />
            <p className="mt-2 text-sm font-semibold text-[#131313]">{loadError}</p>
            <p className="mt-1 text-xs text-[#767676]">
              Upload a valid .glb or .gltf file in the Admin Portal to preview this product.
            </p>
          </div>
        )}

        {/* Bottom-left Physical Dimension Spec Badge (when Dimensions active) */}
        {showDimensions && !loadError && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-[12px] border border-(--line) bg-(--surface) px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-(--ink-2)">
              Physical Dimensions
            </div>
            <div className="mt-0.5 text-xs font-semibold text-(--ink) tabular-nums">
              {formatDimensionValue(product.dimensions.height, activeUnit)} (H) ×{' '}
              {formatDimensionValue(product.dimensions.width, activeUnit)} (W) ×{' '}
              {formatDimensionValue(product.dimensions.depth, activeUnit)} (D)
            </div>
          </div>
        )}

        {/* Bottom-right Compact Viewport Controls */}
        <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full border border-(--line) bg-(--surface) p-1 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => handleZoom(2)}
            title="Zoom in"
            aria-label="Zoom in"
            className="p-1.5 rounded-full text-(--ink) hover:bg-(--surface-2) transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-2)}
            title="Zoom out"
            aria-label="Zoom out"
            className="p-1.5 rounded-full text-(--ink) hover:bg-(--surface-2) transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-(--line)" />
          <button
            type="button"
            onClick={handleResetCamera}
            title="Reset camera"
            aria-label="Reset camera"
            className="p-1.5 rounded-full text-(--ink) hover:bg-(--surface-2) transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded-full text-(--ink) hover:bg-(--surface-2) transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Interaction Hint */}
        {!isLoading && !loadError && (
          <div className="pointer-events-none absolute top-3.5 left-3.5 hidden sm:flex items-center gap-2 rounded-[30px] border border-(--line) bg-(--surface) px-3.5 py-1.5 text-[11px] font-medium text-(--ink) shadow-xs backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-(--dot)" />
            <Box className="w-3 h-3 text-(--brand)" />
            <span>Drag to rotate · Scroll or pinch to zoom</span>
          </div>
        )}
      </div>

      {/* Bottom Action Footer (AR + Share + Scale Mode) */}
      {showArButton && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-(--line) bg-(--surface) px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3 text-xs text-(--ink-2)">
            <span className="inline-flex items-center gap-1.5 font-semibold text-(--ink)">
              <CheckCircle2 className="w-3.5 h-3.5 text-(--brand)" />
              AR Scale:
            </span>
            <div className="inline-flex rounded-full border border-(--line) p-0.5 bg-(--surface-2)">
              <button
                type="button"
                onClick={() => setArScaleMode('fixed')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  arScaleMode === 'fixed' ? 'bg-(--ink) text-(--on-ink)' : 'text-(--ink-2) hover:text-(--ink)'
                }`}
              >
                Actual Size (1:1)
              </button>
              <button
                type="button"
                onClick={() => setArScaleMode('auto')}
                title="Allow manual pinch scaling in supported AR sessions"
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  arScaleMode === 'auto' ? 'bg-(--ink) text-(--on-ink)' : 'text-(--ink-2) hover:text-(--ink)'
                }`}
              >
                Free Scale
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {onShareClick && (
              <button
                type="button"
                onClick={onShareClick}
                className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 whitespace-nowrap rounded-full border border-(--line-2) bg-(--surface) px-3 sm:px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-(--ink) hover:border-(--ink) hover:bg-(--surface-2) transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>SHARE PRODUCT</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleActivateAR}
              disabled={Boolean(loadError)}
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 whitespace-nowrap rounded-full bg-(--ink) px-3 sm:px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-(--on-ink) hover:bg-(--brand) hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Scan className="w-4 h-4" />
              <span>VIEW IN AR</span>
            </button>
          </div>
        </div>
      )}

      {/* Honest AR Compatibility & Mobile Handoff Modal */}
      {showArUnavailableModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ar-modal-title"
        >
          <div className="w-full max-w-md rounded-(--r-card) border border-(--line) bg-(--surface) p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.24)]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-(--brand)/10 text-(--brand)">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="ar-modal-title" className="text-base font-semibold text-(--ink)">
                    Open on Mobile for Augmented Reality
                  </h3>
                  <p className="text-xs text-(--ink-2)">
                    {arSupported
                      ? 'AR session could not start on this browser.'
                      : 'This browser does not support native AR surface placement.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowArUnavailableModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-(--line) text-(--ink-2) hover:border-(--ink) hover:text-(--ink) cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 rounded-[12px] border border-(--line) bg-(--surface-2) p-3.5 text-xs text-(--ink) space-y-1.5">
              <p className="font-semibold">Supported AR Environments (Actual Size 1:1):</p>
              <ul className="space-y-1 text-(--ink-2)">
                <li>
                  • <span className="text-(--ink) font-medium">iPhone / iPad:</span> Safari (Apple AR Quick Look)
                  {platformHints.isIOS ? ' — detected iOS' : ''}
                </li>
                <li>
                  • <span className="text-(--ink) font-medium">Android:</span> Chrome with Google Play Services for AR (Scene Viewer / WebXR)
                  {platformHints.isAndroid ? ' — detected Android' : ''}
                </li>
              </ul>
              <p className="pt-1 text-[11px] text-(--ink-2)">
                Configured physical size:{' '}
                <span className="font-semibold text-(--ink) tabular-nums">
                  {formatDimensionsSummary(product.dimensions, activeUnit)}
                </span>
              </p>
            </div>

            {handoffQrDataUrl && (
              <div className="mt-5 flex flex-col items-center">
                <div className="rounded-[14px] border border-[#DDDDDD] bg-white p-3">
                  <img
                    src={handoffQrDataUrl}
                    alt={`QR code for ${product.product_name}`}
                    className="h-40 w-40"
                  />
                </div>
                <p className="mt-2.5 text-center text-xs text-(--ink-2)">
                  Scan with your smartphone camera to open this product and place it in your room at actual size.
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowArUnavailableModal(false)}
                className="w-full rounded-full bg-(--ink) px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-(--on-ink) hover:bg-(--brand) hover:text-white transition-colors cursor-pointer"
              >
                Continue Exploring in 3D
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
