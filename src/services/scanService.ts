/**
 * Scan service — the single boundary between the UI and the data source.
 *
 * Components and the store only talk to `scanService`. Today it is backed by
 * `MockScanService`, which generates deterministic dummy data. When the Rust
 * backend is ready, implement `ScanService` with Tauri `invoke`/events (see
 * `TauriScanService` sketch at the bottom) and switch the export.
 */
import type {
  FileTypeStat,
  ScanNode,
  ScanOptions,
  ScanProgress,
  ScanResult,
  Volume,
} from "../types/scan";
import { describeExtension } from "../utils/fileTypes";

export interface ScanService {
  /** Mounted volumes / drives available to scan. */
  listVolumes(): Promise<Volume[]>;
  /** Opens a native folder picker. Resolves null when cancelled. */
  pickFolder(): Promise<string | null>;
  /** Scans `path` recursively. Rejects with an AbortError when cancelled. */
  scan(path: string, options?: ScanOptions): Promise<ScanResult>;
  /** Reveals a path in the OS file manager. */
  revealInFileManager(path: string): Promise<void>;
  /** Opens a file or folder with the default application. */
  openPath(path: string): Promise<void>;
}

/* ------------------------------------------------------------------------ */
/* Dummy data                                                               */
/* ------------------------------------------------------------------------ */

const GB = 1024 ** 3;
const DAY = 86_400_000;
const NOW = Date.now();
const CLUSTER = 4096;

/** Mounted volumes the mock pretends to see. */
const MOCK_VOLUMES: Omit<Volume, "freeBytes">[] = [
  { id: "sys", label: "System", mountPoint: "/", fsType: "ext4", kind: "system", totalBytes: 512 * GB },
  { id: "data", label: "Data", mountPoint: "/mnt/data", fsType: "ext4", kind: "internal", totalBytes: 2048 * GB },
  { id: "usb", label: "Backup Drive", mountPoint: "/media/user/BACKUP", fsType: "exfat", kind: "external", totalBytes: 256 * GB },
  { id: "nas", label: "Team Share", mountPoint: "/mnt/nas", fsType: "nfs4", kind: "network", totalBytes: 4096 * GB },
];

/** Non-system space already used on each volume (in addition to scanned data). */
const MOCK_OTHER_USED: Record<string, number> = { sys: 18 * GB, data: 40 * GB, usb: 2 * GB, nas: 900 * GB };

/** Folder picked by the mock "Browse…" dialog. */
const MOCK_PICKED_FOLDER = "/home/user/Projects";

interface Profile {
  /** Weighted extensions. */
  exts: [string, number][];
  /** ln(bytes) mean and spread for the size log-normal distribution. */
  mu: number;
  sigma: number;
  files: [number, number];
  subdirs: [number, number];
  /** Pool of sub-folder names, chosen from in order of preference. */
  dirNames: string[];
  /** Profile used for sub-folders (defaults to self). */
  child?: string;
}

