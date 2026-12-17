// Catalog = public/data/products.json in the GitHub repo (served by GitHub Pages).
// * Visitors always load the live file from the site; nothing is cached in their browser.
// * Signed-in admins read the latest commit straight from GitHub, and every change
//   (upload, edit, publish, delete) is committed immediately, together with its files.
// * A file is removed from the repo only when an admin deletes or replaces it.
import type { AppSettings, Product, ProductInput } from '../types/product';
import { CATALOG_PATH } from '../config';
import { deleteBlob, getBlob, isIdbReference } from './blobStore';
import { commitToRepo, readRepoText } from './githubRepo';
import { getAdminToken } from './adminAuth';

const SETTINGS_STORAGE_KEY = 'product_space_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  defaultUnit: 'cm',
  companyName: 'PRODUCT SPACE',
};

// The first version cached the whole catalog in each browser, which hid new
// products from returning visitors. Drop that cache.
localStorage.removeItem('product_space_catalog_v1');

export type ProgressCallback = (message: string) => void;

function parseCatalog(text: string | null): Product[] {
  if (!text) return [];
  try {
    const data = JSON.parse(text) as Product[];
    return Array.isArray(data) ? data : [];
  } catch {
    throw new Error('products.json in the repository is not valid JSON. Fix it on GitHub before saving.');
  }
}

const stringifyCatalog = (products: Product[]) => `${JSON.stringify(products, null, 2)}\n`;

