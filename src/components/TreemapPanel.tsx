import {
  ActionIcon,
  Box,
  Card,
  Group,
  Paper,
  Text,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
} from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconArrowUp, IconChartTreemap, IconChevronRight, IconHome } from "@tabler/icons-react";
import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";
import type { HierarchyRectangularNode } from "d3-hierarchy";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { ancestorsOf, useScanStore } from "../store/useScanStore";
import type { ScanNode } from "../types/scan";
import { UNKNOWN_COLOR } from "../utils/fileTypes";
import { formatBytes, formatPercent } from "../utils/format";
import { FileIcon } from "./FileIcon";
import { useNodeContextMenu } from "./NodeContextMenu";
import classes from "./TreemapPanel.module.css";

type Rect = HierarchyRectangularNode<ScanNode>;

const LABEL_HEIGHT = 16;
const FONT = "11px 'Inter Variable', Inter, system-ui, sans-serif";

export function TreemapPanel() {
  const nodes = useScanStore((s) => s.nodes);
  const focusId = useScanStore((s) => s.focusId);
  const rootId = useScanStore((s) => s.result?.root.id);
  const setFocus = useScanStore((s) => s.setFocus);
  const focus = focusId ? nodes.get(focusId) : undefined;
  if (!focus) return null;

  const trail = [...ancestorsOf(nodes, focus.id), focus];

  return (
    <Card h="100%" style={{ display: "flex", flexDirection: "column" }}>
      <Group
        px="md"
        h={40}
        gap="xs"
        wrap="nowrap"
        style={{ borderBottom: "1px solid var(--mantine-color-default-border)", flexShrink: 0 }}
      >
        <IconChartTreemap size={16} style={{ flexShrink: 0 }} />
        <Text fz="sm" fw={600} style={{ flexShrink: 0 }}>
          Treemap
        </Text>
        <Box className={classes.crumbs}>
          {trail.map((n, i) => (
            <Fragment key={n.id}>
              {i > 0 && <IconChevronRight size={12} className={classes.crumbSep} />}
              <UnstyledButton
                className={classes.crumb}
                data-current={i === trail.length - 1 || undefined}
                onClick={() => setFocus(n.id)}
              >
                {n.name}
              </UnstyledButton>
            </Fragment>
          ))}
        </Box>
        <Text fz="xs" c="dimmed" className="tabular" style={{ flexShrink: 0 }}>
          {formatBytes(focus.size)}
        </Text>
        <Tooltip label="Up one level">
          <ActionIcon
            onClick={() => focus.parentId && setFocus(focus.parentId)}
            disabled={!focus.parentId}
            aria-label="Up one level"
          >
            <IconArrowUp size={16} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Back to scan root">
          <ActionIcon onClick={() => rootId && setFocus(rootId)} disabled={focus.id === rootId} aria-label="Scan root">
            <IconHome size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <TreemapCanvas focus={focus} />
    </Card>
  );
}

function shade(ctx: CanvasRenderingContext2D, r: Rect, color: string) {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  ctx.fillStyle = color;
  ctx.fillRect(r.x0, r.y0, w, h);
  if (w * h < 12) return;
  // Soft "cushion" so adjacent tiles of the same colour stay distinguishable.
  const g = ctx.createLinearGradient(r.x0, r.y0, r.x1, r.y1);
  g.addColorStop(0, "rgba(255,255,255,0.32)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(r.x0, r.y0, w, h);
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number): string | null {
  if (max < 20) return null;
  if (ctx.measureText(text).width <= max) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid) + "…").width <= max) lo = mid;
    else hi = mid - 1;
  }
  return lo > 1 ? text.slice(0, lo) + "…" : null;
}

