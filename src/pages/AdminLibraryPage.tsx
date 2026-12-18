import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Ruler,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Product } from '../types/product';
import { deleteProduct, fetchProducts, togglePublishProduct } from '../services/productApi';
import { formatDateShort, formatDimensionsSummary } from '../utils/units';
import { AdminLayout } from '../components/AdminLayout';
import { AssetImage } from '../components/AssetImage';
import { ShareModal } from '../components/ShareModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DeployStatusBanner } from '../components/DeployStatusBanner';

export function AdminLibraryPage() {
  const location = useLocation();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [shareProduct, setShareProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const [savedKey, setSavedKey] = useState<number>(
    () => (location.state as { savedAt?: number } | null)?.savedAt || 0
  );

  // AdminGate only mounts this page once an admin has unlocked.
  useEffect(() => {
    let active = true;
    fetchProducts().then((list) => {
      if (!active) return;
      setProducts(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.product_id.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.finish.toLowerCase().includes(q)
      );
    });
  }, [products, search, category]);

  const runAction = async (productId: string, action: () => Promise<void>) => {
    setBusyId(productId);
    setActionError('');
    try {
      await action();
      setSavedKey(Date.now());
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The change could not be saved.');
    } finally {
      setBusyId('');
    }
  };

  const handleTogglePublish = (product: Product) =>
    runAction(product.product_id, async () => {
      const updated = await togglePublishProduct(product.product_id);
      setProducts((prev) => prev.map((p) => (p.product_id === updated.product_id ? updated : p)));
    });

  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    await runAction(target.product_id, async () => {
      await deleteProduct(target.product_id);
      setProducts((prev) => prev.filter((p) => p.product_id !== target.product_id));
    });
  };

  return (
    <AdminLayout>
      {/* Top Section Heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#385eaa]">
            Studio Catalog
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#131313]">
            Product Library
          </h1>
          <p className="mt-1 text-sm text-[#767676]">
            Manage and share your 3D product experiences.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/studio-admin/upload"
            className="inline-flex items-center gap-2 rounded-full bg-[#131313] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#385eaa] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Product</span>
          </Link>
        </div>
      </div>

      <DeployStatusBanner refreshKey={savedKey} />

      {busyId && (
        <div className="mt-3 rounded-[14px] border border-[#DDDDDD] bg-white px-4 py-3 text-xs text-[#131313]">
          Saving changes to {busyId}…
        </div>
      )}
      {actionError && (
        <div className="mt-3 flex items-center gap-2 rounded-[14px] border border-[#d92d27]/30 bg-[#d92d27]/10 px-4 py-3 text-xs text-[#d92d27]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search, Category Filter & Grid/List Toggle */}
      <div className="mt-6 flex flex-col gap-3 rounded-[16px] border border-[#DDDDDD] bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#767676]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, IDs, materials…"
              className="w-full rounded-full border border-[#CCCCCC] bg-[#F5F5F5] py-2 pl-10 pr-4 text-sm text-[#131313] placeholder:text-[#999999] focus:border-[#131313] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#131313] text-white'
                    : 'border border-[#CCCCCC] bg-white text-[#767676] hover:border-[#131313] hover:text-[#131313]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs font-medium text-[#767676] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
          </span>
          <div className="inline-flex rounded-full border border-[#DDDDDD] bg-[#F5F5F5] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-full p-1.5 transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#131313] text-white' : 'text-[#767676] hover:text-[#131313]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-full p-1.5 transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-[#131313] text-white' : 'text-[#767676] hover:text-[#131313]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid or List */}
      <div className="mt-6">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-[18px] border border-[#DDDDDD] bg-white"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[18px] border border-[#DDDDDD] bg-white px-6 py-16 text-center leroc-card">
            <p className="text-sm font-semibold text-[#131313]">No products found</p>
            <p className="mt-1 text-xs text-[#767676]">
              Adjust your search filter or upload a new 3D product.
            </p>
            <Link
              to="/studio-admin/upload"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#131313] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-white hover:bg-[#385eaa] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Upload New Product</span>
            </Link>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => (
              <div
                key={product.product_id}
                className="flex flex-col overflow-hidden rounded-[18px] border border-[#DDDDDD] bg-white leroc-card transition-all"
              >
                <Link
                  to={`/product/${encodeURIComponent(product.product_id)}`}
                  className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#DDDDDD] bg-[#F5F5F5]"
                >
                  <AssetImage
                    src={product.thumbnail}
                    alt={product.product_name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-[#131313]/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-white tabular-nums">
                      {product.product_id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        product.published
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {product.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold tracking-tight text-[#131313]">
                        {product.product_name}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#999999]">
                      {product.category}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-[#767676]">
                      <div className="flex items-center gap-1.5 text-[#131313] font-semibold tabular-nums">
                        <Ruler className="w-3.5 h-3.5 text-[#385eaa]" />
                        <span>{formatDimensionsSummary(product.dimensions, product.display_unit)}</span>
                      </div>
                      <p className="text-[11px]">Updated {formatDateShort(product.updated_at)}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 border-t border-[#DDDDDD] pt-3.5">
                    <Link
                      to={`/product/${encodeURIComponent(product.product_id)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#DDDDDD] bg-[#F5F5F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#131313] hover:bg-[#131313] hover:text-white transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setShareProduct(product)}
                      className="inline-flex items-center justify-center gap-1 rounded-full border border-[#CCCCCC] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#131313] hover:border-[#131313] transition-colors cursor-pointer"
                      title="Share product"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                    <Link
                      to={`/studio-admin/edit/${encodeURIComponent(product.product_id)}`}
                      className="inline-flex items-center justify-center rounded-full border border-[#CCCCCC] bg-white p-1.5 text-[#131313] hover:border-[#131313] transition-colors"
                      title="Edit product"
                      aria-label={`Edit ${product.product_name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      className="inline-flex items-center justify-center rounded-full border border-[#CCCCCC] bg-white p-1.5 text-[#767676] hover:border-[#d92d27]/40 hover:bg-[#d92d27]/10 hover:text-[#d92d27] transition-colors cursor-pointer"
                      title="Delete product"
                      aria-label={`Delete ${product.product_name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-[#DDDDDD] bg-white leroc-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DDDDDD] bg-[#131313] text-[11px] font-semibold uppercase tracking-[0.1em] text-white">
                <tr>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Reference ID</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Dimensions</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Updated</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDDDDD]">
                {filtered.map((product) => (
                  <tr key={product.product_id} className="hover:bg-[#F5F5F5]/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-[8px] border border-[#DDDDDD] bg-[#F5F5F5]">
                          <AssetImage
                            src={product.thumbnail}
                            alt={product.product_name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="font-semibold text-[#131313]">
                          {product.product_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-[#131313]">
                      {product.product_id}
                    </td>
                    <td className="px-4 py-3.5 text-[#767676]">{product.category}</td>
                    <td className="px-4 py-3.5 tabular-nums text-[#131313]">
                      {formatDimensionsSummary(product.dimensions, product.display_unit)}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(product)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          product.published
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {product.published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{product.published ? 'Published' : 'Draft'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-[#767676]">
                      {formatDateShort(product.updated_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/product/${encodeURIComponent(product.product_id)}`}
                          className="rounded-full border border-[#CCCCCC] px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5]"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => setShareProduct(product)}
                          className="rounded-full border border-[#CCCCCC] px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] cursor-pointer"
                        >
                          Share
                        </button>
                        <Link
                          to={`/studio-admin/edit/${encodeURIComponent(product.product_id)}`}
                          className="rounded-full border border-[#CCCCCC] px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5]"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
                          className="rounded-full border border-[#CCCCCC] p-1.5 text-[#767676] hover:border-[#d92d27]/40 hover:bg-[#d92d27]/10 hover:text-[#d92d27] cursor-pointer"
                          aria-label={`Delete ${product.product_name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {shareProduct && (
        <ShareModal product={shareProduct} onClose={() => setShareProduct(null)} />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to permanently delete "${deleteTarget?.product_name}" (${deleteTarget?.product_id})? Its 3D files are removed from the website and its client link will stop working.`}
        confirmLabel="Delete Product"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </AdminLayout>
  );
}