const PROFILES: Record<string, Profile> = {
  code: {
    exts: [["ts", 8], ["tsx", 6], ["js", 6], ["json", 3], ["rs", 5], ["md", 2], ["map", 3], ["css", 2], ["svg", 1], ["lock", 0.4]],
    mu: 8.6, sigma: 1.4, files: [4, 22], subdirs: [1, 5],
    dirNames: ["src", "lib", "components", "utils", "tests", "assets", "docs", "scripts", "core", "api", "hooks", "styles"],
  },
  nodeModules: {
    exts: [["js", 12], ["json", 3], ["map", 5], ["ts", 4], ["md", 2], ["wasm", 0.2], ["node", 0.1]],
    mu: 8.8, sigma: 1.5, files: [6, 25], subdirs: [2, 6],
    dirNames: ["react", "lodash", "typescript", "vite", "esbuild", "@babel", "rollup", "postcss", "dist", "cjs", "esm", "lib", "types"],
  },
  rustTarget: {
    exts: [["rlib", 5], ["o", 6], ["d", 3], ["so", 1], ["bin", 1], ["", 2]],
    mu: 13.2, sigma: 1.8, files: [6, 30], subdirs: [1, 4],
    dirNames: ["debug", "release", "deps", "build", "incremental", ".fingerprint", "examples"],
  },
  photos: {
    exts: [["jpg", 10], ["heic", 4], ["png", 2], ["cr2", 2], ["psd", 0.3]],
    mu: 15.0, sigma: 0.7, files: [12, 60], subdirs: [0, 3],
    dirNames: ["2021", "2022", "2023", "2024", "2025", "Holidays", "Family", "Screenshots", "Edits", "Exports"],
  },
  video: {
    exts: [["mp4", 6], ["mkv", 3], ["mov", 3], ["webm", 1]],
    mu: 20.4, sigma: 1.2, files: [2, 10], subdirs: [0, 2],
    dirNames: ["Recordings", "Movies", "Clips", "Projects", "Raw Footage", "Exports"],
  },
  music: {
    exts: [["mp3", 8], ["flac", 4], ["m4a", 2], ["jpg", 0.5]],
    mu: 16.2, sigma: 0.6, files: [6, 18], subdirs: [0, 4],
    dirNames: ["Albums", "Singles", "Live", "Podcasts", "Playlists", "Soundtracks"],
  },
  docs: {
    exts: [["pdf", 6], ["docx", 4], ["xlsx", 3], ["pptx", 2], ["txt", 2], ["md", 2], ["odt", 1], ["csv", 1]],
    mu: 12.4, sigma: 1.6, files: [5, 30], subdirs: [0, 4],
    dirNames: ["Work", "Personal", "Invoices", "Taxes", "Reports", "Archive", "Contracts", "Notes", "Receipts"],
  },
  downloads: {
    exts: [["zip", 4], ["iso", 1], ["deb", 2], ["appimage", 1], ["pdf", 4], ["gz", 2], ["exe", 1], ["png", 2], ["mp4", 1]],
    mu: 17.0, sigma: 2.2, files: [15, 45], subdirs: [0, 2],
    dirNames: ["Installers", "Archives", "Temp", "Shared"],
  },
  system: {
    exts: [["so", 6], ["", 6], ["py", 3], ["conf", 1], ["h", 3], ["mo", 2], ["png", 2], ["svg", 2], ["html", 1]],
    mu: 10.5, sigma: 2.0, files: [8, 35], subdirs: [1, 5],
    dirNames: ["lib", "share", "bin", "include", "locale", "icons", "doc", "python3", "x86_64-linux-gnu", "fonts", "man", "gtk-3.0"],
  },
  cache: {
    exts: [["", 6], ["bin", 4], ["tmp", 2], ["db", 1], ["json", 1], ["sqlite", 0.5]],
    mu: 12.8, sigma: 2.1, files: [10, 40], subdirs: [1, 4],
    dirNames: ["Cache_Data", "thumbnails", "pip", "npm", "fontconfig", "mesa_shader_cache", "GPUCache", "Code Cache"],
  },
  logs: {
    exts: [["log", 6], ["gz", 4], ["journal", 3]],
    mu: 14.0, sigma: 1.5, files: [6, 25], subdirs: [0, 3],
    dirNames: ["journal", "apt", "nginx", "cups", "installer", "private"],
  },
  vm: {
    exts: [["qcow2", 3], ["img", 2], ["iso", 2], ["conf", 1]],
    mu: 23.0, sigma: 0.8, files: [1, 4], subdirs: [0, 1],
    dirNames: ["images", "snapshots"],
  },
  data: {
    exts: [["parquet", 4], ["csv", 4], ["db", 1], ["json", 2], ["gz", 2]],
    mu: 18.0, sigma: 1.6, files: [5, 25], subdirs: [0, 3],
    dirNames: ["raw", "processed", "exports", "datasets", "warehouse"],
  },
  backup: {
    exts: [["7z", 2], ["zip", 3], ["gz", 3], ["img", 1], ["xz", 1]],
    mu: 21.0, sigma: 1.3, files: [3, 12], subdirs: [0, 3],
    dirNames: ["daily", "weekly", "monthly", "laptop", "phone", "photos"],
  },
};

