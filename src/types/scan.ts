/**
 * Shared data contracts between the UI and the scan backend.
 *
 * These shapes are what the Rust side will eventually serialize (via serde)
 * and return from Tauri commands, so keep them plain JSON-friendly objects.
 */

export type VolumeKind = "system" | "internal" | "external" | "network";

export interface Volume {
  id: string;
  /** Human friendly label, e.g. "System" or "Backup Drive". */
  label: string;
  /** Absolute mount point / drive root, e.g. "/" or "C:\\". */
  mountPoint: string;
  fsType: string;
  kind: VolumeKind;
  totalBytes: number;
  freeBytes: number;
}

export type NodeKind = "directory" | "file";

export interface ScanNode {
  id: string;
  parentId: string | null;
  name: string;
  /** Absolute path. */
  path: string;
  kind: NodeKind;
  /** Logical size in bytes (sum of descendants for directories). */
  size: number;
  /** Size allocated on disk in bytes (cluster rounded). */
  allocated: number;
  /** Number of files contained (recursive). 1 for a file. */
  fileCount: number;
  /** Number of folders contained (recursive, excluding self). */
  folderCount: number;
  /** Last modified time, epoch milliseconds. */
  modified: number;
  /** Lower-case extension without the dot, "" when none. Files only. */
  extension?: string;
  /** Children sorted by size, descending. Directories only. */
  children?: ScanNode[];
}

export type FileCategory =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "archive"
  | "code"
  | "executable"
  | "system"
  | "data"
  | "other";

export interface FileTypeStat {
  /** Lower-case extension without the dot, "" for files without one. */
  extension: string;
  description: string;
  category: FileCategory;
  bytes: number;
  fileCount: number;
}

export interface ScanSummary {
  rootPath: string;
  volume: Volume | null;
  totalBytes: number;
  allocatedBytes: number;
  fileCount: number;
  folderCount: number;
  durationMs: number;
  /** Epoch milliseconds the scan finished. */
  finishedAt: number;
}

export interface ScanResult {
  root: ScanNode;
  fileTypes: FileTypeStat[];
  summary: ScanSummary;
}

export interface ScanProgress {
  filesScanned: number;
  foldersScanned: number;
  bytesScanned: number;
  currentPath: string;
  /** 0..1 when the total is known, otherwise null (indeterminate). */
  fraction: number | null;
  elapsedMs: number;
}

export interface ScanOptions {
  onProgress?: (progress: ScanProgress) => void;
  signal?: AbortSignal;
}
