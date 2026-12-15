import type { Product } from '../types/product';
import { blobToBase64, getBlob, isIdbReference } from './blobStore';

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
}

const TOKEN_STORAGE_KEY = 'product_space_gh_token_session';

export function getSessionGithubToken(): string {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setSessionGithubToken(token: string): void {
  if (!token.trim()) {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  }
}

async function getExistingFileSha(
  config: GitHubSyncConfig,
  repoPath: string
): Promise<string | undefined> {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${repoPath}?ref=${encodeURIComponent(config.branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/vnd.github+json',
    },
  });
  if (!res.ok) return undefined;
  const json = (await res.json()) as { sha?: string };
  return json.sha;
}

async function putRepoFile(
  config: GitHubSyncConfig,
  repoPath: string,
  base64Content: string,
  message: string
): Promise<void> {
  const sha = await getExistingFileSha(config, repoPath);
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${repoPath}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      content: base64Content,
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub API error (${res.status}) for ${repoPath}: ${errText}`);
  }
}

function sanitizeFilename(name: string, fallback: string): string {
  const clean = name.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
  return clean || fallback;
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Commits any locally-uploaded IndexedDB assets (GLB/USDZ/thumbnail) into `public/`
 * and updates `public/data/products.json` in the configured GitHub repository,
 * enabling static GitHub Pages deployments to serve new admin uploads to clients.
 */
export async function syncCatalogToGitHub(
  products: Product[],
  config: GitHubSyncConfig,
  onProgress?: (msg: string) => void
): Promise<Product[]> {
  const updatedProducts: Product[] = [];

  for (const product of products) {
    const next = { ...product };

    if (isIdbReference(next.model_glb)) {
      const blob = await getBlob(next.model_glb);
      if (blob) {
        const ext = next.model_file_name?.endsWith('.gltf') ? '.gltf' : '.glb';
        const fileName = sanitizeFilename(
          next.model_file_name || `${next.product_id.toLowerCase()}${ext}`,
          `${next.product_id.toLowerCase()}${ext}`
        );
        const repoPath = `public/models/${next.product_id.toLowerCase()}-${fileName}`;
        onProgress?.(`Uploading 3D model for ${next.product_id} to GitHub...`);
        const b64 = await blobToBase64(blob);
        await putRepoFile(config, repoPath, b64, `chore(assets): publish 3D model for ${next.product_id}`);
        next.model_glb = `./models/${next.product_id.toLowerCase()}-${fileName}`;
      }
    }

    if (next.model_usdz && isIdbReference(next.model_usdz)) {
      const blob = await getBlob(next.model_usdz);
      if (blob) {
        const fileName = sanitizeFilename(
          next.usdz_file_name || `${next.product_id.toLowerCase()}.usdz`,
          `${next.product_id.toLowerCase()}.usdz`
        );
        const repoPath = `public/models/${next.product_id.toLowerCase()}-${fileName}`;
        onProgress?.(`Uploading USDZ AR model for ${next.product_id} to GitHub...`);
        const b64 = await blobToBase64(blob);
        await putRepoFile(config, repoPath, b64, `chore(assets): publish USDZ for ${next.product_id}`);
        next.model_usdz = `./models/${next.product_id.toLowerCase()}-${fileName}`;
      }
    }

    if (next.thumbnail && (isIdbReference(next.thumbnail) || next.thumbnail.startsWith('data:'))) {
      let b64 = '';
      let ext = 'png';
      if (isIdbReference(next.thumbnail)) {
        const blob = await getBlob(next.thumbnail);
        if (blob) {
          if (blob.type.includes('jpeg')) ext = 'jpg';
          else if (blob.type.includes('svg')) ext = 'svg';
          else if (blob.type.includes('webp')) ext = 'webp';
          b64 = await blobToBase64(blob);
        }
      } else if (next.thumbnail.startsWith('data:')) {
        const match = next.thumbnail.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          if (match[1].includes('jpeg')) ext = 'jpg';
          else if (match[1].includes('svg')) ext = 'svg';
          else if (match[1].includes('webp')) ext = 'webp';
          b64 = match[2];
        }
      }

      if (b64) {
        const repoPath = `public/thumbnails/${next.product_id.toLowerCase()}.${ext}`;
        onProgress?.(`Uploading thumbnail for ${next.product_id} to GitHub...`);
        await putRepoFile(config, repoPath, b64, `chore(assets): publish thumbnail for ${next.product_id}`);
        next.thumbnail = `./thumbnails/${next.product_id.toLowerCase()}.${ext}`;
      }
    }

    updatedProducts.push(next);
  }

  onProgress?.('Updating public/data/products.json...');
  await putRepoFile(
    config,
    'public/data/products.json',
    utf8ToBase64(JSON.stringify(updatedProducts, null, 2)),
    'chore(catalog): sync published products from PRODUCT SPACE admin'
  );

  return updatedProducts;
}
