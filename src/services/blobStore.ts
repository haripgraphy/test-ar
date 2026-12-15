// IndexedDB-backed binary asset store so uploaded GLB/glTF/USDZ files
// and large thumbnails persist across page refreshes without hitting
// localStorage's ~5MB limit.

const DB_NAME = 'product_space_assets_v1';
const STORE_NAME = 'files';
const IDB_PREFIX = 'idb://';

const objectUrlCache = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isIdbReference(uri?: string): boolean {
  return Boolean(uri && uri.startsWith(IDB_PREFIX));
}

export async function saveBlob(key: string, file: Blob): Promise<string> {
  const db = await openDb();
  const idbUri = `${IDB_PREFIX}${key}`;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  // Refresh cached ObjectURL if present
  const existingUrl = objectUrlCache.get(idbUri);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    objectUrlCache.delete(idbUri);
  }
  return idbUri;
}

export async function getBlob(uri: string): Promise<Blob | null> {
  if (!isIdbReference(uri)) return null;
  const key = uri.slice(IDB_PREFIX.length);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBlob(uri?: string): Promise<void> {
  if (!uri || !isIdbReference(uri)) return;
  const key = uri.slice(IDB_PREFIX.length);
  const existingUrl = objectUrlCache.get(uri);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    objectUrlCache.delete(uri);
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function resolveAssetUrl(uri?: string): Promise<string> {
  if (!uri) return '';
  if (!isIdbReference(uri)) return uri;
  const cached = objectUrlCache.get(uri);
  if (cached) return cached;
  const blob = await getBlob(uri);
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(uri, url);
  return url;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
