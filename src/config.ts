// Where the catalog and uploaded 3D files are stored permanently.
// Admin uploads are committed to this repository; GitHub Pages then redeploys the site.
// To move the site to a company account, change these (or set the VITE_GITHUB_* env vars at build time).
export const REPO = {
  owner: import.meta.env.VITE_GITHUB_OWNER || 'haripgraphy',
  repo: import.meta.env.VITE_GITHUB_REPO || 'test-ar',
  branch: import.meta.env.VITE_GITHUB_BRANCH || 'main',
};

export const REPO_LABEL = `${REPO.owner}/${REPO.repo}`;

// Repository paths (inside the repo) and the matching public URLs (on the site).
export const CATALOG_PATH = 'public/data/products.json';
export const ADMIN_FILE_PATH = 'public/data/admin.json';

// GitHub rejects files over 100 MB; it warns above 50 MB.
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
