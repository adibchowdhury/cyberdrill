import { baseline } from "@/lib/workplace/environments/baseline";
import type { Device, EnvironmentConfig, Port, Rack } from "@/lib/workplace/types";
import { validateGeometry } from "@/lib/workplace/validate-geometry";

if (process.env.NODE_ENV !== "production") {
  for (const message of validateGeometry(baseline)) console.error(message);
}

export type IndexedEnvironment = {
  config: EnvironmentConfig;
  racks: Map<string, Rack>;
  devices: Map<string, Device>;
  ports: Map<string, { device: Device; port: Port }>;
};

export function indexEnvironment(config: EnvironmentConfig): IndexedEnvironment {
  const racks = new Map(config.racks.map((rack) => [rack.id, rack]));
  const devices = new Map(config.devices.map((device) => [device.id, device]));
  const ports = new Map<string, { device: Device; port: Port }>();
  for (const device of config.devices) {
    for (const port of device.ports) ports.set(port.id, { device, port });
  }
  return { config, racks, devices, ports };
}

const catalog: Record<string, IndexedEnvironment> = {
  baseline: indexEnvironment(baseline),
};

export function resolveEnvironment(id: string | null | undefined) {
  return (id && catalog[id]) || catalog.baseline;
}

export function peerOf(env: IndexedEnvironment, deviceId: string, portId: string) {
  const link = env.config.links.find(
    (item) =>
      (item.from.deviceId === deviceId && item.from.portId === portId) ||
      (item.to.deviceId === deviceId && item.to.portId === portId),
  );
  if (!link) return null;
  const other = link.from.portId === portId && link.from.deviceId === deviceId ? link.to : link.from;
  const device = env.devices.get(other.deviceId);
  const port = device?.ports.find((item) => item.id === other.portId);
  if (!device || !port) return null;
  return { link, device, port };
}
