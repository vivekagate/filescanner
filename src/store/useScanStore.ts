import { create } from "zustand";
import { scanService } from "../services/scanService";
import type { ScanNode, ScanProgress, ScanResult, Volume } from "../types/scan";
import { assignExtensionColors } from "../utils/fileTypes";

export type ScanStatus = "idle" | "scanning" | "done" | "error";

interface ScanState {
  volumes: Volume[];
  volumesLoading: boolean;
  /** Path chosen in the location picker. */
  target: string | null;

  status: ScanStatus;
  progress: ScanProgress | null;
  error: string | null;
  result: ScanResult | null;

  /** Lookup of every node in the result by id. */
  nodes: Map<string, ScanNode>;
  /** Extension -> colour, shared by the tree, file types and treemap. */
  colors: Map<string, string>;

  expanded: Set<string>;
  selectedId: string | null;
  /** Folder the treemap is zoomed into. */
  focusId: string | null;
  /** Extension highlighted from the file types table. */
  highlightExt: string | null;

  loadVolumes: () => Promise<void>;
  setTarget: (path: string | null) => void;
  startScan: (path?: string) => Promise<void>;
  cancelScan: () => void;
  closeResult: () => void;

  toggleExpanded: (id: string) => void;
  setExpanded: (id: string, open: boolean) => void;
  select: (id: string | null, opts?: { reveal?: boolean }) => void;
  setFocus: (id: string) => void;
  setHighlightExt: (ext: string | null) => void;
}

let controller: AbortController | null = null;

function indexTree(root: ScanNode): Map<string, ScanNode> {
  const map = new Map<string, ScanNode>();
  const stack = [root];
  while (stack.length) {
    const n = stack.pop()!;
    map.set(n.id, n);
    if (n.children) stack.push(...n.children);
  }
  return map;
}

/** Ancestors of `id` from the root down, excluding the node itself. */
export function ancestorsOf(nodes: Map<string, ScanNode>, id: string): ScanNode[] {
  const chain: ScanNode[] = [];
  let cur = nodes.get(id);
  while (cur?.parentId != null) {
    const parent = nodes.get(cur.parentId);
    if (!parent) break;
    chain.unshift(parent);
    cur = parent;
  }
  return chain;
}

export const useScanStore = create<ScanState>((set, get) => ({
  volumes: [],
  volumesLoading: false,
  target: null,

  status: "idle",
  progress: null,
  error: null,
  result: null,

  nodes: new Map(),
  colors: new Map(),
  expanded: new Set(),
  selectedId: null,
  focusId: null,
  highlightExt: null,

  loadVolumes: async () => {
    set({ volumesLoading: true });
    try {
      const volumes = await scanService.listVolumes();
      set((s) => ({ volumes, target: s.target ?? volumes[0]?.mountPoint ?? null }));
    } finally {
      set({ volumesLoading: false });
    }
  },

  setTarget: (target) => set({ target }),

  startScan: async (path) => {
    const target = path ?? get().target;
    if (!target) return;
    controller?.abort();
    const ctrl = new AbortController();
    controller = ctrl;
    set({ target, status: "scanning", progress: null, error: null });
    try {
      const result = await scanService.scan(target, {
        signal: ctrl.signal,
        onProgress: (progress) => set({ progress }),
      });
      if (controller !== ctrl) return;
      const root = result.root;
      set({
        status: "done",
        result,
        nodes: indexTree(root),
        colors: assignExtensionColors(result.fileTypes),
        expanded: new Set([root.id]),
        selectedId: root.id,
        focusId: root.id,
        highlightExt: null,
        progress: null,
      });
    } catch (err) {
      if (controller !== ctrl) return;
      if (err instanceof DOMException && err.name === "AbortError") {
        set({ status: get().result ? "done" : "idle", progress: null });
      } else {
        set({ status: "error", error: err instanceof Error ? err.message : String(err), progress: null });
      }
    } finally {
      if (controller === ctrl) controller = null;
    }
  },

  cancelScan: () => controller?.abort(),

  closeResult: () =>
    set({ result: null, status: "idle", nodes: new Map(), selectedId: null, focusId: null, highlightExt: null }),

  toggleExpanded: (id) =>
    set((s) => {
      const expanded = new Set(s.expanded);
      if (expanded.has(id)) expanded.delete(id);
      else expanded.add(id);
      return { expanded };
    }),

  setExpanded: (id, open) =>
    set((s) => {
      if (s.expanded.has(id) === open) return s;
      const expanded = new Set(s.expanded);
      if (open) expanded.add(id);
      else expanded.delete(id);
      return { expanded };
    }),

  select: (id, opts) =>
    set((s) => {
      if (!id || !opts?.reveal) return { selectedId: id };
      const expanded = new Set(s.expanded);
      for (const a of ancestorsOf(s.nodes, id)) expanded.add(a.id);
      return { selectedId: id, expanded };
    }),

  setFocus: (focusId) => set({ focusId }),

  setHighlightExt: (highlightExt) => set({ highlightExt }),
}));
