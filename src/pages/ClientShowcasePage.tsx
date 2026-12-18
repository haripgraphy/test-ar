import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Box, Ruler, Search, Smartphone } from 'lucide-react';
import type { Product } from '../types/product';
import { fetchPublishedProducts } from '../services/productApi';
import { formatDimensionsSummary } from '../utils/units';
import { BrandMark } from '../components/BrandMark';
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
    <div className="min-h-screen bg-[#FFFFFF] text-[#131313] flex flex-col">
      {/* Clean Client-Only Header — No Admin Controls */}
      <header className="sticky top-0 z-30 border-b border-[#DDDDDD] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="hover:opacity-90 transition-opacity">
            <BrandMark />
          </Link>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#DDDDDD] bg-white px-3.5 py-1.5 text-xs font-medium text-[#131313] shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-[#d92d27]" />
            <Smartphone className="w-3.5 h-3.5 text-[#385eaa]" />
            <span className="hidden sm:inline">Interactive 3D &amp; Actual-Size WebAR</span>
            <span className="sm:hidden">3D &amp; WebAR</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="leroc-hero-mesh border-b border-[#DDDDDD]">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#385eaa]">
              Client Product Showcase
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] leading-[1.06] text-[#131313] sm:text-5xl lg:text-[54px]">
              Inspect custom designs in{' '}
              <span className="leroc-gradient-text">
                3D and actual-size Augmented Reality.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#767676] sm:text-[15px]">
              Select a product below to examine its proportions, materials, and surface finish—or place it directly in your physical environment at 1:1 scale from your mobile browser.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:flex flex-col items-center gap-3 pb-1 text-[10px] font-semibold uppercase tracking-[5px] text-[#767676]"
          >
            <span style={{ writingMode: 'vertical-lr' }}>SCROLL</span>
            <span className="relative h-12 w-[1.5px] overflow-hidden bg-[#DDDDDD]">
              <span className="leroc-scroll-line absolute inset-0 bg-[#131313]" />
            </span>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {/* Search & Category Filter */}
        <section className="flex flex-col gap-4 rounded-[16px] border border-[#DDDDDD] bg-[#F5F5F5] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#767676]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or product ID…"
              className="w-full rounded-full border border-[#CCCCCC] bg-white py-2.5 pl-10 pr-4 text-sm text-[#131313] placeholder:text-[#999999] focus:border-[#131313] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.04em] transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#131313] text-white'
                    : 'border border-[#CCCCCC] bg-white text-[#767676] hover:border-[#131313] hover:text-[#131313]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Published Products Grid */}
        <section className="mt-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-84 animate-pulse rounded-[18px] border border-[#DDDDDD] bg-[#F5F5F5]"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-[18px] border border-[#DDDDDD] bg-[#F5F5F5] px-6 py-16 text-center">
              <Box className="mx-auto h-8 w-8 text-[#767676] stroke-[1.5]" />
              <p className="mt-3 text-sm font-semibold text-[#131313]">No published products match your search</p>
              <p className="mt-1 text-xs text-[#767676]">
                Try clearing the search query or open a direct client link shared by your design team.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => (
                <Link
                  key={product.product_id}
                  to={`/product/${encodeURIComponent(product.product_id)}`}
                  className="group flex flex-col overflow-hidden rounded-[18px] border border-[#DDDDDD] bg-white leroc-card transition-all duration-300 hover:-translate-y-0.5 hover:border-[#131313]/40"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#DDDDDD] bg-[#F5F5F5]">
                    <AssetImage
                      src={product.thumbnail}
                      alt={product.product_name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3.5 top-3.5 rounded-full bg-[#131313]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-xs tabular-nums">
                      {product.product_id}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-lg font-semibold tracking-tight text-[#131313] group-hover:text-[#385eaa] transition-colors">
                          {product.product_name}
                        </h2>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DDDDDD] text-[#767676] group-hover:border-[#131313] group-hover:bg-[#131313] group-hover:text-white transition-colors">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#767676]">
                        {product.description}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-[#DDDDDD] pt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#131313] tabular-nums">
                          <Ruler className="w-3.5 h-3.5 text-[#385eaa]" />
                          {formatDimensionsSummary(product.dimensions, product.display_unit)}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#999999]">
                          {product.category}
                        </span>
                      </div>
                      <div className="mt-3">
                        <span className="leroc-underline-btn text-[11px] font-semibold uppercase tracking-[0.1em] text-[#131313]">
                          Explore 3D &amp; AR
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-[#131313] text-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <BrandMark variant="light" />
          <p className="text-[12px] font-semibold uppercase tracking-[2px] text-[#999999]">
            Custom Product 3D &amp; AR Presentation
          </p>
        </div>
        <div className="border-t border-white/10 py-5">
          <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-[11px] uppercase tracking-[1.5px] text-[#999999]">
            <span>PRODUCT SPACE</span>
            <span>1:1 Physical Scale Visualization</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
