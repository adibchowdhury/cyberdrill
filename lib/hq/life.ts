import { AGENTS, HQ_TIME_ZONE, agentInfo, type AgentId } from "@/lib/hq/agents";
import { minuteOfDay } from "@/lib/hq/data";

/*
 * The office's walkable routes and the agents' daily routine. Coordinates are floor positions in the
 * scene (x east, z south) and must match the layout in components/hq/office-scene.tsx.
 */

export type Point = [number, number];

/** Corridor junctions and doorways. Agents walk only along the edges between them. */
const NODES = {
  c_mgr: [-9.65, -4.3],
  c_w: [-8.4, -4.3],
  c_w2: [-5.2, -4.3],
  c_bw: [-4.2, -3.7],
  c_board: [-1.5, -3.6],
  c_rr: [0.9, -3.7],
  c_lounge: [4.2, -3.7],
  c_lw: [9.7, -3.7],
  c_mid: [15.4, -4.2],
  c_sim: [17.45, -4.2],
  c_vis: [21.6, -4.2],
  c_ce: [25.6, -4.2],
  c_own: [28.2, -4.2],
  c_ne: [29, -4.2],
  c_vsn: [29, -1.625],
  c_sh: [29, 2.125],
  c_se: [29, 4.4],
  c_mnt: [31.8, 4.4],
  c_e2e: [27.8, 4.4],
  c_perf: [23.8, 4.4],
  c_acc: [19.8, 4.4],
  c_seo: [15.8, 4.4],
  c_smid: [15.4, 4.4],
  c_rcp: [12.2, 5],
  c_qa: [9.6, 0],
  c_s1: [9.6, 5],
  c_s2: [2.6, 5],
  c_s3: [-1, 5],
  c_s4: [-4.5, 5],
  c_sw: [-8.4, 5],
  c_tr: [-8.4, 2.4],
  c_sec: [-8.4, 7],
  e_rcp: [12.0, 10.0],
  e_door: [10, 10.5],
  e_out: [10, 11.8],
  e_walk: [10, 13.2],
} satisfies Record<string, Point>;

export type NodeId = keyof typeof NODES;

const EDGES: [NodeId, NodeId][] = [
  ["c_mgr", "c_w"],
  ["c_w", "c_w2"],
  ["c_w2", "c_bw"],
  ["c_bw", "c_board"],
  ["c_board", "c_rr"],
  ["c_rr", "c_lounge"],
  ["c_lounge", "c_lw"],
  ["c_lw", "c_mid"],
  ["c_mid", "c_sim"],
  ["c_sim", "c_vis"],
  ["c_vis", "c_ce"],
  ["c_ce", "c_own"],
  ["c_own", "c_ne"],
  ["c_ne", "c_vsn"],
  ["c_vsn", "c_sh"],
  ["c_sh", "c_se"],
  ["c_se", "c_mnt"],
  ["c_se", "c_e2e"],
  ["c_e2e", "c_perf"],
  ["c_perf", "c_acc"],
  ["c_acc", "c_seo"],
  ["c_seo", "c_smid"],
  ["c_smid", "c_mid"],
  ["c_smid", "c_rcp"],
  ["c_rcp", "c_s1"],
  ["c_s1", "c_qa"],
  ["c_qa", "c_lw"],
  ["c_s1", "c_s2"],
  ["c_s2", "c_s3"],
  ["c_s3", "c_s4"],
  ["c_s4", "c_sw"],
  ["c_sw", "c_tr"],
  ["c_tr", "c_w"],
  ["c_sw", "c_sec"],
  ["c_rcp", "e_rcp"],
  ["e_rcp", "e_door"],
  ["e_door", "e_out"],
  ["e_out", "e_walk"],
];

export function nodePoint(id: NodeId): Point {
  return NODES[id];
}

const NEIGHBOURS = new Map<NodeId, NodeId[]>();
for (const [a, b] of EDGES) {
  NEIGHBOURS.set(a, [...(NEIGHBOURS.get(a) ?? []), b]);
  NEIGHBOURS.set(b, [...(NEIGHBOURS.get(b) ?? []), a]);
}

function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Shortest walk between two junctions (Dijkstra over a few dozen nodes). */
function nodePath(from: NodeId, to: NodeId): Point[] {
  const best = new Map<NodeId, number>([[from, 0]]);
  const previous = new Map<NodeId, NodeId>();
  const open = new Set<NodeId>([from]);
  while (open.size) {
    let current: NodeId | null = null;
    for (const node of open) if (current === null || best.get(node)! < best.get(current)!) current = node;
    if (!current || current === to) break;
    open.delete(current);
    for (const next of NEIGHBOURS.get(current) ?? []) {
      const cost = best.get(current)! + distance(NODES[current], NODES[next]);
      if (cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost);
        previous.set(next, current);
        open.add(next);
      }
    }
  }
  const path: Point[] = [NODES[to]];
  let step: NodeId | undefined = to;
  while (step && step !== from) {
    step = previous.get(step);
    if (step) path.unshift(NODES[step]);
  }
  return path;
}

