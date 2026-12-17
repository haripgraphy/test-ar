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
          <h1 className="text-2xl font-semibold tracking-tight text-[#202124]">
            Product Library
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Manage and share your 3D product experiences.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/studio-admin/upload"
            className="inline-flex items-center gap-2 rounded-md bg-[#3478F6] px-4 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-[#2567E3] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Product</span>
          </Link>
        </div>
      </div>

      <DeployStatusBanner refreshKey={savedKey} />

      {busyId && (
        <div className="mt-3 rounded-lg border border-[#E5E5E2] bg-white px-4 py-3 text-xs text-[#202124]">
          Saving changes to {busyId}…
        </div>
      )}
      {actionError && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search, Category Filter & Grid/List Toggle */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, IDs, materials…"
              className="w-full rounded-md border border-[#E5E5E2] bg-white py-2 pl-9 pr-3 text-sm text-[#202124] placeholder:text-[#777777] focus:border-[#3478F6] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#202124] text-white'
                    : 'border border-[#E5E5E2] bg-white text-[#777777] hover:text-[#202124]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs text-[#777777] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
          </span>
          <div className="inline-flex rounded-md border border-[#E5E5E2] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded p-1.5 transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#F6F6F3] text-[#202124]' : 'text-[#777777]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded p-1.5 transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-[#F6F6F3] text-[#202124]' : 'text-[#777777]'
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
                className="h-80 animate-pulse rounded-lg border border-[#E5E5E2] bg-white"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-[#E5E5E2] bg-white px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#202124]">No products found</p>
            <p className="mt-1 text-xs text-[#777777]">
              Adjust your search filter or upload a new 3D product.
            </p>
            <Link
              to="/studio-admin/upload"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2567E3]"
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
                className="flex flex-col overflow-hidden rounded-lg border border-[#E5E5E2] bg-white transition-shadow hover:shadow-sm"
              >
                <Link
                  to={`/product/${encodeURIComponent(product.product_id)}`}
                  className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E5E5E2] bg-[#F6F6F3]"
                >
                  <AssetImage
                    src={product.thumbnail}
                    alt={product.product_name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded border border-[#E5E5E2] bg-white/92 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#202124] tabular-nums">
                      {product.product_id}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        product.published
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {product.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[#202124]">
                        {product.product_name}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-[#777777]">{product.category}</p>

                    <div className="mt-3 space-y-1 text-xs text-[#777777]">
                      <div className="flex items-center gap-1.5 text-[#202124] font-medium tabular-nums">
                        <Ruler className="w-3.5 h-3.5 text-[#777777]" />
                        <span>{formatDimensionsSummary(product.dimensions, product.display_unit)}</span>
                      </div>
                      <p className="text-[11px]">Updated {formatDateShort(product.updated_at)}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 border-t border-[#E5E5E2] pt-3">
                    <Link
                      to={`/product/${encodeURIComponent(product.product_id)}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#E5E5E2] bg-[#F6F6F3] px-2.5 py-1.5 text-[11px] font-semibold text-[#202124] hover:bg-[#ECECE7] transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setShareProduct(product)}
                      className="inline-flex items-center justify-center gap-1 rounded border border-[#E5E5E2] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#202124] hover:bg-[#F6F6F3] transition-colors cursor-pointer"
                      title="Share product"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                    <Link
                      to={`/studio-admin/edit/${encodeURIComponent(product.product_id)}`}
                      className="inline-flex items-center justify-center rounded border border-[#E5E5E2] bg-white p-1.5 text-[#202124] hover:bg-[#F6F6F3] transition-colors"
                      title="Edit product"
                      aria-label={`Edit ${product.product_name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      className="inline-flex items-center justify-center rounded border border-[#E5E5E2] bg-white p-1.5 text-[#777777] hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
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
          <div className="overflow-x-auto rounded-lg border border-[#E5E5E2] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E5E2] bg-[#F6F6F3] text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Reference ID</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Dimensions</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2]">
                {filtered.map((product) => (
                  <tr key={product.product_id} className="hover:bg-[#F6F6F3]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-[#E5E5E2] bg-[#F6F6F3]">
                          <AssetImage
                            src={product.thumbnail}
                            alt={product.product_name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="font-semibold text-[#202124]">
                          {product.product_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums text-[#202124]">
                      {product.product_id}
                    </td>
                    <td className="px-4 py-3 text-[#777777]">{product.category}</td>
                    <td className="px-4 py-3 tabular-nums text-[#202124]">
                      {formatDimensionsSummary(product.dimensions, product.display_unit)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(product)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                          product.published
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {product.published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{product.published ? 'Published' : 'Draft'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#777777]">
                      {formatDateShort(product.updated_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/product/${encodeURIComponent(product.product_id)}`}
                          className="rounded border border-[#E5E5E2] px-2.5 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#F6F6F3]"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => setShareProduct(product)}
                          className="rounded border border-[#E5E5E2] px-2.5 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
                        >
                          Share
                        </button>
                        <Link
                          to={`/studio-admin/edit/${encodeURIComponent(product.product_id)}`}
                          className="rounded border border-[#E5E5E2] px-2.5 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#F6F6F3]"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
                          className="rounded border border-[#E5E5E2] p-1 text-[#777777] hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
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
