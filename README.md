# FileScanner

Cross-platform desktop app built with [Tauri 2](https://v2.tauri.app/) (Rust)
and a React + TypeScript + Vite frontend.

## Layout

```
src/                 React frontend (Vite + Mantine)
  services/scanService.ts  Data boundary: ScanService interface + mock data
  store/useScanStore.ts    App state (zustand): scan status, selection, zoom
  types/scan.ts            Data contracts shared with the Rust backend
  components/              Header, folder tree, file types, treemap, …
src-tauri/           Rust backend
  src/lib.rs         Tauri commands & app setup — add backend features here
  tauri.conf.json    App/window/bundle config
  capabilities/      Permissions granted to the frontend
.github/workflows/   CI (lint/build) and Release (signed installers)
docs/SIGNING.md      Code-signing secrets for macOS, Windows, Linux
```

## Prerequisites

- Rust (stable) and Node.js 20+
- Platform deps: <https://v2.tauri.app/start/prerequisites/>
  (Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`)

## Develop

```sh
npm install
npm run tauri dev      # run with hot reload
npm run tauri build    # produce installers in src-tauri/target/release/bundle
```

## Release

Push a `v*` tag to build signed installers for all platforms into a draft
GitHub Release. See [docs/SIGNING.md](docs/SIGNING.md).
