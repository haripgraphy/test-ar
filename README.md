# PRODUCT SPACE

Interactive 3D Product Viewer & Web-Based Augmented Reality (WebAR) presentation platform built for custom product design and manufacturing teams.

## Core Workflow

**Upload → Preview → Scale Calibration → Publish → Share (URL / QR) → Explore in 3D → View in AR (1:1 Physical Size)**

## Experiences

### 1. Client Presentation & AR Experience (`/#/` & `/#/product/:productId`)
- Zero admin controls or upload UI exposed to clients.
- Interactive 3D studio powered by Google `@google/model-viewer` (drag rotate, pinch/scroll zoom, Front/Side/Back/Free presets, Auto-Rotate, Fullscreen, and live 3D bounding-box Dimension Hotspots).
- Real-world 1:1 AR placement via **Apple AR Quick Look** (iOS Safari), **Google Scene Viewer**, and **WebXR** (`ar-scale="fixed"`), with honest device compatibility guidance and mobile QR handoff when opened on desktop.

### 2. Admin Portal (`/#/studio-admin`)
- Not linked anywhere in the client interface.
- Upload `.glb` / `.gltf` models and optional `.usdz` packages, auto-preview in 3D, calibrate scale against physical dimensions (`mm`, `cm`, `m` stored internally in `metres`), capture 3D thumbnails, edit/unpublish/delete products, and generate branded QR codes.
- **Uploads are permanent.** Every save is committed straight to this repository (`public/models/`, `public/thumbnails/`, `public/data/products.json`). Files stay until an admin deletes or replaces them, and GitHub keeps the full history. The public site updates about 1–2 minutes after each change; the admin portal shows the deploy status.

## Admin Access

Admins need two things:

1. **The shared admin passkey.** It is stored only as a salted PBKDF2 hash in `public/data/admin.json`. The first admin to sign in creates it; change it in **Settings**.
2. **A GitHub fine-grained token**, needed once per device. This is the real protection: a static site has no server, so only someone with a token that can write to this repository can change the catalog.
   - Create it at <https://github.com/settings/personal-access-tokens/new>.
   - **Repository access:** *Only select repositories* → this repository.
   - **Permissions:** *Contents: Read and write*; *Actions: Read-only* (optional, shows deploy status).
   - Tick **Remember this device** to store the token encrypted with the passkey, so next time only the passkey is needed. Use **Settings → Forget This Device** on shared computers.

Revoke a token on GitHub to remove that admin's access immediately.

The repository the portal writes to is set in `src/config.ts` (or with the `VITE_GITHUB_OWNER`, `VITE_GITHUB_REPO` and `VITE_GITHUB_BRANCH` build variables).

**Note:** in a public repository the catalog, drafts and 3D files are publicly readable on GitHub.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Deploying to GitHub Pages

1. Push this repository to GitHub (`main` or `master` branch).
2. In your GitHub repository settings, go to **Settings → Pages → Source** and select **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow builds `dist/` and deploys it automatically, including after every admin upload.
4. GitHub limits: 100 MB per file (keep models under 50 MB where possible), and about 1 GB for the whole repository. Replaced files stay in Git history.

## Backend Integration Notes

All persistence is isolated in `src/services/`:

- `productApi.ts`: catalog reads (live site for visitors, GitHub API for admins) and writes.
- `githubRepo.ts`: commits files and the catalog to GitHub as one atomic commit via the Git Data API, retrying on top of concurrent changes.
- `adminAuth.ts`: shared passkey and per-device encrypted token.
- `blobStore.ts`: holds files picked in the upload form until they are saved.

Swap `githubRepo.ts` for a REST/S3 backend to move off GitHub without changing UI components.
