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
    <div className="min-h-screen bg-[#F6F6F3] text-[#202124] flex flex-col">
      {/* Clean Client-Only Header — No Admin Controls */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E2] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="hover:opacity-90 transition-opacity">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-2 text-xs text-[#777777]">
            <Smartphone className="w-3.5 h-3.5 text-[#3478F6]" />
            <span className="hidden sm:inline">Interactive 3D &amp; Actual-Size WebAR</span>
            <span className="sm:hidden">3D &amp; WebAR</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3478F6]">
            Client Product Showcase
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#202124] sm:text-4xl">
            Inspect custom designs in 3D and actual-size Augmented Reality.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#777777] sm:text-base">
            Select a product below to examine its proportions, materials, and surface finish—or place it directly in your physical environment at 1:1 scale from your mobile browser.
          </p>
        </section>

        {/* Search & Category Filter */}
        <section className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or product ID…"
              className="w-full rounded-md border border-[#E5E5E2] bg-white py-2 pl-9 pr-3 text-sm text-[#202124] placeholder:text-[#777777] focus:border-[#3478F6] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#202124] text-white'
                    : 'border border-[#E5E5E2] bg-white text-[#777777] hover:text-[#202124]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Published Products Grid */}
        <section className="mt-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 animate-pulse rounded-lg border border-[#E5E5E2] bg-white"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-lg border border-[#E5E5E2] bg-white px-6 py-16 text-center">
              <Box className="mx-auto h-8 w-8 text-[#777777] stroke-[1.5]" />
              <p className="mt-3 text-sm font-medium text-[#202124]">No published products match your search</p>
              <p className="mt-1 text-xs text-[#777777]">
                Try clearing the search query or open a direct client link shared by your design team.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => (
                <Link
                  key={product.product_id}
                  to={`/product/${encodeURIComponent(product.product_id)}`}
                  className="group flex flex-col overflow-hidden rounded-lg border border-[#E5E5E2] bg-white transition-all hover:border-[#202124]/40 hover:shadow-sm"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E5E5E2] bg-[#F6F6F3]">
                    <AssetImage
                      src={product.thumbnail}
                      alt={product.product_name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute left-3 top-3 rounded border border-[#E5E5E2] bg-white/90 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#202124] backdrop-blur-xs">
                      {product.product_id}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-[#202124] group-hover:text-[#3478F6] transition-colors">
                          {product.product_name}
                        </h2>
                        <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#777777] group-hover:text-[#3478F6] transition-colors" />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#777777]">
                        {product.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E2] pt-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#202124] tabular-nums">
                        <Ruler className="w-3.5 h-3.5 text-[#777777]" />
                        {formatDimensionsSummary(product.dimensions, product.display_unit)}
                      </span>
                      <span className="text-[11px] font-medium text-[#777777]">{product.category}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E5E5E2] bg-white py-5">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-xs text-[#777777]">
          <span>PRODUCT SPACE · Custom Product 3D &amp; AR Presentation</span>
          <span>1:1 Physical Scale Visualization</span>
        </div>
      </footer>
    </div>
  );
}
