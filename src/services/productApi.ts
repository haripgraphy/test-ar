import type { AppSettings, Product, ProductInput } from '../types/product';
import { deleteBlob, isIdbReference } from './blobStore';

const CATALOG_STORAGE_KEY = 'product_space_catalog_v1';
const SETTINGS_STORAGE_KEY = 'product_space_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  defaultUnit: 'cm',
  companyName: 'PRODUCT SPACE',
  githubOwner: '',
  githubRepo: '',
  githubBranch: 'main',
};

async function fetchSeedProducts(): Promise<Product[]> {
  try {
    const res = await fetch('./data/products.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Product[];
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('Could not load ./data/products.json seed:', err);
    return [];
  }
}

function readLocalCatalog(): Product[] | null {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Product[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLocalCatalog(products: Product[]): void {
  localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(products));
}

export async function fetchProducts(): Promise<Product[]> {
  const local = readLocalCatalog();
  if (local !== null) return local;
  const seed = await fetchSeedProducts();
  writeLocalCatalog(seed);
  return seed;
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  // Always merge/refresh from remote seed if localStorage is empty (e.g., new client browser)
  const all = await fetchProducts();
  return all.filter((p) => p.published);
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const normalized = productId.trim().toUpperCase();
  const all = await fetchProducts();
  const localMatch = all.find((p) => p.product_id.toUpperCase() === normalized);
  if (localMatch) return localMatch;

  // Fallback check against ./data/products.json in case the repo catalog was updated
  const seed = await fetchSeedProducts();
  return seed.find((p) => p.product_id.toUpperCase() === normalized) ?? null;
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const all = await fetchProducts();
  const normalizedId = input.product_id.trim().toUpperCase();
  if (all.some((p) => p.product_id.toUpperCase() === normalizedId)) {
    throw new Error(`Product ID "${normalizedId}" already exists.`);
  }
  const created: Product = {
    ...input,
    product_id: normalizedId,
    updated_at: new Date().toISOString(),
  };
  writeLocalCatalog([created, ...all]);
  return created;
}

export async function updateProduct(
  existingId: string,
  updates: Partial<ProductInput>
): Promise<Product> {
  const all = await fetchProducts();
  const idx = all.findIndex(
    (p) => p.product_id.toUpperCase() === existingId.trim().toUpperCase()
  );
  if (idx === -1) {
    throw new Error(`Product "${existingId}" not found.`);
  }
  const prev = all[idx];

  // Clean up replaced IndexedDB blobs
  if (updates.model_glb && updates.model_glb !== prev.model_glb && isIdbReference(prev.model_glb)) {
    await deleteBlob(prev.model_glb);
  }
  if (
    updates.model_usdz !== undefined &&
    updates.model_usdz !== prev.model_usdz &&
    isIdbReference(prev.model_usdz)
  ) {
    await deleteBlob(prev.model_usdz);
  }
  if (updates.thumbnail && updates.thumbnail !== prev.thumbnail && isIdbReference(prev.thumbnail)) {
    await deleteBlob(prev.thumbnail);
  }

  const next: Product = {
    ...prev,
    ...updates,
    product_id: prev.product_id,
    updated_at: new Date().toISOString(),
  };
  const nextAll = [...all];
  nextAll[idx] = next;
  writeLocalCatalog(nextAll);
  return next;
}

export async function togglePublishProduct(productId: string): Promise<Product> {
  const all = await fetchProducts();
  const found = all.find((p) => p.product_id.toUpperCase() === productId.trim().toUpperCase());
  if (!found) throw new Error(`Product "${productId}" not found.`);
  return updateProduct(productId, { published: !found.published });
}

export async function deleteProduct(productId: string): Promise<void> {
  const all = await fetchProducts();
  const target = all.find((p) => p.product_id.toUpperCase() === productId.trim().toUpperCase());
  if (!target) return;

  await Promise.all([
    deleteBlob(target.model_glb),
    deleteBlob(target.model_usdz),
    deleteBlob(target.thumbnail),
  ]);

  const remaining = all.filter(
    (p) => p.product_id.toUpperCase() !== productId.trim().toUpperCase()
  );
  writeLocalCatalog(remaining);
}

export async function resetDemoCatalog(): Promise<Product[]> {
  const current = await fetchProducts();
  for (const p of current) {
    await Promise.all([
      deleteBlob(p.model_glb),
      deleteBlob(p.model_usdz),
      deleteBlob(p.thumbnail),
    ]);
  }
  localStorage.removeItem(CATALOG_STORAGE_KEY);
  const seed = await fetchSeedProducts();
  writeLocalCatalog(seed);
  return seed;
}

export function getAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
