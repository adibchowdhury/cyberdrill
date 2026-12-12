import { isRackPlacement, type EnvironmentConfig } from "@/lib/workplace/types";

export function validateEnvironment(config: EnvironmentConfig) {
  const fail = (message: string) => {
    throw new Error(`Workplace config "${config.id}": ${message}`);
  };
  const seen = new Set<string>();
  const claim = (id: string, label: string) => {
    if (!id) fail(`${label} is missing an id.`);
    if (seen.has(id)) fail(`duplicate id ${id}.`);
    seen.add(id);
  };

  const rooms = new Set<string>();
  for (const room of config.rooms) {
    claim(room.id, "room");
    rooms.add(room.id);
    if (room.bounds.min[0] >= room.bounds.max[0] || room.bounds.min[1] >= room.bounds.max[1]) {
      fail(`room ${room.id} has empty bounds.`);
    }
  }

  const racks = new Map<string, (typeof config.racks)[number]>();
  for (const rack of config.racks) {
    claim(rack.id, "rack");
    if (!rooms.has(rack.roomId)) fail(`rack ${rack.id} references missing room ${rack.roomId}.`);
    if (rack.units < 1) fail(`rack ${rack.id} has no units.`);
    racks.set(rack.id, rack);
  }

  const portOwner = new Map<string, string>();
  for (const device of config.devices) {
    claim(device.id, "device");
    if (!rooms.has(device.roomId)) fail(`device ${device.id} references missing room ${device.roomId}.`);
    for (const part of device.components) claim(part.id, "component");
    for (const port of device.ports) {
      claim(port.id, "port");
      portOwner.set(port.id, device.id);
    }
    if (isRackPlacement(device.placement)) {
      const rack = racks.get(device.placement.rackId);
      if (!rack) fail(`device ${device.id} references missing rack ${device.placement.rackId}.`);
      else if (rack.roomId !== device.roomId) {
        fail(`device ${device.id} is in ${device.roomId} but rack ${rack.id} is in ${rack.roomId}.`);
      }
    }
  }

  const occupied = new Map<string, { id: string; start: number; end: number }[]>();
  for (const device of config.devices) {
    if (!isRackPlacement(device.placement)) continue;
    const rack = racks.get(device.placement.rackId);
    if (!rack) continue;
    const start = device.placement.uPosition;
    const end = device.placement.uPosition + device.placement.uHeight - 1;
    if (start < 1 || end > rack.units) {
      fail(`device ${device.id} occupies U${start}-U${end} outside ${rack.id} (1-${rack.units}).`);
    }
    const slots = occupied.get(rack.id) ?? [];
    for (const other of slots) {
      if (start <= other.end && end >= other.start) {
        fail(`devices ${other.id} and ${device.id} overlap in ${rack.id} around U${Math.max(start, other.start)}.`);
      }
    }
    slots.push({ id: device.id, start, end });
    occupied.set(rack.id, slots);
  }

  for (const link of config.links) {
    claim(link.id, "link");
    for (const end of [link.from, link.to]) {
      const owner = portOwner.get(end.portId);
      if (!owner) fail(`link ${link.id} references missing port ${end.portId}.`);
      else if (owner !== end.deviceId) fail(`link ${link.id} port ${end.portId} belongs to ${owner}, not ${end.deviceId}.`);
    }
    if (link.from.portId === link.to.portId) fail(`link ${link.id} loops a single port.`);
  }
}
