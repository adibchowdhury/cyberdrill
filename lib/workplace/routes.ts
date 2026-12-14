import { BUILDING, deviceFrame } from "@/lib/workplace/placement";
import type { Device, EnvironmentConfig, Link, Room } from "@/lib/workplace/types";
import { WALLS } from "@/lib/workplace/walls";

export const ROUTE_Y = 2.7;

type Point = [number, number, number];
type Node = { x: number; z: number; room: string | null };

const graphs = new WeakMap<EnvironmentConfig, { nodes: Node[]; neighbors: number[][]; deviceIndex: Map<string, number> }>();
const paths = new WeakMap<EnvironmentConfig, Map<string, Point[]>>();

function roomOf(rooms: Room[], x: number, z: number) {
  return rooms.find((room) => x > room.bounds.min[0] + 0.04 && x < room.bounds.max[0] - 0.04 && z > room.bounds.min[1] + 0.04 && z < room.bounds.max[1] - 0.04) ?? null;
}

function inBuilding(x: number, z: number) {
  return x > BUILDING.minX + 0.02 && x < BUILDING.maxX - 0.02 && z > BUILDING.minZ + 0.02 && z < BUILDING.maxZ - 0.02;
}

function crossesInteriorWall(ax: number, az: number, bx: number, bz: number) {
  for (const wall of WALLS) {
    if (wall.exterior) continue;
    const horizontal = wall.axis === "z";
    const dx = bx - ax;
    const dz = bz - az;
    const denom = horizontal ? dz : dx;
    if (Math.abs(denom) < 1e-8) continue;
    const t = horizontal ? (wall.at - az) / dz : (wall.at - ax) / dx;
    if (t <= 0.03 || t >= 0.97) continue;
    const along = horizontal ? ax + dx * t : az + dz * t;
    if (along < wall.from - 0.02 || along > wall.to + 0.02) continue;
    const open = wall.openings.some((opening) => opening.kind === "door" && Math.abs(along - opening.center) <= opening.width / 2 + 0.08);
    if (!open) return true;
  }
  return false;
}