/**
 * A place an agent can be: a run of floor points ending at the place itself, starting from the
 * corridor junction it is reached from. `face` is the heading while standing there (0 = south).
 */
export type Place = { key: string; node: NodeId; approach: Point[]; face: number };

/*
 * Who sits where. Grace (manager), Rosa (security) and Elias (visionary) have offices; everyone else
 * has a cubicle in a team area: the content studio along the east wing's north wall, and the web and
 * engineering teams along its south side.
 */
export const STUDIO = { x0: 14.85, x1: 27, team: ["lesson-writer", "visuals-builder", "content-editor", "technical-reviewer", "qa-reviewer"] as AgentId[] };
export const FARM = { x0: 15, x1: 34.85, team: ["seo", "accessibility", "site-health", "sim-engineer", "performance", "e2e-tester", "maintainer"] as AgentId[] };
/** How many of the farm's desks belong to the web team; the rest are engineering. */
export const WEB_TEAM_SIZE = 3;

export function cubicleWidth(area: { x0: number; x1: number; team: AgentId[] }) {
  return (area.x1 - area.x0) / area.team.length;
}

/** The middle of a cubicle, across the team area. */
export function cubicleX(area: { x0: number; x1: number; team: AgentId[] }, index: number) {
  return area.x0 + cubicleWidth(area) * (index + 0.5);
}

/** The glass doors into each team area, with the corridor junction outside each. */
const STUDIO_DOORS: [NodeId, number][] = [
  ["c_sim", 17.45],
  ["c_vis", 21.6],
  ["c_ce", 25.6],
];
const FARM_DOORS: [NodeId, number][] = [
  ["c_seo", 15.8],
  ["c_acc", 19.8],
  ["c_perf", 23.8],
  ["c_e2e", 27.8],
  ["c_mnt", 31.8],
];

function nearestDoor(doors: [NodeId, number][], x: number) {
  return doors.reduce((best, door) => (Math.abs(door[1] - x) < Math.abs(best[1] - x) ? door : best));
}

/** Out of a studio cubicle: up beside the desk, along the aisle, through the nearest door. */
function studioExit(x: number) {
  const [node, door] = nearestDoor(STUDIO_DOORS, x);
  return { node, points: [[x, -9], [x + 0.95, -9], [x + 0.95, -6.3], [door, -6.3], [door, -5.6]] as Point[], face: 0 };
}

/** Out of a south cubicle: beside the desk, into the aisle, through the nearest door. */
function farmExit(x: number) {
  const [node, door] = nearestDoor(FARM_DOORS, x);
  return { node, points: [[x, 6.8], [x + 1.05, 6.8], [x + 1.05, 5.6], [door, 5.6]] as Point[], face: 0 };
}

/** From each agent's seat out to its office or team-area door: seat first, the door junction last (not included). */
const OFFICE_EXIT = {
  manager: { node: "c_mgr", points: [[-11.6, -9.2], [-10.0, -9.2], [-9.65, -6.0]], face: 0 },
  security: { node: "c_sec", points: [[-12.9, 8.6], [-12.9, 7.2], [-9.6, 7.0]], face: Math.PI / 2 },
  visionary: { node: "c_vsn", points: [[31, -1.625], [30.4, -1.025], [29.9, -1.625]], face: Math.PI / 2 },
  ...Object.fromEntries(STUDIO.team.map((id, index) => [id, studioExit(cubicleX(STUDIO, index))])),
  ...Object.fromEntries(FARM.team.map((id, index) => [id, farmExit(cubicleX(FARM, index))])),
} as Record<AgentId, { node: NodeId; points: Point[]; face: number }>;

/** The agent's desk. */
export function deskPlace(id: AgentId): Place {
  const exit = OFFICE_EXIT[id];
  return { key: `desk:${id}`, node: exit.node, approach: [...exit.points].reverse(), face: exit.face };
}

export function seatOf(id: AgentId): Point {
  return OFFICE_EXIT[id].points[0];
}

/** Standing in the corridor outside an agent's office, looking in. */
export function doorPlace(id: AgentId): Place {
  const exit = OFFICE_EXIT[id];
  const [nx, nz] = NODES[exit.node];
  const [dx, dz] = exit.points[exit.points.length - 1];
  return { key: `door:${id}`, node: exit.node, approach: [[nx, nz]], face: Math.atan2(dx - nx, dz - nz) };
}

export function spot(key: string, node: NodeId, points: Point[], face: number): Place {
  return { key, node, approach: points, face };
}

