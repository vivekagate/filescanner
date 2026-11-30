import { Box, Center, Text, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useEffect, useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import classes from "./DataGrid.module.css";

export type SortDir = "asc" | "desc";
export interface SortState<K extends string> {
  key: K;
  dir: SortDir;
}

export interface Column<T, K extends string = string> {
  key: K;
  title: string;
  /** Width in px; with `grow` this is the minimum and the column fills spare space. */
  width: number;
  grow?: boolean;
  align?: "left" | "right";
  sortable?: boolean;
  render: (row: T) => ReactNode;
}

interface DataGridProps<T, K extends string> {
  columns: Column<T, K>[];
  rows: T[];
  rowKey: (row: T) => string;
  selectedKey?: string | null;
  sort?: SortState<K>;
  onSortChange?: (sort: SortState<K>) => void;
  onRowClick?: (row: T, index: number) => void;
  onRowDoubleClick?: (row: T) => void;
  onRowContextMenu?: (event: MouseEvent, row: T) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  emptyMessage?: string;
  rowHeight?: number;
}

/** Virtualized, sortable, keyboard-focusable table built on CSS grid. */
export function DataGrid<T, K extends string>({
  columns,
  rows,
  rowKey,
  selectedKey,
  sort,
  onSortChange,
  onRowClick,
  onRowDoubleClick,
  onRowContextMenu,
  onKeyDown,
  emptyMessage = "Nothing to show",
  rowHeight = 30,
}: DataGridProps<T, K>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const template = columns.map((c) => (c.grow ? `minmax(${c.width}px, 1fr)` : `${c.width}px`)).join(" ");
  const minWidth = columns.reduce((sum, c) => sum + c.width, 0);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 16,
  });

  // Keep the selected row in view when selection changes (keyboard / treemap).
  useEffect(() => {
    if (!selectedKey) return;
    const index = rows.findIndex((r) => rowKey(r) === selectedKey);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const headerClick = (col: Column<T, K>) => {
    if (!col.sortable || !onSortChange) return;
    const dir: SortDir = sort?.key === col.key ? (sort.dir === "desc" ? "asc" : "desc") : col.key === "name" ? "asc" : "desc";
    onSortChange({ key: col.key, dir });
  };

  return (
    <Box
      ref={scrollRef}
      className={classes.scroll}
      tabIndex={0}
      onKeyDown={onKeyDown}
      role="grid"
      aria-rowcount={rows.length}
    >
      <Box className={classes.header} style={{ gridTemplateColumns: template, minWidth }} role="row">
        {columns.map((col) => {
          const active = sort?.key === col.key;
          const SortIcon = sort?.dir === "asc" ? IconChevronUp : IconChevronDown;
          return (
            <UnstyledButton
              key={col.key}
              className={classes.headerCell}
              data-align={col.align ?? "left"}
              data-sortable={col.sortable || undefined}
              data-active={active || undefined}
              onClick={() => headerClick(col)}
              tabIndex={-1}
              role="columnheader"
              aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}
            >
              <span className={classes.headerLabel}>{col.title}</span>
              {active && <SortIcon size={12} stroke={2.5} />}
            </UnstyledButton>
          );
        })}
      </Box>

      {rows.length === 0 ? (
        <Center h={120}>
          <Text fz="sm" c="dimmed">
            {emptyMessage}
          </Text>
        </Center>
      ) : (
        <Box style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((item) => {
            const row = rows[item.index];
            const key = rowKey(row);
            return (
              <GridRow
                key={key}
                top={item.start}
                height={item.size}
                template={template}
                minWidth={minWidth}
                selected={key === selectedKey}
                odd={item.index % 2 === 1}
                onClick={() => onRowClick?.(row, item.index)}
                onDoubleClick={() => onRowDoubleClick?.(row)}
                onContextMenu={(e) => onRowContextMenu?.(e, row)}
              >
                {columns.map((col) => (
                  <Box key={col.key} className={classes.cell} data-align={col.align ?? "left"} role="gridcell">
                    {col.render(row)}
                  </Box>
                ))}
              </GridRow>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

interface GridRowProps {
  top: number;
  height: number;
  template: string;
  minWidth: number;
  selected: boolean;
  odd: boolean;
  children: ReactNode;
  onClick: () => void;
  onDoubleClick: () => void;
  onContextMenu: (e: MouseEvent) => void;
}

const GridRow = memo(function GridRow({ top, height, template, minWidth, selected, odd, children, ...handlers }: GridRowProps) {
  return (
    <Box
      className={classes.row}
      data-selected={selected || undefined}
      data-odd={odd || undefined}
      style={{ transform: `translateY(${top}px)`, height, gridTemplateColumns: template, minWidth }}
      role="row"
      aria-selected={selected}
      {...handlers}
    >
      {children}
    </Box>
  );
});