function subtract(from: number, to: number, gaps: { start: number; end: number }[]) {
  const ordered = gaps.filter((gap) => gap.end > from && gap.start < to).sort((a, b) => a.start - b.start);
  const parts: [number, number][] = [];
  let cursor = from;
  for (const gap of ordered) {
    const start = Math.max(gap.start, from);
    const end = Math.min(gap.end, to);
    if (start - cursor > 0.05) parts.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (to - cursor > 0.05) parts.push([cursor, to]);
  return parts;
}

function portals(rooms: Room[]) {
  const found: { x: number; z: number }[] = [];
  const add = (x: number, z: number) => {
    if (found.some((item) => Math.hypot(item.x - x, item.z - z) < 0.35)) return;
    found.push({ x, z });
  };
  for (const wall of WALLS) {
    for (const opening of wall.openings) {
      if (opening.kind !== "door") continue;
      add(wall.axis === "z" ? opening.center : wall.at, wall.axis === "z" ? wall.at : opening.center);
    }
  }
  for (const room of rooms) {
    const edges = [
      { axis: "z" as const, at: room.bounds.min[1], from: room.bounds.min[0], to: room.bounds.max[0], inward: -1 },
      { axis: "z" as const, at: room.bounds.max[1], from: room.bounds.min[0], to: room.bounds.max[0], inward: 1 },
      { axis: "x" as const, at: room.bounds.min[0], from: room.bounds.min[1], to: room.bounds.max[1], inward: -1 },
      { axis: "x" as const, at: room.bounds.max[0], from: room.bounds.min[1], to: room.bounds.max[1], inward: 1 },
    ];
    for (const edge of edges) {
      const covered = WALLS.filter((wall) => wall.axis === edge.axis && Math.abs(wall.at - edge.at) < 0.08).map((wall) => ({
        start: wall.from,
        end: wall.to,
      }));
      for (const [start, end] of subtract(edge.from, edge.to, covered)) {
        if (end - start < 0.7) continue;
        const mid = (start + end) / 2;
        const x = edge.axis === "z" ? mid : edge.at;
        const z = edge.axis === "z" ? edge.at : mid;
        const outX = edge.axis === "x" ? x + edge.inward * 0.35 : x;
        const outZ = edge.axis === "z" ? z + edge.inward * 0.35 : z;
        if (!inBuilding(outX, outZ) || roomOf(rooms, outX, outZ)) continue;
        add(x, z);
      }
    }
  }
  for (const room of rooms) {
    const cx = (room.bounds.min[0] + room.bounds.max[0]) / 2;
    const cz = (room.bounds.min[1] + room.bounds.max[1]) / 2;
    if (inBuilding(cx, cz)) continue;
    const x = Math.min(BUILDING.maxX, Math.max(BUILDING.minX, cx));
    const z = Math.min(BUILDING.maxZ, Math.max(BUILDING.minZ, cz));
    add(x, z);
  }
  return found;
}

function buildGraph(config: EnvironmentConfig) {
  const rooms = config.rooms;
  const nodes: Node[] = [];
  const deviceIndex = new Map<string, number>();
  const centerIndex = new Map<string, number>();
  const push = (node: Node) => {
    nodes.push(node);
    return nodes.length - 1;
  };
  for (const room of rooms) {
    const cx = (room.bounds.min[0] + room.bounds.max[0]) / 2;
    const cz = (room.bounds.min[1] + room.bounds.max[1]) / 2;
    centerIndex.set(room.id, push({ x: cx, z: cz, room: room.id }));
  }
  for (const device of config.devices) {
    const frame = deviceFrame(config, device);
    deviceIndex.set(device.id, push({ x: frame.position[0], z: frame.position[2], room: device.roomId }));
  }
  const portalIndex: number[] = [];
  for (const portal of portals(rooms)) {
    const index = push({ x: portal.x, z: portal.z, room: null });
    portalIndex.push(index);
    for (const sign of [-1, 1]) {
      for (const axis of ["x", "z"] as const) {
        const x = portal.x + (axis === "x" ? sign * 0.45 : 0);
        const z = portal.z + (axis === "z" ? sign * 0.45 : 0);
        const room = roomOf(rooms, x, z);
        if (room) push({ x, z, room: room.id });
        else if (inBuilding(x, z) || !roomOf(rooms, portal.x, portal.z)) push({ x, z, room: null });
      }
    }
  }
  for (let x = 1; x < BUILDING.maxX; x += 1.6) {
    for (let z = 1; z < BUILDING.maxZ; z += 1.6) {
      if (!roomOf(rooms, x, z) && inBuilding(x, z)) push({ x, z, room: null });
    }
  }
  const neighbors: number[][] = nodes.map(() => []);
  const link = (a: number, b: number) => {
    if (a === b || neighbors[a]?.includes(b)) return;
    neighbors[a]?.push(b);
    neighbors[b]?.push(a);
  };
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      if (!a || !b) continue;
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      if (a.room && a.room === b.room) {
        if (distance < 18 && !crossesInteriorWall(a.x, a.z, b.x, b.z)) link(i, j);
        continue;
      }
      if (a.room || b.room) continue;
      if (distance > 2.3) continue;
      if (crossesInteriorWall(a.x, a.z, b.x, b.z)) continue;
      let blocked = false;
      for (let step = 1; step < 5; step += 1) {
        const t = step / 5;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        if (roomOf(rooms, x, z)) blocked = true;
      }
      if (!blocked) link(i, j);
    }
  }
  for (const index of portalIndex) {
    const portal = nodes[index];
    if (!portal) continue;
    for (let other = 0; other < nodes.length; other += 1) {
      const node = nodes[other];
      if (!node || node.room === null) continue;
      if (Math.hypot(node.x - portal.x, node.z - portal.z) < 0.7) link(index, other);
    }
  }
  for (const [roomId, center] of centerIndex) {
    const hub = nodes[center];
    if (!hub) continue;
    for (const device of config.devices) {
      if (device.roomId !== roomId) continue;
      const index = deviceIndex.get(device.id);
      if (index === undefined) continue;
      const node = nodes[index];
      if (!node || crossesInteriorWall(hub.x, hub.z, node.x, node.z)) continue;
      link(center, index);
    }
    if (inBuilding(hub.x, hub.z)) continue;
    let nearest = -1;
    let best = Number.POSITIVE_INFINITY;
    nodes.forEach((node, index) => {
      if (node.room !== null || index === center) return;
      let blocked = false;
      for (let step = 1; step < 6; step += 1) {
        const t = step / 6;
        const x = hub.x + (node.x - hub.x) * t;
        const z = hub.z + (node.z - hub.z) * t;
        const occupied = roomOf(rooms, x, z);
        if (occupied && occupied.id !== roomId) blocked = true;
      }
      if (blocked || crossesInteriorWall(hub.x, hub.z, node.x, node.z)) return;
      const distance = Math.hypot(node.x - hub.x, node.z - hub.z);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    if (nearest >= 0) link(center, nearest);
  }
  return { nodes, neighbors, deviceIndex };
}

function graphFor(config: EnvironmentConfig) {
  const cached = graphs.get(config);
  if (cached) return cached;
  const built = buildGraph(config);
  graphs.set(config, built);
  return built;
}

function shortest(neighbors: number[][], nodes: Node[], start: number, goal: number) {
  const count = neighbors.length;
  const dist = new Float64Array(count);
  const prev = new Int32Array(count);
  const used = new Uint8Array(count);
  dist.fill(Number.POSITIVE_INFINITY);
  prev.fill(-1);
  dist[start] = 0;
  for (;;) {
    let best = Number.POSITIVE_INFINITY;
    let current = -1;
    for (let index = 0; index < count; index += 1) {
      if (!used[index] && dist[index] < best) {
        best = dist[index];
        current = index;
      }
    }
    if (current < 0 || current === goal) break;
    used[current] = 1;
    const from = nodes[current];
    for (const next of neighbors[current] ?? []) {
      const to = nodes[next];
      if (!from || !to) continue;
      const weight = Math.hypot(from.x - to.x, from.z - to.z);
      if (dist[current] + weight < dist[next]) {
        dist[next] = dist[current] + weight;
        prev[next] = current;
      }
    }
  }
  if (!Number.isFinite(dist[goal])) return null;
  const order: number[] = [];
  for (let cursor = goal; cursor >= 0; cursor = prev[cursor] ?? -1) order.push(cursor);
  order.reverse();
  return order;
}

function anchor(config: EnvironmentConfig, device: Device): Point {
  const frame = deviceFrame(config, device);
  return [frame.position[0], frame.position[1] + frame.size[1] / 2, frame.position[2]];
}

function simplify(points: Point[]) {
  const kept: Point[] = [];
  for (const point of points) {
    const last = kept[kept.length - 1];
    if (last && Math.hypot(last[0] - point[0], last[1] - point[1], last[2] - point[2]) < 0.04) continue;
    const previous = kept[kept.length - 2];
    if (last && previous) {
      const abx = last[0] - previous[0];
      const aby = last[1] - previous[1];
      const abz = last[2] - previous[2];
      const bcx = point[0] - last[0];
      const bcy = point[1] - last[1];
      const bcz = point[2] - last[2];
      const cross = Math.hypot(aby * bcz - abz * bcy, abz * bcx - abx * bcz, abx * bcy - aby * bcx);
      const scale = Math.hypot(abx, aby, abz) * Math.hypot(bcx, bcy, bcz);
      if (scale > 0 && cross / scale < 0.02) {
        kept[kept.length - 1] = point;
        continue;
      }
    }
    kept.push(point);
  }
  return kept;
}

export function deviceRoute(config: EnvironmentConfig, fromId: string, toId: string): Point[] {
  let cache = paths.get(config);
  if (!cache) {
    cache = new Map();
    paths.set(config, cache);
  }
  const key = `${fromId}>${toId}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const from = config.devices.find((item) => item.id === fromId);
  const to = config.devices.find((item) => item.id === toId);
  if (!from || !to) {
    cache.set(key, []);
    return [];
  }
  const start = anchor(config, from);
  const end = anchor(config, to);
  const graph = graphFor(config);
  const fromIndex = graph.deviceIndex.get(fromId);
  const toIndex = graph.deviceIndex.get(toId);
  const chain = fromIndex === undefined || toIndex === undefined ? null : shortest(graph.neighbors, graph.nodes, fromIndex, toIndex);
  const overhead = (chain ?? [fromIndex, toIndex].filter((index): index is number => index !== undefined)).map((index) => {
    const node = graph.nodes[index];
    return [node?.x ?? start[0], ROUTE_Y, node?.z ?? start[2]] as Point;
  });
  const points = simplify([start, [start[0], ROUTE_Y, start[2]], ...overhead, [end[0], ROUTE_Y, end[2]], end]);
  cache.set(key, points);
  return points;
}

export function linkRoute(config: EnvironmentConfig, link: Link) {
  return deviceRoute(config, link.from.deviceId, link.to.deviceId);
}

export function routeLength(points: Point[]) {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (!a || !b) continue;
    length += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return length;
}

export function pointAlong(points: Point[], distance: number): Point {
  if (points.length === 0) return [0, ROUTE_Y, 0];
  const first = points[0] ?? [0, ROUTE_Y, 0];
  if (points.length === 1) return first;
  const total = routeLength(points);
  let cursor = total <= 0 ? 0 : distance % total;
  if (cursor < 0) cursor += total;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (!a || !b) continue;
    const span = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (cursor <= span || index === points.length - 1) {
      const t = span <= 0 ? 0 : cursor / span;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    cursor -= span;
  }
  return points[points.length - 1] ?? first;
}
