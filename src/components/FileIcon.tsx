import {
  IconBinary,
  IconDatabase,
  IconFile,
  IconFileCode,
  IconFileText,
  IconFileZip,
  IconFolderFilled,
  IconMovie,
  IconMusic,
  IconPhoto,
  IconSettings,
} from "@tabler/icons-react";
import type { FileCategory, ScanNode } from "../types/scan";
import { describeExtension } from "../utils/fileTypes";

const CATEGORY_ICON: Record<FileCategory, typeof IconFile> = {
  image: IconPhoto,
  video: IconMovie,
  audio: IconMusic,
  document: IconFileText,
  archive: IconFileZip,
  code: IconFileCode,
  executable: IconBinary,
  system: IconSettings,
  data: IconDatabase,
  other: IconFile,
};

export function FileIcon({ node, color, size = 16 }: { node: ScanNode; color?: string; size?: number }) {
  if (node.kind === "directory") {
    return <IconFolderFilled size={size} color="var(--mantine-color-yellow-5)" style={{ flexShrink: 0 }} />;
  }
  const Icon = CATEGORY_ICON[describeExtension(node.extension ?? "").category];
  return <Icon size={size} color={color} stroke={1.75} style={{ flexShrink: 0 }} />;
}
