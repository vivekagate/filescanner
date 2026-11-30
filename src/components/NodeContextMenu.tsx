import { Menu } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconCopy,
  IconExternalLink,
  IconFolderOpen,
  IconListTree,
  IconTrash,
  IconZoomIn,
} from "@tabler/icons-react";
import { useCallback, useState } from "react";
import type { MouseEvent } from "react";
import { scanService } from "../services/scanService";
import { useScanStore } from "../store/useScanStore";
import type { ScanNode } from "../types/scan";

interface MenuState {
  x: number;
  y: number;
  node: ScanNode;
}

/** Right-click menu for any file/folder row or treemap tile. */
export function useNodeContextMenu() {
  const [state, setState] = useState<MenuState | null>(null);
  const select = useScanStore((s) => s.select);
  const setFocus = useScanStore((s) => s.setFocus);

  const open = useCallback(
    (event: MouseEvent, node: ScanNode) => {
      event.preventDefault();
      select(node.id, { reveal: true });
      setState({ x: event.clientX, y: event.clientY, node });
    },
    [select],
  );

  const node = state?.node;
  const isDir = node?.kind === "directory";

  const copyPath = async () => {
    if (!node) return;
    try {
      await navigator.clipboard.writeText(node.path);
      notifications.show({ message: "Path copied to clipboard", color: "teal" });
    } catch {
      notifications.show({ message: "Couldn't access the clipboard", color: "red" });
    }
  };

  const menu = (
    <Menu
      opened={state !== null}
      onChange={(o) => !o && setState(null)}
      position="bottom-start"
      offset={2}
      width={220}
    >
      <Menu.Target>
        <div style={{ position: "fixed", left: state?.x ?? 0, top: state?.y ?? 0, width: 1, height: 1 }} />
      </Menu.Target>
      <Menu.Dropdown>
        {node && <Menu.Label style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{node.name}</Menu.Label>}
        <Menu.Item leftSection={<IconExternalLink size={16} />} onClick={() => node && scanService.openPath(node.path)}>
          Open
        </Menu.Item>
        <Menu.Item
          leftSection={<IconFolderOpen size={16} />}
          onClick={() => node && scanService.revealInFileManager(node.path)}
        >
          Show in file manager
        </Menu.Item>
        <Menu.Item leftSection={<IconCopy size={16} />} onClick={copyPath}>
          Copy path
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          leftSection={<IconZoomIn size={16} />}
          disabled={!isDir}
          onClick={() => node && setFocus(node.id)}
        >
          Zoom treemap here
        </Menu.Item>
        <Menu.Item
          leftSection={<IconListTree size={16} />}
          onClick={() => node && select(node.id, { reveal: true })}
        >
          Reveal in folder tree
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item color="red" leftSection={<IconTrash size={16} />} disabled>
          Move to trash
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  return { open, menu };
}