/** Fixed top-level layout per mount point; leaves expand via profiles. */
type Layout = { [name: string]: Layout | string };

const LAYOUTS: Record<string, Layout> = {
  "/": {
    home: {
      user: {
        Documents: "docs",
        Downloads: "downloads",
        Pictures: "photos",
        Videos: "video",
        Music: "music",
        Projects: {
          "web-dashboard": { src: "code", node_modules: "nodeModules", public: "photos" },
          "rust-cli": { src: "code", target: "rustTarget" },
          "mobile-app": { src: "code", node_modules: "nodeModules", assets: "photos" },
          "data-pipeline": { src: "code", data: "data" },
        },
        ".cache": "cache",
        ".local": { share: "system", state: "logs" },
        VMs: "vm",
      },
    },
    usr: { lib: "system", share: "system", bin: "system", include: "system", local: "system" },
    var: { log: "logs", cache: "cache", lib: "system", tmp: "cache" },
    opt: { "office-suite": "system", "ide": "system" },
    snap: "system",
    tmp: "cache",
  },
  "/mnt/data": {
    Media: { Movies: "video", "TV Shows": "video", Photos: "photos", Music: "music" },
    Datasets: "data",
    "Virtual Machines": "vm",
    Archive: { Documents: "docs", Installers: "downloads" },
  },
  "/media/user/BACKUP": {
    Backups: "backup",
    "Photo Library": "photos",
    Documents: "docs",
  },
  "/mnt/nas": {
    Projects: { "Client A": "docs", "Client B": "docs", "Design Assets": "photos" },
    Shared: "downloads",
    Recordings: "video",
  },
};

const WORDS = [
  "report", "invoice", "summary", "draft", "final", "notes", "budget", "plan", "photo", "image",
  "clip", "render", "export", "backup", "archive", "data", "index", "main", "config", "module",
  "client", "server", "theme", "layout", "chart", "table", "session", "record", "track", "mix",
  "scan", "sample", "build", "release", "setup", "update", "patch", "bundle", "asset", "vendor",
];