/** Places off-shift agents wander to. */
export const IDLE_SPOTS: Place[] = [
  spot("coffee", "c_s3", [[0.0, 6.3], [0.0, 9.4], [-1.7, 9.55]], 0),
  spot("island", "c_s3", [[-2.4, 7.05]], 0),
  spot("lounge", "c_lounge", [[4.2, -9.2]], 0),
  spot("window", "c_lounge", [[4.2, -9.2], [6.6, -10.3]], Math.PI),
  spot("team-table", "c_vis", [[21.5, -2.25]], 0),
  spot("sofa", "c_e2e", [[27.6, 2.6]], -Math.PI / 2),
];

/**
 * Somewhere to sit or lie down. A place claims keys while used, so a sofa is either a bed for one
 * napper or seats for two.
 */
export type Seat = { place: Place; kind: "sit" | "lie"; claims: string[] };

export const SEATS: Seat[] = [
  // the lounge, north of the open floor
  { place: spot("seat:lounge-a", "c_lounge", [[4.6, -8.9], [4.6, -9.75]], 0), kind: "sit", claims: ["lounge-sofa-a"] },
  { place: spot("seat:lounge-b", "c_lounge", [[5.8, -8.9], [5.8, -9.75]], 0), kind: "sit", claims: ["lounge-sofa-b"] },
  { place: spot("lie:lounge", "c_lounge", [[5.2, -8.9], [5.2, -9.8]], Math.PI / 2), kind: "lie", claims: ["lounge-sofa-a", "lounge-sofa-b"] },
  { place: spot("seat:lounge-west", "c_lounge", [[4.2, -8.3], [3.4, -8.3]], Math.PI / 2), kind: "sit", claims: ["lounge-west"] },
  { place: spot("seat:lounge-east", "c_lounge", [[6.2, -7.6], [6.2, -8.3], [7.0, -8.3]], -Math.PI / 2), kind: "sit", claims: ["lounge-east"] },
  // the east wing's sofa corner
  { place: spot("seat:wing-a", "c_e2e", [[27.6, 2.6], [26.8, 2.6], [26.8, 3.25]], Math.PI), kind: "sit", claims: ["wing-sofa-a"] },
  { place: spot("seat:wing-b", "c_e2e", [[27.6, 2.6], [25.8, 2.6], [25.8, 3.25]], Math.PI), kind: "sit", claims: ["wing-sofa-b"] },
  { place: spot("lie:wing", "c_e2e", [[27.6, 2.6], [26.3, 2.6], [26.3, 3.3]], -Math.PI / 2), kind: "lie", claims: ["wing-sofa-a", "wing-sofa-b"] },
  { place: spot("seat:wing-arm", "c_e2e", [[27.6, 2.6], [25.7, 2.2], [25.0, 2.0]], Math.PI / 2), kind: "sit", claims: ["wing-arm"] },
  // the library, west side
  { place: spot("seat:library-a", "c_tr", [[-10.1, 2.4], [-12.2, 2.4], [-12.2, 1.6], [-13.7, 1.6]], Math.PI / 2), kind: "sit", claims: ["library-a"] },
  { place: spot("seat:library-b", "c_tr", [[-10.1, 2.4], [-12.2, 2.4], [-12.2, 0.2], [-13.7, 0.2]], Math.PI / 2), kind: "sit", claims: ["library-b"] },
  // the quiet room, east side
  { place: spot("seat:quiet-a", "c_sh", [[29.9, 2.125], [32.6, 2.125], [32.6, 1.0], [33.6, 1.0]], -Math.PI / 2), kind: "sit", claims: ["quiet-a"] },
  { place: spot("seat:quiet-b", "c_sh", [[29.9, 2.125], [32.6, 2.125], [32.6, 3.2], [33.6, 3.2]], -Math.PI / 2), kind: "sit", claims: ["quiet-b"] },
];

/** Two spots facing each other, for a chat: the first to arrive waits with a coffee for company. */
export const CHAT_SPOTS: [Place, Place][] = [
  [spot("chat:cafe-a", "c_s3", [[0.0, 6.3], [0.0, 7.2]], Math.PI / 2), spot("chat:cafe-b", "c_s3", [[1.0, 6.3], [1.0, 7.2]], -Math.PI / 2)],
  [spot("chat:wing-a", "c_vis", [[21.0, -3.2]], Math.PI / 2), spot("chat:wing-b", "c_vis", [[21.9, -3.2]], -Math.PI / 2)],
  [spot("chat:hall-a", "c_board", [[-2.6, -3.2]], Math.PI / 2), spot("chat:hall-b", "c_board", [[-1.8, -3.2]], -Math.PI / 2)],
];

