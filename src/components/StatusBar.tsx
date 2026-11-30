import { Badge, Group, Text } from "@mantine/core";
import { useScanStore } from "../store/useScanStore";
import { formatBytes, formatDuration, formatNumber } from "../utils/format";

export function StatusBar() {
  const status = useScanStore((s) => s.status);
  const progress = useScanStore((s) => s.progress);
  const result = useScanStore((s) => s.result);
  const selected = useScanStore((s) => (s.selectedId ? s.nodes.get(s.selectedId) : undefined));

  let message = "Ready";
  if (status === "scanning") {
    message = `Scanning… ${formatNumber(progress?.filesScanned ?? 0)} files`;
  } else if (status === "error") {
    message = "Scan failed";
  } else if (result) {
    message = `${formatNumber(result.summary.fileCount)} files in ${formatDuration(result.summary.durationMs)}`;
  }

  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="md">
      <Text fz="xs" c="dimmed" style={{ flexShrink: 0 }}>
        {message}
      </Text>
      {selected && (
        <Text fz="xs" c="dimmed" truncate ff="monospace" style={{ flex: 1, textAlign: "center" }} data-selectable>
          {selected.path} · {formatBytes(selected.size)}
        </Text>
      )}
      <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
        <Badge size="xs" variant="light" color="yellow" radius="sm">
          Demo data
        </Badge>
        <Text fz="xs" c="dimmed">
          v0.1.0
        </Text>
      </Group>
    </Group>
  );
}
