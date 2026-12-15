import { AGENTS, HQ_TIME_ZONE, agentInfo, type AgentId } from "@/lib/hq/agents";
import { minuteOfDay } from "@/lib/hq/data";

/*
 * The office's floor plan, walkable routes and the agents' daily routine. Coordinates are floor
 * positions in the scene (x east, z south; the building runs from x -22 to 22 and z -13.5 to 13.5)
 * and must match the layout in components/hq/office-scene.tsx.
 *
 *   north row:    IT & Systems | Network room | Data center | Security Ops (SOC)
 *   west column:  Founder (the owner) | Operations (manager) | Conference
 *   east column:  Curriculum | Content | Lab | QA | Maintenance offices
 *   middle:       the AI agent workspace: six T-shaped cubicle pods
 *   south:        Break room | Reception (front door) | Collaboration
 */

export type Point = [number, number];

/** Inner wall faces. */
export const IN = { w: -21.85, e: 21.85, n: -13.35, s: 13.35 };
/** The north row of rooms ends here; the west and east columns start here. */
export const ROW_N = -7.5;
/** The west column of rooms ends at x = COL_W; the east column starts at COL_E. */
export const COL_W = -13;
export const COL_E = 13;
/** The south block (break room, reception, collaboration) starts here. */
export const BLOCK_S = 5;

/** East-column offices, north to south. */
export const EAST_OFFICES: AgentId[] = ["content-editor", "lesson-writer", "sim-engineer", "qa-reviewer", "maintainer"];
export const EAST_LABELS: Record<string, string> = {
  "content-editor": "Curriculum",
  "lesson-writer": "Content",
  "sim-engineer": "Lab",
  "qa-reviewer": "QA",
  maintainer: "Maintenance",
};
export function eastOffice(index: number) {
  const height = (IN.s - ROW_N) / EAST_OFFICES.length;
  const z0 = ROW_N + height * index;
  return { z0, z1: z0 + height, door: z0 + height / 2 };
}

/** The cubicle pods: two rows of three, each four desks around a T-shaped partition. */
export const POD_X = [-7, 0, 7];
export const POD_Z = [-3.7, 1.3];
/** Half a pod's width and depth. */
export const POD_HALF = 1.7;
/** Which pod desk each workspace agent uses: pod column, pod row, left (-1) or right (1). They sit on the pod's north side. */
export const POD_SEATS: Partial<Record<AgentId, [number, number, -1 | 1]>> = {
  "technical-reviewer": [0, 0, -1],
  "web-engineer": [0, 0, 1],
  visionary: [1, 0, -1],
  "visuals-builder": [1, 0, 1],
  accessibility: [2, 0, -1],
  seo: [0, 1, 1],
  performance: [1, 1, -1],
  "e2e-tester": [2, 1, 1],
};
export function podSeat([column, row, side]: [number, number, -1 | 1]): Point {
  return [POD_X[column] + side * 0.85, POD_Z[row] - 1.4];
}

/** Corridor junctions and doorways. Agents walk only along the edges between them. */
const NODES = {
  // north corridor
  n_w: [-12.25, -6.75],
  n_1: [-7, -6.75],
  n_2: [0, -6.75],
  n_3: [7, -6.75],
  n_e: [12.25, -6.75],
  // the aisle between the two rows of pods
  m_w: [-12.25, -1.2],
  m_1: [-7, -1.2],
  m_2: [0, -1.2],
  m_3: [7, -1.2],
  // west corridor, at the doors of the founder's office, operations and the conference room
  w_f: [-12.25, -4],
  w_o: [-12.25, 2.5],
  s_w: [-12.25, 4.25],
  w_c: [-12.25, 8.5],
  // east corridor, at each office door
  e_1: [12.25, -5.415],
  e_2: [12.25, -1.245],
  e_3: [12.25, 2.925],
  s_e: [12.25, 4.25],
  e_4: [12.25, 7.095],
  e_5: [12.25, 11.265],
  // south corridor, at the break room and collaboration doors
  s_1: [-7, 4.25],
  s_2: [0, 4.25],
  s_r: [2.85, 4.25],
  s_c: [4.6, 4.25],
  s_3: [7, 4.25],
  // reception, inside the front door
  r_mid: [2.85, 8.6],
  e_rcp: [0.6, 11.4],
} satisfies Record<string, Point>;

export type NodeId = keyof typeof NODES;

