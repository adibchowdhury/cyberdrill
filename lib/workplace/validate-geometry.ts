import { deviceFrame, rackFootprint, rackStyle, RAIL_OPENING, worldPoint } from "@/lib/workplace/placement";
import { isRackPlacement, type EnvironmentConfig, type Room } from "@/lib/workplace/types";

const FLOOR_Y = 0;
const WALL = 0.075;

function quarterTurn(radians: number) {
  const turns = radians / (Math.PI / 2);
  return Math.abs(turns - Math.round(turns)) < 1e-3;
}

function roomOf(config: EnvironmentConfig, roomId: string) {
  return config.rooms.find((room) => room.id === roomId) ?? null;
}

function insideRoom(room: Room, x: number, z: number, pad = 0) {
  return x >= room.bounds.min[0] + pad && x <= room.bounds.max[0] - pad && z >= room.bounds.min[1] + pad && z <= room.bounds.max[1] - pad;
}

function wallDistance(room: Room, x: number, z: number) {
  const faces = [
    Math.abs(x - (room.bounds.min[0] + WALL)),
    Math.abs(x - (room.bounds.max[0] - WALL)),
    Math.abs(z - (room.bounds.min[1] + WALL)),
    Math.abs(z - (room.bounds.max[1] - WALL)),
  ];
  return Math.min(...faces);
}

export function validateGeometry(config: EnvironmentConfig): string[] {
  const errors: string[] = [];
  const fail = (id: string, reason: string) => errors.push(`${id} ${reason}`);

  for (const rack of config.racks) {
    const room = roomOf(config, rack.roomId);
    if (!room) continue;
    if (Math.abs(rack.position[1] - FLOOR_Y) > 0.01) fail(rack.id, "does not sit on the floor");
    if (!quarterTurn(rack.rotationY)) fail(rack.id, "rotation is not a multiple of 90 degrees");
    const footprint = rackFootprint(rack);
    const corners: [number, number][] = [
      [-footprint.width / 2, -footprint.depth / 2],
      [footprint.width / 2, -footprint.depth / 2],
      [-footprint.width / 2, footprint.depth / 2],
      [footprint.width / 2, footprint.depth / 2],
    ];
    for (const corner of corners) {
      const point = worldPoint({ position: rack.position, rotationY: rack.rotationY, size: [0, 0, 0] }, [corner[0], 0, corner[1]]);
      if (!insideRoom(room, point[0], point[2])) fail(rack.id, "footprint leaves its room");
    }
  }

  const occupied = new Map<string, { id: string; start: number; end: number }[]>();
  for (const device of config.devices) {
    const placement = device.placement;
    if (!isRackPlacement(placement)) continue;
    const rack = config.racks.find((item) => item.id === placement.rackId);
    if (!rack) continue;
    const frame = deviceFrame(config, device);
    if (placement.uHeight <= 8 && !(frame.size[1] < frame.size[0])) fail(device.id, "is not a horizontal rack mount");
    const half = frame.size[0] / 2;
    if (half - RAIL_OPENING / 2 > 0.001) fail(device.id, "extends outside the rail opening");
    const style = rackStyle(rack);
    if (style !== "cabinet") {
      const depth = style === "two-post" ? 0 : rackFootprint(rack).depth / 2 - frame.size[2] / 2;
      const front = depth + frame.size[2] / 2;
      const rail = style === "two-post" ? 0 : rackFootprint(rack).depth / 2;
      if (style === "four-post-open" && Math.abs(front - rail) > 0.002) fail(device.id, "front is not flush with the front rails");
    }
    const start = placement.uPosition;
    const end = start + placement.uHeight - 1;
    const slots = occupied.get(rack.id) ?? [];
    for (const other of slots) {
      if (start <= other.end && end >= other.start) fail(device.id, `overlaps ${other.id}`);
    }
    slots.push({ id: device.id, start, end });
    occupied.set(rack.id, slots);
  }

  for (const device of config.devices) {
    const placement = device.placement;
    if (device.roomId !== "network" || isRackPlacement(placement)) continue;
    const room = roomOf(config, device.roomId);
    if (!room) continue;
    const frame = deviceFrame(config, device);
    if (!quarterTurn(placement.rotationY)) fail(device.id, "rotation is not a multiple of 90 degrees");
    const cos = Math.cos(frame.rotationY);
    const sin = Math.sin(frame.rotationY);
    const hx = Math.abs(frame.size[0] / 2 * cos) + Math.abs(frame.size[2] / 2 * sin);
    const hz = Math.abs(frame.size[0] / 2 * sin) + Math.abs(frame.size[2] / 2 * cos);
    const minX = frame.position[0] - hx;
    const maxX = frame.position[0] + hx;
    const minZ = frame.position[2] - hz;
    const maxZ = frame.position[2] + hz;
    const minY = frame.position[1] - frame.size[1] / 2;
    const wallMounted = device.kind === "fiber-enclosure" || device.kind === "patch-panel" || device.kind === "badge-reader";
    if (wallMounted) {
      const nearest = Math.min(wallDistance(room, minX, frame.position[2]), wallDistance(room, maxX, frame.position[2]), wallDistance(room, frame.position[0], minZ), wallDistance(room, frame.position[0], maxZ));
      if (nearest > 0.05) fail(device.id, "is not mounted on a wall");
      if (!insideRoom(room, frame.position[0], frame.position[2])) fail(device.id, "is outside its room");
    } else if (Math.abs(minY - FLOOR_Y) > 0.01) {
      fail(device.id, "does not sit on the floor");
    } else if (!insideRoom(room, minX, minZ) || !insideRoom(room, maxX, maxZ)) {
      fail(device.id, "footprint leaves its room");
    }
  }

  for (const device of config.devices) {
    const placement = device.placement;
    if (isRackPlacement(placement)) continue;
    if (device.kind !== "workstation" && device.kind !== "laptop" && device.kind !== "conference-table") continue;
    if (!quarterTurn(placement.rotationY)) fail(device.id, "rotation is not a multiple of 90 degrees");
  }

  return errors;
}
