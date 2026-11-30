import { Box, Card, CloseButton, ColorSwatch, Group, Text, Tooltip } from "@mantine/core";
import { IconCategory } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useScanStore } from "../store/useScanStore";
import type { FileTypeStat } from "../types/scan";
import { UNKNOWN_COLOR } from "../utils/fileTypes";
import { formatBytes, formatNumber } from "../utils/format";
import { DataGrid } from "./DataGrid";
import type { Column, SortState } from "./DataGrid";
import { PercentBar } from "./PercentBar";

type Key = "extension" | "description" | "percent" | "bytes" | "fileCount";

/** Breakdown of space by file extension; doubles as the treemap legend. */
export function FileTypesPanel() {
  const fileTypes = useScanStore((s) => s.result?.fileTypes ?? []);
  const total = useScanStore((s) => s.result?.summary.totalBytes ?? 1);
  const colors = useScanStore((s) => s.colors);
  const highlight = useScanStore((s) => s.highlightExt);
  const setHighlight = useScanStore((s) => s.setHighlightExt);
  const [sort, setSort] = useState<SortState<Key>>({ key: "bytes", dir: "desc" });

  const rows = useMemo(() => {
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...fileTypes].sort((a, b) => {
      switch (sort.key) {
        case "extension":
          return a.extension.localeCompare(b.extension) * sign;
        case "description":
          return a.description.localeCompare(b.description) * sign;
        case "fileCount":
          return (a.fileCount - b.fileCount) * sign;
        default:
          return (a.bytes - b.bytes) * sign;
      }
    });
  }, [fileTypes, sort]);

  const columns: Column<FileTypeStat, Key>[] = [
    {
      key: "extension",
      title: "Type",
      width: 96,
      sortable: true,
      render: (t) => (
        <Group gap={8} wrap="nowrap">
          <ColorSwatch color={colors.get(t.extension) ?? UNKNOWN_COLOR} size={12} radius={3} withShadow={false} />
          <Text span fz="sm" fw={500} ff="monospace" truncate>
            {t.extension ? `.${t.extension}` : "—"}
          </Text>
        </Group>
      ),
    },
    {
      key: "description",
      title: "Description",
      width: 120,
      grow: true,
      sortable: true,
      render: (t) => (
        <Text span fz="sm" c="dimmed">
          {t.description}
        </Text>
      ),
    },
    {
      key: "percent",
      title: "%",
      width: 110,
      render: (t) => <PercentBar value={t.bytes / total} color={colors.get(t.extension)} />,
    },
    { key: "bytes", title: "Size", width: 84, align: "right", sortable: true, render: (t) => formatBytes(t.bytes) },
    {
      key: "fileCount",
      title: "Files",
      width: 72,
      align: "right",
      sortable: true,
      render: (t) => formatNumber(t.fileCount),
    },
  ];

  const highlighted = fileTypes.find((t) => t.extension === highlight);

  return (
    <Card h="100%" style={{ display: "flex", flexDirection: "column" }}>
      <Group
        px="md"
        h={40}
        justify="space-between"
        wrap="nowrap"
        style={{ borderBottom: "1px solid var(--mantine-color-default-border)", flexShrink: 0 }}
      >
        <Group gap={8} wrap="nowrap">
          <IconCategory size={16} />
          <Text fz="sm" fw={600}>
            File types
          </Text>
          <Text fz="xs" c="dimmed">
            {formatNumber(fileTypes.length)}
          </Text>
        </Group>
        {highlighted ? (
          <Group gap={4} wrap="nowrap">
            <Text fz="xs" c="dimmed">
              Highlighting {highlighted.extension ? `.${highlighted.extension}` : "no extension"}
            </Text>
            <CloseButton size="sm" onClick={() => setHighlight(null)} aria-label="Clear highlight" />
          </Group>
        ) : (
          <Tooltip label="Select a type to highlight it in the treemap">
            <Text fz="xs" c="dimmed">
              Click to highlight
            </Text>
          </Tooltip>
        )}
      </Group>
      <Box style={{ flex: 1, minHeight: 0 }}>
        <DataGrid
          columns={columns}
          rows={rows}
          rowKey={(t) => t.extension || "(none)"}
          selectedKey={highlight === null ? null : highlight || "(none)"}
          sort={sort}
          onSortChange={setSort}
          onRowClick={(t) => setHighlight(highlight === t.extension ? null : t.extension)}
          emptyMessage="No files found"
        />
      </Box>
    </Card>
  );
}