const EDGES: [NodeId, NodeId][] = [
  ["n_w", "n_1"],
  ["n_1", "n_2"],
  ["n_2", "n_3"],
  ["n_3", "n_e"],
  ["m_w", "m_1"],
  ["m_1", "m_2"],
  ["m_2", "m_3"],
  ["m_3", "e_2"],
  ["s_w", "s_1"],
  ["s_1", "s_2"],
  ["s_2", "s_r"],
  ["s_r", "s_c"],
  ["s_c", "s_3"],
  ["s_3", "s_e"],
  ["n_w", "w_f"],
  ["w_f", "m_w"],
  ["m_w", "w_o"],
  ["w_o", "s_w"],
  ["s_w", "w_c"],
  ["n_e", "e_1"],
  ["e_1", "e_2"],
  ["e_2", "e_3"],
  ["e_3", "s_e"],
  ["s_e", "e_4"],
  ["e_4", "e_5"],
  ["s_r", "r_mid"],
  ["r_mid", "e_rcp"],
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

/** From each agent's seat out to its office or pod: seat first, the corridor junction last (not included). */
const OFFICE_EXIT = {
  // Operations, in the west column: the desk faces east, the door is in the east wall
  manager: { node: "w_o", points: [[-17.4, 1.65], [-14.4, 1.65], [-14.4, 2.5], [-13.6, 2.5]], face: 0 },
  // Security Ops and IT & Systems, in the north row: desks face the screens on the north wall
  security: { node: "n_e", points: [[15.5, -9.6], [14.2, -9.6], [13.0, -8.4], [12.25, -8.1]], face: Math.PI },
  "site-health": { node: "n_w", points: [[-16, -9.6], [-14.6, -9.6], [-12.8, -8.4], [-12.25, -8.1]], face: Math.PI },
  ...Object.fromEntries(
    EAST_OFFICES.map((id, index) => {
      const { z0, door } = eastOffice(index);
      const node = (["e_1", "e_2", "e_3", "e_4", "e_5"] as NodeId[])[index];
      return [id, { node, points: [[17.6, z0 + 1.2], [16.4, z0 + 1.2], [16.4, door], [13.6, door]], face: 0 }];
    }),
  ),
  ...Object.fromEntries(
    Object.entries(POD_SEATS).map(([id, seat]) => {
      const [x, z] = podSeat(seat!);
      const node = ((seat![1] === 0 ? ["n_1", "n_2", "n_3"] : ["m_1", "m_2", "m_3"]) as NodeId[])[seat![0]];
      return [id, { node, points: [[x, z], [x, z - 0.85]], face: 0 }];
    }),
  ),
} as Record<AgentId, { node: NodeId; points: Point[]; face: number }>;

/** The agent's desk. */
export function deskPlace(id: AgentId): Place {
  const exit = OFFICE_EXIT[id];
  return { key: `desk:${id}`, node: exit.node, approach: [...exit.points].reverse(), face: exit.face };
}

export function seatOf(id: AgentId): Point {
  return OFFICE_EXIT[id].points[0];
}

/** Standing outside an agent's office or pod desk, looking in. */
export function doorPlace(id: AgentId): Place {
  const exit = OFFICE_EXIT[id];
  const [nx, nz] = NODES[exit.node];
  const [dx, dz] = exit.points[exit.points.length - 1];
  return { key: `door:${id}`, node: exit.node, approach: [[nx, nz]], face: Math.atan2(dx - nx, dz - nz) };
}

export function spot(key: string, node: NodeId, points: Point[], face: number): Place {
  return { key, node, approach: points, face };
}

/* The rooms' furniture, shared with the scene. */
export const BREAK_DOOR = -7;
export const COLLAB_DOOR = 4.6;
/** The backlog board stands in the collaboration area, facing south. */
export const BOARD_AT: Point = [8.6, 5.7];
/** The collaboration sofas face each other across a coffee table. */
export const SOFAS: { x: number; z: number; rotation: number }[] = [
  { x: 5.6, z: 10.2, rotation: Math.PI / 2 },
  { x: 10.4, z: 10.2, rotation: -Math.PI / 2 },
];
/** The conference table runs east to west; reviewers sit along its north side, facing the front. */
export const CONFERENCE_TABLE = { x: -17.4, z: 9.6, w: 3.6, d: 1.4 };
export const REVIEW_SEATS_X = [-18.6, -17.4, -16.2];
/** Where a reviewer sits: just north of the table. */
export const REVIEW_SEAT_Z = 8.2;
/** Round café tables in the break room, four chairs each. */
export const CAFE_TABLES: Point[] = [
  [-9.6, 8.8],
  [-9.4, 11.6],
  [-5.8, 10.4],
];
/** The reception's logo wall and front desk, on the building's centre line. */
export const RECEPTION = { wallZ: 5.35, wallHalf: 2.2, deskZ: 7.2, deskHalf: 1.4 };

const BREAK_IN: Point = [BREAK_DOOR, BLOCK_S + 0.6];
const COLLAB_IN: Point = [COLLAB_DOOR, BLOCK_S + 0.6];
const CONF_IN: Point = [COL_W - 0.6, 8.5];

/** Places off-shift agents stand for a while. */
export const IDLE_SPOTS: Place[] = [
  spot("coffee", "s_1", [BREAK_IN, [-9.4, 6.15]], Math.PI),
  spot("island", "s_1", [BREAK_IN, [-4.6, 6.5]], Math.PI),
  spot("lounge", "s_c", [COLLAB_IN, [6.2, 8.0]], Math.PI / 2),
  spot("window", "r_mid", [[2.6, 12.4]], 0),
  spot("team-table", "e_2", [[10.4, -1.2]], -Math.PI / 2),
  spot("sofa", "s_c", [COLLAB_IN, [9.6, 7.6]], Math.PI),
];

/**
 * Somewhere to sit or lie down. A place claims keys while used, so a sofa is either a bed for one
 * napper or seats for two.
 */
export type Seat = { place: Place; kind: "sit" | "lie"; claims: string[] };

function sofaSeats(index: number): Seat[] {
  const { x, z, rotation } = SOFAS[index];
  // the sofa faces `rotation`; sit 0.15 m forward of its middle, half a metre either side
  const forward: Point = [Math.sin(rotation) * 0.15, Math.cos(rotation) * 0.15];
  const along: Point = [Math.cos(rotation) * 0.5, -Math.sin(rotation) * 0.5];
  const front: Point = [x + Math.sin(rotation) * 0.9, z + Math.cos(rotation) * 0.9];
  const lane: Point = [front[0], 7.4];
  const at = (offset: number): Point => [x + forward[0] + along[0] * offset, z + forward[1] + along[1] * offset];
  const claims = [`sofa-${index}-a`, `sofa-${index}-b`];
  return [
    { place: spot(`seat:sofa-${index}-a`, "s_c", [COLLAB_IN, lane, [front[0], at(-1)[1]], at(-1)], rotation), kind: "sit", claims: [claims[0]] },
    { place: spot(`seat:sofa-${index}-b`, "s_c", [COLLAB_IN, lane, [front[0], at(1)[1]], at(1)], rotation), kind: "sit", claims: [claims[1]] },
    { place: spot(`lie:sofa-${index}`, "s_c", [COLLAB_IN, lane, [front[0], at(0)[1]], at(0)], rotation + Math.PI / 2), kind: "lie", claims },
  ];
}

export const SEATS: Seat[] = [
  ...sofaSeats(0),
  ...sofaSeats(1),
  // the armchair at the south end of the collaboration area, facing north
  { place: spot("seat:collab-arm", "s_c", [COLLAB_IN, [6.4, 7.4], [6.9, 11.4], [8, 11.4], [8, 12.15]], Math.PI), kind: "sit", claims: ["collab-arm"] },
  // café chairs in the break room
  { place: spot("seat:cafe-a", "s_1", [BREAK_IN, [-11.0, 6.7], [-11.0, 8.8], [-10.25, 8.8]], Math.PI / 2), kind: "sit", claims: ["cafe-a"] },
  { place: spot("seat:cafe-b", "s_1", [BREAK_IN, [-4.2, 7.0], [-4.2, 10.4], [-5.15, 10.4]], -Math.PI / 2), kind: "sit", claims: ["cafe-b"] },
];

/** Two spots facing each other, for a chat: the first to arrive waits with a coffee for company. */
export const CHAT_SPOTS: [Place, Place][] = [
  [spot("chat:cafe-a", "s_1", [BREAK_IN, [-7.6, 7.2]], Math.PI / 2), spot("chat:cafe-b", "s_1", [BREAK_IN, [-6.8, 7.2]], -Math.PI / 2)],
  [spot("chat:aisle-a", "m_2", [[3.1, -1.2]], Math.PI / 2), spot("chat:aisle-b", "m_3", [[3.9, -1.2]], -Math.PI / 2)],
  [spot("chat:lobby-a", "r_mid", [[1.9, 9.6]], Math.PI / 2), spot("chat:lobby-b", "r_mid", [[2.7, 9.6]], -Math.PI / 2)],
];

/** The lane along the conference room's south side, behind the chairs. */
const CONF_LANE = 12.0;

/** Around the conference table: where agents meet to go over a piece of work together. */
export const MEETING_SPOTS: Place[] = [
  spot("meeting:a", "w_c", [CONF_IN, [-14.6, CONF_LANE], [-17.4, CONF_LANE], [-17.4, 11.0]], Math.PI),
  spot("meeting:b", "w_c", [CONF_IN, [-14.6, CONF_LANE], [-19.9, CONF_LANE], [-19.9, 9.2]], Math.PI / 2),
  spot("meeting:c", "w_c", [CONF_IN, [-15.0, 10.0]], -Math.PI / 2),
];

/** Sitting at the conference table's north side to review: the review station. */
export function stationPlace(slot: number): Place {
  const x = REVIEW_SEATS_X[slot % 3];
  return spot(`station:${slot % 3}`, "w_c", [CONF_IN, [-14.6, 7.2], [x, 7.2], [x, REVIEW_SEAT_Z]], 0);
}

/** Standing at the conference table over the pull request folders; `slot` spreads reviewers out. */
export function reviewPlace(slot: number): Place {
  const places: Place[] = [
    spot("review:0", "w_c", [CONF_IN, [-15.0, 9.0]], -Math.PI / 2),
    spot("review:1", "w_c", [CONF_IN, [-14.6, CONF_LANE], [-16.2, CONF_LANE], [-16.2, 11.0]], Math.PI),
    spot("review:2", "w_c", [CONF_IN, [-14.6, CONF_LANE], [-19.9, CONF_LANE], [-19.9, 10.2]], Math.PI / 2),
  ];
  return places[slot % 3];
}

/** Just inside the founder's office, waiting for a pull request to be approved. */
export function approvalPlace(slot: number): Place {
  return spot(`approval:${slot % 3}`, "w_f", [[COL_W - 0.6, -4], [-14.4, -4.6 + (slot % 3) * 0.8]], -Math.PI / 2);
}

/** In the data center's aisle, looking at the racks. */
export function dataCenterPlace(): Place {
  return spot("datacenter", "n_2", [[0, ROW_N - 0.6], [0.6, -10.8], [3.5, -10.8]], Math.PI);
}

/** In front of the backlog board, at a lane. */
export function boardPlace(x: number): Place {
  return spot(`board:${x.toFixed(2)}`, "s_c", [COLLAB_IN, [x, BOARD_AT[1] + 0.85]], Math.PI);
}

/** A circle in front of the board for the morning stand-up. */
export function standupPlace(index: number, count: number): Place {
  const [bx, bz] = BOARD_AT;
  const angle = count <= 1 ? 0 : -1.15 + (2.3 * index) / (count - 1);
  const x = bx + 2 * Math.sin(angle);
  const z = bz + 1.0 + 1.2 * Math.cos(angle);
  return spot(`standup:${index}`, "s_c", [COLLAB_IN, [x, z]], Math.atan2(bx - x, bz + 0.15 - z));
}

/** Where the manager stands to run the stand-up, back to the board. */
export function standupLeadPlace(): Place {
  return spot("standup-lead", "s_c", [COLLAB_IN, [BOARD_AT[0], BOARD_AT[1] + 1.35]], 0);
}

/** Parking: each agent has its own space, half either side of the walk to the front door. */
export const PARKING_LEFT = Math.ceil(AGENTS.length / 2);
export const PARKING_SPACE = Math.min(3.3, 22.4 / (PARKING_LEFT - 1));
export function parkingX(id: AgentId) {
  const index = AGENTS.findIndex((agent) => agent.id === id);
  return index < PARKING_LEFT ? -26 + index * PARKING_SPACE : 3.6 + (index - PARKING_LEFT) * PARKING_SPACE;
}

export function carPlace(id: AgentId): Place {
  // Agents appear and leave just inside the front door: nothing moves outside the building.
  const index = AGENTS.findIndex((agent) => agent.id === id);
  const x = 0.4 + ((index % 3) - 1) * 0.4;
  return spot(`car:${id}`, "e_rcp", [[x, 12.6]], Math.PI);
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
  ["n_w", "n_1", "n_2", "n_3", "n_e", "e_1", "e_2", "e_3", "s_e", "s_3", "s_c", "s_r", "s_2", "s_1", "s_w", "w_o", "m_w", "w_f"] as NodeId[]
).map((id) => NODES[id]);
