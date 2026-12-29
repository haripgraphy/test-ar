import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Search, Smartphone } from 'lucide-react';
import type { Product } from '../types/product';
import { fetchPublishedProducts } from '../services/productApi';
import { formatDimensionsSummary } from '../utils/units';
import { ClientShell } from '../components/ClientShell';
import { AssetImage } from '../components/AssetImage';

export function ClientShowcasePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    fetchPublishedProducts()
      .then(setProducts)
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = selectedCategory === 'All' || p.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.product_id.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory]);

  return (
    <ClientShell
      headerRight={
        <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-(--line-2) px-3 py-2 text-xs sm:gap-2.5 sm:px-3.5 font-medium">
          <span className="h-2 w-2 rounded-full bg-(--dot)" />
          <Smartphone className="hidden h-3.5 w-3.5 text-(--hero-blue) sm:block" />
          <span className="hidden sm:inline">Interactive 3D &amp; Actual-Size WebAR</span>
          <span className="sm:hidden">3D &amp; WebAR</span>
        </div>
      }
    >
      {/* Hero Section */}
      <section className="client-hero leroc-hero-mesh border-b border-(--line)">
        <div className="client-gutter flex items-end justify-between gap-8 py-12 sm:py-16 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-(--hero-blue)">
              Client Product Showcase
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] leading-[1.06] text-(--ink) sm:text-5xl lg:text-[54px]">
              Inspect custom designs in{' '}
              <span className="leroc-gradient-text">
                3D and actual-size Augmented Reality.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-(--ink-2) sm:text-[15px]">
              Select a product below to examine its proportions, materials, and surface finish—or place it directly in your physical environment at 1:1 scale from your mobile browser.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:flex flex-col items-center gap-3 pb-1 text-[10px] font-semibold uppercase tracking-[5px] text-(--ink-2)"
          >
            <span style={{ writingMode: 'vertical-lr' }}>SCROLL</span>
            <span className="relative h-12 w-[1.5px] overflow-hidden bg-(--line)">
              <span className="leroc-scroll-line absolute inset-0 bg-(--ink)" />
            </span>
          </div>
        </div>
      </section>

      <main className="client-gutter w-full flex-1 pb-20 pt-10 sm:pt-14">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="client-heading">Products</h2>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-(--ink-2)" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search by name or product ID"
                placeholder="Search by name or product ID…"
                className="w-full rounded-full border border-(--line-2) bg-transparent py-2.5 pl-10 pr-4 text-sm text-(--ink) placeholder:text-(--ink-2) focus:border-(--ink) focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={selectedCategory === cat}
                  className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-medium tracking-[0.02em] transition-colors ${
                    selectedCategory === cat
                      ? 'border-(--ink) bg-(--ink) text-(--on-ink)'
                      : 'border-(--line-2) text-(--ink-2) hover:border-(--ink) hover:text-(--ink)'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <section className="mt-7">
          {loading ? (
            <div className="client-grid">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="aspect-[16/11] animate-pulse rounded-(--r-card) bg-(--surface-2)" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-(--r-card) border border-(--line) px-6 py-16 text-center">
              <Box className="mx-auto h-8 w-8 stroke-[1.5] text-(--ink-2)" />
              <p className="mt-3 text-sm font-semibold">No published products match your search</p>
              <p className="mt-1 text-xs text-(--ink-2)">
                Try clearing the search query or open a direct client link shared by your design team.
              </p>
            </div>
          ) : (
            <div className="client-grid">
              {filtered.map((product) => (
                <Link
                  key={product.product_id}
                  to={`/product/${encodeURIComponent(product.product_id)}`}
                  className="group block transition-transform duration-300 hover:-translate-y-[3px]"
                >
                  <div className="aspect-[16/11] w-full overflow-hidden rounded-(--r-card) border border-(--line) bg-[#F5F5F5]">
                    <AssetImage
                      src={product.thumbnail}
                      alt={product.product_name}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <h3 className="mt-4 text-[17px] font-bold leading-tight tracking-[-0.02em] transition-colors group-hover:text-(--brand)">
                    {product.product_name}
                  </h3>
                  <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-(--ink-2)">
                    {product.category}
                  </p>
                  <p className="mt-2.5 line-clamp-2 text-[13px] leading-normal text-(--ink-2)">{product.description}</p>
                  <p className="mt-2 text-[13px] font-medium tabular-nums">
                    {formatDimensionsSummary(product.dimensions, product.display_unit)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </ClientShell>
  );
}
