# PRODUCT SPACE

Interactive 3D Product Viewer & Web-Based Augmented Reality (WebAR) presentation platform built for custom product design and manufacturing teams.

## Core Workflow

**Upload → Preview → Scale Calibration → Publish → Share (URL / QR) → Explore in 3D → View in AR (1:1 Physical Size)**

## Experiences

### 1. Client Presentation & AR Experience (`/#/` & `/#/product/:productId`)
- Zero admin controls or upload UI exposed to clients.
- Interactive 3D studio powered by Google `@google/model-viewer` (drag rotate, pinch/scroll zoom, Front/Side/Back/Free presets, Auto-Rotate, Fullscreen, and live 3D bounding-box Dimension Hotspots).
- Real-world 1:1 AR placement via **Apple AR Quick Look** (iOS Safari), **Google Scene Viewer**, and **WebXR** (`ar-scale="fixed"`), with honest device compatibility guidance and mobile QR handoff when opened on desktop.

### 2. Secret Admin Portal (`/#/studio-admin`)
- Not linked anywhere in the client interface.
- Protected by an Admin Access Passcode (initial setup passcode: `PS-ADMIN-2026` — change it in **Settings**).
- Upload `.glb` / `.gltf` models and optional `.usdz` packages, auto-preview in 3D, calibrate scale against physical dimensions (`mm`, `cm`, `m` stored internally in `metres`), capture 3D thumbnails, edit/unpublish/delete products, generate branded QR codes, and optionally publish uploaded 3D assets directly to your GitHub repository via **Settings → GitHub Repository Sync**.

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
3. The included `.github/workflows/deploy.yml` workflow builds `dist/` and deploys it automatically.
4. To publish newly uploaded 3D models from the live website's Secret Admin Portal so client smartphones can load them remotely, open `/#/studio-admin/settings` and connect your repository + Fine-Grained Personal Access Token (`Contents: Read & Write`), or connect a backend API in `src/services/productApi.ts`.

## Backend Integration Notes

`src/services/productApi.ts` and `src/services/blobStore.ts` isolate all persistence (`localStorage` + `IndexedDB` + `./data/products.json` seed + optional GitHub Contents API sync in `src/services/githubSync.ts`) so a dedicated REST/S3 backend can replace local storage without modifying UI components.
