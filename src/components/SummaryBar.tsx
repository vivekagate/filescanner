import { Badge, Box, Divider, Group, Progress, Stack, Text, Tooltip } from "@mantine/core";
import { useScanStore } from "../store/useScanStore";
import { formatBytes, formatDateTime, formatDuration, formatNumber } from "../utils/format";
import { VolumeIcon } from "./VolumeIcon";

/** Strip under the header summarising the current scan. */
export function SummaryBar() {
  const result = useScanStore((s) => s.result);
  if (!result) return null;
  const { summary } = result;
  const vol = summary.volume;

  return (
    <Group px="md" py={10} gap="lg" wrap="nowrap" style={{ overflowX: "auto" }}>
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flexShrink: 1 }}>
        <VolumeIcon kind={vol?.kind} />
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            <Text fw={600} fz="sm" truncate>
              {vol?.label ?? "Folder"}
            </Text>
            {vol && (
              <Badge size="xs" variant="light" color="gray" radius="sm">
                {vol.fsType}
              </Badge>
            )}
          </Group>
          <Text fz="xs" c="dimmed" ff="monospace" truncate data-selectable>
            {summary.rootPath}
          </Text>
        </Stack>
      </Group>

      {vol && (
        <>
          <Divider orientation="vertical" />
          <DiskUsage
            scanned={summary.allocatedBytes}
            total={vol.totalBytes}
            free={vol.freeBytes}
          />
        </>
      )}

      <Divider orientation="vertical" />
      <Stat label="Scanned" value={formatBytes(summary.totalBytes)} />
      <Stat label="Files" value={formatNumber(summary.fileCount)} />
      <Stat label="Folders" value={formatNumber(summary.folderCount)} />
      <Stat
        label="Duration"
        value={formatDuration(summary.durationMs)}
        hint={`Finished ${formatDateTime(summary.finishedAt)}`}
      />
    </Group>
  );
}

function DiskUsage({ scanned, total, free }: { scanned: number; total: number; free: number }) {
  const other = Math.max(0, total - free - scanned);
  const pct = (n: number) => (n / total) * 100;
  return (
    <Stack gap={4} style={{ minWidth: 220, flexShrink: 0 }}>
      <Group justify="space-between" gap="md">
        <Text fz="xs" c="dimmed">
          Disk usage
        </Text>
        <Text fz="xs" className="tabular">
          <b>{formatBytes(free)}</b> free of {formatBytes(total)}
        </Text>
      </Group>
      <Progress.Root size="md" radius="xl">
        <Tooltip label={`Scanned: ${formatBytes(scanned)}`}>
          <Progress.Section value={pct(scanned)} color="indigo" />
        </Tooltip>
        <Tooltip label={`Other: ${formatBytes(other)}`}>
          <Progress.Section value={pct(other)} color="gray.5" />
        </Tooltip>
      </Progress.Root>
    </Stack>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const body = (
    <Box style={{ flexShrink: 0 }}>
      <Text fz={10} c="dimmed" tt="uppercase" fw={600} lts={0.5}>
        {label}
      </Text>
      <Text fz="sm" fw={600} className="tabular">
        {value}
      </Text>
    </Box>
  );
  return hint ? <Tooltip label={hint}>{body}</Tooltip> : body;
}
