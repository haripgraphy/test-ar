import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileBox,
  Image as ImageIcon,
  RefreshCw,
  Ruler,
  Scale,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DimensionUnit, Product, ProductInput } from '../types/product';
import type { ModelViewerElement } from '../types/model-viewer';
import {
  createProduct,
  deleteProduct,
  fetchProductById,
  getAppSettings,
  updateProduct,
} from '../services/productApi';
import { saveBlob } from '../services/blobStore';
import { MAX_UPLOAD_BYTES } from '../config';
import { formatFileSize, fromMetres } from '../utils/units';
import { AdminLayout } from '../components/AdminLayout';
import { ProductViewer3D } from '../components/ProductViewer3D';
import { AssetImage } from '../components/AssetImage';
import { ConfirmDialog } from '../components/ConfirmDialog';

const CATEGORY_OPTIONS = [
  'Awards',
  'Corporate Gifts',
  'Acrylic Awards',
  'Trophies',
  'Custom Prototypes',
];

export function AdminProductFormPage() {
  const { productId } = useParams<{ productId?: string }>();
  const isEdit = Boolean(productId);
  const navigate = useNavigate();

  const [loadingExisting, setLoadingExisting] = useState(isEdit);
  const [notFound, setNotFound] = useState(false);

  const [refId, setRefId] = useState('TROPHY_005');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Awards');
  const [material, setMaterial] = useState('');
  const [finish, setFinish] = useState('');

  const [unit, setUnit] = useState<DimensionUnit>(() => getAppSettings().defaultUnit);
  const [modelScale, setModelScale] = useState<number>(1);

  const [modelGlb, setModelGlb] = useState<string>('');
  const [modelFileName, setModelFileName] = useState<string>('');
  const [modelFileSize, setModelFileSize] = useState<number | undefined>(undefined);
  const [modelUploading, setModelUploading] = useState(false);
  const [modelError, setModelError] = useState('');

  const [modelUsdz, setModelUsdz] = useState<string>('');
  const [usdzFileName, setUsdzFileName] = useState<string>('');
  const [usdzFileSize, setUsdzFileSize] = useState<number | undefined>(undefined);
  const [usdzError, setUsdzError] = useState('');

  const [thumbnail, setThumbnail] = useState<string>('');
  const [thumbError, setThumbError] = useState('');

  const [published, setPublished] = useState<boolean>(true);
  const [measuredDims, setMeasuredDims] = useState<{
    width: number;
    height: number;
    depth: number;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [formError, setFormError] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const viewerRef = useRef<ModelViewerElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const usdzInputRef = useRef<HTMLInputElement | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isEdit || !productId) return;
    setLoadingExisting(true);
    fetchProductById(productId)
      .then((item) => {
        if (!item) {
          setNotFound(true);
          return;
        }
        const u = item.display_unit || 'cm';
        setRefId(item.product_id);
        setName(item.product_name);
        setDescription(item.description);
        setCategory(item.category);
        setMaterial(item.material);
        setFinish(item.finish);
        setUnit(u);
        setModelScale(item.model_scale || 1);
        setModelGlb(item.model_glb);
        setModelFileName(item.model_file_name || item.model_glb.split('/').pop() || 'model.glb');
        setModelFileSize(item.model_file_size);
        setModelUsdz(item.model_usdz || '');
        setUsdzFileName(item.usdz_file_name || '');
        setUsdzFileSize(item.usdz_file_size);
        setThumbnail(item.thumbnail);
        setPublished(item.published);
      })
      .finally(() => setLoadingExisting(false));
  }, [isEdit, productId]);

  const handleGlbFile = async (file: File) => {
    setModelError('');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      setModelError('Unsupported file format. Please upload a .glb or .gltf 3D model.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setModelError('File exceeds the 100 MB GitHub limit. Optimize geometry or textures before uploading.');
      return;
    }

    setModelUploading(true);
    try {
      const key = `model-${Date.now()}-${file.name}`;
      const idbUri = await saveBlob(key, file);
      setModelGlb(idbUri);
      setModelFileName(file.name);
      setModelFileSize(file.size);
      setMeasuredDims(null);
    } catch {
      setModelError('Failed to save 3D file in browser storage.');
    } finally {
      setModelUploading(false);
    }
  };

  const handleUsdzFile = async (file: File) => {
    setUsdzError('');
    if (!file.name.toLowerCase().endsWith('.usdz')) {
      setUsdzError('Unsupported AR file. Please upload a .usdz package.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUsdzError('File exceeds the 100 MB GitHub limit.');
      return;
    }
    try {
      const key = `usdz-${Date.now()}-${file.name}`;
      const idbUri = await saveBlob(key, file);
      setModelUsdz(idbUri);
      setUsdzFileName(file.name);
      setUsdzFileSize(file.size);
    } catch {
      setUsdzError('Failed to save USDZ file in browser storage.');
    }
  };

  const handleThumbnailFile = async (file: File) => {
    setThumbError('');
    if (!file.type.startsWith('image/')) {
      setThumbError('Please select a PNG, JPG, WebP, or SVG image.');
      return;
    }
    try {
      const key = `thumb-${Date.now()}-${file.name}`;
      const idbUri = await saveBlob(key, file);
      setThumbnail(idbUri);
    } catch {
      setThumbError('Failed to save thumbnail image.');
    }
  };

  const handleCaptureThumbnailFrom3D = async () => {
    const el = viewerRef.current;
    if (!el || typeof el.toBlob !== 'function') return;
    try {
      const blob = await el.toBlob({ mimeType: 'image/png', idealAspect: true });
      const key = `thumb-capture-${Date.now()}.png`;
      const idbUri = await saveBlob(key, blob);
      setThumbnail(idbUri);
      setThumbError('');
    } catch {
      setThumbError('Wait for the 3D model to finish loading before capturing a thumbnail.');
    }
  };


  const previewProduct: Product = useMemo(
    () => ({
      product_id: refId.trim().toUpperCase() || 'PREVIEW',
      product_name: name || 'Untitled 3D Product',
      description: description || 'Interactive 3D product preview.',
      model_glb: modelGlb,
      model_usdz: modelUsdz,
      thumbnail,
      dimensions: {
        height: measuredDims?.height ?? 0,
        width: measuredDims?.width ?? 0,
        depth: measuredDims?.depth ?? 0,
        unit: 'metres',
      },
      display_unit: unit,
      model_scale: modelScale || 1,
      dimensions_confirmed: true,
      material: material || 'Custom Material',
      finish: finish || 'Standard Finish',
      category,
      published,
      updated_at: '2026-12-15T00:00:00.000Z',
    }),
    [
      refId,
      name,
      description,
      modelGlb,
      modelUsdz,
      thumbnail,
      measuredDims,
      unit,
      modelScale,
      material,
      finish,
      category,
      published,
    ]
  );

  const handleMeasured = useCallback(
    (dims: { width: number; height: number; depth: number }) => {
      setMeasuredDims(dims);
    },
    []
  );

  // Real size of the model in metres, as the viewer measures it (bounding box × scale multiplier).
  const readModelSize = (): { height: number; width: number; depth: number } | null => {
    const round = (v: number) => Number(v.toFixed(4));
    const el = viewerRef.current;
    let dims = measuredDims;
    if (el?.loaded && typeof el.getDimensions === 'function') {
      const d = el.getDimensions();
      dims = { width: d.x, height: d.y, depth: d.z };
    }
    if (!dims || dims.height <= 0 || dims.width <= 0 || dims.depth <= 0) return null;
    return { height: round(dims.height), width: round(dims.width), depth: round(dims.depth) };
  };

  const submitProduct = async (publishState: boolean) => {
    setFormError('');
    const size = readModelSize();

    if (!name.trim()) {
      setFormError('Please enter a product name.');
      return;
    }
    if (!refId.trim()) {
      setFormError('Please enter a unique product reference ID.');
      return;
    }
    if (!modelGlb) {
      setFormError('Please upload a GLB or glTF 3D model before saving.');
      return;
    }
    if (!size) {
      setFormError('Wait for the 3D preview to finish loading so the model size can be measured.');
      return;
    }

    setSaving(true);
    try {
      const payload: ProductInput = {
        product_id: refId.trim().toUpperCase(),
        product_name: name.trim(),
        description: description.trim() || 'Custom manufactured 3D product.',
        model_glb: modelGlb,
        model_usdz: modelUsdz || '',
        thumbnail,
        dimensions: {
          ...size,
          unit: 'metres',
        },
        display_unit: unit,
        model_scale: modelScale || 1,
        dimensions_confirmed: true,
        material: material.trim() || 'Custom Material',
        finish: finish.trim() || 'Standard Finish',
        category: category.trim() || 'Custom',
        published: publishState,
        model_file_name: modelFileName,
        model_file_size: modelFileSize,
        usdz_file_name: usdzFileName,
        usdz_file_size: usdzFileSize,
      };

      if (isEdit && productId) {
        await updateProduct(productId, payload, setSaveStatus);
      } else {
        await createProduct(payload, setSaveStatus);
      }
      navigate('/studio-admin', { state: { savedAt: Date.now() } });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
      setSaveStatus('');
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitProduct(true);
  };

  const handleDelete = async () => {
    if (!productId) return;
    setDeleteDialogOpen(false);
    setSaving(true);
    setSaveStatus('Deleting product and its files…');
    try {
      await deleteProduct(productId);
      navigate('/studio-admin', { state: { savedAt: Date.now() } });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setSaving(false);
      setSaveStatus('');
    }
  };

  if (loadingExisting) {
    return (
      <AdminLayout>
        <div className="py-20 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#767676]">
          Loading product record…
        </div>
      </AdminLayout>
    );
  }

  if (notFound) {
    return (
      <AdminLayout>
        <div className="rounded-[18px] border border-[#DDDDDD] bg-white p-10 text-center leroc-card">
          <p className="text-sm font-semibold text-[#131313]">Product not found</p>
          <Link
            to="/studio-admin"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#385eaa] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Product Library</span>
          </Link>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/studio-admin"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#767676] hover:text-[#131313]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Product Library</span>
          </Link>
          <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#131313]">
            {isEdit ? `Manage ${name || refId}` : 'Upload New 3D Product'}
          </h1>
          <p className="mt-1 text-sm text-[#767676]">
            {isEdit
              ? 'Update specifications, replace 3D assets, adjust the model scale, or control publishing status.'
              : 'Upload a GLB/glTF model, check its real size and scale, and publish a client AR link.'}
          </p>
        </div>

        {isEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPublished((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer ${
                published
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{published ? 'Published' : 'Unpublished (Draft)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d92d27]/30 bg-white px-4 py-2 text-xs font-semibold text-[#d92d27] hover:bg-[#d92d27]/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Form Inputs */}
        <div className="space-y-6 lg:col-span-6 min-w-0">
          {/* Section 1: 3D Asset Upload */}
          <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 leroc-card">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              1. 3D Model Files
            </h2>
            <p className="mt-1 text-xs text-[#767676]">
              Primary format: <strong className="text-[#131313]">.GLB</strong> or <strong className="text-[#131313]">.glTF</strong>. Optional Apple AR format: <strong className="text-[#131313]">.USDZ</strong>.
            </p>

            {/* GLB Dropzone */}
            <div className="mt-4">
              <input
                ref={glbInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (file) handleGlbFile(file);
                }}
              />

              {!modelGlb ? (
                <button
                  type="button"
                  onClick={() => glbInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleGlbFile(file);
                  }}
                  className="flex w-full flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-[#CCCCCC] bg-[#F5F5F5] px-4 py-8 text-center hover:border-[#385eaa] transition-colors cursor-pointer"
                >
                  <Upload className="h-7 w-7 text-[#385eaa] stroke-[1.6]" />
                  <span className="mt-2 text-xs font-semibold text-[#131313]">
                    Click to select or drag &amp; drop GLB / glTF file
                  </span>
                  <span className="mt-1 text-[11px] text-[#767676]">
                    Loads immediately into the interactive 3D studio preview
                  </span>
                </button>
              ) : (
                <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileBox className="mt-0.5 h-5 w-5 shrink-0 text-[#385eaa]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#131313]">
                          {modelFileName || 'model.glb'}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#767676]">
                          <span>{formatFileSize(modelFileSize)}</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Loaded &amp; Ready
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => glbInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-full border border-[#CCCCCC] bg-white px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModelGlb('');
                          setModelFileName('');
                          setModelFileSize(undefined);
                          setMeasuredDims(null);
                        }}
                        className="rounded-full border border-[#CCCCCC] bg-white p-1.5 text-[#767676] hover:text-[#d92d27] cursor-pointer"
                        title="Remove 3D model"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {modelUploading && (
                <p className="mt-2 text-xs text-[#385eaa]">Processing 3D model file…</p>
              )}
              {modelError && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#d92d27]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{modelError}</span>
                </p>
              )}
            </div>

            {/* Optional USDZ Upload */}
            <div className="mt-4 border-t border-[#DDDDDD] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#131313]">
                    Apple AR Quick Look (.USDZ) — Optional
                  </span>
                  <p className="text-[11px] text-[#767676]">
                    Recommended for glass and transparent materials. If omitted, iPhones convert the GLB automatically, which can lose those effects.
                  </p>
                </div>
                <input
                  ref={usdzInputRef}
                  type="file"
                  accept=".usdz"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0];
                    if (file) handleUsdzFile(file);
                  }}
                />
                {modelUsdz ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-emerald-700 truncate max-w-[140px]">
                      {usdzFileName || 'Attached .usdz'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModelUsdz('');
                        setUsdzFileName('');
                        setUsdzFileSize(undefined);
                      }}
                      className="text-[11px] font-semibold text-[#d92d27] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => usdzInputRef.current?.click()}
                    className="rounded-full border border-[#CCCCCC] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                  >
                    Attach .USDZ
                  </button>
                )}
              </div>
              {usdzError && <p className="mt-1.5 text-xs text-[#d92d27]">{usdzError}</p>}
            </div>
          </section>

          {/* Section 2: Product Identity & Specs */}
          <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 space-y-4 leroc-card">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              2. Product Details
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-semibold text-[#131313]">
                  Product Name *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Excellence Award 2026"
                  className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-sm text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-ref" className="block text-xs font-semibold text-[#131313]">
                  Reference ID *
                </label>
                <input
                  id="prod-ref"
                  type="text"
                  required
                  disabled={isEdit}
                  value={refId}
                  onChange={(e) => setRefId(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
                  placeholder="TROPHY_005"
                  className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-sm uppercase tabular-nums text-[#131313] disabled:opacity-60 focus:border-[#131313] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-semibold text-[#131313]">
                Product Description
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe design details, craftsmanship, and client presentation notes…"
                className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-sm text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-[#131313]">
                  Category
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3 py-2 text-sm text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-mat" className="block text-xs font-semibold text-[#131313]">
                  Material
                </label>
                <input
                  id="prod-mat"
                  type="text"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="Metal and Acrylic"
                  className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-sm text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-finish" className="block text-xs font-semibold text-[#131313]">
                  Surface Finish
                </label>
                <input
                  id="prod-finish"
                  type="text"
                  value={finish}
                  onChange={(e) => setFinish(e.target.value)}
                  placeholder="Brushed Gold"
                  className="mt-1.5 w-full rounded-[8px] border border-[#CCCCCC] bg-[#F5F5F5] px-3.5 py-2 text-sm text-[#131313] focus:border-[#131313] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Size (measured from the model) & Scale */}
          <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 space-y-4 leroc-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#385eaa]" />
                <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
                  3. Size &amp; AR Scale
                </h2>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#767676]">
                Actual size (measured from the 3D model)
              </p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[#131313]">
                {measuredDims
                  ? `${fromMetres(measuredDims.height, unit)} (H) × ${fromMetres(measuredDims.width, unit)} (W) × ${fromMetres(measuredDims.depth, unit)} (D) ${unit}`
                  : modelGlb
                    ? 'Measuring… wait for the 3D preview to load.'
                    : 'Upload a 3D model to measure its size.'}
              </p>
              <p className="mt-1 text-[11px] text-[#767676]">
                This is what clients see on the product card and in AR. Change the scale multiplier below if the size is wrong.
              </p>
            </div>

            {/* Scale Adjustment for Imported GLB */}
            <div className="rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#131313]">
                  <Scale className="w-3.5 h-3.5 text-[#385eaa]" />
                  Model Scale Multiplier
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  value={modelScale}
                  onChange={(e) => setModelScale(Math.max(0.0001, parseFloat(e.target.value) || 1))}
                  className="w-28 rounded-[8px] border border-[#CCCCCC] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#131313]"
                />
                <button
                  type="button"
                  onClick={() => setModelScale(1)}
                  className="rounded-full border border-[#CCCCCC] bg-white px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                >
                  1× (m)
                </button>
                <button
                  type="button"
                  onClick={() => setModelScale(0.01)}
                  className="rounded-full border border-[#CCCCCC] bg-white px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                >
                  0.01× (cm→m)
                </button>
                <button
                  type="button"
                  onClick={() => setModelScale(0.001)}
                  className="rounded-full border border-[#CCCCCC] bg-white px-3 py-1 text-[11px] font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                >
                  0.001× (mm→m)
                </button>
              </div>
            </div>
          </section>

          {/* Section 4: Thumbnail */}
          <section className="rounded-[18px] border border-[#DDDDDD] bg-white p-6 leroc-card">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#131313]">
              4. Product Thumbnail
            </h2>
            <p className="mt-1 text-xs text-[#767676]">
              Upload an image or capture a studio snapshot directly from the 3D preview.
            </p>

            <input
              ref={thumbInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const file = e.target.files?.[0];
                if (file) handleThumbnailFile(file);
              }}
            />

            <div className="mt-4 flex items-center gap-4">
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-[12px] border border-[#DDDDDD] bg-[#F5F5F5]">
                <AssetImage
                  src={thumbnail}
                  alt="Product thumbnail preview"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => thumbInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#CCCCCC] bg-white px-4 py-2 text-xs font-semibold text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload Image</span>
                </button>
                {modelGlb && (
                  <button
                    type="button"
                    onClick={handleCaptureThumbnailFrom3D}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-[#F5F5F5] px-4 py-2 text-xs font-semibold text-[#131313] hover:border-[#131313] cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#385eaa]" />
                    <span>Capture from 3D</span>
                  </button>
                )}
              </div>
            </div>
            {thumbError && <p className="mt-2 text-xs text-[#d92d27]">{thumbError}</p>}
          </section>

          {formError && (
            <div className="flex items-center gap-2 rounded-[12px] border border-[#d92d27]/30 bg-[#d92d27]/10 px-4 py-3 text-xs font-medium text-[#d92d27]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {saveStatus && (
            <div className="rounded-[12px] border border-[#385eaa]/30 bg-[#385eaa]/5 px-4 py-3 text-xs font-medium text-[#131313]">
              {saveStatus} Keep this page open until it finishes.
            </div>
          )}

          {/* Publish / Save Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => submitProduct(false)}
              className="rounded-full border border-[#CCCCCC] bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#131313] hover:border-[#131313] hover:bg-[#F5F5F5] disabled:opacity-50 cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#131313] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#385eaa] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving
                ? 'Saving…'
                : isEdit
                ? 'Save & Publish Changes'
                : 'Publish Product'}
            </button>
          </div>
        </div>

        {/* Right Column: Live Interactive 3D Preview */}
        <div className="lg:col-span-6 min-w-0">
          <div className="lg:sticky lg:top-24 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#767676]">
                Live 3D &amp; Scale Preview
              </span>
              <span className="text-xs font-semibold text-[#131313] tabular-nums">
                Scale: {modelScale}×
              </span>
            </div>

            {modelGlb ? (
              <ProductViewer3D
                product={previewProduct}
                unit={unit}
                heightClass="h-[420px] sm:h-[520px]"
                showArButton={false}
                onModelDimensionsMeasured={handleMeasured}
                viewerRefCallback={(el) => {
                  viewerRef.current = el;
                }}
              />
            ) : (
              <div className="flex h-[420px] sm:h-[520px] flex-col items-center justify-center rounded-[18px] border border-[#DDDDDD] bg-white p-8 text-center leroc-card">
                <FileBox className="h-10 w-10 text-[#999999] stroke-[1.4]" />
                <p className="mt-3 text-sm font-semibold text-[#131313]">
                  No 3D Model Loaded Yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#767676]">
                  Upload a .glb or .gltf file on the left to inspect geometry, lighting, and physical dimension hotspots.
                </p>
              </div>
            )}
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Product"
        message={`Permanently delete "${name || refId}"? This removes the product and its 3D files from the website and disables its client link.`}
        confirmLabel="Delete Product"
        destructive
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
      />
    </AdminLayout>
  );
}
