import { Button, Card, Center, Group, Loader, Progress, SimpleGrid, Stack, Text } from "@mantine/core";
import { IconPlayerStopFilled } from "@tabler/icons-react";
import { useScanStore } from "../store/useScanStore";
import { formatBytes, formatDuration, formatNumber, formatPercent } from "../utils/format";

/** Live progress while a scan runs. */
export function ScanningView() {
  const progress = useScanStore((s) => s.progress);
  const target = useScanStore((s) => s.target);
  const cancelScan = useScanStore((s) => s.cancelScan);
  const fraction = progress?.fraction ?? null;

  return (
    <Center h="100%" p="xl">
      <Card p="xl" w="100%" maw={560} shadow="sm">
        <Stack gap="lg">
          <Group gap="md" wrap="nowrap">
            <Loader size="sm" />
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Text fw={600}>Scanning {target}</Text>
              <Text fz="xs" c="dimmed" truncate ff="monospace" data-selectable>
                {progress?.currentPath ?? "Preparing…"}
              </Text>
            </Stack>
          </Group>

          <Stack gap={6}>
            <Progress
              value={fraction == null ? 100 : fraction * 100}
              animated={fraction == null}
              striped={fraction == null}
              size="md"
              radius="xl"
              transitionDuration={150}
            />
            <Group justify="space-between">
              <Text fz="xs" c="dimmed">
                {fraction == null ? "Counting…" : `${formatPercent(fraction)} complete`}
              </Text>
              <Text fz="xs" c="dimmed" className="tabular">
                {formatDuration(progress?.elapsedMs ?? 0)}
              </Text>
            </Group>
          </Stack>

          <SimpleGrid cols={3}>
            <Metric label="Files" value={formatNumber(progress?.filesScanned ?? 0)} />
            <Metric label="Folders" value={formatNumber(progress?.foldersScanned ?? 0)} />
            <Metric label="Size" value={formatBytes(progress?.bytesScanned ?? 0)} />
          </SimpleGrid>

          <Group justify="flex-end">
            <Button
              variant="default"
              color="red"
              leftSection={<IconPlayerStopFilled size={14} />}
              onClick={cancelScan}
            >
              Stop scan
            </Button>
          </Group>
        </Stack>
      </Card>
    </Center>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Stack gap={2}>
      <Text fz="xs" c="dimmed" tt="uppercase" fw={600} lts={0.4}>
        {label}
      </Text>
      <Text fz="lg" fw={600} className="tabular">
        {value}
      </Text>
    </Stack>
  );
}