function TreemapCanvas({ focus }: { focus: ScanNode }) {
  const { ref: sizeRef, width, height } = useElementSize();
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const colors = useScanStore((s) => s.colors);
  const nodes = useScanStore((s) => s.nodes);
  const highlight = useScanStore((s) => s.highlightExt);
  const selectedId = useScanStore((s) => s.selectedId);
  const { select, setFocus } = useScanStore.getState();
  const scheme = useComputedColorScheme("light");
  const dark = scheme === "dark";
  const [hover, setHover] = useState<{ rect: Rect; x: number; y: number } | null>(null);
  const contextMenu = useNodeContextMenu();

  const layout = useMemo(() => {
    if (width < 4 || height < 4) return null;
    const root = hierarchy<ScanNode>(focus, (n) => n.children)
      .sum((n) => (n.kind === "file" ? n.size : 0))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    const laid = treemap<ScanNode>()
      .tile(treemapSquarify)
      .size([width, height])
      .round(true)
      .paddingInner(1)
      .paddingOuter((d) => (d.depth === 0 ? 1 : 2))
      .paddingTop((d) => {
        if (d.depth === 0) return 1;
        const roomy = d.x1 - d.x0 > 60 && d.y1 - d.y0 > 44 && d.depth <= 3;
        return roomy ? LABEL_HEIGHT : 2;
      })(root);

    const files: Rect[] = [];
    const dirs: Rect[] = [];
    const byId = new Map<string, Rect>();
    for (const d of laid.descendants()) {
      if (d.x1 - d.x0 < 1 || d.y1 - d.y0 < 1) continue;
      byId.set(d.data.id, d);
      if (d.data.kind === "file") files.push(d);
      else if (d.depth > 0) dirs.push(d);
    }
    return { files, dirs, byId };
  }, [focus, width, height]);

  // Base layer: tiles + folder labels.
  useEffect(() => {
    const canvas = baseRef.current;
    if (!canvas || !layout) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = dark ? "#1f2023" : "#e9ecef";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
    for (const d of layout.dirs) ctx.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0);

    for (const f of layout.files) {
      const ext = f.data.extension ?? "";
      ctx.globalAlpha = highlight !== null && ext !== highlight ? 0.14 : 1;
      shade(ctx, f, colors.get(ext) ?? UNKNOWN_COLOR);
    }
    ctx.globalAlpha = 1;

    ctx.font = FONT;
    ctx.textBaseline = "middle";
    for (const d of layout.dirs) {
      const label = fitText(ctx, `${d.data.name}  ${formatBytes(d.data.size)}`, d.x1 - d.x0 - 8);
      const top = d.y0 + 2;
      if (!label || d.y1 - d.y0 <= 44 || d.x1 - d.x0 <= 60 || d.depth > 3) continue;
      ctx.fillStyle = dark ? "rgba(255,255,255,0.78)" : "rgba(0,0,0,0.72)";
      ctx.fillText(label, d.x0 + 4, top + (LABEL_HEIGHT - 2) / 2);
    }

    ctx.fillStyle = "rgba(0,0,0,0.78)";
    for (const f of layout.files) {
      if (f.x1 - f.x0 < 70 || f.y1 - f.y0 < 26) continue;
      if (highlight !== null && (f.data.extension ?? "") !== highlight) continue;
      const label = fitText(ctx, f.data.name, f.x1 - f.x0 - 8);
      if (label) ctx.fillText(label, f.x0 + 4, f.y0 + 10);
    }
  }, [layout, colors, highlight, dark, width, height]);

  // Overlay layer: selection + hover outlines (cheap to redraw).
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas || !layout) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const outline = (r: Rect, color: string, lw: number) => {
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.strokeRect(r.x0 + lw / 2, r.y0 + lw / 2, r.x1 - r.x0 - lw, r.y1 - r.y0 - lw);
    };
    const hovered = hover?.rect;
    if (hovered) {
      const parent = hovered.parent;
      if (parent && parent.depth > 0) outline(parent, dark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.45)", 1);
      outline(hovered, "#fff", 2);
    }
    const sel = selectedId ? layout.byId.get(selectedId) : undefined;
    if (sel && sel.depth > 0) {
      outline(sel, "#000", 3);
      outline(sel, "#fff", 1.5);
    }
  }, [layout, hover, selectedId, dark, width, height]);

  const hitTest = (e: MouseEvent): Rect | null => {
    if (!layout) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const inside = (r: Rect) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
    for (let i = layout.files.length - 1; i >= 0; i--) if (inside(layout.files[i])) return layout.files[i];
    for (let i = layout.dirs.length - 1; i >= 0; i--) if (inside(layout.dirs[i])) return layout.dirs[i];
    return null;
  };

  const onMove = (e: MouseEvent) => {
    const rect = hitTest(e);
    const box = e.currentTarget.getBoundingClientRect();
    setHover(rect ? { rect, x: e.clientX - box.left, y: e.clientY - box.top } : null);
  };

  /** Zoom one level towards the clicked tile. */
  const onDoubleClick = (e: MouseEvent) => {
    const rect = hitTest(e);
    if (!rect) return;
    let cur: ScanNode | undefined = rect.data;
    while (cur && cur.parentId !== focus.id) cur = cur.parentId ? nodes.get(cur.parentId) : undefined;
    if (cur?.kind === "directory") setFocus(cur.id);
  };

  const hoverNode = hover?.rect.data;

  return (
    <Box ref={sizeRef} className={classes.canvasWrap}>
      <canvas ref={baseRef} className={classes.canvas} style={{ width, height }} />
      <canvas
        ref={overlayRef}
        className={classes.canvas}
        style={{ width, height }}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const r = hitTest(e);
          if (r) select(r.data.id, { reveal: true });
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => {
          const r = hitTest(e);
          if (r) contextMenu.open(e, r.data);
          else e.preventDefault();
        }}
      />
      {hover && hoverNode && (
        <Paper
          className={classes.tooltip}
          shadow="md"
          p="xs"
          withBorder
          style={{
            left: Math.min(hover.x + 14, Math.max(0, width - 280)),
            top: hover.y + 16 > height - 80 ? hover.y - 80 : hover.y + 16,
          }}
        >
          <Group gap={6} wrap="nowrap">
            <FileIcon node={hoverNode} color={colors.get(hoverNode.extension ?? "")} size={14} />
            <Text fz="sm" fw={600} truncate>
              {hoverNode.name}
            </Text>
          </Group>
          <Text fz="xs" c="dimmed" ff="monospace" truncate mt={2}>
            {hoverNode.path}
          </Text>
          <Text fz="xs" mt={4} className="tabular">
            <b>{formatBytes(hoverNode.size)}</b> · {formatPercent(hoverNode.size / (focus.size || 1))} of{" "}
            {focus.name}
          </Text>
        </Paper>
      )}
      {contextMenu.menu}
    </Box>
  );
}
