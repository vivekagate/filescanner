import { ActionIcon, Box, Card, CloseButton, Group, Tabs, Text, TextInput, Tooltip } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import {
  IconChevronDown,
  IconChevronRight,
  IconFiles,
  IconListTree,
  IconSearch,
  IconTargetArrow,
} from "@tabler/icons-react";
import { useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { useScanStore } from "../store/useScanStore";
import type { ScanNode } from "../types/scan";
import { UNKNOWN_COLOR } from "../utils/fileTypes";
import { formatBytes, formatDate, formatNumber } from "../utils/format";
import { DataGrid } from "./DataGrid";
import type { Column, SortState } from "./DataGrid";
import { FileIcon } from "./FileIcon";
import { useNodeContextMenu } from "./NodeContextMenu";
import { PercentBar } from "./PercentBar";

type SortKey = "name" | "percent" | "size" | "allocated" | "files" | "folders" | "modified";

interface Row {
  node: ScanNode;
  depth: number;
}

const SEARCH_LIMIT = 1000;

function comparator({ key, dir }: SortState<SortKey>) {
  const sign = dir === "asc" ? 1 : -1;
  return (a: ScanNode, b: ScanNode) => {
    let d: number;
    switch (key) {
      case "name":
        d = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
        break;
      case "allocated":
        d = a.allocated - b.allocated;
        break;
      case "files":
        d = a.fileCount - b.fileCount;
        break;
      case "folders":
        d = a.folderCount - b.folderCount;
        break;
      case "modified":
        d = a.modified - b.modified;
        break;
      default:
        d = a.size - b.size;
    }
    return d * sign;
  };
}

export function ExplorerPanel() {
  const [tab, setTab] = useState<string | null>("tree");
  const [query, setQuery] = useState("");
  const [debounced] = useDebouncedValue(query.trim().toLowerCase(), 150);

  return (
    <Card h="100%" style={{ display: "flex", flexDirection: "column" }}>
      <Tabs value={tab} onChange={setTab} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Group justify="space-between" wrap="nowrap" pr="xs" gap="xs" style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
          <Tabs.List style={{ borderBottom: 0, flexWrap: "nowrap" }}>
            <Tabs.Tab value="tree" leftSection={<IconListTree size={16} />}>
              Folders
            </Tabs.Tab>
            <Tabs.Tab value="files" leftSection={<IconFiles size={16} />}>
              Largest files
            </Tabs.Tab>
          </Tabs.List>
          <TextInput
            size="xs"
            w={240}
            placeholder={tab === "tree" ? "Search files and folders" : "Filter files"}
            leftSection={<IconSearch size={14} />}
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            rightSection={query ? <CloseButton size="sm" onClick={() => setQuery("")} aria-label="Clear search" /> : null}
            aria-label="Search"
          />
        </Group>
        <Tabs.Panel value="tree" style={{ flex: 1, minHeight: 0 }}>
          <FolderTree query={debounced} />
        </Tabs.Panel>
        <Tabs.Panel value="files" style={{ flex: 1, minHeight: 0 }}>
          <LargestFiles query={debounced} />
        </Tabs.Panel>
      </Tabs>
    </Card>
  );
}

/* ------------------------------------------------------------------------ */

function NameCell({
  node,
  depth,
  color,
  expandable,
  expanded,
  onToggle,
  subtitle,
}: {
  node: ScanNode;
  depth: number;
  color?: string;
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  subtitle?: string;
}) {
  const Chevron = expanded ? IconChevronDown : IconChevronRight;
  return (
    <Group gap={6} wrap="nowrap" style={{ paddingLeft: depth * 16 }}>
      <Box w={18} style={{ flexShrink: 0, display: "flex" }}>
        {expandable && (
          <ActionIcon
            size={18}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            aria-label={expanded ? "Collapse" : "Expand"}
            tabIndex={-1}
          >
            <Chevron size={14} />
          </ActionIcon>
        )}
      </Box>
      <FileIcon node={node} color={color} />
      <Text span fz="sm" truncate title={node.path}>
        {node.name}
      </Text>
      {subtitle && (
        <Text span fz="xs" c="dimmed" truncate ff="monospace">
          {subtitle}
        </Text>
      )}
    </Group>
  );
}

function FolderTree({ query }: { query: string }) {
  const root = useScanStore((s) => s.result?.root);
  const nodes = useScanStore((s) => s.nodes);
  const colors = useScanStore((s) => s.colors);
  const expanded = useScanStore((s) => s.expanded);
  const selectedId = useScanStore((s) => s.selectedId);
  const { toggleExpanded, setExpanded, select, setFocus } = useScanStore.getState();
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "size", dir: "desc" });
  const contextMenu = useNodeContextMenu();

  const searching = query.length > 0;

  const rows = useMemo<Row[]>(() => {
    if (!root) return [];
    const cmp = comparator(sort);
    if (searching) {
      const hits: ScanNode[] = [];
      for (const n of nodes.values()) if (n.name.toLowerCase().includes(query)) hits.push(n);
      return hits.sort(cmp).slice(0, SEARCH_LIMIT).map((node) => ({ node, depth: 0 }));
    }
    const out: Row[] = [];
    const walk = (n: ScanNode, depth: number) => {
      out.push({ node: n, depth });
      if (n.children && expanded.has(n.id)) {
        const kids = sort.key === "size" && sort.dir === "desc" ? n.children : [...n.children].sort(cmp);
        for (const k of kids) walk(k, depth + 1);
      }
    };
    walk(root, 0);
    return out;
  }, [root, nodes, expanded, sort, query, searching]);

  if (!root) return null;

  const parentSize = (n: ScanNode) => (n.parentId ? (nodes.get(n.parentId)?.size ?? n.size) : n.size);
  const fileColor = (n: ScanNode) => (n.kind === "file" ? (colors.get(n.extension ?? "") ?? UNKNOWN_COLOR) : undefined);

  const columns: Column<Row, SortKey>[] = [
    {
      key: "name",
      title: "Name",
      width: 240,
      grow: true,
      sortable: true,
      render: ({ node, depth }) => (
        <NameCell
          node={node}
          depth={depth}
          color={fileColor(node)}
          expandable={!searching && !!node.children?.length}
          expanded={expanded.has(node.id)}
          onToggle={() => toggleExpanded(node.id)}
          subtitle={searching && node.parentId ? nodes.get(node.parentId)?.path : undefined}
        />
      ),
    },
    {
      key: "percent",
      title: "% of parent",
      width: 132,
      render: ({ node }) => (
        <PercentBar value={node.size / (parentSize(node) || 1)} color={fileColor(node)} />
      ),
    },
    { key: "size", title: "Size", width: 84, align: "right", sortable: true, render: ({ node }) => formatBytes(node.size) },
    {
      key: "allocated",
      title: "On disk",
      width: 84,
      align: "right",
      sortable: true,
      render: ({ node }) => formatBytes(node.allocated),
    },
    {
      key: "files",
      title: "Files",
      width: 72,
      align: "right",
      sortable: true,
      render: ({ node }) => (node.kind === "directory" ? formatNumber(node.fileCount) : ""),
    },
    {
      key: "folders",
      title: "Folders",
      width: 72,
      align: "right",
      sortable: true,
      render: ({ node }) => (node.kind === "directory" ? formatNumber(node.folderCount) : ""),
    },
    {
      key: "modified",
      title: "Modified",
      width: 120,
      align: "right",
      sortable: true,
      render: ({ node }) => (
        <Text span fz="sm" c="dimmed">
          {formatDate(node.modified)}
        </Text>
      ),
    },
  ];

  const onKeyDown = (e: KeyboardEvent) => {
    const index = rows.findIndex((r) => r.node.id === selectedId);
    const cur = rows[index]?.node;
    const go = (i: number) => {
      const r = rows[Math.max(0, Math.min(rows.length - 1, i))];
      if (r) select(r.node.id);
    };
    switch (e.key) {
      case "ArrowDown":
        go(index + 1);
        break;
      case "ArrowUp":
        go(index - 1);
        break;
      case "PageDown":
        go(index + 15);
        break;
      case "PageUp":
        go(index - 15);
        break;
      case "Home":
        go(0);
        break;
      case "End":
        go(rows.length - 1);
        break;
      case "ArrowRight":
        if (cur?.children?.length) {
          if (!expanded.has(cur.id)) setExpanded(cur.id, true);
          else go(index + 1);
        }
        break;
      case "ArrowLeft":
        if (cur && expanded.has(cur.id) && !searching) setExpanded(cur.id, false);
        else if (cur?.parentId) select(cur.parentId, { reveal: true });
        break;
      case "Enter":
        if (cur?.kind === "directory") setFocus(cur.id);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <>
      <DataGrid
        columns={columns}
        rows={rows}
        rowKey={(r) => r.node.id}
        selectedKey={selectedId}
        sort={sort}
        onSortChange={setSort}
        onRowClick={(r) => select(r.node.id)}
        onRowDoubleClick={(r) =>
          searching ? select(r.node.id, { reveal: true }) : r.node.children?.length && toggleExpanded(r.node.id)
        }
        onRowContextMenu={(e, r) => contextMenu.open(e, r.node)}
        onKeyDown={onKeyDown}
        emptyMessage={searching ? `No matches for “${query}”` : "This folder is empty"}
      />
      {contextMenu.menu}
    </>
  );
}

