import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Box, Scan, Share2 } from 'lucide-react';
import type { DimensionUnit, Product } from '../types/product';
import type { ModelViewerElement } from '../types/model-viewer';
import { fetchProductById } from '../services/productApi';
import { formatDimensionValue } from '../utils/units';
import { ClientShell } from '../components/ClientShell';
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
      <ClientShell>
        <main className="flex min-h-[70vh] flex-1 flex-col items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-(--line) border-t-(--ink)" />
          <p className="mt-3 text-[13px] text-(--ink-2)">Loading product experience…</p>
        </main>
      </ClientShell>
    );
  }

  if (!product || !product.published) {
    return (
      <ClientShell>
        <main className="client-gutter flex min-h-[70vh] flex-1 flex-col items-center justify-center py-16 text-center">
          <Box className="h-10 w-10 stroke-[1.5] text-(--ink-2)" />
          <h1 className="client-heading mt-4">
            {product && !product.published ? 'Product is currently unpublished' : 'Product not found'}
          </h1>
          <p className="mt-3 max-w-md text-sm text-(--ink-2)">
            The product link you opened may have been removed or is not yet published for client viewing.
          </p>
          <Link to="/" className="client-btn mt-7">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to all products</span>
          </Link>
        </main>
      </ClientShell>
    );
  }

  const measurements = [
    { label: 'Height', value: product.dimensions.height },
    { label: 'Width', value: product.dimensions.width },
    { label: 'Depth', value: product.dimensions.depth },
  ];

  return (
    <ClientShell
      headerLeft={
        <span className="hidden border-l border-(--line-2) pl-4 text-xs font-medium tracking-[0.02em] text-(--ink-2) sm:inline">
          {product.product_id}
        </span>
      }
      headerRight={
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="client-btn client-btn-quiet !h-9 !px-4 !py-0 !text-xs"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>Share</span>
        </button>
      }
    >
      <main className="client-gutter w-full flex-1 pb-20 pt-8 sm:pt-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-(--ink-2) transition-colors hover:text-(--ink)"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All products</span>
        </Link>

        <div className="mb-8 mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.1rem,4vw,3.4rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-(--brand)">
              {product.product_name}
            </h1>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-(--ink-2)">
              {product.category}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed">{product.description}</p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <button type="button" onClick={handlePrimaryArClick} className="client-btn">
              <Scan className="h-4 w-4" />
              <span>View in your space</span>
            </button>
            <button type="button" onClick={handleExplore3D} className="client-btn client-btn-quiet">
              <Box className="h-4 w-4" />
              <span>Explore in 3D</span>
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

        <section className="mt-14 sm:mt-20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="client-heading">Dimensions</h2>
            <div className="inline-flex rounded-full border border-(--line-2) p-1">
              {(['mm', 'cm', 'm'] as DimensionUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  aria-pressed={unit === u}
                  className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                    unit === u ? 'bg-(--ink) text-(--on-ink)' : 'text-(--ink-2) hover:text-(--ink)'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-3 border-y border-(--line)">
            {measurements.map(({ label, value }) => (
              <div
                key={label}
                className="border-l border-(--line) py-5 pl-3 first:border-l-0 first:pl-0 sm:py-7 sm:pl-8"
              >
                <dt className="text-xs text-(--ink-2)">{label}</dt>
                <dd className="mt-1.5 text-[clamp(1.05rem,2.6vw,2rem)] font-semibold tracking-[-0.03em] tabular-nums">
                  {formatDimensionValue(value, unit)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13px] text-(--ink-2)">In AR, the model appears at this exact size.</p>
        </section>
      </main>

      {shareOpen && <ShareModal product={product} onClose={() => setShareOpen(false)} />}
    </ClientShell>
  );
}