/** Small, fast, seedable PRNG so the dummy data is stable between runs. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function joinPath(parent: string, name: string): string {
  return parent.endsWith("/") ? `${parent}${name}` : `${parent}/${name}`;
}

class TreeGenerator {
  private rand: () => number;
  private nextId = 0;

  constructor(seed: number) {
    this.rand = mulberry32(seed);
  }

  private int([min, max]: [number, number]) {
    return min + Math.floor(this.rand() * (max - min + 1));
  }

  private gauss() {
    const u = 1 - this.rand();
    const v = this.rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  private pickWeighted(items: [string, number][]) {
    const total = items.reduce((s, [, w]) => s + w, 0);
    let r = this.rand() * total;
    for (const [v, w] of items) {
      r -= w;
      if (r <= 0) return v;
    }
    return items[items.length - 1][0];
  }

  private dirNode(name: string, path: string, parentId: string | null): ScanNode {
    return {
      id: String(this.nextId++), parentId, name, path, kind: "directory",
      size: 0, allocated: 0, fileCount: 0, folderCount: 0, modified: 0, children: [],
    };
  }

  private fileNode(parent: ScanNode, profile: Profile, index: number): ScanNode {
    const ext = this.pickWeighted(profile.exts);
    const word = WORDS[Math.floor(this.rand() * WORDS.length)];
    const name = ext ? `${word}-${index + 1}.${ext}` : `${word}${index + 1}`;
    const size = Math.max(1, Math.round(Math.exp(profile.mu + profile.sigma * this.gauss())));
    return {
      id: String(this.nextId++), parentId: parent.id, name, path: joinPath(parent.path, name),
      kind: "file", size, allocated: Math.ceil(size / CLUSTER) * CLUSTER, fileCount: 1, folderCount: 0,
      modified: NOW - Math.floor(this.rand() * 3 * 365 * DAY), extension: ext,
    };
  }

  /** Fills `dir` with generated content for `profileKey`. */
  private fill(dir: ScanNode, profileKey: string, depth: number) {
    const profile = PROFILES[profileKey];
    const fileCount = this.int(profile.files);
    for (let i = 0; i < fileCount; i++) dir.children!.push(this.fileNode(dir, profile, i));

    const maxDepth = profileKey === "nodeModules" ? 4 : 3;
    if (depth >= maxDepth) return;
    const subdirs = Math.min(this.int(profile.subdirs), profile.dirNames.length);
    const offset = Math.floor(this.rand() * profile.dirNames.length);
    for (let i = 0; i < subdirs; i++) {
      const name = profile.dirNames[(offset + i) % profile.dirNames.length];
      const child = this.dirNode(name, joinPath(dir.path, name), dir.id);
      this.fill(child, profile.child ?? profileKey, depth + 1);
      dir.children!.push(child);
    }
  }

  private build(dir: ScanNode, layout: Layout | string) {
    if (typeof layout === "string") {
      this.fill(dir, layout, 0);
      return;
    }
    for (const [name, sub] of Object.entries(layout)) {
      const child = this.dirNode(name, joinPath(dir.path, name), dir.id);
      this.build(child, sub);
      dir.children!.push(child);
    }
  }

  generate(rootPath: string, layout: Layout | string): ScanNode {
    const name = rootPath === "/" ? "/" : rootPath.split("/").filter(Boolean).pop()!;
    const root = this.dirNode(name, rootPath, null);
    this.build(root, layout);
    aggregate(root);
    return root;
  }
}

/** Rolls sizes/counts up the tree and sorts children by size. */
function aggregate(node: ScanNode): void {
  if (node.kind === "file" || !node.children) return;
  let size = 0, allocated = 0, files = 0, folders = 0, modified = 0;
  for (const c of node.children) {
    aggregate(c);
    size += c.size;
    allocated += c.allocated;
    files += c.fileCount;
    folders += c.folderCount + (c.kind === "directory" ? 1 : 0);
    modified = Math.max(modified, c.modified);
  }
  Object.assign(node, { size, allocated, fileCount: files, folderCount: folders, modified });
  node.children.sort((a, b) => b.size - a.size);
}

/** Re-roots a subtree so it reads as a fresh scan result. */
function reroot(node: ScanNode): ScanNode {
  return { ...node, parentId: null };
}

function findByPath(node: ScanNode, path: string): ScanNode | null {
  if (node.path === path) return node;
  if (!node.children || !path.startsWith(node.path)) return null;
  for (const c of node.children) {
    const hit = findByPath(c, path);
    if (hit) return hit;
  }
  return null;
}

function collectFileTypes(root: ScanNode): FileTypeStat[] {
  const map = new Map<string, FileTypeStat>();
  const stack = [root];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.kind === "file") {
      const ext = n.extension ?? "";
      let s = map.get(ext);
      if (!s) {
        s = { extension: ext, ...describeExtension(ext), bytes: 0, fileCount: 0 };
        map.set(ext, s);
      }
      s.bytes += n.size;
      s.fileCount += 1;
    } else if (n.children) {
      stack.push(...n.children);
    }
  }
  return [...map.values()].sort((a, b) => b.bytes - a.bytes);
}

function abortError() {
  return new DOMException("Scan cancelled", "AbortError");
}

/* ------------------------------------------------------------------------ */
/* Mock implementation                                                      */
/* ------------------------------------------------------------------------ */

export class MockScanService implements ScanService {
  private trees = new Map<string, ScanNode>();