/* ------------------------------------------------------------------------ */

type FileSortKey = "name" | "size" | "modified" | "percent";
const LARGEST_LIMIT = 500;

function LargestFiles({ query }: { query: string }) {
  const nodes = useScanStore((s) => s.nodes);
  const colors = useScanStore((s) => s.colors);
  const total = useScanStore((s) => s.result?.summary.totalBytes ?? 1);
  const selectedId = useScanStore((s) => s.selectedId);
  const select = useScanStore((s) => s.select);
  const [sort, setSort] = useState<SortState<FileSortKey>>({ key: "size", dir: "desc" });
  const contextMenu = useNodeContextMenu();

  const files = useMemo(() => {
    const all: ScanNode[] = [];
    for (const n of nodes.values()) {
      if (n.kind === "file" && (!query || n.name.toLowerCase().includes(query))) all.push(n);
    }
    all.sort((a, b) => b.size - a.size);
    const top = all.slice(0, LARGEST_LIMIT);
    if (sort.key === "size" && sort.dir === "desc") return top;
    return top.sort(comparator(sort as SortState<SortKey>));
  }, [nodes, query, sort]);

  const columns: Column<ScanNode, FileSortKey>[] = [
    {
      key: "name",
      title: "Name",
      width: 260,
      grow: true,
      sortable: true,
      render: (n) => {
        const parent = n.parentId ? nodes.get(n.parentId)?.path : undefined;
        return (
          <Group gap={8} wrap="nowrap">
            <FileIcon node={n} color={colors.get(n.extension ?? "") ?? UNKNOWN_COLOR} />
            <Text span fz="sm" truncate style={{ flexShrink: 0, maxWidth: "60%" }} title={n.path}>
              {n.name}
            </Text>
            <Text span fz="xs" c="dimmed" truncate ff="monospace">
              {parent}
            </Text>
          </Group>
        );
      },
    },
    {
      key: "percent",
      title: "% of total",
      width: 150,
      render: (n) => <PercentBar value={n.size / total} color={colors.get(n.extension ?? "")} />,
    },
    { key: "size", title: "Size", width: 92, align: "right", sortable: true, render: (n) => formatBytes(n.size) },
    {
      key: "modified",
      title: "Modified",
      width: 108,
      align: "right",
      sortable: true,
      render: (n) => (
        <Text span fz="sm" c="dimmed">
          {formatDate(n.modified)}
        </Text>
      ),
    },
  ];

  return (
    <Box h="100%" style={{ display: "flex", flexDirection: "column" }}>
      <Box style={{ flex: 1, minHeight: 0 }}>
        <DataGrid
          columns={columns}
          rows={files}
          rowKey={(n) => n.id}
          selectedKey={selectedId}
          sort={sort}
          onSortChange={setSort}
          onRowClick={(n) => select(n.id, { reveal: true })}
          onRowContextMenu={(e, n) => contextMenu.open(e, n)}
          emptyMessage={query ? `No files match “${query}”` : "No files"}
        />
      </Box>
      <Group px="sm" py={4} justify="space-between" style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}>
        <Text fz="xs" c="dimmed">
          Showing the {formatNumber(files.length)} largest {query ? "matching " : ""}files
        </Text>
        <Tooltip label="Select a file to locate it in the folder tree and treemap">
          <IconTargetArrow size={14} color="var(--mantine-color-dimmed)" />
        </Tooltip>
      </Group>
      {contextMenu.menu}
    </Box>
  );
}
