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
import { formatFileSize, fromMetres, toMetres } from '../utils/units';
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
  const [heightInput, setHeightInput] = useState('28');
  const [widthInput, setWidthInput] = useState('12');
  const [depthInput, setDepthInput] = useState('8');
  const [modelScale, setModelScale] = useState<number>(1);
  const [dimensionsConfirmed, setDimensionsConfirmed] = useState<boolean>(false);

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
        setHeightInput(String(fromMetres(item.dimensions.height, u)));
        setWidthInput(String(fromMetres(item.dimensions.width, u)));
        setDepthInput(String(fromMetres(item.dimensions.depth, u)));
        setModelScale(item.model_scale || 1);
        setDimensionsConfirmed(item.dimensions_confirmed);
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

  const handleUnitChange = (nextUnit: DimensionUnit) => {
    const hM = toMetres(parseFloat(heightInput) || 0, unit);
    const wM = toMetres(parseFloat(widthInput) || 0, unit);
    const dM = toMetres(parseFloat(depthInput) || 0, unit);
    setUnit(nextUnit);
    setHeightInput(String(fromMetres(hM, nextUnit)));
    setWidthInput(String(fromMetres(wM, nextUnit)));
    setDepthInput(String(fromMetres(dM, nextUnit)));
  };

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
      setDimensionsConfirmed(false);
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

  const handleAutoMatchScale = () => {
    if (!measuredDims || measuredDims.height <= 0) return;
    const targetHeightM = toMetres(parseFloat(heightInput) || 0, unit);
    if (targetHeightM <= 0) return;
    // measuredDims already reflects current modelScale, so recover base unscaled height first
    const baseHeight = measuredDims.height / (modelScale || 1);
    const nextScale = Number((targetHeightM / baseHeight).toFixed(4));
    if (nextScale > 0 && Number.isFinite(nextScale)) {
      setModelScale(nextScale);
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
        height: toMetres(parseFloat(heightInput) || 0, unit),
        width: toMetres(parseFloat(widthInput) || 0, unit),
        depth: toMetres(parseFloat(depthInput) || 0, unit),
        unit: 'metres',
      },
      display_unit: unit,
      model_scale: modelScale || 1,
      dimensions_confirmed: dimensionsConfirmed,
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
      heightInput,
      widthInput,
      depthInput,
      unit,
      modelScale,
      dimensionsConfirmed,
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

  const submitProduct = async (publishState: boolean) => {
    setFormError('');
    const hM = toMetres(parseFloat(heightInput), unit);
    const wM = toMetres(parseFloat(widthInput), unit);
    const dM = toMetres(parseFloat(depthInput), unit);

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
    if (hM <= 0 || wM <= 0 || dM <= 0) {
      setFormError('Height, width, and depth must all be greater than zero.');
      return;
    }
    if (!dimensionsConfirmed) {
      setFormError('Please confirm the final physical dimensions and scale before publishing.');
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
          height: hM,
          width: wM,
          depth: dM,
          unit: 'metres',
        },
        display_unit: unit,
        model_scale: modelScale || 1,
        dimensions_confirmed: dimensionsConfirmed,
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
        <div className="py-20 text-center text-xs text-[#777777]">Loading product record…</div>
      </AdminLayout>
    );
  }

  if (notFound) {
    return (
      <AdminLayout>
        <div className="rounded-lg border border-[#E5E5E2] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#202124]">Product not found</p>
          <Link
            to="/studio-admin"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#3478F6]"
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
            className="inline-flex items-center gap-1 text-xs font-medium text-[#777777] hover:text-[#202124]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Product Library</span>
          </Link>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202124]">
            {isEdit ? `Manage ${name || refId}` : 'Upload New 3D Product'}
          </h1>
          <p className="mt-0.5 text-sm text-[#777777]">
            {isEdit
              ? 'Update specifications, replace 3D assets, calibrate AR dimensions, or control publishing status.'
              : 'Upload a GLB/glTF model, calibrate its physical dimensions in metres, and publish a client AR link.'}
          </p>
        </div>

        {isEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPublished((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer ${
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
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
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
          <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[#202124]">1. 3D Model Files</h2>
            <p className="mt-1 text-xs text-[#777777]">
              Primary format: <strong className="text-[#202124]">.GLB</strong> or <strong className="text-[#202124]">.glTF</strong>. Optional Apple AR format: <strong className="text-[#202124]">.USDZ</strong>.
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
                  className="flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#E5E5E2] bg-[#F6F6F3] px-4 py-8 text-center hover:border-[#3478F6] transition-colors cursor-pointer"
                >
                  <Upload className="h-7 w-7 text-[#3478F6] stroke-[1.6]" />
                  <span className="mt-2 text-xs font-semibold text-[#202124]">
                    Click to select or drag &amp; drop GLB / glTF file
                  </span>
                  <span className="mt-1 text-[11px] text-[#777777]">
                    Loads immediately into the interactive 3D studio preview
                  </span>
                </button>
              ) : (
                <div className="rounded-md border border-[#E5E5E2] bg-[#F6F6F3] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileBox className="mt-0.5 h-5 w-5 shrink-0 text-[#3478F6]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#202124]">
                          {modelFileName || 'model.glb'}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#777777]">
                          <span>{formatFileSize(modelFileSize)}</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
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
                        className="inline-flex items-center gap-1 rounded border border-[#E5E5E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#EFEFE9] cursor-pointer"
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
                        className="rounded border border-[#E5E5E2] bg-white p-1 text-[#777777] hover:text-red-600 cursor-pointer"
                        title="Remove 3D model"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {modelUploading && (
                <p className="mt-2 text-xs text-[#3478F6]">Processing 3D model file…</p>
              )}
              {modelError && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-red-600">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{modelError}</span>
                </p>
              )}
            </div>

            {/* Optional USDZ Upload */}
            <div className="mt-4 border-t border-[#E5E5E2] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#202124]">
                    Apple AR Quick Look (.USDZ) — Optional
                  </span>
                  <p className="text-[11px] text-[#777777]">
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
                    <span className="text-[11px] font-medium text-emerald-700 truncate max-w-[140px]">
                      {usdzFileName || 'Attached .usdz'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModelUsdz('');
                        setUsdzFileName('');
                        setUsdzFileSize(undefined);
                      }}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => usdzInputRef.current?.click()}
                    className="rounded-md border border-[#E5E5E2] bg-white px-3 py-1.5 text-[11px] font-medium text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
                  >
                    Attach .USDZ
                  </button>
                )}
              </div>
              {usdzError && <p className="mt-1.5 text-xs text-red-600">{usdzError}</p>}
            </div>
          </section>

          {/* Section 2: Product Identity & Specs */}
          <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#202124]">2. Product Details</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-medium text-[#202124]">
                  Product Name *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Excellence Award 2026"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-ref" className="block text-xs font-medium text-[#202124]">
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
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm uppercase tabular-nums text-[#202124] disabled:opacity-60 focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-medium text-[#202124]">
                Product Description
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe design details, craftsmanship, and client presentation notes…"
                className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-medium text-[#202124]">
                  Category
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-mat" className="block text-xs font-medium text-[#202124]">
                  Material
                </label>
                <input
                  id="prod-mat"
                  type="text"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="Metal and Acrylic"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-finish" className="block text-xs font-medium text-[#202124]">
                  Surface Finish
                </label>
                <input
                  id="prod-finish"
                  type="text"
                  value={finish}
                  onChange={(e) => setFinish(e.target.value)}
                  placeholder="Brushed Gold"
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Physical Dimensions & Scale Calibration */}
          <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#3478F6]" />
                <h2 className="text-sm font-semibold text-[#202124]">
                  3. Physical Dimensions &amp; AR Scale
                </h2>
              </div>

              <div className="inline-flex rounded border border-[#E5E5E2] bg-[#F6F6F3] p-0.5">
                {(['mm', 'cm', 'm'] as DimensionUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`rounded px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                      unit === u ? 'bg-white text-[#202124] shadow-xs' : 'text-[#777777]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="dim-h" className="block text-xs font-medium text-[#202124]">
                  Height ({unit})
                </label>
                <input
                  id="dim-h"
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={heightInput}
                  onChange={(e) => {
                    setHeightInput(e.target.value);
                    setDimensionsConfirmed(false);
                  }}
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm tabular-nums text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="dim-w" className="block text-xs font-medium text-[#202124]">
                  Width ({unit})
                </label>
                <input
                  id="dim-w"
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={widthInput}
                  onChange={(e) => {
                    setWidthInput(e.target.value);
                    setDimensionsConfirmed(false);
                  }}
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm tabular-nums text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="dim-d" className="block text-xs font-medium text-[#202124]">
                  Depth ({unit})
                </label>
                <input
                  id="dim-d"
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={depthInput}
                  onChange={(e) => {
                    setDepthInput(e.target.value);
                    setDimensionsConfirmed(false);
                  }}
                  className="mt-1 w-full rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-sm tabular-nums text-[#202124] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <p className="text-[11px] text-[#777777] tabular-nums">
              Stored internally in metres:{' '}
              <span className="font-semibold text-[#202124]">
                {toMetres(parseFloat(heightInput) || 0, unit)} m (H) ×{' '}
                {toMetres(parseFloat(widthInput) || 0, unit)} m (W) ×{' '}
                {toMetres(parseFloat(depthInput) || 0, unit)} m (D)
              </span>
            </p>

            {/* Scale Adjustment for Imported GLB */}
            <div className="rounded-md border border-[#E5E5E2] bg-[#F6F6F3] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202124]">
                  <Scale className="w-3.5 h-3.5 text-[#3478F6]" />
                  Model Scale Multiplier
                </span>
                {measuredDims && (
                  <span className="text-[11px] text-[#777777] tabular-nums">
                    Current GLB size: {fromMetres(measuredDims.height, unit)} ×{' '}
                    {fromMetres(measuredDims.width, unit)} ×{' '}
                    {fromMetres(measuredDims.depth, unit)} {unit}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  value={modelScale}
                  onChange={(e) => setModelScale(Math.max(0.0001, parseFloat(e.target.value) || 1))}
                  className="w-28 rounded border border-[#E5E5E2] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#202124]"
                />
                <button
                  type="button"
                  onClick={() => setModelScale(1)}
                  className="rounded border border-[#E5E5E2] bg-white px-2 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#EFEFE9] cursor-pointer"
                >
                  1× (m)
                </button>
                <button
                  type="button"
                  onClick={() => setModelScale(0.01)}
                  className="rounded border border-[#E5E5E2] bg-white px-2 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#EFEFE9] cursor-pointer"
                >
                  0.01× (cm→m)
                </button>
                <button
                  type="button"
                  onClick={() => setModelScale(0.001)}
                  className="rounded border border-[#E5E5E2] bg-white px-2 py-1 text-[11px] font-medium text-[#202124] hover:bg-[#EFEFE9] cursor-pointer"
                >
                  0.001× (mm→m)
                </button>
                {measuredDims && (
                  <button
                    type="button"
                    onClick={handleAutoMatchScale}
                    className="rounded border border-[#3478F6]/40 bg-[#3478F6]/10 px-2.5 py-1 text-[11px] font-semibold text-[#3478F6] hover:bg-[#3478F6]/15 cursor-pointer"
                  >
                    Auto-Fit Height to Target
                  </button>
                )}
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={dimensionsConfirmed}
                onChange={(e) => setDimensionsConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#E5E5E2] accent-[#3478F6]"
              />
              <span className="text-xs leading-relaxed text-[#202124]">
                I confirm these final physical dimensions and 1:1 model scale for client Augmented Reality placement.
              </span>
            </label>
          </section>

          {/* Section 4: Thumbnail */}
          <section className="rounded-lg border border-[#E5E5E2] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[#202124]">4. Product Thumbnail</h2>
            <p className="mt-1 text-xs text-[#777777]">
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
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-md border border-[#E5E5E2] bg-[#F6F6F3]">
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
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-white px-3 py-2 text-xs font-medium text-[#202124] hover:bg-[#F6F6F3] cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload Image</span>
                </button>
                {modelGlb && (
                  <button
                    type="button"
                    onClick={handleCaptureThumbnailFrom3D}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E2] bg-[#F6F6F3] px-3 py-2 text-xs font-medium text-[#202124] hover:bg-[#ECECE7] cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#3478F6]" />
                    <span>Capture from 3D</span>
                  </button>
                )}
              </div>
            </div>
            {thumbError && <p className="mt-2 text-xs text-red-600">{thumbError}</p>}
          </section>

          {formError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {saveStatus && (
            <div className="rounded-md border border-[#3478F6]/30 bg-[#3478F6]/5 px-4 py-3 text-xs text-[#202124]">
              {saveStatus} Keep this page open until it finishes.
            </div>
          )}

          {/* Publish / Save Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => submitProduct(false)}
              className="rounded-md border border-[#E5E5E2] bg-white px-4 py-2.5 text-xs font-semibold text-[#202124] hover:bg-[#F6F6F3] disabled:opacity-50 cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#3478F6] px-6 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-[#2567E3] disabled:opacity-50 cursor-pointer"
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
          <div className="lg:sticky lg:top-22 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Live 3D &amp; Scale Preview
              </span>
              <span className="text-xs text-[#777777] tabular-nums">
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
              <div className="flex h-[420px] sm:h-[520px] flex-col items-center justify-center rounded-lg border border-[#E5E5E2] bg-white p-8 text-center">
                <FileBox className="h-10 w-10 text-[#777777] stroke-[1.4]" />
                <p className="mt-3 text-sm font-medium text-[#202124]">
                  No 3D Model Loaded Yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#777777]">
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
