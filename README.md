<div align="center">

<img src="app-icon.svg" width="96" alt="FileScanner logo" />

# FileScanner

**See what's taking up space on your disks — at a glance.**

A fast, cross-platform disk space analyzer for Linux, macOS and Windows,
built with [Tauri 2](https://v2.tauri.app/) (Rust) and React.

[![CI](https://github.com/vivekagate/filescanner/actions/workflows/ci.yml/badge.svg)](https://github.com/vivekagate/filescanner/actions/workflows/ci.yml)
[![Release](https://github.com/vivekagate/filescanner/actions/workflows/release.yml/badge.svg)](https://github.com/vivekagate/filescanner/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

<img src="docs/media/demo.gif" width="860" alt="FileScanner demo: scanning a drive, browsing the folder tree, zooming the treemap, highlighting a file type and switching to dark mode" />

</div>

> **Status:** the user interface is complete and runs on built-in **demo data**
> (look for the *Demo data* badge in the status bar). The Rust scanning engine
> is next — see [Connecting the Rust backend](#connecting-the-rust-backend).

---

## Contents

- [Features](#features)
- [Using FileScanner](#using-filescanner)
- [Keyboard and mouse shortcuts](#keyboard-and-mouse-shortcuts)
- [Getting started](#getting-started)
- [Architecture](#architecture)
- [Connecting the Rust backend](#connecting-the-rust-backend)
- [Project structure](#project-structure)
- [Building and releasing](#building-and-releasing)
- [Tech stack](#tech-stack)
- [License](#license)

## Features

- **Drive overview** — every mounted drive with its file system and a usage bar,
  one click to scan. Or pick any folder.
- **Live scan progress** — files, folders and bytes counted as they're found,
  with the current path and a Stop button.
- **Folder tree** — expandable, sortable, virtualized tree showing size, size on
  disk, file and folder counts, last modified and a *% of parent* bar.
- **Search** — find any file or folder by name across the whole scan.
- **Largest files** — the 500 biggest files, each with its location.
- **File types** — space used per extension, with consistent colours that double
  as the treemap legend. Click a type to highlight it in the treemap.
- **Interactive treemap** — every file drawn to scale and coloured by type.
  Hover for details, click to locate, double-click to zoom into a folder,
  breadcrumbs to zoom back out.
- **Context menu** — open, show in file manager, copy path, zoom treemap here,
  reveal in folder tree.
- **Linked views** — selecting an item in any view selects it everywhere.
- **Resizable layout** and **light / dark / system** themes.

## Using FileScanner

### 1. Choose what to scan

The home screen lists your drives. Click one to scan it, or use
**Scan a folder…** to pick a specific directory. You can also pick a location
from the drop-down in the toolbar and press **Scan**.

### 2. Watch the scan

A progress card shows how many files and folders have been found, the total
size so far and the path being read. Press **Stop** at any time.

### 3. Explore the results

| Area | What it shows |
| --- | --- |
| **Summary strip** | Drive name and file system, a disk-usage bar (scanned vs. other vs. free), total scanned size, file and folder counts and scan time. |
| **Folders tab** | The full folder tree, largest first. Click column headers to sort. Type in the search box to switch to a flat list of matches. |
| **Largest files tab** | The biggest files on the drive, with their parent folder. Click one to locate it in the tree and treemap. |
| **File types** | Each extension's colour, description, share of space, total size and file count. Click a row to highlight it in the treemap; click again (or ✕) to clear. |
| **Treemap** | Every file as a tile sized by its bytes and coloured by type. Folders are outlined and labelled when there's room. |
| **Status bar** | Scan status and the full path and size of the current selection. |

Use the **Home** button in the toolbar to go back to the drive list, or
**Rescan** to refresh the current location.

## Keyboard and mouse shortcuts

**Folder tree** (click the tree first to focus it)

| Key | Action |
| --- | --- |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Previous / next item |
| <kbd>→</kbd> | Expand folder, or move to its first child |
| <kbd>←</kbd> | Collapse folder, or move to its parent |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd> | Move 15 items |
| <kbd>Home</kbd> / <kbd>End</kbd> | First / last item |
| <kbd>Enter</kbd> | Zoom the treemap into the selected folder |
| Double-click | Expand or collapse a folder |
| Right-click | Context menu |

**Search box:** <kbd>Esc</kbd> clears the search.

**Treemap**

| Action | Result |
| --- | --- |
| Hover | Tooltip with name, path, size and share of the current view |
| Click | Select the file and reveal it in the folder tree |
| Double-click | Zoom one level into the folder under the cursor |
| Right-click | Context menu |
| Breadcrumbs / ↑ / ⌂ | Zoom out to any parent, one level, or the scan root |

## Getting started

### Prerequisites

- [Rust](https://rustup.rs/) (stable) and [Node.js](https://nodejs.org/) 20+
- Tauri's platform dependencies — see <https://v2.tauri.app/start/prerequisites/>.
  On Debian/Ubuntu:

  ```sh
  sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
  ```

### Run in development

```sh
npm install
npm run tauri dev
```

This starts the Vite dev server on `localhost:1420` and opens the desktop app
with hot reload. To work on the UI alone in a browser, run `npm run dev` and
open <http://localhost:1420>.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run tauri dev` | Desktop app with hot reload |
| `npm run dev` | Frontend only, in the browser |
| `npm run build` | Type-check and build the frontend into `dist/` |
| `npm run tauri build` | Build installers into `src-tauri/target/release/bundle/` |
| `npx tauri icon app-icon.svg` | Regenerate all app icons from the master logo |

## Architecture

```mermaid
flowchart LR
  subgraph UI["React UI (src/)"]
    C["Components<br/>tree · file types · treemap"] --> S["useScanStore<br/>(zustand)"]
  end
  S --> SVC["scanService<br/>(ScanService interface)"]
  SVC -->|today| MOCK["MockScanService<br/>demo data"]
  SVC -.->|next| TAURI["TauriScanService<br/>invoke + Channel"]
  TAURI -.-> RUST["Rust backend<br/>(src-tauri/)"]
```

- **Components** never fetch data themselves; they read from and act through
  the store.
- **The store** (`src/store/useScanStore.ts`) holds scan status and progress,
  the result tree with an id→node index, the extension colour map, and UI state
  shared across views (expanded folders, selection, treemap zoom, highlighted
  type).
- **The service** (`src/services/scanService.ts`) is the single data boundary.
  `MockScanService` generates a realistic, deterministic file tree for four
  sample drives and simulates a streaming scan with progress and cancellation.
- **Data contracts** (`src/types/scan.ts`) are plain JSON shapes (`Volume`,
  `ScanNode`, `ScanResult`, `ScanProgress`, …) that the Rust side will
  serialize with `serde`.

## Connecting the Rust backend

The UI depends only on the `ScanService` interface:

```ts
interface ScanService {
  listVolumes(): Promise<Volume[]>;
  pickFolder(): Promise<string | null>;
  scan(path: string, options?: { onProgress?; signal? }): Promise<ScanResult>;
  revealInFileManager(path: string): Promise<void>;
  openPath(path: string): Promise<void>;
}
```

To switch from demo data to real scans:

1. Add Tauri commands in `src-tauri/src/lib.rs` (`list_volumes`, `scan`,
   `cancel_scan`, …) that return structs matching `src/types/scan.ts`
   (`#[serde(rename_all = "camelCase")]`).
2. Stream progress to the UI with a `tauri::ipc::Channel<ScanProgress>`.
3. Implement `TauriScanService` in `src/services/scanService.ts` (a sketch is at
   the bottom of that file) and change the exported `scanService` to use it.
4. Remove the *Demo data* badge from `src/components/StatusBar.tsx`.

No component changes are needed.

## Project structure

```
app-icon.svg                Master logo (source for all platform icons)
src/                        React frontend
  App.tsx                   Shell: header, summary, main view, status bar
  theme.ts                  Mantine theme (colours, radius, defaults)
  services/scanService.ts   Data boundary: ScanService + demo data
  store/useScanStore.ts     App state
  types/scan.ts             Data contracts shared with Rust
  utils/                    Formatting and file-type helpers
  components/               HomeView, ScanningView, ExplorerPanel,
                            FileTypesPanel, TreemapPanel, DataGrid, …
src-tauri/                  Rust backend
  src/lib.rs                Tauri commands and app setup
  tauri.conf.json           App, window and installer configuration
  capabilities/             Permissions granted to the frontend
  icons/                    Generated platform icons
.github/workflows/          CI and release pipelines
docs/
  SIGNING.md                Code-signing setup
  media/demo.gif            The demo above
```

## Building and releasing

`npm run tauri build` produces installers for the current platform.

GitHub Actions does the rest:

- **CI** (`.github/workflows/ci.yml`) — on every push to `main` and every pull
  request: builds the frontend and runs `cargo fmt`, `clippy` and tests on
  Linux, macOS and Windows.
- **Release** (`.github/workflows/release.yml`) — on a `v*` tag: builds
  installers for macOS (Apple Silicon and Intel), Linux (x64 and arm64: `.deb`,
  `.rpm`, `.AppImage`) and Windows (x64: `.msi`, `.exe`), signs them when the
  signing secrets are set, and attaches them to a draft GitHub Release.

To cut a release, bump the version in `package.json`,
`src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`, then:

```sh
git tag v0.2.0
git push origin v0.2.0
```

Signing is optional per platform — see [docs/SIGNING.md](docs/SIGNING.md) for
the required secrets.

## Tech stack

| Layer | Libraries |
| --- | --- |
| Desktop shell | [Tauri 2](https://v2.tauri.app/), Rust |
| UI | [React 19](https://react.dev/), TypeScript, [Vite](https://vite.dev/) |
| Components & theming | [Mantine](https://mantine.dev/), [Tabler Icons](https://tabler.io/icons), Inter |
| Tables | [TanStack Virtual](https://tanstack.com/virtual) (virtualized rows) |
| Treemap | [d3-hierarchy](https://d3js.org/d3-hierarchy) layout, Canvas 2D rendering |
| Layout | [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels) |
| State | [zustand](https://zustand.docs.pmnd.rs/) |

## License

Released under the [MIT License](LICENSE).