async function fetchSiteCatalog(): Promise<Product[]> {
  try {
    const res = await fetch(`./data/products.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseCatalog(await res.text());
  } catch (err) {
    console.warn('Could not load ./data/products.json:', err);
    return [];
  }
}

export async function fetchProducts(): Promise<Product[]> {
  const token = getAdminToken();
  if (token) {
    try {
      return parseCatalog(await readRepoText(token, CATALOG_PATH));
    } catch (err) {
      console.warn('Could not read the catalog from GitHub, using the live site copy:', err);
    }
  }
  return fetchSiteCatalog();
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  return (await fetchProducts()).filter((p) => p.published);
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const normalized = productId.trim().toUpperCase();
  const match = (await fetchProducts()).find((p) => p.product_id.toUpperCase() === normalized) ?? null;
  // Drafts are only visible to signed-in admins.
  if (match && !match.published && !getAdminToken()) return null;
  return match;
}

// ---------- Writing ----------

function requireToken(): string {
  const token = getAdminToken();
  if (!token) throw new Error('Your admin session has ended. Unlock the admin portal again.');
  return token;
}

const fileSlug = (id: string) => id.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

function extensionFor(blob: Blob, fileName: string | undefined, fallback: string): string {
  const fromName = fileName?.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase();
  if (fromName) return fromName;
  if (blob.type.includes('jpeg')) return '.jpg';
  if (blob.type.includes('webp')) return '.webp';
  if (blob.type.includes('svg')) return '.svg';
  if (blob.type.includes('png')) return '.png';
  return fallback;
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/** Repo path behind a site URL like ./models/x.glb, or null for anything not managed by the admin. */
function repoPathFor(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/^\.?\/?((models|thumbnails)\/[^?#]+)$/);
  return match ? `public/${match[1]}` : null;
}

type AssetField = 'model_glb' | 'model_usdz' | 'thumbnail';
const ASSET_FIELDS: AssetField[] = ['model_glb', 'model_usdz', 'thumbnail'];

/**
 * Turns locally selected files (still in this browser) into repo files with
 * unique names, so browsers and the CDN never serve an old copy.
 */
async function stageAssets(
  productId: string,
  fields: Partial<ProductInput>
): Promise<{ updates: Partial<ProductInput>; files: { path: string; content: Blob }[]; staged: string[] }> {
  const updates: Partial<ProductInput> = { ...fields };
  const files: { path: string; content: Blob }[] = [];
  const staged: string[] = [];
  const stamp = Date.now().toString(36);

  for (const field of ASSET_FIELDS) {
    const value = fields[field];
    if (!value) continue;

    let blob: Blob | null = null;
    if (isIdbReference(value)) {
      blob = await getBlob(value);
      if (!blob) throw new Error('A selected file is no longer available in this browser. Please select it again.');
      staged.push(value);
    } else if (value.startsWith('data:')) {
      blob = await dataUrlToBlob(value);
    }
    if (!blob) continue;

    const folder = field === 'thumbnail' ? 'thumbnails' : 'models';
    const name =
      field === 'model_glb' ? fields.model_file_name : field === 'model_usdz' ? fields.usdz_file_name : undefined;
    const fallback = field === 'model_glb' ? '.glb' : field === 'model_usdz' ? '.usdz' : '.png';
    const fileName = `${fileSlug(productId)}-${stamp}${extensionFor(blob, name, fallback)}`;
    files.push({ path: `public/${folder}/${fileName}`, content: blob });
    updates[field] = `./${folder}/${fileName}`;
  }
  return { updates, files, staged };
}

/** Repo files the old product used that nothing uses any more. */
function filesToRemove(prev: Product, next: Product | null, catalog: Product[]): string[] {
  const stillUsed = new Set<string>();
  for (const p of catalog) {
    if (p.product_id === prev.product_id) continue;
    for (const f of ASSET_FIELDS) {
      const path = repoPathFor(p[f]);
      if (path) stillUsed.add(path);
    }
  }
  if (next) {
    for (const f of ASSET_FIELDS) {
      const path = repoPathFor(next[f]);
      if (path) stillUsed.add(path);
    }
  }
  const remove: string[] = [];
  for (const f of ASSET_FIELDS) {
    const path = repoPathFor(prev[f]);
    if (path && !stillUsed.has(path)) remove.push(path);
  }
  return remove;
}

async function changeCatalog<T>(
  message: string,
  files: { path: string; content: Blob }[],
  change: (catalog: Product[]) => { catalog: Product[]; deletes?: string[]; result: T },
  onProgress?: ProgressCallback
): Promise<T> {
  const token = requireToken();
  let result!: T;
  await commitToRepo(token, {
    message,
    files,
    onProgress,
    prepare: async ({ read }) => {
      const out = change(parseCatalog(await read(CATALOG_PATH)));
      result = out.result;
      return { files: [{ path: CATALOG_PATH, content: stringifyCatalog(out.catalog) }], deletes: out.deletes };
    },
  });
  return result;
}

const sameId = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

async function clearStaged(uris: string[]) {
  await Promise.all(uris.map((u) => deleteBlob(u).catch(() => undefined)));
}

export async function createProduct(input: ProductInput, onProgress?: ProgressCallback): Promise<Product> {
  const id = input.product_id.trim().toUpperCase();
  const { updates, files, staged } = await stageAssets(id, input);
  const created = await changeCatalog(
    `catalog: add ${id}`,
    files,
    (catalog) => {
      if (catalog.some((p) => sameId(p.product_id, id))) {
        throw new Error(`Product ID "${id}" already exists.`);
      }
      const product: Product = {
        ...(updates as ProductInput),
        product_id: id,
        updated_at: new Date().toISOString(),
      };
      return { catalog: [product, ...catalog], result: product };
    },
    onProgress
  );
  await clearStaged(staged);
  return created;
}

export async function updateProduct(
  existingId: string,
  changes: Partial<ProductInput>,
  onProgress?: ProgressCallback
): Promise<Product> {
  const { updates, files, staged } = await stageAssets(existingId, changes);
  const updated = await changeCatalog(
    `catalog: update ${existingId.toUpperCase()}`,
    files,
    (catalog) => {
      const idx = catalog.findIndex((p) => sameId(p.product_id, existingId));
      if (idx === -1) throw new Error(`Product "${existingId}" no longer exists. Another admin may have deleted it.`);
      const prev = catalog[idx];
      const next: Product = {
        ...prev,
        ...updates,
        product_id: prev.product_id,
        updated_at: new Date().toISOString(),
      };
      const nextCatalog = [...catalog];
      nextCatalog[idx] = next;
      return { catalog: nextCatalog, deletes: filesToRemove(prev, next, catalog), result: next };
    },
    onProgress
  );
  await clearStaged(staged);
  return updated;
}

export async function togglePublishProduct(productId: string): Promise<Product> {
  return changeCatalog(`catalog: change visibility of ${productId.toUpperCase()}`, [], (catalog) => {
    const idx = catalog.findIndex((p) => sameId(p.product_id, productId));
    if (idx === -1) throw new Error(`Product "${productId}" no longer exists.`);
    const next: Product = { ...catalog[idx], published: !catalog[idx].published, updated_at: new Date().toISOString() };
    const nextCatalog = [...catalog];
    nextCatalog[idx] = next;
    return { catalog: nextCatalog, result: next };
  });
}

export async function deleteProduct(productId: string): Promise<void> {
  await changeCatalog(`catalog: delete ${productId.toUpperCase()}`, [], (catalog) => {
    const prev = catalog.find((p) => sameId(p.product_id, productId));
    if (!prev) return { catalog, result: undefined };
    return {
      catalog: catalog.filter((p) => p !== prev),
      deletes: filesToRemove(prev, null, catalog),
      result: undefined,
    };
  });
}

// ---------- Local preferences (this browser only) ----------

export function getAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      defaultUnit: parsed.defaultUnit || DEFAULT_SETTINGS.defaultUnit,
      companyName: parsed.companyName || DEFAULT_SETTINGS.companyName,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
