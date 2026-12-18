import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Box, Layers, Ruler, Scan, Share2, Sparkles } from 'lucide-react';
import type { DimensionUnit, Product } from '../types/product';
import type { ModelViewerElement } from '../types/model-viewer';
import { fetchProductById } from '../services/productApi';
import { formatDimensionsSummary, formatDimensionValue } from '../utils/units';
import { BrandMark } from '../components/BrandMark';
import { ProductViewer3D } from '../components/ProductViewer3D';
import { ShareModal } from '../components/ShareModal';

export function ClientProductPage() {
  const { productId } = useParams<{ productId: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [unit, setUnit] = useState<DimensionUnit>('cm');
  const [shareOpen, setShareOpen] = useState(false);

  const viewerSectionRef = useRef<HTMLDivElement | null>(null);
  const modelViewerRef = useRef<ModelViewerElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (!productId) {
      setProduct(null);
      setLoading(false);
      return;
    }
    fetchProductById(productId)
      .then((item) => {
        if (!active) return;
        setProduct(item);
        if (item?.display_unit) setUnit(item.display_unit);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  const handleExplore3D = () => {
    viewerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handlePrimaryArClick = async () => {
    const el = modelViewerRef.current;
    if (el && el.canActivateAR) {
      try {
        await el.activateAR();
        return;
      } catch {
        // Fall through to scroll to viewer AR button / modal
      }
    }
    viewerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Trigger click on the viewer's VIEW IN AR button so the honest AR guidance modal opens
    const arBtn = viewerSectionRef.current?.querySelector('button:has(svg.lucide-scan)') as HTMLButtonElement | null;
    arBtn?.click();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DDDDDD] border-t-[#131313]" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#767676]">
            Loading product experience…
          </p>
        </div>
      </div>
    );
  }

  if (!product || !product.published) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
        <header className="border-b border-[#DDDDDD] bg-white">
          <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link to="/">
              <BrandMark />
            </Link>
          </div>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <Box className="h-10 w-10 text-[#767676] stroke-[1.5]" />
          <h1 className="mt-4 text-2xl font-semibold uppercase tracking-tight text-[#131313]">
            {product && !product.published ? 'Product is currently unpublished' : 'Product not found'}
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#767676]">
            The product link you opened may have been removed or is not yet published for client viewing.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#131313] px-6 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#385eaa] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Product Showcase</span>
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#131313] flex flex-col">
      {/* Screen 05 Clean Client Top Header — No Admin Dashboard */}
      <header className="sticky top-0 z-30 border-b border-[#DDDDDD] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:opacity-90 transition-opacity">
              <BrandMark />
            </Link>
            <span className="hidden sm:inline-block h-4 w-px bg-[#DDDDDD]" />
            <span className="hidden sm:inline-block rounded-full bg-[#131313] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-white tabular-nums">
              {product.product_id}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-[#CCCCCC] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Mobile-first breadcrumb & product identity */}
        <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#767676]">
              <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#131313] transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Showcase</span>
              </Link>
              <span className="text-[#CCCCCC]">/</span>
              <span className="text-[#385eaa]">{product.category}</span>
              <span className="sm:hidden">· {product.product_id}</span>
            </div>
            <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.02em] leading-[1.1] text-[#131313] sm:text-[42px]">
              {product.product_name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#767676] sm:text-[15px]">{product.description}</p>
          </div>

          {/* Primary & Secondary Client Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryArClick}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#131313] px-6 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#385eaa] transition-colors cursor-pointer"
            >
              <Scan className="w-4 h-4" />
              <span>VIEW IN YOUR SPACE</span>
            </button>
            <button
              type="button"
              onClick={handleExplore3D}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#CCCCCC] bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
            >
              <Box className="w-4 h-4" />
              <span>EXPLORE IN 3D</span>
            </button>
          </div>
        </div>

        {/* Main Interactive 3D Viewer */}
        <section ref={viewerSectionRef}>
          <ProductViewer3D
            product={product}
            unit={unit}
            heightClass="h-[380px] sm:h-[500px] lg:h-[580px]"
            showArButton
            onShareClick={() => setShareOpen(true)}
            viewerRefCallback={(el) => {
              modelViewerRef.current = el;
            }}
          />
        </section>

        {/* Product Specifications & Physical Dimensions */}
        <section className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Dimensions Card */}
          <div className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 leroc-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#385eaa]" />
                <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
                  Physical Dimensions
                </h2>
              </div>
              <div className="inline-flex rounded-full border border-[#DDDDDD] bg-[#F5F5F5] p-0.5">
                {(['mm', 'cm', 'm'] as DimensionUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      unit === u ? 'bg-[#131313] text-white' : 'text-[#767676] hover:text-[#131313]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] p-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#767676]">
                  Height
                </span>
                <p className="mt-1 text-base font-semibold text-[#131313] tabular-nums">
                  {formatDimensionValue(product.dimensions.height, unit)}
                </p>
              </div>
              <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] p-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#767676]">
                  Width
                </span>
                <p className="mt-1 text-base font-semibold text-[#131313] tabular-nums">
                  {formatDimensionValue(product.dimensions.width, unit)}
                </p>
              </div>
              <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] p-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#767676]">
                  Depth
                </span>
                <p className="mt-1 text-base font-semibold text-[#131313] tabular-nums">
                  {formatDimensionValue(product.dimensions.depth, unit)}
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#767676] tabular-nums">
              Overall footprint: <span className="font-semibold text-[#131313]">{formatDimensionsSummary(product.dimensions, unit)}</span>. In AR mode, the model renders at locked 1:1 physical scale.
            </p>
          </div>

          {/* Material & Finish Card */}
          <div className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 leroc-card">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#385eaa]" />
              <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
                Material &amp; Finish
              </h2>
            </div>

            <dl className="mt-5 space-y-4">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#767676]">
                  Primary Material
                </dt>
                <dd className="mt-1.5 text-sm font-semibold text-[#131313]">{product.material}</dd>
              </div>
              <div className="border-t border-[#DDDDDD] pt-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#767676]">
                  Surface Finish
                </dt>
                <dd className="mt-1.5 text-sm font-semibold text-[#131313]">{product.finish}</dd>
              </div>
            </dl>
          </div>

          {/* Technical Reference Card (Leroc Dark Accent Surface) */}
          <div className="rounded-[18px] bg-[#131313] p-6 text-white leroc-card">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#d92d27]" />
              <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-white">
                Product Specifications
              </h2>
            </div>

            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <dt className="text-[#999999]">Reference ID</dt>
                <dd className="font-semibold text-white tabular-nums">{product.product_id}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <dt className="text-[#999999]">Category</dt>
                <dd className="font-medium text-white">{product.category}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <dt className="text-[#999999]">AR Scale Calibration</dt>
                <dd className="font-medium text-white">
                  {product.dimensions_confirmed ? 'Verified 1:1 Physical Size' : 'Custom Scale'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#999999] shrink-0">AR Compatibility</dt>
                <dd className="font-medium text-white text-right">iOS Quick Look · Android Scene Viewer · WebXR</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="mt-10 bg-[#131313] text-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <BrandMark variant="light" />
          <span className="text-[11px] font-semibold uppercase tracking-[2px] text-[#999999]">
            1:1 Physical Scale AR Presentation
          </span>
        </div>
      </footer>

      {shareOpen && <ShareModal product={product} onClose={() => setShareOpen(false)} />}
    </div>
  );
}
