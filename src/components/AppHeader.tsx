import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  Select,
  Text,
  ThemeIcon,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import {
  IconChartTreemap,
  IconDeviceDesktop,
  IconDots,
  IconFolderOpen,
  IconHome,
  IconInfoCircle,
  IconMoon,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconRefresh,
  IconSun,
} from "@tabler/icons-react";
import { useMemo } from "react";
import { scanService } from "../services/scanService";
import { useScanStore } from "../store/useScanStore";
import { formatBytes } from "../utils/format";
import { VolumeIcon } from "./VolumeIcon";

export function AppHeader() {
  const volumes = useScanStore((s) => s.volumes);
  const target = useScanStore((s) => s.target);
  const status = useScanStore((s) => s.status);
  const hasResult = useScanStore((s) => s.result !== null);
  const { setTarget, startScan, cancelScan, closeResult } = useScanStore.getState();
  const scanning = status === "scanning";

  const options = useMemo(() => {
    const items = volumes.map((v) => ({
      value: v.mountPoint,
      label: `${v.label} (${v.mountPoint})`,
    }));
    if (target && !volumes.some((v) => v.mountPoint === target)) {
      items.push({ value: target, label: target });
    }
    return items;
  }, [volumes, target]);

  const browse = async () => {
    const path = await scanService.pickFolder();
    if (path) startScan(path);
  };

  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="md">
      <Group gap="xs" wrap="nowrap">
        <ThemeIcon size={30} radius="md" variant="gradient" gradient={{ from: "indigo", to: "cyan", deg: 135 }}>
          <IconChartTreemap size={18} />
        </ThemeIcon>
        <Text fw={650} fz="md" visibleFrom="sm">
          FileScanner
        </Text>
      </Group>

      <Group gap="xs" wrap="nowrap" style={{ flex: 1, maxWidth: 640 }}>
        {hasResult && (
          <Tooltip label="Home">
            <ActionIcon size="lg" onClick={closeResult} disabled={scanning} aria-label="Home">
              <IconHome size={18} />
            </ActionIcon>
          </Tooltip>
        )}
        <Select
          style={{ flex: 1 }}
          data={options}
          value={target}
          onChange={setTarget}
          disabled={scanning}
          allowDeselect={false}
          placeholder="Choose a drive or folder"
          aria-label="Location to scan"
          leftSection={<VolumeIcon kind={volumes.find((v) => v.mountPoint === target)?.kind} size={16} />}
          renderOption={({ option }) => {
            const v = volumes.find((x) => x.mountPoint === option.value);
            return (
              <Group gap="sm" wrap="nowrap" w="100%">
                <VolumeIcon kind={v?.kind} size={16} />
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Text fz="sm" truncate>
                    {v ? v.label : option.label}
                  </Text>
                  <Text fz="xs" c="dimmed" truncate>
                    {v ? `${v.mountPoint} · ${formatBytes(v.freeBytes)} free of ${formatBytes(v.totalBytes)}` : "Folder"}
                  </Text>
                </Box>
              </Group>
            );
          }}
        />
        <Tooltip label="Scan a folder…">
          <ActionIcon size="lg" variant="default" onClick={browse} disabled={scanning} aria-label="Browse for folder">
            <IconFolderOpen size={18} />
          </ActionIcon>
        </Tooltip>
        {scanning ? (
          <Button color="red" variant="light" leftSection={<IconPlayerStopFilled size={14} />} onClick={cancelScan}>
            Stop
          </Button>
        ) : (
          <Button
            leftSection={hasResult ? <IconRefresh size={16} /> : <IconPlayerPlayFilled size={14} />}
            onClick={() => startScan()}
            disabled={!target}
          >
            {hasResult ? "Rescan" : "Scan"}
          </Button>
        )}
      </Group>

      <Group gap={4} wrap="nowrap">
        <ColorSchemeToggle />
        <Menu position="bottom-end">
          <Menu.Target>
            <ActionIcon size="lg" aria-label="More">
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconInfoCircle size={16} />} disabled>
              About FileScanner
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Group>
  );
}

function ColorSchemeToggle() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme("light");
  const Icon = colorScheme === "auto" ? IconDeviceDesktop : computed === "dark" ? IconMoon : IconSun;
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <ActionIcon size="lg" aria-label="Theme">
          <Icon size={18} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconSun size={16} />} onClick={() => setColorScheme("light")}>
          Light
        </Menu.Item>
        <Menu.Item leftSection={<IconMoon size={16} />} onClick={() => setColorScheme("dark")}>
          Dark
        </Menu.Item>
        <Menu.Item leftSection={<IconDeviceDesktop size={16} />} onClick={() => setColorScheme("auto")}>
          System
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