/** Around the meeting room table: where agents meet to go over a piece of work together. */
export const MEETING_SPOTS: Place[] = [
  spot("meeting:west", "c_lw", [[9.7, -5.6], [9.9, -6.6], [10.0, -8.0]], Math.PI / 2),
  spot("meeting:east", "c_lw", [[9.7, -5.6], [10.2, -6.5], [13.4, -6.5], [13.4, -8.0]], -Math.PI / 2),
  spot("meeting:south", "c_lw", [[9.7, -5.6], [10.2, -6.5], [11.7, -6.8]], Math.PI),
];

/** The review station's seats, where reviewers sit and review. */
export function stationPlace(slot: number): Place {
  const z = [0.3, 1.75, 3.2][slot % 3];
  return spot(`station:${slot % 3}`, "c_qa", [[10.5, 0], [12.5, 0], [12.5, z], [13.3, z]], Math.PI / 2);
}

/** Just inside the owner's office, waiting for a pull request to be approved. */
export function approvalPlace(slot: number): Place {
  return spot(`approval:${slot % 3}`, "c_own", [[28.2, -4.6], [27.9 + (slot % 3) * 0.8, -5.3]], Math.PI);
}

/** In the data center's aisle, looking at the racks. */
export function dataCenterPlace(): Place {
  return spot("datacenter", "c_mid", [[17.6, -3.6], [17.6, -1.0], [17.6, 1.75]], Math.PI);
}

/** Standing at the review room table; `slot` spreads several reviewers out. */
export function reviewPlace(slot: number): Place {
  const z = [-7.2, -8.0, -8.8][slot % 3];
  return spot(`review:${slot % 3}`, "c_rr", [[0.9, -5.5], [1.2, -6.4], [1.25, z]], -Math.PI / 2);
}

/** In front of the backlog board, at a lane. */
export function boardPlace(x: number): Place {
  return spot(`board:${x.toFixed(2)}`, "c_board", [[x, -3.7]], Math.PI);
}

/** A circle in front of the board for the morning stand-up. */
export function standupPlace(index: number, count: number): Place {
  const angle = count <= 1 ? 0 : -1.15 + (2.3 * index) / (count - 1);
  const x = -1.5 + 2 * Math.sin(angle);
  const z = -3.55 + 1.2 * Math.cos(angle);
  return spot(`standup:${index}`, "c_board", [[x, z]], Math.atan2(-1.5 - x, -4.4 - z));
}

/** Parking: each agent has its own space along the lot. */
export function parkingX(id: AgentId) {
  return -12.25 + AGENTS.findIndex((agent) => agent.id === id) * 3.5;
}

export function carPlace(id: AgentId): Place {
  // Agents appear and leave just inside the front door: nothing moves outside the building.
  const x = 10 + ((parkingX(id) % 3) - 1) * 0.4;
  return spot(`car:${id}`, "e_rcp", [[x, 9.6]], Math.PI);
}

/** The full walk from one place to another, as floor points. */
export function route(from: Place, to: Place): Point[] {
  if (from.key === to.key) return [];
  const out = [...from.approach].reverse();
  const middle = nodePath(from.node, to.node);
  return [...out, ...middle, ...to.approach];
}

/* ---------- the daily routine ---------- */

function weekday(instant: number) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, weekday: "short" }).format(new Date(instant));
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

function hash(text: string) {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 9973;
  return value;
}

/**
 * Whether an agent is in the building at a given time. On days it runs it comes in shortly before
 * its shift; otherwise it keeps office hours. Everyone goes home in the early evening, so the
 * office is dark late at night until the first shift.
 */
export function inBuilding(id: AgentId, now: number, working: boolean) {
  if (working) return true;
  const { hour, days } = agentInfo(id);
  const minute = minuteOfDay(now);
  const stagger = hash(id) % 60;
  const runsToday = !days || days.includes(weekday(now));
  const officeHours = 480 + stagger / 2;
  const arrive = runsToday ? Math.min(officeHours, hour * 60 - 40) : officeHours;
  const leave = 1020 + stagger;
  return minute >= arrive && minute < leave;
}

/** The hour of the day in the office's time zone, with minutes as a fraction. */
export function hourOfDay(now: number) {
  return minuteOfDay(now) / 60;
}

/** Night, for the cleaning robot: 10pm to 6am. */
export function isNight(now: number) {
  const minute = minuteOfDay(now);
  return minute >= 22 * 60 || minute < 6 * 60;
}

/** The robot vacuum's loop along the corridors. */
export const ROBOT_LOOP: Point[] = (
  ["c_bw", "c_board", "c_rr", "c_lounge", "c_lw", "c_mid", "c_smid", "c_rcp", "c_s1", "c_s2", "c_s3", "c_s4", "c_sw", "c_tr", "c_w", "c_w2"] as NodeId[]
).map((id) => NODES[id]);
