import type { FileCategory } from "../types/scan";

interface ExtensionInfo {
  description: string;
  category: FileCategory;
}

const EXTENSIONS: Record<string, ExtensionInfo> = {
  // Images
  jpg: { description: "JPEG image", category: "image" },
  jpeg: { description: "JPEG image", category: "image" },
  png: { description: "PNG image", category: "image" },
  heic: { description: "HEIC image", category: "image" },
  gif: { description: "GIF image", category: "image" },
  svg: { description: "SVG vector image", category: "image" },
  webp: { description: "WebP image", category: "image" },
  cr2: { description: "Camera RAW image", category: "image" },
  psd: { description: "Photoshop document", category: "image" },
  // Video
  mp4: { description: "MPEG-4 video", category: "video" },
  mkv: { description: "Matroska video", category: "video" },
  mov: { description: "QuickTime video", category: "video" },
  webm: { description: "WebM video", category: "video" },
  // Audio
  mp3: { description: "MP3 audio", category: "audio" },
  flac: { description: "FLAC audio", category: "audio" },
  wav: { description: "WAV audio", category: "audio" },
  m4a: { description: "AAC audio", category: "audio" },
  // Documents
  pdf: { description: "PDF document", category: "document" },
  docx: { description: "Word document", category: "document" },
  xlsx: { description: "Excel spreadsheet", category: "document" },
  pptx: { description: "PowerPoint presentation", category: "document" },
  txt: { description: "Plain text", category: "document" },
  md: { description: "Markdown document", category: "document" },
  odt: { description: "OpenDocument text", category: "document" },
  // Archives & disk images
  zip: { description: "ZIP archive", category: "archive" },
  gz: { description: "Gzip archive", category: "archive" },
  xz: { description: "XZ archive", category: "archive" },
  "7z": { description: "7-Zip archive", category: "archive" },
  iso: { description: "Disk image", category: "archive" },
  img: { description: "Disk image", category: "archive" },
  qcow2: { description: "Virtual machine disk", category: "archive" },
  // Code
  ts: { description: "TypeScript source", category: "code" },
  tsx: { description: "TypeScript JSX source", category: "code" },
  js: { description: "JavaScript source", category: "code" },
  rs: { description: "Rust source", category: "code" },
  py: { description: "Python source", category: "code" },
  h: { description: "C header", category: "code" },
  c: { description: "C source", category: "code" },
  json: { description: "JSON data", category: "code" },
  map: { description: "Source map", category: "code" },
  css: { description: "Stylesheet", category: "code" },
  html: { description: "HTML document", category: "code" },
  // Executables & libraries
  so: { description: "Shared library", category: "executable" },
  rlib: { description: "Rust library", category: "executable" },
  o: { description: "Object file", category: "executable" },
  deb: { description: "Debian package", category: "executable" },
  appimage: { description: "AppImage application", category: "executable" },
  exe: { description: "Windows executable", category: "executable" },
  wasm: { description: "WebAssembly module", category: "executable" },
  // System
  log: { description: "Log file", category: "system" },
  journal: { description: "Journal log", category: "system" },
  conf: { description: "Configuration file", category: "system" },
  tmp: { description: "Temporary file", category: "system" },
  mo: { description: "Translation catalog", category: "system" },
  lock: { description: "Lock file", category: "system" },
  // Data
  db: { description: "Database", category: "data" },
  sqlite: { description: "SQLite database", category: "data" },
  csv: { description: "CSV data", category: "data" },
  parquet: { description: "Parquet data", category: "data" },
  bin: { description: "Binary data", category: "data" },
  pack: { description: "Git pack", category: "data" },
};

export function describeExtension(ext: string): ExtensionInfo {
  if (ext === "") return { description: "File without extension", category: "other" };
  return EXTENSIONS[ext] ?? { description: `${ext.toUpperCase()} file`, category: "other" };
}

/** Distinct, colour-blind-friendly-ish palette for the top extensions. */
const PALETTE = [
  "#4C6EF5", "#F76707", "#12B886", "#E64980", "#FAB005",
  "#7950F2", "#15AABF", "#82C91E", "#FA5252", "#228BE6",
  "#BE4BDB", "#40C057", "#FD7E14", "#20C997", "#5C7CFA",
  "#F06595", "#94D82D", "#FCC419", "#3BC9DB", "#845EF7",
];

const CATEGORY_FALLBACK: Record<FileCategory, string> = {
  image: "#9AA9D6",
  video: "#D6A79A",
  audio: "#A3D1C0",
  document: "#C9B7D9",
  archive: "#D9CC9E",
  code: "#9EC5D9",
  executable: "#D99EB4",
  system: "#B0B6BE",
  data: "#B9D49E",
  other: "#A8AEB5",
};

/**
 * Assigns a stable colour to each extension: the largest ones get distinct
 * palette colours, the long tail gets a muted colour for its category.
 * Input must be sorted by bytes descending.
 */
export function assignExtensionColors(
  stats: { extension: string; category: FileCategory }[],
): Map<string, string> {
  const map = new Map<string, string>();
  stats.forEach((s, i) => {
    map.set(s.extension, i < PALETTE.length ? PALETTE[i] : CATEGORY_FALLBACK[s.category]);
  });
  return map;
}

export const UNKNOWN_COLOR = "#A8AEB5";
