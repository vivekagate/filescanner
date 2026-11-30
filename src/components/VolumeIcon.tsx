import { IconCloud, IconDeviceDesktop, IconServer, IconUsb } from "@tabler/icons-react";
import type { VolumeKind } from "../types/scan";

const ICONS = {
  system: IconDeviceDesktop,
  internal: IconServer,
  external: IconUsb,
  network: IconCloud,
} as const;

export function VolumeIcon({ kind, size = 20 }: { kind?: VolumeKind; size?: number }) {
  const Icon = ICONS[kind ?? "internal"];
  return <Icon size={size} stroke={1.75} />;
}