  private volumeTree(mountPoint: string): ScanNode {
    let tree = this.trees.get(mountPoint);
    if (!tree) {
      tree = new TreeGenerator(hashString(mountPoint)).generate(mountPoint, LAYOUTS[mountPoint] ?? "docs");
      this.trees.set(mountPoint, tree);
    }
    return tree;
  }

  private volumeFor(path: string): Omit<Volume, "freeBytes"> | null {
    return (
      MOCK_VOLUMES.filter((v) => path === v.mountPoint || path.startsWith(joinPath(v.mountPoint, "")))
        .sort((a, b) => b.mountPoint.length - a.mountPoint.length)[0] ?? null
    );
  }

  private withFree(v: Omit<Volume, "freeBytes">): Volume {
    const used = this.volumeTree(v.mountPoint).allocated + (MOCK_OTHER_USED[v.id] ?? 0);
    return { ...v, freeBytes: Math.max(0, v.totalBytes - used) };
  }

  async listVolumes(): Promise<Volume[]> {
    await delay(150);
    return MOCK_VOLUMES.map((v) => this.withFree(v));
  }

  async pickFolder(): Promise<string | null> {
    await delay(100);
    return MOCK_PICKED_FOLDER;
  }

  async scan(path: string, { onProgress, signal }: ScanOptions = {}): Promise<ScanResult> {
    const started = performance.now();
    const volume = this.volumeFor(path);
    const volumeRoot = volume ? this.volumeTree(volume.mountPoint) : null;
    const found = volumeRoot ? findByPath(volumeRoot, path) : null;
    const root = found
      ? reroot(found)
      : new TreeGenerator(hashString(path)).generate(path, "docs");

    // Replay the tree in DFS order to simulate a streaming scan.
    const order: ScanNode[] = [];
    const stack = [root];
    while (stack.length) {
      const n = stack.pop()!;
      order.push(n);
      if (n.children) for (let i = n.children.length - 1; i >= 0; i--) stack.push(n.children[i]);
    }

    const steps = 40;
    const chunk = Math.ceil(order.length / steps);
    const progress: ScanProgress = {
      filesScanned: 0, foldersScanned: 0, bytesScanned: 0, currentPath: path, fraction: 0, elapsedMs: 0,
    };
    for (let i = 0; i < order.length; i += chunk) {
      if (signal?.aborted) throw abortError();
      for (const n of order.slice(i, i + chunk)) {
        if (n.kind === "file") {
          progress.filesScanned++;
          progress.bytesScanned += n.size;
        } else {
          progress.foldersScanned++;
        }
        progress.currentPath = n.path;
      }
      progress.fraction = Math.min(1, (i + chunk) / order.length);
      progress.elapsedMs = performance.now() - started;
      onProgress?.({ ...progress });
      await delay(45);
    }
    if (signal?.aborted) throw abortError();

    return {
      root,
      fileTypes: collectFileTypes(root),
      summary: {
        rootPath: path,
        volume: volume ? this.withFree(volume) : null,
        totalBytes: root.size,
        allocatedBytes: root.allocated,
        fileCount: root.fileCount,
        folderCount: root.folderCount,
        durationMs: performance.now() - started,
        finishedAt: Date.now(),
      },
    };
  }

  async revealInFileManager(path: string): Promise<void> {
    console.info("[mock] reveal", path);
  }

  async openPath(path: string): Promise<void> {
    console.info("[mock] open", path);
  }
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/*
 * Later, swap in the Rust-backed implementation, e.g.:
 *
 *   import { invoke, Channel } from "@tauri-apps/api/core";
 *   export class TauriScanService implements ScanService {
 *     listVolumes = () => invoke<Volume[]>("list_volumes");
 *     scan(path, { onProgress, signal }) {
 *       const channel = new Channel<ScanProgress>();
 *       channel.onmessage = (p) => onProgress?.(p);
 *       signal?.addEventListener("abort", () => invoke("cancel_scan"));
 *       return invoke<ScanResult>("scan", { path, onProgress: channel });
 *     }
 *     ...
 *   }
 */
export const scanService: ScanService = new MockScanService();
