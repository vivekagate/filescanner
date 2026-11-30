import {
  Badge,
  Box,
  Button,
  Card,
  Center,
  Group,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { IconFolderOpen } from "@tabler/icons-react";
import { scanService } from "../services/scanService";
import { useScanStore } from "../store/useScanStore";
import type { Volume } from "../types/scan";
import { formatBytes, formatPercent } from "../utils/format";
import classes from "./HomeView.module.css";
import { VolumeIcon } from "./VolumeIcon";

/** Landing screen: pick a volume or folder to scan. */
export function HomeView() {
  const volumes = useScanStore((s) => s.volumes);
  const loading = useScanStore((s) => s.volumesLoading);
  const error = useScanStore((s) => s.error);
  const startScan = useScanStore((s) => s.startScan);

  const browse = async () => {
    const path = await scanService.pickFolder();
    if (path) startScan(path);
  };

  return (
    <Center h="100%" p="xl" style={{ overflow: "auto" }}>
      <Stack w="100%" maw={880} gap="xl">
        <Stack gap={4}>
          <Title order={2}>What would you like to scan?</Title>
          <Text c="dimmed">Pick a drive to see what's taking up space, or choose a specific folder.</Text>
        </Stack>

        {error && (
          <Text c="red" fz="sm">
            {error}
          </Text>
        )}

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {loading && volumes.length === 0
            ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={118} radius="md" />)
            : volumes.map((v) => <VolumeCard key={v.id} volume={v} onScan={() => startScan(v.mountPoint)} />)}
        </SimpleGrid>

        <Group>
          <Button variant="default" leftSection={<IconFolderOpen size={16} />} onClick={browse}>
            Scan a folder…
          </Button>
        </Group>
      </Stack>
    </Center>
  );
}

function VolumeCard({ volume, onScan }: { volume: Volume; onScan: () => void }) {
  const used = volume.totalBytes - volume.freeBytes;
  const fraction = used / volume.totalBytes;
  const color = fraction > 0.9 ? "red" : fraction > 0.75 ? "orange" : "indigo";

  return (
    <UnstyledButton onClick={onScan} className={classes.cardButton}>
      <Card p="md" className={classes.card}>
        <Group wrap="nowrap" align="flex-start" gap="md">
          <ThemeIcon size={40} radius="md" variant="light" color={color}>
            <VolumeIcon kind={volume.kind} size={22} />
          </ThemeIcon>
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text fw={600} truncate>
                {volume.label}
              </Text>
              <Badge variant="light" color="gray" size="sm" radius="sm">
                {volume.fsType}
              </Badge>
            </Group>
            <Text fz="xs" c="dimmed" truncate ff="monospace">
              {volume.mountPoint}
            </Text>
            <Progress value={fraction * 100} color={color} size="sm" mt="sm" radius="xl" />
            <Group justify="space-between" mt={6}>
              <Text fz="xs" c="dimmed" className="tabular">
                {formatBytes(used)} used of {formatBytes(volume.totalBytes)}
              </Text>
              <Text fz="xs" fw={500} className="tabular">
                {formatPercent(fraction)}
              </Text>
            </Group>
          </Box>
        </Group>
      </Card>
    </UnstyledButton>
  );
}
