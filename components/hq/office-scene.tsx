"use client";

import { Environment, Lightformer, MapControls, RoundedBox, useCursor, useGLTF } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject, type ReactNode } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type DirectionalLight,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type PerspectiveCamera,
  type MeshBasicMaterial,
  type Texture,
} from "three";
import { AGENTS, agentInfo, type AgentId } from "@/lib/hq/agents";
import { DESK_FLIGHT_MS, parkingX } from "@/lib/hq/life";
import { LIVE, StaticBatch } from "@/components/hq/static-batch";
import {
  BLOCK_S,
  BOARD_AT,
  BREAK_DOOR,
  CAFE_TABLES,
  CHAT_SPOTS,
  COLLAB_DOOR,
  COL_E,
  COL_W,
  CONFERENCE_TABLE,
  EAST_LABELS,
  EAST_OFFICES,
  IDLE_SPOTS,
  MEETING_SPOTS,
  POD_HALF,
  PARKING_LEFT,
  PARKING_SPACE,
  POD_SEATS,
  POD_X,
  POD_Z,
  RECEPTION,
  REVIEW_SEATS_X,
  REVIEW_SEAT_Z,
  ROW_N,
  SEATS,
  SOFAS,
  approvalPlace,
  boardPlace,
  carPlace,
  dataCenterPlace,
  deskPlace,
  doorPlace,
  eastOffice,
  hourOfDay,
  inBuilding,
  isNight,
  podSeat,
  reviewPlace,
  route,
  seatOf,
  standupLeadPlace,
  standupPlace,
  stationPlace,
  type Place,
  type Point,
} from "@/lib/hq/life";
import {
  CleaningRobot,
  CodeScreens,
  Confetti,
  DeskLamp,
  glowTexture,
  ParkedCars,
  Road,
  Printer,
  Steam,
  StreetLamps,
  Trophies,
  skyColor,
  useCodeTexture,
  type Weather,
} from "@/components/hq/ambient";
import { STATE_LABEL, formatShift, lastScheduled, sunPosition, type AgentPr, type AgentState, type AgentStatus, type Backlog, type MergedPr } from "@/lib/hq/data";

export type Selection =
  | { kind: "agent"; id: AgentId }
  | { kind: "backlog" }
  | { kind: "pr"; number: number }
  | { kind: "report" }
  | { kind: "owner" };

/** What the page shows next to the pointer while something in the scene is hovered. */
export type HoverInfo = { title: string; detail?: string; color?: string };

type SceneProps = {
  statuses: Record<AgentId, AgentStatus>;
  prs: AgentPr[];
  backlog: Backlog;
  /** How many things are waiting on the owner; shown in the owner's office. */
  todoCount: number;
  /** Real time (the slider only moves the scene's time). */
  liveNow: number;
  weather: Weather;
  /** The latest live-status step of each working agent, for its speech bubble. */
  bubbles: Partial<Record<AgentId, string>>;
  merged: MergedPr[];
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onHover: (info: HoverInfo | null) => void;
  /** The current time. The sun is placed where it really is over Arlington, Texas at this instant. */
  now: number;
  /** The owner is at their desk: the camera flies to their monitor (and back when this turns off). */
  seated?: boolean;
};

const HoverContext = createContext<(info: HoverInfo | null) => void>(() => undefined);

/** A flat text texture drawn on a 2D canvas, so labels live inside the 3D scene. */
function useTextTexture(text: string, color: string, background: string | null, width = 256, height = 96) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }
    context.fillStyle = color;
    let fontSize = Math.round(height * 0.55);
    context.font = `bold ${fontSize}px system-ui, sans-serif`;
    const fits = width * 0.9;
    const measured = context.measureText(text).width;
    if (measured > fits) {
      fontSize = Math.floor((fontSize * fits) / measured);
      context.font = `bold ${fontSize}px system-ui, sans-serif`;
    }
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, width / 2, height / 2 + 2);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [text, color, background, width, height]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const STATE_COLOR: Record<AgentState, string> = {
  working: "#60a5fa",
  done: "#22c55e",
  idle: "#a1a1aa",
  failed: "#ef4444",
  missed: "#f59e0b",
  waiting: "#71717a",
  paused: "#71717a",
  retired: "#52525b",
};

function prColor(pr: AgentPr) {
  if (pr.ready) return "#22c55e";
  if (pr.reviews.some((review) => review.current && review.verdict === "CHANGES NEEDED")) return "#ef4444";
  return "#f59e0b";
}

/** Agents with their own figure model in public/models/agents; the rest wear the base figure in their colour. */
const OWN_MODEL = new Set<AgentId>(["lesson-writer", "technical-reviewer", "security", "qa-reviewer", "manager"]);

function figureUrl(id: AgentId) {
  return OWN_MODEL.has(id) ? `/models/agents/${id.replace(/-/g, "_")}.glb` : "/models/agents/base_figure.glb";
}

AGENTS.forEach((agent) => useGLTF.preload(figureUrl(agent.id)));

/** Who is in the building: everyone, always. Off shift, agents rest in the office instead of going home. */
const EVERYONE = Object.fromEntries(AGENTS.map((agent) => [agent.id, inBuilding()])) as Record<AgentId, boolean>;

type FigureParts = Partial<Record<"Hips" | "Torso" | "Head" | "Arm_L" | "Arm_R" | "Hand_L" | "Hand_R" | "Leg_L" | "Leg_R", Object3D>>;

/** A small floating mark over the figure: "z Z" while asleep, "!" after a failed run. */
function StatusMark({ text, color, height }: { text: string; color: string; height: number }) {
  const texture = useTextTexture(text, color, null, 140, 100);
  const mark = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (mark.current) mark.current.position.y = height + Math.sin(clock.elapsedTime * 1.5) * 0.08;
  });
  return (
    <group ref={mark} position={[0.45, height, 0]}>
      <sprite scale={[0.7, 0.5, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

/** Shared, mutable state the figures and the office read every frame (never used for rendering). */
export type World = {
  /** The lesson writer has taken the first note off the board. */
  picked: boolean;
  /** New pull requests whose author has carried the folder to the review room. */
  delivered: Set<number>;
  /** Who is inside right now (their car is in the lot while they are). */
  inBuilding: Partial<Record<AgentId, boolean>>;
  /** Idle spots in use, so two agents do not stand on each other. */
  taken: Record<string, AgentId>;
};

export type Pose =
  | "type"
  | "stand"
  | "reach"
  | "talk"
  | "inspect"
  | "concern"
  | "write"
  | "drink"
  | "think"
  // sitting
  | "sit"
  // sitting at the review station, reading and typing
  | "review"
  | "sit-laptop"
  | "sit-read"
  | "doze"
  | "desk-phone"
  | "stretch"
  // lying on a sofa
  | "lie"
  // standing with a phone, or chatting (talks once someone joins, sips coffee until then)
  | "phone"
  | "chat";

/** Poses done sitting down: at the desk, or on a seat. */
const SEATED: Pose[] = ["sit", "sit-laptop", "sit-read", "doze", "desk-phone", "stretch", "review"];

export type ErrandStep = {
  place: Place;
  wait: number;
  pose: Pose;
  /** Carried on the way there (a pull request folder). */
  holding?: string;
  /** Picked up there and carried back (a sticky note). */
  takeAway?: string;
  /** Marks this pull request's folder as delivered once there. */
  deliver?: number;
  /** Takes the first note off the board. */
  pick?: boolean;
  /** Stays until its shift is over, however long that is (a reviewer at the review station). */
  whileWorking?: boolean;
};

/** A one-off trip an agent makes because of real work: once per key. */
export type Errand = { key: string; steps: ErrandStep[] };

type Task =
  | { kind: "walk"; path: Point[]; to: Place }
  | { kind: "wait"; seconds: number; pose: Pose | "desk"; face: number; idle?: boolean; partner?: string; whileWorking?: boolean }
  | { kind: "show"; at: Place }
  | { kind: "hide" }
  | { kind: "do"; run: () => void };

/** Places inside an agent's own office, reached straight from its desk. */
type HomeSpot = { place: Place; fromSeat: Point[]; pose: Pose };

const HOME_SPOTS: Partial<Record<AgentId, HomeSpot[]>> = {};

const IDLE_POSE: Record<string, Pose> = {
  coffee: "drink",
  island: "phone",
  lounge: "phone",
  window: "think",
  "team-table": "phone",
  sofa: "stand",
};

const WALK_SPEED = 1.6;

function pathLength(points: Point[]) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  }
  return total;
}

/** The point and heading a given distance along floor waypoints. */
function alongPath(points: Point[], distance: number) {
  let left = distance;
  for (let index = 1; index < points.length; index += 1) {
    const [ax, az] = points[index - 1];
    const [bx, bz] = points[index];
    const length = Math.hypot(bx - ax, bz - az);
    if (left <= length || index === points.length - 1) {
      const t = length ? Math.min(1, left / length) : 1;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: length ? Math.atan2(bx - ax, bz - az) : null };
    }
    left -= length;
  }
  const [x, z] = points[points.length - 1];
  return { x, z, heading: null };
}

function turnToward(current: number, target: number, step: number) {
  let delta = ((target - current + Math.PI) % (2 * Math.PI)) - Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  return Math.abs(delta) < step ? target : current + Math.sign(delta) * step;
}

/** A word-wrapped speech bubble over a working agent: the latest step from its live status. */
function SpeechBubble({ text }: { text: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 150;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff";
    context.strokeStyle = "#d4d4d8";
    context.lineWidth = 4;
    context.beginPath();
    context.roundRect(4, 4, 504, 112, 26);
    context.moveTo(230, 114);
    context.lineTo(256, 146);
    context.lineTo(282, 114);
    context.fill();
    context.stroke();
    context.fillStyle = "#18181b";
    context.font = "600 30px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const words = text.split(/\s+/);
    const lines: string[] = [""];
    for (const word of words) {
      const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (context.measureText(next).width > 460 && lines[lines.length - 1]) {
        if (lines.length === 2) {
          lines[1] = `${lines[1]}…`;
          break;
        }
        lines.push(word);
      } else lines[lines.length - 1] = next;
    }
    lines.forEach((line, index) => context.fillText(line, 256, lines.length === 1 ? 60 : 40 + index * 40));
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [text]);
  return (
    <sprite position={[0, 2.85, 0]} scale={[2.2, 0.65, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

/**
 * An agent's block-toy figure with a daily routine. It comes in through the front door before its
 * shift, works at its desk, wanders to the kitchen or the lounge between shifts, runs errands that
 * real work causes (fetching an idea from the board, carrying a pull request to the review room,
 * reviewing, the morning stand-up) and walks out to its car in the evening.
 */
function Figure({
  id,
  color,
  state,
  hover,
  active,
  onClick,
  present,
  errands,
  bubble,
  worldRef,
  hour,
}: {
  id: AgentId;
  color: string;
  state: AgentState;
  hover: HoverInfo;
  active: boolean;
  onClick: () => void;
  present: boolean;
  errands: Errand[];
  bubble?: string;
  worldRef: RefObject<World>;
  /** The scene's hour of the day, so idle time follows a day: naps at night, coffee and chats by day. */
  hour: number;
}) {
  const { scene } = useGLTF(figureUrl(id));
  const body = useRef<Group>(null);
  const laptop = useRef<Group>(null);
  const phone = useRef<Mesh>(null);
  const book = useRef<Mesh>(null);
  const nap = useRef<Group>(null);
  const model = useMemo(() => scene.clone(true), [scene]);
  const root = useRef<Group>(null);
  const held = useRef<Mesh>(null);
  const marks = useRef<Group>(null);
  const parts = useRef<FigureParts>({});
  const restHips = useRef(0);
  useLayoutEffect(() => {
    const found: FigureParts = {};
    const ownModel = OWN_MODEL.has(id);
    model.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (!ownModel) {
          // Dress the plain base figure in the agent's colours.
          const material = (mesh.material as MeshStandardMaterial).clone();
          const name = material.name.toLowerCase();
          if (name.includes("torso") || name.includes("arm")) material.color.set(color);
          else if (name.includes("hips") || name.includes("leg")) material.color.set(tint(color, "#1f2937", 0.6));
          else if (name.includes("head") || name.includes("hand")) material.color.set("#f2c94c");
          mesh.material = material;
        }
      }
      if (object.name in { Hips: 1, Torso: 1, Head: 1, Arm_L: 1, Arm_R: 1, Hand_L: 1, Hand_R: 1, Leg_L: 1, Leg_R: 1 }) {
        found[object.name as keyof FigureParts] = object;
      }
    });
    parts.current = found;
    restHips.current = found.Hips?.position.y ?? 0;
  }, [model, id, color]);

  // The latest props, read by the routine every frame.
  const latest = useRef({ present, errands, state, hour });
  useEffect(() => {
    latest.current = { present, errands, state, hour };
  }, [present, errands, state, hour]);

  const brain = useRef({
    started: false,
    visible: false,
    place: deskPlace(id),
    x: 0,
    z: 0,
    heading: 0,
    tasks: [] as Task[],
    task: null as null | { task: Task; start: number; length: number },
    done: new Set<string>(),
    nextIdle: 0,
    holding: null as string | null,
    walking: false,
    pose: "desk" as Pose | "desk",
    /** Spots and seats it is using, so nobody else takes them. */
    claims: [] as string[],
    partner: null as string | null,
    seed: id.length * 13.7 + id.charCodeAt(0),
  });

  useFrame(({ clock }, delta) => {
    const now = clock.elapsedTime;
    const b = brain.current;
    const world = worldRef.current;
    const { present: here, errands: jobs, state: current } = latest.current;
    const desk = deskPlace(id);
    const homeSpots = HOME_SPOTS[id] ?? [];

    const pathBetween = (from: Place, to: Place): Point[] => {
      const fromHome = homeSpots.find((home) => home.place.key === from.key);
      const toHome = homeSpots.find((home) => home.place.key === to.key);
      const seat = seatOf(id);
      if (toHome && from.key === desk.key) return [seat, ...toHome.fromSeat];
      if (fromHome && to.key === desk.key) return [...fromHome.fromSeat].reverse().concat([seat]);
      if (fromHome) return [...[...fromHome.fromSeat].reverse(), seat, ...route(desk, to)];
      return route(from, to);
    };
    const walk = (to: Place): Task => ({ kind: "walk", path: pathBetween(b.place, to), to });
    const queueWalk = (from: Place, to: Place) => {
      b.tasks.push({ kind: "walk", path: pathBetween(from, to), to });
    };
    const releaseSpot = () => {
      for (const key of b.claims) if (world.taken[key] === id) delete world.taken[key];
      b.claims = [];
    };
    const claim = (keys: string[]) => {
      if (keys.some((key) => world.taken[key] && world.taken[key] !== id)) return false;
      for (const key of keys) world.taken[key] = id;
      b.claims = keys;
      return true;
    };

    if (!b.started) {
      b.started = true;
      b.visible = here;
      const [sx, sz] = seatOf(id);
      b.x = sx;
      b.z = sz;
      b.heading = desk.face;
      world.inBuilding[id] = here;
      b.nextIdle = now + 8 + Math.random() * 40;
    }

    // Plan the next few steps when there is nothing left to do.
    if (!b.task && b.tasks.length === 0) {
      if (!here) {
        if (b.visible) {
          releaseSpot();
          b.holding = null;
          const car = carPlace(id);
          b.tasks.push(walk(car), { kind: "do", run: () => (world.inBuilding[id] = false) }, { kind: "hide" });
        }
      } else if (!b.visible) {
        const car = carPlace(id);
        b.tasks.push({ kind: "show", at: car }, { kind: "do", run: () => (world.inBuilding[id] = true) });
        queueWalk(car, desk);
      } else {
        const errand = jobs.find((job) => !b.done.has(job.key));
        if (errand) {
          b.done.add(errand.key);
          releaseSpot();
          let from = b.place;
          for (const step of errand.steps) {
            b.tasks.push({ kind: "do", run: () => (b.holding = step.holding ?? b.holding) });
            queueWalk(from, step.place);
            b.tasks.push({
              kind: "do",
              run: () => {
                if (step.deliver !== undefined) world.delivered.add(step.deliver);
                if (step.holding) b.holding = null;
              },
            });
            b.tasks.push({ kind: "wait", seconds: step.wait, pose: step.pose, face: step.place.face, whileWorking: step.whileWorking });
            b.tasks.push({
              kind: "do",
              run: () => {
                if (step.pick) world.picked = true;
                if (step.takeAway) b.holding = step.takeAway;
              },
            });
            from = step.place;
          }
          queueWalk(from, desk);
          b.tasks.push({ kind: "do", run: () => (b.holding = null) });
        } else if (b.place.key !== desk.key) {
          releaseSpot();
          b.tasks.push(walk(desk));
        } else if (current === "working" || current === "failed") {
          b.tasks.push({ kind: "wait", seconds: 2, pose: "desk", face: desk.face });
        } else if (now >= b.nextIdle) {
          b.nextIdle = now + 20 + Math.random() * 45;
          const between = (low: number, high: number) => low + Math.random() * (high - low);
          const hourNow = latest.current.hour;
          const night = hourNow >= 22 || hourNow < 6;
          const afternoon = hourNow >= 13 && hourNow < 16;
          const idleWait = (place: Place, pose: Pose, seconds: number, partner?: string): Task => ({ kind: "wait", seconds, pose, face: place.face, idle: true, partner });
          // Each choice books what it needs and queues the trip, or says no if it is taken.
          const atDesk = (pose: Pose, low: number, high: number) => () => {
            b.tasks.push(idleWait(desk, pose, between(low, high)));
            return true;
          };
          const seat = (kind: "sit" | "lie", pose: Pose, low: number, high: number) => () => {
            const free = SEATS.filter((option) => option.kind === kind && option.claims.every((key) => !world.taken[key]));
            const choice = free[Math.floor(Math.random() * free.length)];
            if (!choice || !claim(choice.claims)) return false;
            b.tasks.push(walk(choice.place), idleWait(choice.place, pose, between(low, high)));
            return true;
          };
          const stand = (keys: string[], low: number, high: number) => () => {
            const free = IDLE_SPOTS.filter((option) => keys.includes(option.key) && !world.taken[option.key]);
            const choice = free[Math.floor(Math.random() * free.length)];
            if (!choice || !claim([choice.key])) return false;
            b.tasks.push(walk(choice), idleWait(choice, IDLE_POSE[choice.key] ?? "stand", between(low, high)));
            return true;
          };
          const chat = () => {
            // Join someone already waiting for company, or start a chat and wait for one.
            for (const [first, second] of CHAT_SPOTS) {
              if (world.taken[first.key] && !world.taken[second.key] && claim([second.key])) {
                b.tasks.push(walk(second), idleWait(second, "chat", between(18, 32), first.key));
                return true;
              }
            }
            const free = CHAT_SPOTS.filter(([first, second]) => !world.taken[first.key] && !world.taken[second.key]);
            const pair = free[Math.floor(Math.random() * free.length)];
            if (!pair || !claim([pair[0].key])) return false;
            b.tasks.push(walk(pair[0]), idleWait(pair[0], "chat", between(25, 40), pair[1].key));
            return true;
          };
          const habit = () => {
            const own = homeSpots[Math.floor(Math.random() * homeSpots.length)];
            if (own) {
              b.tasks.push(walk(own.place), idleWait(own.place, own.pose, between(10, 20)));
              return true;
            }
            if (id === "security") {
              const door = doorPlace(id);
              b.tasks.push(walk(door), idleWait(door, "inspect", 4));
              return true;
            }
            return false;
          };
          // What a person might do with a spare half hour, weighted by the time of day.
          const menu: [number, () => boolean][] = [
            [night ? 8 : afternoon ? 0.8 : 0.3, atDesk("doze", 90, 240)],
            [night ? 6 : afternoon ? 1 : 0.3, seat("lie", "lie", 120, 300)],
            [2, seat("sit", "sit-laptop", 40, 90)],
            [night ? 0.8 : 1.2, seat("sit", "sit-read", 30, 70)],
            [night ? 0.5 : 0.8, seat("sit", "sit", 20, 40)],
            [night ? 1.5 : 2.5, stand(["coffee"], 15, 25)],
            [night ? 0.2 : 2, chat],
            [1.5, atDesk("desk-phone", 20, 45)],
            [night ? 0.6 : 1, stand(["window", "island", "lounge", "team-table"], 12, 25)],
            [0.8, atDesk("stretch", 5, 9)],
            [homeSpots.length || id === "security" ? 2 : 0, habit],
          ];
          for (let attempt = 0; attempt < 5 && b.tasks.length === 0; attempt += 1) {
            const total = menu.reduce((sum, [weight]) => sum + weight, 0);
            let pick = Math.random() * total;
            const choice = menu.find(([weight]) => (pick -= weight) <= 0) ?? menu[0];
            choice[1]();
          }
          if (b.tasks.length === 0) b.tasks.push({ kind: "wait", seconds: 3, pose: "desk", face: desk.face });
        } else {
          b.tasks.push({ kind: "wait", seconds: 2, pose: "desk", face: desk.face });
        }
      }
    }

    // Run the current task.
    if (!b.task && b.tasks.length) {
      const task = b.tasks.shift()!;
      b.task = { task, start: now, length: task.kind === "walk" ? pathLength(task.path) : 0 };
    }
    b.walking = false;
    if (b.task) {
      const { task, start, length } = b.task;
      const elapsed = now - start;
      if (task.kind === "walk") {
        if (task.path.length < 2 || elapsed * WALK_SPEED >= length) {
          const last = task.path[task.path.length - 1];
          if (last) {
            b.x = last[0];
            b.z = last[1];
          }
          b.place = task.to;
          b.task = null;
        } else {
          const point = alongPath(task.path, elapsed * WALK_SPEED);
          b.x = point.x;
          b.z = point.z;
          if (point.heading !== null) b.heading = turnToward(b.heading, point.heading, delta * 10);
          b.walking = true;
        }
      } else if (task.kind === "wait") {
        b.pose = task.pose;
        b.partner = task.partner ?? null;
        b.heading = turnToward(b.heading, task.face, delta * 5);
        // Drop what it is doing as soon as there is real work, an errand, or time to go home.
        const busy = !here || jobs.some((job) => !b.done.has(job.key)) || current === "working" || current === "failed";
        const interrupt = (task.pose === "desk" && (!here || jobs.some((job) => !b.done.has(job.key)) || (current === "working" && b.place.key !== desk.key))) || (task.idle && busy);
        const shiftOver = task.whileWorking && current !== "working";
        if (elapsed >= task.seconds || interrupt || shiftOver) b.task = null;
      } else if (task.kind === "show") {
        const point = task.at.approach[task.at.approach.length - 1];
        b.x = point[0];
        b.z = point[1];
        b.place = task.at;
        b.visible = true;
        b.task = null;
      } else if (task.kind === "hide") {
        b.visible = false;
        b.place = desk;
        b.task = null;
      } else {
        task.run();
        b.task = null;
      }
    }

    if (root.current) {
      root.current.position.set(b.x, b.visible ? 0 : -100, b.z);
      root.current.rotation.y = b.heading;
      root.current.visible = b.visible;
    }
    // Sleep and failure marks only over an agent sitting at its own desk.
    if (marks.current) marks.current.visible = b.place.key === desk.key && !b.walking;
    if (held.current) {
      held.current.visible = Boolean(b.holding);
      if (b.holding) (held.current.material as MeshStandardMaterial).color.set(b.holding);
    }

    // Pose the joints.
    const t = now + b.seed;
    const { Hips, Torso, Head, Arm_L, Arm_R, Hand_L, Hand_R, Leg_L, Leg_R } = parts.current;
    const atDesk = b.place.key === desk.key && !b.walking;
    let pose: Pose | "desk" = b.walking ? "stand" : b.pose;
    // A chat: talks once someone is in the other spot, sips coffee until then.
    if (pose === "chat") pose = b.partner && world.taken[b.partner] && world.taken[b.partner] !== id ? "talk" : "drink";
    const deskState = atDesk && pose === "desk" ? current : null;
    // Everyone sits at their desk; some idle poses are on seats, and naps are lying down.
    const seated = !b.walking && ((atDesk && pose === "desk") || SEATED.includes(pose as Pose));
    const lying = !b.walking && pose === "lie";
    let armL = 0;
    let armR = 0;
    let head = 0;
    let headTurn = 0;
    let lean = 0;
    let bounce = 0;
    let stride = 0;
    let legBounce = 0;
    if (b.walking) {
      stride = Math.sin(t * 9) * 0.5;
      armL = -stride * 0.8;
      armR = stride * 0.8;
      bounce = Math.abs(Math.sin(t * 9)) * 0.04;
      if (b.holding) armR = -1.2;
    } else if (deskState === "working" || pose === "type" || pose === "review") {
      armL = -1.15 + Math.sin(t * 16) * 0.12;
      armR = -1.15 + Math.sin(t * 16 + 1.7) * 0.12;
      head = 0.18 + Math.sin(t * 0.7) * 0.05;
      headTurn = Math.sin(t * 0.4) * 0.15;
    } else if (deskState === "done") {
      const cheer = Math.max(0, Math.sin(t * 0.9));
      armL = -2.7 * cheer;
      armR = -2.7 * cheer;
      bounce = Math.abs(Math.sin(t * 6)) * 0.08 * cheer;
      head = -0.15 * cheer;
    } else if (deskState === "failed") {
      armL = -2.2;
      armR = -2.2;
      head = 0.2;
      headTurn = Math.sin(t * 5) * 0.35;
    } else if (deskState === "missed" || deskState === "waiting") {
      armL = 0.12;
      armR = 0.12;
      head = 0.45 + Math.sin(t * 1.2) * 0.04;
      lean = 0.12;
    } else if (pose === "doze") {
      // Head down on folded arms.
      armL = -1.35;
      armR = -1.35;
      lean = 0.55 + Math.sin(t * 0.8) * 0.02;
      head = 0.45;
    } else if (pose === "desk-phone" || pose === "phone") {
      armR = -1.55;
      armL = -0.35;
      head = 0.45;
      headTurn = Math.sin(t * 0.5) * 0.08;
    } else if (pose === "stretch") {
      const reach = 0.5 + 0.5 * Math.sin(t * 1.2);
      armL = -2.4 - reach * 0.6;
      armR = -2.4 - reach * 0.6;
      head = -0.3 * reach;
      lean = -0.15 * reach;
    } else if (pose === "sit-laptop") {
      armL = -0.95 + Math.sin(t * 9) * 0.06;
      armR = -0.95 + Math.sin(t * 9 + 1.4) * 0.06;
      head = 0.35;
    } else if (pose === "sit-read") {
      armL = -1.15;
      armR = -1.15;
      head = 0.4;
      headTurn = Math.sin(t * 0.25) * 0.06;
    } else if (pose === "sit" || pose === "lie") {
      armL = 0.15;
      armR = 0.15;
      headTurn = pose === "lie" ? 0 : Math.sin(t * 0.3) * 0.4;
    } else if (pose === "reach") {
      armR = -2.5 + Math.sin(t * 3) * 0.1;
      armL = -0.3;
      head = -0.2;
    } else if (pose === "talk") {
      armL = -0.6 + Math.sin(t * 3) * 0.35;
      armR = -0.4 + Math.sin(t * 2.3 + 1) * 0.4;
      headTurn = Math.sin(t * 0.8) * 0.4;
    } else if (pose === "inspect") {
      armL = -0.5;
      armR = -0.9 + Math.sin(t * 2) * 0.1;
      head = 0.35;
      lean = 0.15;
      headTurn = Math.sin(t * 0.6) * 0.3;
    } else if (pose === "concern") {
      armR = -1.9;
      armL = -0.6;
      head = 0.15;
      headTurn = Math.sin(t * 0.7) * 0.2;
    } else if (pose === "write") {
      armR = -2.0 + Math.sin(t * 6) * 0.15;
      armL = -0.2;
      headTurn = Math.sin(t * 6) * 0.08;
    } else if (pose === "drink") {
      const sip = Math.max(0, Math.sin(t * 0.8));
      armR = -0.9 - 1.1 * sip;
      head = -0.2 * sip;
    } else if (pose === "think") {
      armR = -1.8;
      armL = -0.4;
      head = -0.15;
      headTurn = Math.sin(t * 0.3) * 0.5;
    } else {
      // Idle: breathing and the odd look around.
      armL = Math.sin(t * 1.3) * 0.05;
      armR = -Math.sin(t * 1.3) * 0.05;
      headTurn = Math.sin(t * 0.35) * 0.5 * Math.max(0, Math.sin(t * 0.2));
      // Security keeps an eye on its door.
      if (id === "security" && atDesk) headTurn = -0.9 * Math.max(0, Math.sin(t * 0.25));
    }
    const typing = !b.walking && (deskState === "working" || pose === "type" || pose === "sit-laptop" || pose === "review");
    // Sitting: legs forward, hips on the seat. Lying: on the back along the sofa.
    if (seated) {
      stride = -1.5;
      legBounce = 0;
      bounce = 0;
    }
    if (body.current) {
      body.current.rotation.x = lying ? -Math.PI / 2 : 0;
      body.current.position.set(0, lying ? 0.68 : seated ? 0.03 : 0, lying ? 0.85 : 0);
    }
    if (laptop.current) laptop.current.visible = pose === "sit-laptop";
    if (phone.current) phone.current.visible = pose === "phone" || pose === "desk-phone";
    if (book.current) book.current.visible = pose === "sit-read";
    if (nap.current) nap.current.visible = pose === "doze" || pose === "lie";
    if (Arm_L) Arm_L.rotation.x = armL;
    if (Arm_R) Arm_R.rotation.x = armR;
    if (Hand_L) Hand_L.rotation.z = typing ? 0.4 : 0;
    if (Hand_R) Hand_R.rotation.z = typing ? -0.4 : 0;
    if (Leg_L) Leg_L.rotation.x = stride + legBounce;
    if (Leg_R) Leg_R.rotation.x = seated ? stride : -stride;
    if (Head) {
      Head.rotation.x = head;
      Head.rotation.y = headTurn;
    }
    if (Torso) Torso.rotation.x = lean;
    if (Hips) Hips.position.y = restHips.current + bounce;
  });

  const asleep = state === "missed" || state === "waiting";
  return (
    <Clickable onClick={onClick} hover={hover}>
      <group ref={root} visible={false} position={[0, -100, 0]}>
        {active ? (
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.55, 0.7, 32]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ) : null}
        <group ref={body}>
          <primitive object={model} scale={0.5} />
          {/* props for idle time, shown by the pose */}
          <group ref={laptop} visible={false} position={[0, 0.62, 0.36]}>
            <mesh castShadow>
              <boxGeometry args={[0.36, 0.02, 0.25]} />
              <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.12, 0.13]} rotation-x={0.25}>
              <boxGeometry args={[0.36, 0.24, 0.015]} />
              <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.12, 0.12]} rotation-x={0.25} rotation-y={Math.PI}>
              <planeGeometry args={[0.32, 0.2]} />
              <meshBasicMaterial color="#bfdbfe" toneMapped={false} />
            </mesh>
          </group>
          <mesh ref={phone} visible={false} position={[0.1, 0.98, 0.34]} rotation-x={-0.9}>
            <boxGeometry args={[0.08, 0.15, 0.015]} />
            <meshStandardMaterial color="#18181b" emissive="#60a5fa" emissiveIntensity={0.25} />
          </mesh>
          <mesh ref={book} visible={false} position={[0, 0.9, 0.36]} rotation-x={-0.9}>
            <boxGeometry args={[0.26, 0.2, 0.04]} />
            <meshStandardMaterial color={tint(color, "#7c2d12", 0.5)} roughness={0.8} />
          </mesh>
        </group>
        {/* what it carries: a sticky note from the board, or a pull request folder */}
        <mesh ref={held} visible={false} position={[0.12, 1.05, 0.34]} rotation-x={-0.3} castShadow>
          <boxGeometry args={[0.26, 0.2, 0.02]} />
          <meshStandardMaterial color="#fde047" />
        </mesh>
        {bubble && state === "working" ? <SpeechBubble text={bubble} /> : null}
        <group ref={nap} visible={false}>
          <StatusMark text="z Z" color="#f4f4f5" height={2.35} />
        </group>
        <group ref={marks}>
          {asleep ? <StatusMark text="z Z" color="#f4f4f5" height={2.35} /> : null}
          {state === "failed" ? <StatusMark text="!" color="#ef4444" height={2.35} /> : null}
        </group>
      </group>
    </Clickable>
  );
}

/* ---------- dimensions and palette ---------- */

/** The floor runs from x = -22 to 22 and z = -13.5 to 13.5. */
const FLOOR = { w: 44, d: 27 };
const CX = 0;
const WEST = CX - FLOOR.w / 2;
const EAST = CX + FLOOR.w / 2;
const NORTH = -FLOOR.d / 2;
const SOUTH = FLOOR.d / 2;
/** Floor to ceiling. Interior glass walls run the full height. */
const WALL_H = 3.8;
const WALL_T = 0.3;
const IN_W = WEST + WALL_T / 2;
const IN_N = NORTH + WALL_T / 2;
const IN_S = SOUTH - WALL_T / 2;
const IN_E = EAST - WALL_T / 2;
/** Window sill and head heights, and the top of a door. */
const SILL = 0.6;
const HEAD = 3.2;
const DOOR_HEAD = 2.4;

const WALL_COLOR = "#f1eee8";
const FRAME = "#2c2c30";
const OAK = "#c49a6c";
const WHITE = "#f4f3f0";
/** Desk tops everywhere but the founder's and operations offices are white, as in the plan. */
const DESK_WHITE = "#eeeeec";
const STEEL = "#3f3f46";

/** Objects on this layer cast shadows but are never drawn: the roof and the walls cut away for the view. */
const SHADOW_LAYER = 1;
const noRaycast = () => undefined;

function stop(event: ThreeEvent<MouseEvent>, run: () => void) {
  event.stopPropagation();
  run();
}

function seeded(seed: number) {
  let state = Math.abs(Math.floor(seed * 9973)) % 2147483646 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Hover and click target: shows a pointer and reports what it is to the page while hovered. */
function Clickable({ children, onClick, hover }: { children: ReactNode; onClick: () => void; hover: HoverInfo }) {
  const [hovered, setHovered] = useState(false);
  const onHover = useContext(HoverContext);
  useCursor(hovered);
  return (
    <group
      onClick={(event) => stop(event, onClick)}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        onHover(hover);
      }}
      onPointerOut={() => {
        setHovered(false);
        onHover(null);
      }}
    >
      {children}
    </group>
  );
}

/** Children cast shadows (so sunlight only comes in through the windows) but are not drawn. */
function ShadowOnly({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useLayoutEffect(() => {
    group.current?.traverse((object) => {
      object.layers.set(SHADOW_LAYER);
      if ((object as Mesh).isMesh) object.castShadow = true;
    });
  });
  return <group ref={group}>{children}</group>;
}

/* ---------- textures ---------- */

function useCanvasTexture(draw: (context: CanvasRenderingContext2D, size: number) => void, repeat: [number, number], size = 1024) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext("2d")!, size);
    const result = new CanvasTexture(canvas);
    result.wrapS = RepeatWrapping;
    result.wrapT = RepeatWrapping;
    result.repeat.set(repeat[0], repeat[1]);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 8;
    return result;
    // draw is a module-level function; repeat values are stable numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeat[0], repeat[1], size]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Light oak planks; one canvas tile is 4 m square. */
function drawOak(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(3);
  const rows = 20;
  const rowHeight = size / rows;
  for (let row = 0; row < rows; row += 1) {
    let x = -random() * 500;
    while (x < size) {
      const length = 300 + random() * 380;
      const tone = 0.9 + random() * 0.14;
      context.fillStyle = `rgb(${Math.round(214 * tone)},${Math.round(182 * tone)},${Math.round(140 * tone)})`;
      context.fillRect(x, row * rowHeight, length, rowHeight);
      context.strokeStyle = "rgba(130,90,50,0.12)";
      context.lineWidth = 1;
      for (let grain = 0; grain < 5; grain += 1) {
        const y = row * rowHeight + random() * rowHeight;
        context.beginPath();
        context.moveTo(x, y);
        context.bezierCurveTo(x + length / 3, y + (random() - 0.5) * 6, x + (2 * length) / 3, y + (random() - 0.5) * 6, x + length, y);
        context.stroke();
      }
      context.fillStyle = "rgba(90,60,30,0.35)";
      context.fillRect(x, row * rowHeight, 2, rowHeight);
      x += length;
    }
    context.fillStyle = "rgba(90,60,30,0.28)";
    context.fillRect(0, row * rowHeight, size, 1.5);
  }
}

/** Pale polished stone tiles, 1 m square; one canvas tile is 4 m square. */
function drawStone(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(7);
  const tiles = 4;
  const step = size / tiles;
  for (let row = 0; row < tiles; row += 1)
    for (let column = 0; column < tiles; column += 1) {
      const tone = 0.95 + random() * 0.05;
      context.fillStyle = `rgb(${Math.round(212 * tone)},${Math.round(207 * tone)},${Math.round(199 * tone)})`;
      context.fillRect(column * step, row * step, step, step);
      for (let fleck = 0; fleck < 40; fleck += 1) {
        context.fillStyle = `rgba(120,115,105,${0.04 + random() * 0.05})`;
        context.fillRect(column * step + random() * step, row * step + random() * step, 2, 2);
      }
    }
  context.fillStyle = "rgba(140,135,125,0.45)";
  for (let line = 0; line <= tiles; line += 1) {
    context.fillRect(line * step - 1, 0, 2, size);
    context.fillRect(0, line * step - 1, size, 2);
  }
}

/** Oak planks over part of the floor, for the founder's and operations offices. */
function WoodFloor({ area }: { area: [number, number, number, number] }) {
  const [x0, x1, z0, z1] = area;
  const map = useCanvasTexture(drawOak, [(x1 - x0) / 4, (z1 - z0) / 4]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.005, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={map} roughness={0.5} />
    </mesh>
  );
}

/** Soft carpet tiles: a pale speckle the colour tints. One canvas tile is 2 m square. */
function drawCarpet(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(11);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  for (let dot = 0; dot < 26000; dot += 1) {
    const shade = 200 + Math.floor(random() * 55);
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    context.fillRect(random() * size, random() * size, 2, 2);
  }
  context.strokeStyle = "rgba(0,0,0,0.06)";
  context.lineWidth = 2;
  for (let line = 0; line <= 4; line += 1) {
    const at = (line * size) / 4;
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, size);
    context.moveTo(0, at);
    context.lineTo(size, at);
    context.stroke();
  }
}

/** Large pale porcelain tiles for the kitchen. One canvas tile is 2.4 m square. */
function drawTile(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(5);
  const tiles = 4;
  const step = size / tiles;
  for (let row = 0; row < tiles; row += 1) {
    for (let column = 0; column < tiles; column += 1) {
      const shade = 226 + Math.floor(random() * 14);
      context.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`;
      context.fillRect(column * step, row * step, step, step);
    }
  }
  context.fillStyle = "#b8b2a8";
  for (let line = 0; line <= tiles; line += 1) {
    context.fillRect(line * step - 2, 0, 4, size);
    context.fillRect(0, line * step - 2, size, 4);
  }
}

/* ---------- building shell ---------- */

/** An opening in an outside wall: a window (sill to head) or a door (floor to door head). */
type Opening = { at: number; width: number; door?: boolean };

/**
 * An outside wall built around its openings. Local x runs along the wall and local +z faces into
 * the building. A cut-away wall is drawn only up to the window sills, so you can see in, while its
 * full height still blocks the sun.
 */
function OuterWall({
  length,
  openings,
  position,
  rotation,
  cutaway = false,
}: {
  length: number;
  openings: Opening[];
  position: [number, number, number];
  rotation: number;
  cutaway?: boolean;
}) {
  const sorted = [...openings].sort((a, b) => a.at - b.at);
  const piers: [number, number][] = [];
  let cursor = -length / 2;
  for (const opening of sorted) {
    piers.push([cursor, opening.at - opening.width / 2]);
    cursor = opening.at + opening.width / 2;
  }
  piers.push([cursor, length / 2]);
  const solid = piers.filter(([from, to]) => to - from > 0.01);
  const wall = <meshStandardMaterial color={WALL_COLOR} roughness={0.92} />;

  const lower = (
    <group>
      {solid.map(([from, to]) => (
        <mesh key={from} position={[(from + to) / 2, SILL / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[to - from, SILL, WALL_T]} />
          {wall}
        </mesh>
      ))}
      {sorted
        .filter((opening) => !opening.door)
        .map((opening) => (
          <group key={opening.at}>
            <mesh position={[opening.at, SILL / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[opening.width, SILL, WALL_T]} />
              {wall}
            </mesh>
            <mesh position={[opening.at, SILL + 0.02, WALL_T / 2 + 0.06]} castShadow receiveShadow>
              <boxGeometry args={[opening.width + 0.16, 0.04, 0.16]} />
              <meshStandardMaterial color="#e7e2da" roughness={0.6} />
            </mesh>
          </group>
        ))}
    </group>
  );

  const upper = (
    <group>
      {solid.map(([from, to]) => (
        <mesh key={from} position={[(from + to) / 2, SILL + (WALL_H - SILL) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[to - from, WALL_H - SILL, WALL_T]} />
          {wall}
        </mesh>
      ))}
      {sorted.map((opening) => {
        const top = opening.door ? DOOR_HEAD : HEAD;
        return (
          <mesh key={opening.at} position={[opening.at, top + (WALL_H - top) / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[opening.width, WALL_H - top, WALL_T]} />
            {wall}
          </mesh>
        );
      })}
      {/* window frames: outer frame, a centre mullion and a transom */}
      {sorted.map((opening) => {
        const bottom = opening.door ? 0 : SILL;
        const top = opening.door ? DOOR_HEAD : HEAD;
        const height = top - bottom;
        const frame = <meshStandardMaterial color={FRAME} roughness={0.5} metalness={0.3} />;
        return (
          <group key={`f${opening.at}`} position={[opening.at, bottom, 0]}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[(side * opening.width) / 2, height / 2, 0]} castShadow>
                <boxGeometry args={[0.07, height, WALL_T + 0.02]} />
                {frame}
              </mesh>
            ))}
            <mesh position={[0, height - 0.035, 0]} castShadow>
              <boxGeometry args={[opening.width, 0.07, WALL_T + 0.02]} />
              {frame}
            </mesh>
            <mesh position={[0, height / 2, 0]} castShadow>
              <boxGeometry args={[0.05, height, 0.08]} />
              {frame}
            </mesh>
            {opening.door ? null : (
              <mesh position={[0, height * 0.78, 0]} castShadow>
                <boxGeometry args={[opening.width, 0.05, 0.08]} />
                {frame}
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );

  const cap = (
    <mesh position={[0, WALL_H + 0.06, 0]} castShadow>
      <boxGeometry args={[length + 0.1, 0.12, WALL_T + 0.08]} />
      <meshStandardMaterial color="#3a3a40" roughness={0.6} />
    </mesh>
  );

  return (
    <group position={position} rotation-y={rotation}>
      {lower}
      {cutaway ? null : cap}
      {cutaway ? (
        <ShadowOnly>{upper}</ShadowOnly>
      ) : (
        <>
          {upper}
          {sorted.map((opening) => {
            const bottom = opening.door ? 0 : SILL;
            const top = opening.door ? DOOR_HEAD : HEAD;
            return (
              <mesh key={`g${opening.at}`} position={[opening.at, (bottom + top) / 2, 0]} raycast={noRaycast}>
                <planeGeometry args={[opening.width, top - bottom]} />
                <meshStandardMaterial color="#cfe3f0" transparent opacity={0.12} roughness={0.05} side={2} depthWrite={false} />
              </mesh>
            );
          })}
        </>
      )}
    </group>
  );
}

/** Outside walls, roof, floors. North is -z; the south and east walls are cut away for the view. */
function Building({ onFloorClick }: { onFloorClick: () => void }) {
  const stone = useCanvasTexture(drawStone, [FLOOR.w / 4, FLOOR.d / 4]);
  const tile = useCanvasTexture(drawTile, [8 / 2.4, (IN_S - BLOCK_S) / 2.4], 512);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[CX, 0, 0]} receiveShadow onClick={(event) => stop(event, onFloorClick)}>
        <planeGeometry args={[FLOOR.w, FLOOR.d]} />
        <meshStandardMaterial map={stone} roughness={0.35} />
      </mesh>
      {/* break room tiles */}
      <mesh rotation-x={-Math.PI / 2} position={[-7.5, 0.006, (BLOCK_S + IN_S) / 2]} receiveShadow>
        <planeGeometry args={[8, IN_S - BLOCK_S]} />
        <meshStandardMaterial map={tile} roughness={0.35} />
      </mesh>
      <OuterWall
        length={FLOOR.w + WALL_T}
        position={[CX, 0, NORTH]}
        rotation={0}
        openings={[-19, -15.2, -8, -5, -0.5, 3, 6.5, 11.5, 15.5, 19.5].map((at) => ({ at, width: 1.8 }))}
      />
      {/* the west wall's local x runs from south to north, so a window at world z sits at -z */}
      <OuterWall
        length={FLOOR.d + WALL_T}
        position={[WEST, 0, 0]}
        rotation={Math.PI / 2}
        openings={[-10.5, -5.6, -2.4, 1.0, 4.0, 8.0, 11.2].map((z) => ({ at: -z, width: 1.6 }))}
      />
      {/* south wall, local x runs east to west (given here as world x); the main entrance is at x = 0 */}
      <OuterWall
        length={FLOOR.w + WALL_T}
        position={[CX, 0, SOUTH]}
        rotation={Math.PI}
        cutaway
        openings={[
          { at: -19, width: 2 },
          { at: -16, width: 2 },
          { at: -9.5, width: 2.2 },
          { at: -6, width: 2.2 },
          { at: -2.9, width: 1.6 },
          { at: 0, width: 2.4, door: true },
          { at: 2.9, width: 1.6 },
          { at: 6, width: 2.2 },
          { at: 9.5, width: 2.2 },
          { at: 16, width: 2 },
          { at: 19.5, width: 2 },
        ].map((opening) => ({ ...opening, at: CX - opening.at }))}
      />
      {/* east wall, local x runs north to south */}
      <OuterWall
        length={FLOOR.d + WALL_T}
        position={[EAST, 0, 0]}
        rotation={-Math.PI / 2}
        openings={[-11.5, -9, ...EAST_OFFICES.map((_, index) => eastOffice(index).door)].map((at) => ({ at, width: 1.8 }))}
      />
      {/* the entrance canopy with the company name */}
      <EntranceCanopy />
      <ShadowOnly>
        <mesh position={[CX, WALL_H + 0.15, 0]}>
          <boxGeometry args={[FLOOR.w + 0.6, 0.3, FLOOR.d + 0.6]} />
          <meshStandardMaterial />
        </mesh>
      </ShadowOnly>
    </group>
  );
}

/** The dark canopy over the front door, with the company name on it. */
function EntranceCanopy() {
  const sign = useTextTexture("CyberDrill", "#f8fafc", null, 512, 110);
  return (
    <group position={[0, 0, SOUTH + 0.9]}>
      <mesh position={[0, 2.85, 0]} castShadow>
        <boxGeometry args={[4.8, 0.25, 1.8]} />
        <meshStandardMaterial color="#27272a" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.85, 0.91]}>
        <planeGeometry args={[2.6, 0.22]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      {[-2.2, 2.2].map((x) => (
        <mesh key={x} position={[x, 1.4, 0.75]} castShadow>
          <boxGeometry args={[0.1, 2.8, 0.1]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      ))}
    </group>
  );
}

/** Grounds around the building. Trees stand only to the north and west, behind it from the camera. */
function Grounds({ day, wet }: { day: number; wet: boolean }) {
  // Everything outside darkens when it is wet.
  const shade = (night: string, light: string) => `#${new Color(night).lerp(new Color(light), day * (wet ? 0.7 : 1)).getHexString()}`;
  const grass = shade("#1d2a1c", "#7c9c5b");
  const paving = shade("#2a2a2c", "#c9c4ba");
  const asphalt = shade("#18181b", wet ? "#3f3f46" : "#55555b");
  const leaves = useMemo(() => `#${new Color("#14291a").lerp(new Color("#4f8a45"), day).getHexString()}`, [day]);
  const trees: [number, number, number][] = [
    [-26, -17.5, 1.2], [-19, -18.5, 1], [-12, -17.5, 1.3], [-5, -18.5, 1.1], [2, -17.5, 1.2], [9, -18.5, 1], [16, -17.5, 1.1], [23, -18.5, 1.2],
    [-27, -10, 1.1], [-26.5, -3, 1.3], [-27.5, 4, 1], [-26.5, 11, 1.2],
    [29, -17, 1.2], [35, -16.5, 1],
  ];
  const half = PARKING_SPACE / 2;
  const stripes = [...AGENTS.map((agent) => parkingX(agent.id) - half), parkingX(AGENTS[PARKING_LEFT - 1].id) + half, parkingX(AGENTS[AGENTS.length - 1].id) + half];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[CX, -0.04, 0]} receiveShadow>
        <planeGeometry args={[150, 100]} />
        <meshStandardMaterial color={grass} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[CX, -0.03, 0]} receiveShadow>
        <planeGeometry args={[FLOOR.w + 4, FLOOR.d + 4]} />
        <meshStandardMaterial color={paving} roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[CX, -0.025, SOUTH + 6]} receiveShadow>
        <planeGeometry args={[FLOOR.w + 14, 7]} />
        <meshStandardMaterial color={asphalt} roughness={1} />
      </mesh>
      {/* the walk from the lot to the front door */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, SOUTH + 5]} receiveShadow>
        <planeGeometry args={[4, 10]} />
        <meshStandardMaterial color={paving} roughness={0.95} />
      </mesh>
      {stripes.map((x) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x, -0.015, SOUTH + 6.6]}>
          <planeGeometry args={[0.08, 3.6]} />
          <meshBasicMaterial color={day > 0.3 ? "#f4f4f5" : "#52525b"} />
        </mesh>
      ))}
      {/* planting beds along the front, open at the door: a low hedge with round shrubs in front */}
      {[-19, -14, -9, -4.5, 4.5, 9, 14, 19].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.08, SOUTH + 1.35]} receiveShadow>
            <boxGeometry args={[3.8, 0.16, 1.6]} />
            <meshStandardMaterial color={paving} roughness={0.9} />
          </mesh>
          <RoundedBox args={[3.4, 0.55, 0.55]} radius={0.2} position={[x, 0.35, SOUTH + 1.0]} castShadow>
            <meshStandardMaterial color={leaves} roughness={1} />
          </RoundedBox>
          {[-1.1, 0, 1.1].map((dx) => (
            <mesh key={dx} position={[x + dx, 0.42, SOUTH + 1.7]} castShadow>
              <icosahedronGeometry args={[0.32, 1]} />
              <meshStandardMaterial color={leaves} roughness={0.9} flatShading />
            </mesh>
          ))}
        </group>
      ))}
      {/* path lights along the front and either side of the walk to the door */}
      {[-21, -16.5, -11.5, -6.8, -2.4, 2.4, 6.8, 11.5, 16.5, 21, -2.4, 2.4, -2.4, 2.4].map((x, index) => (
        <group key={index} position={[x, 0, index < 10 ? SOUTH + 2.4 : SOUTH + 4.4 + (index - 10 < 2 ? 0 : 2.6)]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.06, 0.07, 0.6, 8]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.08, 8]} />
            <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.3 + (1 - day) * 1.6} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {trees.map(([x, z, scale]) => (
        <group key={`${x}${z}`} position={[x, 0, z]} scale={scale}>
          <mesh position={[0, 1, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.22, 2, 7]} />
            <meshStandardMaterial color="#5b3a1e" roughness={1} />
          </mesh>
          {[
            [0, 2.8, 0, 1.4],
            [0.7, 2.4, 0.3, 1],
            [-0.6, 2.5, -0.3, 1.05],
            [0.1, 3.6, -0.1, 0.95],
          ].map(([cx, cy, cz, radius]) => (
            <mesh key={`${cx}${cy}`} position={[cx, cy, cz]} castShadow>
              <icosahedronGeometry args={[radius, 1]} />
              <meshStandardMaterial color={leaves} roughness={0.95} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ---------- interior building blocks ---------- */

/** A floor-to-ceiling glass wall from one floor point to another, with an optional door (distance along the wall). */
function GlassWall({ from, to, door }: { from: [number, number]; to: [number, number]; door?: number }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const angle = -Math.atan2(dz, dx);
  const doorWidth = 1;
  const segments: [number, number][] =
    door === undefined
      ? [[0, length]]
      : [
          [0, door - doorWidth / 2],
          [door + doorWidth / 2, length],
        ];
  const panes = segments.filter(([a, b]) => b - a > 0.05);
  const posts = panes.flatMap(([a, b]) => {
    const count = Math.max(1, Math.round((b - a) / 1.4));
    return Array.from({ length: count + 1 }, (_, index) => a + ((b - a) * index) / count);
  });
  const frame = <meshStandardMaterial color={FRAME} roughness={0.5} metalness={0.3} />;
  return (
    <group position={[from[0], 0, from[1]]} rotation-y={angle}>
      {panes.map(([a, b]) => (
        <group key={a}>
          <mesh position={[(a + b) / 2, WALL_H / 2, 0]} raycast={noRaycast}>
            <boxGeometry args={[b - a, WALL_H, 0.02]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.14} roughness={0.04} metalness={0.2} envMapIntensity={1.6} depthWrite={false} />
          </mesh>
          {/* frosted privacy band */}
          <mesh position={[(a + b) / 2, 1.3, 0]} raycast={noRaycast}>
            <boxGeometry args={[b - a, 0.32, 0.025]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[(a + b) / 2, 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[b - a, 0.08, 0.08]} />
            {frame}
          </mesh>
        </group>
      ))}
      <mesh position={[length / 2, WALL_H - 0.04, 0]} castShadow>
        <boxGeometry args={[length, 0.08, 0.08]} />
        {frame}
      </mesh>
      {posts.map((x) => (
        <mesh key={x} position={[x, WALL_H / 2, 0]} castShadow>
          <boxGeometry args={[0.05, WALL_H, 0.07]} />
          {frame}
        </mesh>
      ))}
      {door === undefined ? null : (
        <group>
          {/* glass above the door and the door itself, standing open */}
          <mesh position={[door, DOOR_HEAD, 0]} castShadow>
            <boxGeometry args={[doorWidth, 0.06, 0.07]} />
            {frame}
          </mesh>
          <mesh position={[door, (DOOR_HEAD + WALL_H) / 2, 0]} raycast={noRaycast}>
            <boxGeometry args={[doorWidth, WALL_H - DOOR_HEAD, 0.02]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.14} roughness={0.04} metalness={0.2} envMapIntensity={1.6} depthWrite={false} />
          </mesh>
          <group position={[door - doorWidth / 2, 0, 0]} rotation-y={-1.15}>
            <mesh position={[doorWidth / 2, DOOR_HEAD / 2, 0]} raycast={noRaycast}>
              <boxGeometry args={[doorWidth - 0.04, DOOR_HEAD - 0.04, 0.03]} />
              <meshStandardMaterial color="#dbeafe" transparent opacity={0.16} roughness={0.05} depthWrite={false} />
            </mesh>
            <mesh position={[doorWidth - 0.12, 1.05, 0.04]}>
              <boxGeometry args={[0.03, 0.5, 0.03]} />
              <meshStandardMaterial color="#d4d4d8" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

const GREENS = ["#3e7d3c", "#4d8f45", "#2f6b36", "#5a9a4c", "#36753f"];

type PlantKind = "bush" | "tall" | "snake" | "palm";

function Plant({
  position,
  kind = "bush",
  scale = 1,
  pot = "#c0704a",
}: {
  position: [number, number, number];
  kind?: PlantKind;
  scale?: number;
  pot?: string;
}) {
  const parts = useMemo(() => {
    const random = seeded(position[0] * 3.1 + position[2] * 7.7 + 1);
    return Array.from({ length: 10 }, () => [random(), random(), random(), random()]);
  }, [position]);
  const potHeight = kind === "tall" || kind === "palm" ? 0.5 : 0.4;
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, potHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.18, potHeight, 16]} />
        <meshStandardMaterial color={pot} roughness={0.8} />
      </mesh>
      <mesh position={[0, potHeight - 0.02, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
        <meshStandardMaterial color="#3b2a1d" roughness={1} />
      </mesh>
      {kind === "bush"
        ? parts.slice(0, 5).map(([a, b, c, d], index) => (
            <mesh key={index} position={[(a - 0.5) * 0.3, potHeight + 0.2 + b * 0.3, (c - 0.5) * 0.3]} castShadow>
              <icosahedronGeometry args={[0.2 + d * 0.1, 1]} />
              <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.85} flatShading />
            </mesh>
          ))
        : null}
      {kind === "tall" ? (
        <>
          <mesh position={[0, potHeight + 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, 1.4, 6]} />
            <meshStandardMaterial color="#6b4a2b" />
          </mesh>
          {parts.map(([a, b, c, d], index) => {
            const angle = a * Math.PI * 2;
            const height = potHeight + 0.6 + b * 1.1;
            return (
              <mesh
                key={index}
                position={[Math.cos(angle) * (0.12 + d * 0.12), height, Math.sin(angle) * (0.12 + d * 0.12)]}
                rotation={[c - 0.5, angle, 0.6]}
                scale={[1, 0.35, 0.7]}
                castShadow
              >
                <sphereGeometry args={[0.2, 8, 6]} />
                <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.7} />
              </mesh>
            );
          })}
        </>
      ) : null}
      {kind === "snake"
        ? parts.slice(0, 8).map(([a, b, c], index) => (
            <mesh
              key={index}
              position={[(a - 0.5) * 0.22, potHeight + 0.3 + b * 0.1, (c - 0.5) * 0.22]}
              rotation={[(c - 0.5) * 0.3, a * 3, (a - 0.5) * 0.3]}
              castShadow
            >
              <boxGeometry args={[0.07, 0.6 + b * 0.35, 0.015]} />
              <meshStandardMaterial color={index % 2 ? "#3f6b2e" : "#557d3a"} roughness={0.7} />
            </mesh>
          ))
        : null}
      {kind === "palm"
        ? parts.map(([a, b], index) => {
            const angle = (index / parts.length) * Math.PI * 2 + a;
            return (
              <group key={index} position={[0, potHeight + 0.1, 0]} rotation={[0, angle, 0]}>
                <mesh position={[0, 0.55 + b * 0.25, 0.25]} rotation-x={0.55 + b * 0.3} castShadow>
                  <boxGeometry args={[0.16, 1.1 + b * 0.3, 0.015]} />
                  <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.75} />
                </mesh>
              </group>
            );
          })
        : null}
    </group>
  );
}

function Desk({
  position,
  rotation = 0,
  width = 1.6,
  depth = 0.8,
  color = OAK,
}: {
  position: [number, number, number];
  rotation?: number;
  width?: number;
  depth?: number;
  color?: string;
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* keyboard and mouse on the near side, where the chair is */}
      <mesh position={[0, 0.772, -depth / 2 + 0.2]} castShadow>
        <boxGeometry args={[0.44, 0.022, 0.14]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      <mesh position={[0.36, 0.772, -depth / 2 + 0.2]}>
        <boxGeometry args={[0.06, 0.022, 0.1]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * (width - 0.12)) / 2, 0, 0]}>
          <mesh position={[0, 0.36, 0]} castShadow>
            <boxGeometry args={[0.04, 0.72, depth - 0.1]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A monitor whose screen faces local +z. */
function Monitor({
  position,
  rotation = 0,
  color = "#93c5fd",
  screen,
}: {
  position: [number, number, number];
  rotation?: number;
  color?: string;
  /** Shown instead of the plain colour, like scrolling code while its agent works. */
  screen?: Texture | null;
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.62, 0.38, 0.03]} />
        <meshStandardMaterial color="#111113" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.3, 0.017]}>
        <planeGeometry args={[0.58, 0.34]} />
        {screen ? (
          <meshBasicMaterial map={screen} toneMapped={false} />
        ) : (
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />
        )}
      </mesh>
      <mesh position={[0, 0.07, -0.03]}>
        <boxGeometry args={[0.04, 0.14, 0.04]} />
        <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.005, -0.02]}>
        <boxGeometry args={[0.22, 0.01, 0.16]} />
        <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** An office chair whose seat faces local +z. */
function Chair({ position, rotation = 0, color = "#4b5563" }: { position: [number, number, number]; rotation?: number; color?: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[0.5, 0.08, 0.48]} radius={0.03} position={[0, 0.48, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.55, 0.06]} radius={0.03} position={[0, 0.82, -0.24]} rotation-x={-0.1} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.44, 6]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4].map((leg) => (
        <mesh key={leg} position={[Math.cos((leg * Math.PI * 2) / 5) * 0.15, 0.04, Math.sin((leg * Math.PI * 2) / 5) * 0.15]} rotation-y={(-leg * Math.PI * 2) / 5}>
          <boxGeometry args={[0.3, 0.03, 0.04]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      ))}
    </group>
  );
}

/** A sofa facing local +z. */
function Sofa({ position, rotation = 0, color, length = 2.1 }: { position: [number, number, number]; rotation?: number; color: string; length?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[length, 0.42, 0.9]} radius={0.08} position={[0, 0.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[length, 0.5, 0.22]} radius={0.08} position={[0, 0.7, -0.34]} castShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <RoundedBox key={side} args={[0.2, 0.36, 0.9]} radius={0.06} position={[side * (length / 2 - 0.1), 0.6, 0]} castShadow>
          <meshStandardMaterial color={color} roughness={0.95} />
        </RoundedBox>
      ))}
      {[-0.45, 0.45].map((x) => (
        <RoundedBox key={x} args={[0.4, 0.34, 0.12]} radius={0.05} position={[x * (length / 2.1), 0.68, -0.2]} rotation-x={-0.25} castShadow>
          <meshStandardMaterial color="#f5efe6" roughness={1} />
        </RoundedBox>
      ))}
    </group>
  );
}

function Armchair({ position, rotation = 0, color }: { position: [number, number, number]; rotation?: number; color: string }) {
  return <Sofa position={position} rotation={rotation} color={color} length={0.95} />;
}

function CoffeeTable({ position, round = false, size = [1.1, 0.6] }: { position: [number, number, number]; round?: boolean; size?: [number, number] }) {
  return (
    <group position={position}>
      {round ? (
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[size[0] / 2, size[0] / 2, 0.04, 28]} />
          <meshStandardMaterial color={OAK} roughness={0.5} />
        </mesh>
      ) : (
        <RoundedBox args={[size[0], 0.04, size[1]]} radius={0.015} position={[0, 0.4, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={OAK} roughness={0.5} />
        </RoundedBox>
      )}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.04, 0.12, 0.4, 10]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
    </group>
  );
}

function Rug({ position, size, color }: { position: [number, number, number]; size: [number, number]; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[position[0], 0.012, position[2]]} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

function FloorLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.03, 14]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.6, 6]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 0.26, 16, 1, true]} />
        <meshStandardMaterial color="#f3e8d2" emissive="#fde7b0" emissiveIntensity={0.5} side={2} />
      </mesh>
    </group>
  );
}

/** A framed print on a wall, facing local +z. */
function Art({ position, rotation = 0, size = [1, 0.7], colors }: { position: [number, number, number]; rotation?: number; size?: [number, number]; colors: string[] }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.08, size[1] + 0.08, 0.03]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      <mesh position={[0, 0, 0.017]}>
        <planeGeometry args={size} />
        <meshStandardMaterial color="#f5f0e8" />
      </mesh>
      {colors.map((color, index) => (
        <mesh key={index} position={[(index - (colors.length - 1) / 2) * (size[0] / (colors.length + 0.5)), (index % 2 ? 0.08 : -0.06) * size[1], 0.02]}>
          <circleGeometry args={[size[1] * (0.22 + (index % 3) * 0.05), 24]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function Bookshelf({ position, rotation = 0, width = 1.6 }: { position: [number, number, number]; rotation?: number; width?: number }) {
  const books = useMemo(() => {
    const random = seeded(position[0] + position[2] * 2 + 5);
    const result: { shelf: number; x: number; h: number; w: number; color: string }[] = [];
    for (let shelf = 0; shelf < 4; shelf += 1) {
      let x = -width / 2 + 0.08;
      while (x < width / 2 - 0.2) {
        const w = 0.05 + random() * 0.05;
        if (random() > 0.15) {
          result.push({ shelf, x: x + w / 2, h: 0.24 + random() * 0.1, w, color: ["#7c2d12", "#1e3a8a", "#365314", "#a16207", "#57534e", "#9f1239", "#e7e5e4"][Math.floor(random() * 7)] });
        }
        x += w + 0.01;
      }
    }
    return result;
  }, [position, width]);
  return (
    <group position={position} rotation-y={rotation}>
      {[0, 1, 2, 3, 4].map((shelf) => (
        <mesh key={shelf} position={[0, 0.04 + shelf * 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.03, 0.35]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * width) / 2, 1, 0]} castShadow>
          <boxGeometry args={[0.03, 2, 0.35]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      ))}
      {books.map((book, index) => (
        <mesh key={index} position={[book.x, 0.06 + book.shelf * 0.48 + book.h / 2, 0.02]} castShadow>
          <boxGeometry args={[book.w, book.h, 0.24]} />
          <meshStandardMaterial color={book.color} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** A flat screen facing local +z with text drawn on it. */
function Screen({ position, rotation = 0, size, text, color }: { position: [number, number, number]; rotation?: number; size: [number, number]; text: string; color: string }) {
  const texture = useTextTexture(text, color, "#0f172a", 512, Math.round((512 * size[1]) / size[0]));
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.08, size[1] + 0.08, 0.05]} />
        <meshStandardMaterial color="#09090b" />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** A name sign hung on the outside of an office's glass wall, facing local +z. */
function Nameplate({ position, rotation = 0, text, color }: { position: [number, number, number]; rotation?: number; text: string; color: string }) {
  const texture = useTextTexture(text, "#1c1917", "#ffffff", 512, 88);
  return (
    <group position={position} rotation-y={rotation}>
      <mesh>
        <boxGeometry args={[1.9, 0.34, 0.03]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0, 0.017]}>
        <planeGeometry args={[1.8, 0.28]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Cabinet({ position, rotation = 0, height = 1.2 }: { position: [number, number, number]; rotation?: number; height?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, height, 0.6]} />
        <meshStandardMaterial color="#d4d4d8" metalness={0.2} roughness={0.5} />
      </mesh>
      {Array.from({ length: Math.round(height / 0.4) }, (_, index) => (
        <mesh key={index} position={[0, 0.25 + index * 0.4, 0.305]}>
          <boxGeometry args={[0.16, 0.025, 0.02]} />
          <meshStandardMaterial color="#71717a" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- agent offices ---------- */

type OfficeSpec = {
  id: AgentId;
  /** Floor area: x from x0 to x1, z from z0 to z1. */
  area: [number, number, number, number];
  /** The glass walls, each with an optional door. */
  walls: { from: [number, number]; to: [number, number]; door?: number }[];
  /** Where the agent stands at its desk, and which way it faces (0 = south, towards the camera). */
  seat: [number, number];
  facing: number;
  /** Where the nameplate hangs, and its rotation. */
  sign: [number, number, number];
  signRotation?: number;
  /** A desk in a workspace pod, not a private office: low partitions instead of glass walls. */
  cubicle?: boolean;
  /** The nameplate hangs from the ceiling on wires (pod desks and the east offices). */
  hanging?: boolean;
  /** East-wing offices: where the agent's display stands, its plants and its cabinet. */
  display?: [number, number];
  plants?: [number, number, PlantKind][];
  cabinet?: [number, number, number];
};


/** A desk on the north side of a workspace pod; the agent faces the pod's spine, to the south. */
function podDesk(id: AgentId): OfficeSpec {
  const seat = POD_SEATS[id]!;
  const [x, z] = podSeat(seat);
  const spine = POD_Z[seat[1]];
  return { id, cubicle: true, hanging: true, area: [x - 0.85, x + 0.85, spine - POD_HALF, spine], walls: [], seat: [x, z], facing: 0, sign: [x, 2.25, spine - POD_HALF - 0.05] };
}

/** An office in the east column: glass to the west (with the door) and to the south; the agent faces south. */
function eastDesk(id: AgentId, index: number): OfficeSpec {
  const { z0, z1 } = eastOffice(index);
  const walls: OfficeSpec["walls"] = [{ from: [COL_E, z0], to: [COL_E, z1], door: (z1 - z0) / 2 }];
  if (z1 < IN_S - 0.01) walls.push({ from: [COL_E, z1], to: [IN_E, z1] });
  return { id, hanging: true, area: [COL_E, IN_E, z0, z1], walls, seat: [17.6, z0 + 1.2], facing: 0, sign: [17.4, 2.6, z1 - 0.35] };
}

const OFFICES: OfficeSpec[] = [
  // Operations, in the west column
  {
    id: "manager",
    area: [IN_W, COL_W, -0.5, 5.5],
    walls: [
      { from: [IN_W, -0.5], to: [COL_W, -0.5] },
      { from: [COL_W, -0.5], to: [COL_W, 5.5], door: 3 },
    ],
    seat: [-17.4, 1.65],
    facing: 0,
    sign: [-17.4, 2.75, -0.5 + 0.08],
  },
  // Security Ops (SOC), the north-east corner
  {
    id: "security",
    area: [9, IN_E, IN_N, ROW_N],
    walls: [
      { from: [9, ROW_N], to: [IN_E, ROW_N], door: 3.25 },
      { from: [9, IN_N], to: [9, ROW_N] },
    ],
    seat: [15.5, -9.6],
    facing: Math.PI,
    sign: [17.5, 2.75, ROW_N + 0.05],
  },
  // IT & Systems, the north-west corner
  {
    id: "site-health",
    area: [IN_W, -10, IN_N, ROW_N],
    walls: [
      { from: [IN_W, ROW_N], to: [-10, ROW_N], door: -12.25 - IN_W },
      { from: [-10, IN_N], to: [-10, ROW_N] },
    ],
    seat: [-16, -9.6],
    facing: Math.PI,
    sign: [-17.5, 2.75, ROW_N + 0.05],
  },
  ...EAST_OFFICES.map(eastDesk),
  ...(Object.keys(POD_SEATS) as AgentId[]).map(podDesk),
];

/** What each room's people are called on their nameplates. */
function roomName(id: AgentId) {
  const info = agentInfo(id);
  const room = id === "manager" ? "Operations" : id === "security" ? "Security Ops" : id === "site-health" ? "IT & Systems" : EAST_LABELS[id];
  return room ? `${room} · ${info.first}` : `${info.first} · ${info.name}`;
}

/** A screen on a floor stand. */
function StandScreen({ position, text, color }: { position: [number, number, number]; text: string; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.06, 1.2, 0.06]} />
        <meshStandardMaterial color={STEEL} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.5, 0.06, 0.4]} />
        <meshStandardMaterial color={STEEL} />
      </mesh>
      <Screen position={[0, 1.55, 0]} size={[0.95, 0.55]} text={text} color={color} />
    </group>
  );
}

/** A server rack with blinking lights. */
function ServerRack({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const lights = useRef<Group>(null);
  useFrame(({ clock }) => {
    lights.current?.children.forEach((child, index) => {
      child.visible = Math.sin(clock.elapsedTime * (2 + (index % 3)) + index * 1.7) > -0.3;
    });
  });
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1.9, 0.7]} />
        <meshStandardMaterial color="#18181b" roughness={0.4} />
      </mesh>
      <group ref={lights} userData={LIVE}>
        {Array.from({ length: 12 }, (_, index) => (
          <mesh key={index} position={[-0.18 + (index % 3) * 0.12, 0.35 + Math.floor(index / 3) * 0.38, 0.36]}>
            <planeGeometry args={[0.05, 0.03]} />
            <meshBasicMaterial color={index % 4 === 0 ? "#f59e0b" : "#22c55e"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Raised-floor tiles: light grey squares with dark seams. */
function drawTiles(context: CanvasRenderingContext2D, size: number) {
  context.fillStyle = "#d4d4d8";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#c4c4c9";
  context.fillRect(size / 2, 0, size / 2, size / 2);
  context.fillRect(0, size / 2, size / 2, size / 2);
  context.strokeStyle = "#71717a";
  context.lineWidth = size / 64;
  for (const at of [0, size / 2, size]) {
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, size);
    context.moveTo(0, at);
    context.lineTo(size, at);
    context.stroke();
  }
  // a perforated vent tile
  context.fillStyle = "#a1a1aa";
  for (let x = 0; x < 6; x += 1) for (let y = 0; y < 6; y += 1) context.fillRect(size * 0.07 + x * size * 0.065, size * 0.07 + y * size * 0.065, size * 0.03, size * 0.03);
}

/** An open network rack: switches with blinking port lights and colourful patch cables. */
function NetworkRack({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const ports = useRef<Group>(null);
  useFrame(({ clock }) => {
    ports.current?.children.forEach((child, index) => {
      child.visible = Math.sin(clock.elapsedTime * (5 + (index % 7)) + index * 2.3) > -0.6;
    });
  });
  const cables = ["#3b82f6", "#eab308", "#ef4444", "#22c55e", "#3b82f6", "#f97316", "#a855f7", "#3b82f6"];
  return (
    <group position={position} rotation-y={rotation}>
      {/* frame */}
      {[-0.28, 0.28].flatMap((x) =>
        [-0.3, 0.3].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.95, z]} castShadow>
            <boxGeometry args={[0.04, 1.9, 0.04]} />
            <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      {[0.02, 1.88].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[0.6, 0.04, 0.64]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* switches and patch panels */}
      {[0.55, 0.75, 0.95, 1.15, 1.35, 1.55].map((y, row) => (
        <mesh key={y} position={[0, y, 0.02]} castShadow>
          <boxGeometry args={[0.52, 0.09, 0.5]} />
          <meshStandardMaterial color={row % 2 ? "#e4e4e7" : "#3f3f46"} metalness={0.4} roughness={0.45} />
        </mesh>
      ))}
      {/* patch cables looping between panels */}
      {cables.map((cable, index) => (
        <mesh key={index} position={[-0.21 + index * 0.06, 0.85 + (index % 3) * 0.2, 0.3]} castShadow>
          <boxGeometry args={[0.018, 0.3 + (index % 2) * 0.12, 0.05]} />
          <meshStandardMaterial color={cable} roughness={0.6} />
        </mesh>
      ))}
      <group ref={ports} userData={LIVE}>
        {Array.from({ length: 24 }, (_, index) => (
          <mesh key={index} position={[-0.22 + (index % 12) * 0.04, index < 12 ? 0.57 : 0.97, 0.275]}>
            <planeGeometry args={[0.018, 0.014]} />
            <meshBasicMaterial color={index % 5 === 0 ? "#f59e0b" : "#4ade80"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** The data center: two rows of racks either side of a cold aisle, the network rack, power and cooling. */
/** A tiled machine-room floor. */
function TileFloor({ area }: { area: [number, number, number, number] }) {
  const [x0, x1, z0, z1] = area;
  const tiles = useCanvasTexture(drawTiles, [(x1 - x0) / 1.2, (z1 - z0) / 1.2], 256);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.01, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={tiles} roughness={0.7} />
    </mesh>
  );
}

/** A yellow cable tray overhead, along x. */
function CableTray({ x0, x1, z }: { x0: number; x1: number; z: number }) {
  return (
    <mesh position={[(x0 + x1) / 2, 2.15, z]} castShadow>
      <boxGeometry args={[x1 - x0, 0.06, 0.4]} />
      <meshStandardMaterial color="#facc15" metalness={0.3} roughness={0.5} />
    </mesh>
  );
}

/** Cold blue light in a machine-room aisle. */
function AisleGlow({ x, z, size }: { x: number; z: number; size: [number, number] }) {
  const cool = glowTexture();
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.02, z]} raycast={noRaycast}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={cool} color="#38bdf8" transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** The network room and the data center, in the north row between IT and the SOC. */
function MachineRooms() {
  const dcRacksNorth = Array.from({ length: 13 }, (_, index) => -1.8 + index * 0.65);
  const dcRacksSouth = Array.from({ length: 9 }, (_, index) => 2.4 + index * 0.65);
  return (
    <group>
      <Clickable onClick={() => undefined} hover={{ title: "Network room", detail: "Core switches, routers and the patch panels that connect every room." }}>
        <TileFloor area={[-10, -3, IN_N, ROW_N]} />
        <GlassWall from={[-10, ROW_N]} to={[-3, ROW_N]} door={3} />
        <GlassWall from={[-3, IN_N]} to={[-3, ROW_N]} />
        <Nameplate position={[-5, 2.75, ROW_N + 0.05]} text="Network room" color="#38bdf8" />
        {[-9.2, -8.5, -7.8, -6.2, -5.5, -4.8].map((x, index) => (index % 3 === 1 ? <NetworkRack key={x} position={[x, 0, IN_N + 0.45]} /> : <ServerRack key={x} position={[x, 0, IN_N + 0.45]} />))}
        {/* patch panel desk and a laptop on a cart */}
        <Desk position={[-4.4, 0, -9.6]} rotation={Math.PI / 2} width={1.4} depth={0.7} color={DESK_WHITE} />
        <Monitor position={[-4.3, 0.76, -9.6]} rotation={-Math.PI / 2} color="#bae6fd" />
        <Chair position={[-5.3, 0, -9.6]} rotation={Math.PI / 2} color="#3f3f46" />
        <CableTray x0={-9.6} x1={-4.4} z={IN_N + 0.45} />
        <AisleGlow x={-7} z={-11} size={[5.5, 2.4]} />
      </Clickable>
      <Clickable onClick={() => undefined} hover={{ title: "Data center", detail: "Server racks, a UPS and cooling. Site health looks in here every morning." }}>
        <TileFloor area={[-3, 9, IN_N, ROW_N]} />
        <GlassWall from={[-3, ROW_N]} to={[9, ROW_N]} door={3} />
        <Nameplate position={[4.5, 2.75, ROW_N + 0.05]} text="Data center" color="#0ea5e9" />
        {/* badge reader beside the door */}
        <mesh position={[0.8, 1.2, ROW_N - 0.04]}>
          <boxGeometry args={[0.1, 0.16, 0.03]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
        {dcRacksNorth.map((x, index) => (index === 6 ? <NetworkRack key={x} position={[x, 0, IN_N + 0.55]} /> : <ServerRack key={x} position={[x, 0, IN_N + 0.55]} />))}
        {dcRacksSouth.map((x) => (
          <ServerRack key={x} position={[x, 0, -8.9]} rotation={Math.PI} />
        ))}
        {/* UPS and cooling by the door */}
        <group position={[-2.2, 0, -8.9]} rotation-y={Math.PI}>
          <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.6, 1.4, 0.7]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.15, 0.356]}>
            <planeGeometry args={[0.3, 0.14]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
        </group>
        <group position={[-1.3, 0, -8.9]} rotation-y={Math.PI}>
          <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.8, 1.9, 0.75]} />
            <meshStandardMaterial color="#f4f4f5" roughness={0.6} />
          </mesh>
          {[0.6, 0.85, 1.1, 1.35].map((y) => (
            <mesh key={y} position={[0, y, 0.38]}>
              <boxGeometry args={[0.6, 0.06, 0.02]} />
              <meshStandardMaterial color="#a1a1aa" />
            </mesh>
          ))}
        </group>
        <CableTray x0={-2.2} x1={6.2} z={IN_N + 0.55} />
        <CableTray x0={2.1} x1={7.9} z={-8.9} />
        <AisleGlow x={3} z={-10.8} size={[11, 2.6]} />
      </Clickable>
    </group>
  );
}

function tint(color: string, toward: string, amount: number) {
  return `#${new Color(color).lerp(new Color(toward), amount).getHexString()}`;
}

/** The furniture and decoration particular to each agent's office. */
function OfficeFurniture({ spec, color, working, trophies }: { spec: OfficeSpec; color: string; working: boolean; trophies: number }) {
  const code = useCodeTexture();
  const [sx, sz] = spec.seat;
  // The desk sits in front of the agent, and the monitor on it faces the agent.
  const ahead = (distance: number): [number, number, number] => [sx + Math.sin(spec.facing) * distance, 0, sz + Math.cos(spec.facing) * distance];
  const desk = ahead(0.95);
  const monitor = ahead(1.05);
  const deskWidth = spec.id === "manager" ? 2.2 : 1.7;
  const common = (
    <>
      <Desk position={desk} rotation={spec.facing} width={deskWidth} depth={spec.id === "manager" ? 1 : 0.8} color={spec.id === "manager" ? OAK : DESK_WHITE} />
      <Monitor position={[monitor[0], 0.76, monitor[2]]} rotation={spec.facing + Math.PI} color={tint(color, "#e0f2fe", 0.4)} screen={working ? code : null} />
      {/* trophies on the desk's right-hand corner, one per merged pull request */}
      <Trophies
        position={[desk[0] + Math.cos(spec.facing) * -0.62, 0.76, desk[2] - Math.sin(spec.facing) * -0.62]}
        rotation={spec.facing}
        count={trophies}
      />
      <Chair position={[sx - Math.sin(spec.facing) * 0.1, 0, sz - Math.cos(spec.facing) * 0.1]} rotation={spec.facing} color={tint(color, "#3f3f46", 0.55)} />
      {/* desk lamp on the left-hand corner, lit while the agent works */}
      <DeskLamp
        position={[desk[0] + Math.cos(spec.facing) * (deskWidth / 2 - 0.2), 0.76, desk[2] - Math.sin(spec.facing) * (deskWidth / 2 - 0.2)]}
        rotation={spec.facing + Math.PI}
        on={working}
      />
    </>
  );
  if (spec.cubicle) {
    // A personal touch on the desk's far corner: a small plant or a mug.
    const corner: [number, number, number] = [desk[0] - 0.35, 0.76, desk[2] + 0.2];
    const plant = AGENTS.findIndex((agent) => agent.id === spec.id) % 2 === 0;
    return (
      <group>
        {common}
        {plant ? (
          <Plant position={corner} kind="bush" scale={0.35} pot="#f4f3f0" />
        ) : (
          <mesh position={[corner[0], 0.82, corner[2]]} castShadow>
            <cylinderGeometry args={[0.045, 0.04, 0.11, 12]} />
            <meshStandardMaterial color={tint(color, "#ffffff", 0.2)} />
          </mesh>
        )}
      </group>
    );
  }
  const [, , z0, z1] = spec.area;
  switch (spec.id) {
    case "manager":
      // Operations: the daily report screen and printer are on the west wall (drawn by the scene)
      return (
        <group>
          <WoodFloor area={[IN_W, COL_W, -0.5, 5.5]} />
          {common}
          <Monitor position={[-16.75, 0.76, 2.5]} rotation={Math.PI - 0.25} color="#bfdbfe" />
          <FloorLamp position={[-15.4, 0, 0.1]} />
          <Chair position={[-17.95, 0, 3.75]} rotation={Math.PI} color="#a8a29e" />
          <Chair position={[-16.85, 0, 3.75]} rotation={Math.PI} color="#a8a29e" />
          <Rug position={[-17.4, 0, 2.7]} size={[3.4, 2.8]} color="#b9a588" />
          <Bookshelf position={[-15.6, 0, -0.3]} width={1.4} />
          <Cabinet position={[IN_W + 0.35, 0, 1.0]} rotation={Math.PI / 2} />
          {/* the printer's stand */}
          <mesh position={[IN_W + 0.3, 0.36, 3.1]} castShadow receiveShadow>
            <boxGeometry args={[0.45, 0.72, 1.0]} />
            <meshStandardMaterial color={OAK} roughness={0.6} />
          </mesh>
          <Plant position={[-14, 0, 0.3]} kind="tall" scale={1.1} />
          <Plant position={[IN_W + 0.5, 0, 5.0]} kind="palm" pot="#f4f3f0" />
          <Plant position={[-13.6, 0, 5.0]} kind="snake" pot="#3f3f46" />
        </group>
      );
    case "security":
      // Security Ops: a wall of screens over the consoles, and two more consoles
      return (
        <group>
          {common}
          <Screen position={[15.5, 2.15, IN_N + 0.05]} size={[3.4, 1.45]} text="THREAT MAP" color="#f87171" />
          {[0, 1].flatMap((column) =>
            [0, 1].map((row) => (
              <group key={`${column}${row}`} position={[11.4 + column * 1.05 + (column ? 6.1 : 0), 1.6 + row * 0.66, IN_N + 0.05]}>
                <mesh>
                  <boxGeometry args={[0.98, 0.6, 0.04]} />
                  <meshStandardMaterial color="#09090b" />
                </mesh>
                <mesh position={[0, 0, 0.022]}>
                  <planeGeometry args={[0.92, 0.54]} />
                  <meshStandardMaterial
                    color={(column + row) % 2 ? "#1e3a5f" : "#1f4d3a"}
                    emissive={(column + row) % 2 ? "#1e3a5f" : "#1f4d3a"}
                    emissiveIntensity={0.8}
                  />
                </mesh>
              </group>
            )),
          )}
          {[12.4, 18.6].map((x) => (
            <group key={x}>
              <Desk position={[x, 0, -10.55]} rotation={Math.PI} width={1.7} color={DESK_WHITE} />
              <Monitor position={[x - 0.4, 0.76, -10.65]} color="#fecaca" />
              <Monitor position={[x + 0.4, 0.76, -10.65]} color="#fecaca" />
              <Chair position={[x, 0, -9.5]} rotation={Math.PI} color="#3f3f46" />
            </group>
          ))}
          <ServerRack position={[IN_E - 0.4, 0, -12.6]} rotation={-Math.PI / 2} />
          <Plant position={[9.5, 0, ROW_N - 0.5]} kind="snake" pot="#3f3f46" />
          <Plant position={[IN_E - 0.5, 0, ROW_N - 0.5]} kind="tall" />
        </group>
      );
    case "site-health":
      // IT & Systems: a second bench of monitors and the systems status board
      return (
        <group>
          {common}
          <Screen position={[-16, 2.0, IN_N + 0.05]} size={[2.6, 1.2]} text="SYSTEMS" color="#34d399" />
          <Desk position={[-19.6, 0, -10.55]} rotation={Math.PI} width={2.0} color={DESK_WHITE} />
          {[-20.25, -19.6, -18.95].map((x) => (
            <Monitor key={x} position={[x, 0.76, -10.65]} color="#a7f3d0" />
          ))}
          <Chair position={[-19.6, 0, -9.5]} rotation={Math.PI} color="#3f3f46" />
          <ServerRack position={[-10.6, 0, IN_N + 0.45]} />
          <Cabinet position={[-11.4, 0, IN_N + 0.3]} />
          <Plant position={[IN_W + 0.5, 0, ROW_N - 0.5]} kind="tall" />
          <Plant position={[-10.6, 0, ROW_N - 0.5]} kind="bush" pot="#f4f3f0" />
        </group>
      );
    default: {
      // The east offices: something of the role's against the east wall, and plants.
      const mid = (z0 + z1) / 2;
      const role =
        spec.id === "sim-engineer" ? (
          <>
            <ServerRack position={[IN_E - 0.4, 0, mid - 0.35]} rotation={-Math.PI / 2} />
            <ServerRack position={[IN_E - 0.4, 0, mid + 0.35]} rotation={-Math.PI / 2} />
            <StandScreen position={[20.6, 0, z0 + 0.5]} text="SIM LAB" color="#67e8f9" />
          </>
        ) : spec.id === "qa-reviewer" ? (
          <>
            <StandScreen position={[20.6, 0, z0 + 0.5]} text="CHECKS ✓" color="#86efac" />
            <Cabinet position={[IN_E - 0.35, 0, mid]} rotation={-Math.PI / 2} />
          </>
        ) : spec.id === "web-engineer" ? (
          <>
            <StandScreen position={[20.6, 0, z0 + 0.5]} text="WEB" color="#f0abfc" />
            <Cabinet position={[IN_E - 0.35, 0, mid]} rotation={-Math.PI / 2} />
          </>
        ) : spec.id === "lesson-writer" ? (
          <>
            <Bookshelf position={[IN_E - 0.25, 0, mid]} rotation={-Math.PI / 2} width={1.6} />
            {[0, 1, 2].map((stack) => (
              <mesh key={stack} position={[18.15, 0.79 + stack * 0.025, z0 + 2.2 + stack * 0.02]} rotation-y={stack * 0.2} castShadow>
                <boxGeometry args={[0.3, 0.02, 0.4]} />
                <meshStandardMaterial color="#fafaf9" />
              </mesh>
            ))}
          </>
        ) : (
          <>
            <Art position={[IN_E - 0.03, 1.8, mid]} rotation={-Math.PI / 2} size={[1.4, 0.9]} colors={["#e879f9", "#60a5fa", "#fde047"]} />
            <Bookshelf position={[20.4, 0, z0 + 0.25]} width={1.3} />
          </>
        );
      return (
        <group>
          {common}
          {role}
          <Plant position={[COL_E + 0.45, 0, z0 + 0.45]} kind="tall" />
          <Plant position={[IN_E - 0.45, 0, z1 - 0.45]} kind={spec.id === "web-engineer" ? "snake" : "bush"} />
        </group>
      );
    }
  }
}

function Office({
  spec,
  status,
  selected,
  onSelect,
  lit,
  night,
  trophies,
  hover,
}: {
  spec: OfficeSpec;
  status: AgentStatus;
  selected: boolean;
  onSelect: () => void;
  /** The agent is in: its office light is on. */
  lit: boolean;
  hover: HoverInfo;
  night: number;
  trophies: number;
}) {
  // The office light is a glow on the carpet, not a real light: real lights slow every frame.
  const glow = useRef<MeshBasicMaterial>(null);
  const failed = status.state === "failed";
  const steady = lit ? 0.05 + night * 0.17 : 0;
  useFrame(({ clock }) => {
    if (!glow.current || !failed) return;
    // A faulty red light: mostly on, with a stutter now and then.
    const t = clock.elapsedTime;
    glow.current.opacity = Math.sin(t * 23) > 0.6 || Math.sin(t * 3.1) > 0.85 ? 0.04 : 0.16 + night * 0.12;
  });
  const info = agentInfo(spec.id);
  const carpetMap = useCanvasTexture(drawCarpet, [(spec.area[1] - spec.area[0]) / 2, (spec.area[3] - spec.area[2]) / 2], 512);
  // a pale floor with a hint of the agent's colour, as in the plan; stronger while selected
  const carpet = useMemo(() => tint(info.color, "#d6d3d1", selected ? 0.55 : 0.84), [info.color, selected]);
  // operations has an oak floor, and pod desks stand on the open floor
  const carpeted = !spec.cubicle && spec.id !== "manager";
  const [x0, x1, z0, z1] = spec.area;

  return (
    <Clickable onClick={onSelect} hover={hover}>
      {carpeted ? (
        <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.008, (z0 + z1) / 2]} receiveShadow>
          <planeGeometry args={[x1 - x0, z1 - z0]} />
          <meshStandardMaterial map={carpetMap} color={carpet} roughness={1} />
        </mesh>
      ) : null}
      {spec.walls.map((wall) => (
        <GlassWall key={`${wall.from}${wall.to}`} from={wall.from} to={wall.to} door={wall.door} />
      ))}
      <Nameplate position={spec.sign} rotation={spec.signRotation} text={roomName(spec.id)} color={info.color} />
      {spec.hanging ? (
        // the cubicle's sign hangs from the ceiling on two thin wires
        [-0.7, 0.7].map((dx) => (
          <mesh key={dx} position={[spec.sign[0] + dx, (spec.sign[1] + WALL_H) / 2, spec.sign[2]]}>
            <boxGeometry args={[0.012, WALL_H - spec.sign[1], 0.012]} />
            <meshStandardMaterial color="#52525b" />
          </mesh>
        ))
      ) : null}
      <OfficeFurniture spec={spec} color={info.color} working={status.state === "working"} trophies={trophies} />
      <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.012, (z0 + z1) / 2]} raycast={() => null} userData={LIVE}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshBasicMaterial
          ref={glow}
          color={failed ? "#ff2a2a" : "#ffcf8a"}
          transparent
          opacity={failed ? 0.16 : steady}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </Clickable>
  );
}

function agentHover(id: AgentId, status: AgentStatus, now: number, task?: string): HoverInfo {
  const info = agentInfo(id);
  const detail =
    status.state === "working"
      ? `Working now${task ? `: ${task}` : ""}. Click for details.`
      : `${STATE_LABEL[status.state]} · next run ${formatShift(status.nextRun, now)}`;
  return { title: `${info.first} · ${info.name}`, detail, color: STATE_COLOR[status.state] };
}

/* ---------- shared spaces ---------- */

/** Conference room. Each folder on its table is an open agent pull request. */
function ReviewRoom({
  prs,
  selection,
  onSelect,
  arriving,
  worldRef,
}: {
  prs: AgentPr[];
  selection: Selection | null;
  onSelect: SceneProps["onSelect"];
  /** Pull requests just opened: their folders appear once the author has carried them in. */
  arriving: number[];
  worldRef: RefObject<World>;
}) {
  const folders = useRef<Record<number, Group | null>>({});
  useFrame(() => {
    for (const number of arriving) {
      const folder = folders.current[number];
      if (folder) folder.visible = worldRef.current.delivered.has(number);
    }
  });
  const ready = prs.filter((pr) => pr.ready).length;
  const table = CONFERENCE_TABLE;
  return (
    <group>
      <Clickable
        onClick={() => onSelect(null)}
        hover={{
          title: "Conference",
          detail: `Meetings, and the review table: ${prs.length ? `${prs.length} open pull request${prs.length === 1 ? "" : "s"}, ${ready} ready to merge` : "no open pull requests"}`,
        }}
      >
        <Carpet area={[IN_W, COL_W, 5.5, IN_S]} color="#9ca3af" />
        <GlassWall from={[IN_W, 5.5]} to={[COL_W, 5.5]} />
        <GlassWall from={[COL_W, 5.5]} to={[COL_W, IN_S]} door={3} />
        <Nameplate position={[-17.4, 2.75, 5.5 + 0.08]} text="Conference" color="#a8a29e" />
        <RoundedBox args={[table.w, 0.05, table.d]} radius={0.02} position={[table.x, 0.74, table.z]} castShadow receiveShadow>
          <meshStandardMaterial color={OAK} roughness={0.45} />
        </RoundedBox>
        {[-1.3, 1.3].map((dx) => (
          <mesh key={dx} position={[table.x + dx, 0.36, table.z]} castShadow>
            <boxGeometry args={[0.08, 0.72, 0.9]} />
            <meshStandardMaterial color={STEEL} />
          </mesh>
        ))}
        {/* reviewers sit along the north side; one chair on the south side, the rest is room to stand */}
        {REVIEW_SEATS_X.map((x) => (
          <Chair key={x} position={[x, 0, REVIEW_SEAT_Z - 0.15]} color="#27272a" />
        ))}
        <Chair position={[-18.6, 0, 11.1]} rotation={Math.PI} color="#27272a" />
        <Screen position={[table.x, 1.75, 5.5 + 0.1]} size={[2.4, 1.2]} text={`${prs.length} OPEN PR${prs.length === 1 ? "" : "S"}`} color="#e2e8f0" />
        <Plant position={[IN_W + 0.5, 0, 6.0]} kind="tall" />
        <Plant position={[-13.5, 0, 6.0]} kind="bush" pot="#f4f3f0" />
        <Plant position={[IN_W + 0.5, 0, IN_S - 0.5]} kind="palm" />
      </Clickable>
      {prs.map((pr, index) => {
        const active = selection?.kind === "pr" && selection.number === pr.number;
        const x = table.x - 1.35 + (index % 4) * 0.9;
        const z = table.z - 0.3 + (Math.floor(index / 4) % 2) * 0.6;
        return (
          <Clickable key={pr.number} onClick={() => onSelect({ kind: "pr", number: pr.number })} hover={{ title: `#${pr.number}`, detail: pr.title, color: prColor(pr) }}>
            <group
              userData={LIVE}
              ref={(group) => {
                folders.current[pr.number] = group;
              }}
              position={[x, 0.79, z]}
              rotation-y={((index * 13) % 7) * 0.04 - 0.12}
            >
              <mesh castShadow>
                <boxGeometry args={[0.42, active ? 0.08 : 0.03, 0.5]} />
                <meshStandardMaterial color={prColor(pr)} emissive={prColor(pr)} emissiveIntensity={active ? 0.5 : 0.1} />
              </mesh>
            </group>
          </Clickable>
        );
      })}
    </group>
  );
}

type LaneName = "Ideas" | "Lessons" | "Launch" | "Security" | "Done";

/** The board's lanes, from the backlog's sections. Ideas first: the lesson writer takes the first one. */
export function boardLanes(backlog: Backlog): { name: LaneName; color: string; items: string[] }[] {
  const open = (section: string) => (backlog[section] ?? []).filter((item) => !item.done).map((item) => item.text);
  const launch = Object.keys(backlog).filter((section) => !["Ideas", "Lesson writer", "Security"].includes(section));
  return [
    { name: "Ideas", color: "#fde047", items: open("Ideas") },
    { name: "Lessons", color: "#93c5fd", items: open("Lesson writer") },
    { name: "Launch", color: "#f9a8d4", items: launch.flatMap(open) },
    { name: "Security", color: "#fca5a5", items: open("Security") },
    {
      name: "Done",
      color: "#86efac",
      items: Object.values(backlog)
        .flat()
        .filter((item) => item.done)
        .map((item) => item.text),
    },
  ];
}

const BOARD: [number, number, number] = [BOARD_AT[0], 0, BOARD_AT[1]];
const BOARD_W = 4.4;
const LANE_W = BOARD_W / 5;

/** World x of a lane's middle. */
function laneX(index: number) {
  return BOARD[0] - BOARD_W / 2 + LANE_W * (index + 0.5);
}

function laneHover(name: LaneName, items: string[]): HoverInfo {
  if (name === "Ideas") {
    return items.length
      ? { title: `Ideas · ${items.length} waiting`, detail: `Next for the lesson writer: ${items[0]}`, color: "#eab308" }
      : { title: "Ideas · empty", detail: "Add an idea from the backlog panel. Until then the lesson writer takes the next planned module.", color: "#eab308" };
  }
  const labels: Record<LaneName, string> = {
    Ideas: "",
    Lessons: "Planned lesson modules",
    Launch: "Launch work: simulator, website, diagrams, accessibility, tests, editing, site health",
    Security: "Security work",
    Done: "Finished items",
  };
  return { title: `${name} · ${items.length}`, detail: items[0] ? `${labels[name]}. Next: ${items[0]}` : labels[name] };
}

function LaneLabel({ text, x }: { text: string; x: number }) {
  const texture = useTextTexture(text.toUpperCase(), "#1c1917", null, 256, 56);
  return (
    <mesh position={[x, 2.0, 0.026]}>
      <planeGeometry args={[LANE_W * 0.9, 0.17]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

/**
 * Rolling scrum board with a lane per kind of work; one sticky note per open item. The first note in
 * the Ideas lane (or, with no ideas, the Lessons lane) is the one the lesson writer comes to take.
 */
function BacklogBoard({
  backlog,
  active,
  onClick,
  worldRef,
}: {
  backlog: Backlog;
  active: boolean;
  onClick: () => void;
  worldRef: RefObject<World>;
}) {
  const lanes = boardLanes(backlog);
  const taken = useRef<Mesh>(null);
  const takenLane = lanes[0].items.length ? 0 : lanes[1].items.length ? 1 : -1;
  useFrame(() => {
    if (taken.current) taken.current.visible = !worldRef.current.picked;
  });
  const [bx, , bz] = BOARD;
  return (
    <Clickable onClick={onClick} hover={{ title: "Backlog board", detail: "Click to see every lane and add an idea" }}>
      <group position={[0, 0, bz]}>
        {[-BOARD_W / 2 - 0.05, BOARD_W / 2 + 0.05].map((x) => (
          <group key={x} position={[bx + x, 0, 0]}>
            <mesh position={[0, 1.05, 0]} castShadow>
              <boxGeometry args={[0.05, 2.1, 0.05]} />
              <meshStandardMaterial color="#a1a1aa" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry args={[0.06, 0.06, 0.6]} />
              <meshStandardMaterial color="#52525b" />
            </mesh>
          </group>
        ))}
        <mesh position={[bx, 1.45, 0]} castShadow>
          <boxGeometry args={[BOARD_W, 1.35, 0.04]} />
          <meshStandardMaterial color={active ? "#fefce8" : "#ffffff"} roughness={0.25} />
        </mesh>
        <mesh position={[bx, 1.45, -0.005]}>
          <boxGeometry args={[BOARD_W + 0.06, 1.41, 0.03]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.5} />
        </mesh>
        {lanes.map((lane, index) => {
          const x = laneX(index);
          return (
            <group key={lane.name}>
              <LaneLabel text={lane.name} x={x} />
              {index > 0 ? (
                <mesh position={[x - LANE_W / 2, 1.42, 0.025]}>
                  <planeGeometry args={[0.012, 1.22]} />
                  <meshBasicMaterial color="#d6d3d1" />
                </mesh>
              ) : null}
              <mesh position={[x, 1.88, 0.024]}>
                <planeGeometry args={[LANE_W * 0.8, 0.012]} />
                <meshBasicMaterial color={lane.color} />
              </mesh>
              <Clickable onClick={onClick} hover={laneHover(lane.name, lane.items)}>
                <mesh position={[x, 1.42, 0.03]}>
                  <planeGeometry args={[LANE_W, 1.3]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              </Clickable>
              {lane.items.slice(0, 12).map((text, note) => (
                <mesh
                  key={`${text}${note}`}
                  ref={index === takenLane && note === 0 ? taken : undefined}
                  userData={index === takenLane && note === 0 ? LIVE : undefined}
                  position={[x - 0.2 + (note % 2) * 0.4, 1.76 - Math.floor(note / 2) * 0.17, 0.027]}
                  rotation-z={((note * 37 + index * 11) % 9) * 0.01 - 0.04}
                >
                  <planeGeometry args={[0.3, 0.14]} />
                  <meshStandardMaterial color={lane.color} />
                </mesh>
              ))}
            </group>
          );
        })}
      </group>
    </Clickable>
  );
}

/** A floor area with its own carpet. */
function Carpet({ area, color }: { area: [number, number, number, number]; color: string }) {
  const [x0, x1, z0, z1] = area;
  const map = useCanvasTexture(drawCarpet, [(x1 - x0) / 2, (z1 - z0) / 2], 512);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.006, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={map} color={color} roughness={1} />
    </mesh>
  );
}

/** A low white cubicle panel between two floor points, topped with a strip of frosted glass. */
function Panel({ from, to, height = 1.05, rail = "#a1a1aa" }: { from: Point; to: Point; height?: number; rail?: string }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const angle = -Math.atan2(to[1] - from[1], to[0] - from[0]);
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation-y={angle}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, height, 0.06]} />
        <meshStandardMaterial color="#e7e7e4" roughness={0.9} />
      </mesh>
      <mesh position={[0, height + 0.15, 0]}>
        <boxGeometry args={[length, 0.3, 0.025]} />
        <meshStandardMaterial color="#dbeafe" transparent opacity={0.35} roughness={0.2} />
      </mesh>
      <mesh position={[0, height + 0.305, 0]}>
        <boxGeometry args={[length, 0.02, 0.05]} />
        <meshStandardMaterial color={rail} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** A linear LED pendant: a slim dark housing on two wires with a glowing diffuser underneath. */
function Pendant({ position, length, rotation = 0 }: { position: [number, number]; length: number; rotation?: number }) {
  const y = 3.05;
  return (
    <group position={[position[0], 0, position[1]]} rotation-y={rotation}>
      <mesh position={[0, y, 0]} castShadow>
        <boxGeometry args={[length, 0.07, 0.16]} />
        <meshStandardMaterial color="#2b2b30" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, y - 0.04, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[length - 0.06, 0.12]} />
        <meshBasicMaterial color="#fff7e6" toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (length / 2 - 0.15), (y + WALL_H) / 2, 0]}>
          <boxGeometry args={[0.01, WALL_H - y, 0.01]} />
          <meshStandardMaterial color="#52525b" />
        </mesh>
      ))}
    </group>
  );
}

/** Pendants over every pod and in each room, as in an office with an open ceiling. */
function CeilingLights() {
  const pods = POD_Z.flatMap((pz) => POD_X.map((px) => ({ at: [px, pz] as Point, length: 2.8, rotation: 0 })));
  const rooms: { at: Point; length: number; rotation?: number }[] = [
    { at: [-17.4, -4.4], length: 2.4 },
    { at: [-17.4, 2.4], length: 2.4 },
    { at: [-17.4, 9.6], length: 3.0 },
    { at: [-16, -10.4], length: 2.4 },
    { at: [15.5, -10.4], length: 3.0 },
    { at: [-8.2, 9.8], length: 2.4 },
    { at: [8, 10.2], length: 2.4 },
    { at: [0, 9.6], length: 2.0 },
    ...EAST_OFFICES.map((_, index) => ({ at: [17.4, eastOffice(index).door] as Point, length: 1.8 })),
  ];
  return (
    <group>
      {[...pods, ...rooms].map(({ at, length, rotation }) => (
        <Pendant key={`${at[0]},${at[1]}`} position={at} length={length} rotation={rotation} />
      ))}
    </group>
  );
}

/** A tall oak planter box full of shrubs, standing on end between the pods. */
function TallPlanter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.9, 2.2]} />
        <meshStandardMaterial color={OAK} roughness={0.7} />
      </mesh>
      {[-0.75, -0.25, 0.25, 0.75].map((z, index) => (
        <mesh key={z} position={[(index % 2) * 0.1 - 0.05, 1.15 + (index % 2) * 0.12, z]} castShadow>
          <icosahedronGeometry args={[0.36, 1]} />
          <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/**
 * The AI agent workspace: two rows of three cubicle pods. Each pod is four desks around a spine panel,
 * split by a cross panel and closed at the ends, so the panels meet in T-junctions. Agents' own desks
 * are drawn with each agent; this draws the panels, the free desks and the planters between pods.
 */
function Workspace() {
  const taken = new Set(Object.values(POD_SEATS).map((seat) => seat!.join(",")));
  const rails = ["#60a5fa", "#a78bfa", "#34d399"];
  return (
    <group>
      {POD_Z.flatMap((pz, row) =>
        POD_X.map((px, column) => (
          <group key={`${column}${row}`}>
            <Panel from={[px - POD_HALF, pz]} to={[px + POD_HALF, pz]} height={1.25} rail={rails[column]} />
            <Panel from={[px, pz - 1.25]} to={[px, pz + 1.25]} rail={rails[column]} />
            {[-1, 1].map((side) => (
              <Panel key={side} from={[px + side * POD_HALF, pz - 1.25]} to={[px + side * POD_HALF, pz + 1.25]} rail={rails[column]} />
            ))}
            {/* free desks: the north side faces south, the south side faces north */}
            {([-1, 1] as const).flatMap((side) =>
              ([-1, 1] as const)
                .filter((half) => !(half === -1 && taken.has(`${column},${row},${side}`)))
                .map((half) => {
                  const x = px + side * 0.85;
                  const facing = half === -1 ? 0 : Math.PI;
                  return (
                    <group key={`${side}${half}`}>
                      <Desk position={[x, 0, pz + half * 0.45]} rotation={facing} width={1.5} depth={0.75} color={DESK_WHITE} />
                      <Monitor position={[x, 0.76, pz + half * 0.35]} rotation={facing + Math.PI} color="#cbd5e1" />
                      <Chair position={[x, 0, pz + half * 1.5]} rotation={facing} color="#1f1f23" />
                    </group>
                  );
                }),
            )}
          </group>
        )),
      )}
      {POD_Z.flatMap((pz) => [-10.4, -3.5, 3.5, 10.4].map((x) => <TallPlanter key={`${x}${pz}`} position={[x, 0, pz]} />))}
    </group>
  );
}

/** The break room: kitchen counter and vending machines along the back, round café tables in front. */
function BreakRoom() {
  return (
    <group>
      <GlassWall from={[-11.5, BLOCK_S]} to={[-3.5, BLOCK_S]} door={BREAK_DOOR + 11.5} />
      <GlassWall from={[-11.5, BLOCK_S]} to={[-11.5, IN_S]} />
      <GlassWall from={[-3.5, BLOCK_S]} to={[-3.5, IN_S]} />
      <Nameplate position={[-9.5, 2.75, BLOCK_S + 0.05]} text="Break room" color="#f59e0b" />
      {/* tall cabinets and fridge, then the counter, along the back */}
      <mesh position={[-11.0, 1.0, 5.45]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 2.0, 0.7]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.5} />
      </mesh>
      <mesh position={[-9.35, 0.46, 5.4]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.92, 0.65]} />
        <meshStandardMaterial color="#e2ddd3" />
      </mesh>
      <mesh position={[-9.35, 0.94, 5.4]}>
        <boxGeometry args={[2.5, 0.04, 0.68]} />
        <meshStandardMaterial color="#57534e" roughness={0.3} />
      </mesh>
      {/* upper cupboards over the counter */}
      <mesh position={[-9.35, 2.0, 5.25]} castShadow>
        <boxGeometry args={[2.5, 0.7, 0.35]} />
        <meshStandardMaterial color="#a8a29e" roughness={0.6} />
      </mesh>
      {/* coffee machines on the counter */}
      {[-9.9, -9.2].map((x) => (
        <mesh key={x} position={[x, 1.17, 5.35]} castShadow>
          <boxGeometry args={[0.4, 0.42, 0.4]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* vending machines against the back glass, east of the door, facing the room */}
      {[
        [-5.1, "#1d4ed8"],
        [-4.25, "#dc2626"],
      ].map(([x, colour]) => (
        <group key={x as number} position={[x as number, 0, 5.5]}>
          <mesh position={[0, 0.95, 0]} castShadow>
            <boxGeometry args={[0.78, 1.9, 0.7]} />
            <meshStandardMaterial color={colour as string} roughness={0.5} />
          </mesh>
          <mesh position={[-0.08, 1.15, 0.36]}>
            <planeGeometry args={[0.5, 1.1]} />
            <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {CAFE_TABLES.map(([x, z]) => (
        <group key={`${x}${z}`}>
          <mesh position={[x, 0.72, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.04, 24]} />
            <meshStandardMaterial color={WHITE} roughness={0.4} />
          </mesh>
          <mesh position={[x, 0.36, z]}>
            <cylinderGeometry args={[0.04, 0.2, 0.72, 10]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <Chair position={[x - 0.75, 0, z]} rotation={Math.PI / 2} color="#292524" />
          <Chair position={[x + 0.75, 0, z]} rotation={-Math.PI / 2} color="#292524" />
          <Chair position={[x, 0, z - 0.75]} color="#292524" />
          <Chair position={[x, 0, z + 0.75]} rotation={Math.PI} color="#292524" />
        </group>
      ))}
      <Plant position={[-4.0, 0, IN_S - 0.5]} kind="tall" />
      <Plant position={[-11.0, 0, IN_S - 0.5]} kind="bush" scale={1.1} />
    </group>
  );
}

/** Draws the company's shield with a check mark, on a transparent canvas. */
function drawShield(context: CanvasRenderingContext2D, size: number) {
  const s = size;
  context.clearRect(0, 0, s, s);
  const shield = () => {
    context.beginPath();
    context.moveTo(s * 0.5, s * 0.06);
    context.lineTo(s * 0.88, s * 0.2);
    context.lineTo(s * 0.86, s * 0.52);
    context.quadraticCurveTo(s * 0.8, s * 0.82, s * 0.5, s * 0.95);
    context.quadraticCurveTo(s * 0.2, s * 0.82, s * 0.14, s * 0.52);
    context.lineTo(s * 0.12, s * 0.2);
    context.closePath();
  };
  shield();
  context.fillStyle = "#f8fafc";
  context.fill();
  context.lineWidth = s * 0.05;
  context.strokeStyle = "#2563eb";
  context.stroke();
  context.beginPath();
  context.moveTo(s * 0.33, s * 0.5);
  context.lineTo(s * 0.46, s * 0.63);
  context.lineTo(s * 0.69, s * 0.37);
  context.lineWidth = s * 0.075;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#1e3a8a";
  context.stroke();
}

/** Reception, inside the front door: a dark wall with oak slats and the shield, and the front desk. */
function ReceptionArea() {
  const shield = useCanvasTexture(drawShield, [1, 1], 256);
  const { wallZ, wallHalf, deskZ, deskHalf } = RECEPTION;
  return (
    <group>
      <mesh position={[0, 1.6, wallZ]} castShadow receiveShadow>
        <boxGeometry args={[wallHalf * 2, 3.2, 0.25]} />
        <meshStandardMaterial color="#2b2b30" roughness={0.6} />
      </mesh>
      {/* oak slats either side of the shield */}
      {[-1, 1].flatMap((side) =>
        [0, 1, 2, 3, 4, 5].map((index) => (
          <mesh key={`${side}${index}`} position={[side * (1.1 + index * 0.17), 1.6, wallZ + 0.14]}>
            <boxGeometry args={[0.08, 3.2, 0.05]} />
            <meshStandardMaterial color="#a0703f" roughness={0.6} />
          </mesh>
        )),
      )}
      <mesh position={[0, 1.9, wallZ + 0.14]}>
        <planeGeometry args={[1.1, 1.1]} />
        <meshBasicMaterial map={shield} transparent toneMapped={false} />
      </mesh>
      {/* the front desk: white, with an oak top, and the logo on its face */}
      <group position={[0, 0, deskZ]}>
        <RoundedBox args={[deskHalf * 2, 1.05, 0.8]} radius={0.06} position={[0, 0.525, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={WHITE} roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 1.08, -0.05]} castShadow>
          <boxGeometry args={[deskHalf * 2 + 0.1, 0.05, 0.95]} />
          <meshStandardMaterial color={OAK} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.55, 0.41]}>
          <planeGeometry args={[0.45, 0.45]} />
          <meshBasicMaterial map={shield} transparent toneMapped={false} />
        </mesh>
        <Monitor position={[0.5, 1.1, -0.15]} rotation={Math.PI} />
        <Monitor position={[-0.5, 1.1, -0.15]} rotation={Math.PI} />
        <Chair position={[0, 0, -0.95]} color="#1c1917" />
      </group>
      <Plant position={[-2.9, 0, 6.0]} kind="palm" scale={1.1} />
      <Plant position={[2.0, 0, 6.0]} kind="tall" />
      <Plant position={[-2.9, 0, 12.8]} kind="palm" />
      <Plant position={[3.0, 0, 12.8]} kind="palm" />
      <Rug position={[0.4, 0, 12.2]} size={[2.6, 1.4]} color="#3f3f46" />
    </group>
  );
}

/** The collaboration area: a whiteboard on a stand, two sofas facing across a round table. */
function Collaboration() {
  return (
    <group>
      <GlassWall from={[3.5, BLOCK_S]} to={[11.5, BLOCK_S]} door={COLLAB_DOOR - 3.5} />
      <GlassWall from={[3.5, BLOCK_S]} to={[3.5, IN_S]} />
      <GlassWall from={[11.5, BLOCK_S]} to={[11.5, IN_S]} />
      <Nameplate position={[8.2, 2.75, BLOCK_S + 0.05]} text="Collaboration" color="#34d399" />
      <Rug position={[8, 0, 10.2]} size={[4.6, 3.2]} color="#a8a29e" />
      {SOFAS.map((sofa) => (
        <Sofa key={sofa.x} position={[sofa.x, 0, sofa.z]} rotation={sofa.rotation} color="#3f3f46" length={2.2} />
      ))}
      <CoffeeTable position={[8, 0, 10.2]} round size={[1.1, 1.1]} />
      <Armchair position={[8, 0, 12.3]} rotation={Math.PI} color="#57534e" />
      <FloorLamp position={[11.0, 0, 5.6]} />
      <Plant position={[4.0, 0, IN_S - 0.5]} kind="tall" scale={1.1} />
      <Plant position={[11.0, 0, IN_S - 0.5]} kind="bush" />
      <Plant position={[4.0, 0, 5.6]} kind="snake" pot="#f4f3f0" />
    </group>
  );
}

/** The founder's office, in the west column. Clicking it opens the command center. */
function OwnerOffice({ todoCount, readyCount, selected, onSelect }: { todoCount: number; readyCount: number; selected: boolean; onSelect: () => void }) {
  const hover: HoverInfo = {
    title: "Your office",
    detail: `${todoCount ? `${todoCount} thing${todoCount === 1 ? "" : "s"} for you to do` : "Nothing waiting on you"} · ${readyCount} ready to merge. Click to sit at your computer.`,
    color: todoCount ? "#f59e0b" : "#22c55e",
  };
  return (
    <Clickable onClick={onSelect} hover={hover}>
      <WoodFloor area={[IN_W, COL_W, ROW_N, -0.5]} />
      <GlassWall from={[COL_W, ROW_N]} to={[COL_W, -0.5]} door={3.5} />
      <Nameplate position={[-17.4, 2.75, ROW_N + 0.08]} text="Founder · You" color="#f59e0b" />
      {/* the wall of screens on the north side, over a credenza with lamps */}
      <Screen position={[-17.4, 1.8, ROW_N + 0.1]} size={[2.2, 1.0]} text="COMMAND CENTER" color={selected ? "#fde68a" : "#fbbf24"} />
      <Screen position={[-20.3, 1.65, ROW_N + 0.1]} size={[1.2, 0.75]} text={`TO DO: ${todoCount}`} color={todoCount ? "#fb923c" : "#4ade80"} />
      <Screen position={[-14.5, 1.65, ROW_N + 0.1]} size={[1.2, 0.75]} text={`READY: ${readyCount}`} color={readyCount ? "#4ade80" : "#cbd5e1"} />
      <mesh position={[-17.4, 0.38, ROW_N + 0.35]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 0.76, 0.5]} />
        <meshStandardMaterial color="#6b4a2f" roughness={0.6} />
      </mesh>
      {[-18.8, -16.0].map((x) => (
        <group key={x} position={[x, 0.76, ROW_N + 0.35]}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 0.36, 8]} />
            <meshStandardMaterial color="#d6d3d1" />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.12, 0.17, 0.2, 12]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}
      <Rug position={[-17.4, 0, -4.0]} size={[4.0, 3.4]} color={selected ? "#d6b98a" : "#b9a588"} />
      {/* the founder's desk faces the front: chair behind it, two guest chairs in front */}
      <Desk position={[-17.4, 0, -4.4]} width={2.6} depth={1.1} color="#5b4030" />
      <Monitor position={DESK_MONITOR} color={selected ? "#1e6fb8" : "#fde68a"} />
      <Monitor position={[-16.95, 0.76, -4.65]} color="#fde68a" />
      <Chair position={[-17.4, 0, -5.35]} color="#1c1917" />
      <Chair position={[-18.0, 0, -3.15]} rotation={Math.PI} color="#a8a29e" />
      <Chair position={[-16.8, 0, -3.15]} rotation={Math.PI} color="#a8a29e" />
      {/* the secretary's desk, by the door */}
      <Desk position={[-15.6, 0, -1.95]} width={1.4} depth={0.7} color="#5b4030" />
      <Monitor position={[-15.6, 0.76, -2.1]} rotation={Math.PI} color="#fecdd3" />
      <Chair position={[-15.6, 0, -1.25]} rotation={Math.PI} color="#1c1917" />
      <Bookshelf position={[-13.45, 0, -6.2]} rotation={-Math.PI / 2} width={1.6} />
      <Armchair position={[-20.6, 0, -1.6]} rotation={Math.PI / 4} color="#57534e" />
      <FloorLamp position={[IN_W + 0.45, 0, -0.95]} />
      <Plant position={[IN_W + 0.5, 0, ROW_N + 0.9]} kind="palm" scale={1.1} />
      <Plant position={[-13.6, 0, -1.0]} kind="bush" scale={1.2} pot="#f4f3f0" />
    </Clickable>
  );
}

/** The owner's main monitor, and where the camera sits to look straight at its screen. */
const DESK_MONITOR: [number, number, number] = [-17.85, 0.76, -4.65];
const DESK_SCREEN = new Vector3(DESK_MONITOR[0], DESK_MONITOR[1] + 0.3, DESK_MONITOR[2] + 0.02);
const DESK_EYE = new Vector3(DESK_MONITOR[0], DESK_MONITOR[1] + 0.32, DESK_MONITOR[2] + 0.72);

type ControlsLike = { enabled: boolean; target: Vector3; minDistance: number; update: () => void };

/**
 * Sits the owner down: flies the camera from wherever it is to the owner's monitor, and back to
 * the same view when they stand up. The map controls are off while seated.
 */
function DeskFlight({ seated }: { seated: boolean }) {
  const get = useThree((state) => state.get);
  const saved = useRef<{ position: Vector3; target: Vector3 } | null>(null);
  const flight = useRef<{ from: Vector3; fromTarget: Vector3; to: Vector3; toTarget: Vector3; start: number; landed: () => void } | null>(null);
  useEffect(() => {
    const { camera, controls } = get();
    const map = controls as unknown as ControlsLike | null;
    if (!map) return;
    const lens = camera as PerspectiveCamera;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seated) {
      saved.current = { position: lens.position.clone(), target: map.target.clone() };
      map.enabled = false;
      // The controls still update every frame and would hold the camera at least 8 m away.
      map.minDistance = 0.1;
      // Close to the screen the default near plane would cut it off.
      lens.near = 0.05;
      lens.updateProjectionMatrix();
      flight.current = { from: lens.position.clone(), fromTarget: map.target.clone(), to: DESK_EYE.clone(), toTarget: DESK_SCREEN.clone(), start: reduced ? -Infinity : performance.now(), landed: () => undefined };
    } else if (saved.current) {
      const back = saved.current;
      saved.current = null;
      flight.current = {
        from: lens.position.clone(),
        fromTarget: map.target.clone(),
        to: back.position,
        toTarget: back.target,
        start: reduced ? -Infinity : performance.now(),
        landed: () => {
          lens.near = 1;
          lens.updateProjectionMatrix();
          map.minDistance = 8;
          map.enabled = true;
        },
      };
    }
  }, [seated, get]);
  useFrame(() => {
    const current = flight.current;
    if (!current) return;
    const { camera, controls } = get();
    const map = controls as unknown as ControlsLike | null;
    const t = Math.min(1, (performance.now() - current.start) / DESK_FLIGHT_MS);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    camera.position.lerpVectors(current.from, current.to, eased);
    const target = new Vector3().lerpVectors(current.fromTarget, current.toTarget, eased);
    camera.lookAt(target);
    map?.target.copy(target);
    if (t >= 1) {
      flight.current = null;
      current.landed();
    }
  });
  return null;
}

/* ---------- light ---------- */

/** Sunlight (or moonlight at night) placed from the real sun position, plus the office lights. */
function Lighting({ now, weather }: { now: number; weather: Weather }) {
  const sun = useRef<DirectionalLight>(null);
  const aim = useRef<Object3D>(null);
  const sky = useMemo(() => {
    const { altitude, azimuth } = sunPosition(now);
    const height = Math.sin(altitude);
    const day = Math.min(1, Math.max(0, (height + 0.03) / 0.25));
    // North is -z and east is +x.
    const up = height > 0 ? altitude : 0.7;
    const around = height > 0 ? azimuth : 3.6;
    const direction: [number, number, number] = [Math.sin(around) * Math.cos(up), Math.sin(up), -Math.cos(around) * Math.cos(up)];
    const warmth = Math.min(1, Math.max(0, height / 0.5));
    return {
      day,
      position: direction.map((value, index) => value * 45 + (index === 0 ? CX : 0)) as [number, number, number],
      intensity: height > 0 ? 3.4 * day * (1 - weather.cloud * 0.75) : 0.35,
      background: skyColor(altitude, weather.cloud),
      color: height > 0 ? `#${new Color("#ffb070").lerp(new Color("#fff4e2"), warmth).getHexString()}` : "#9fb3ff",
    };
  }, [now, weather.cloud]);
  // the environment below supplies some of the fill light, so the sky light is a little lower
  const hemisphere = 0.4 + sky.day * (0.85 - weather.cloud * 0.25);
  useEffect(() => {
    if (!sun.current) return;
    // The shadow pass sees drawn things and shadow-only things, not the hidden originals of merged meshes.
    sun.current.shadow.camera.layers.enable(SHADOW_LAYER);
    if (aim.current) sun.current.target = aim.current;
  }, []);
  const night = 1 - sky.day;
  // Shared spaces only; each office has its own light, on while its agent is in.
  const lamps: [number, number][] = [
    [-7, -1.2], [0, -1.2], [7, -1.2], [-7.5, 9], [0, 8.5], [7.5, 9],
  ];
  return (
    <>
      <color attach="background" args={[sky.background]} />
      {/*
        Soft reflections and fill: a small studio of light panels, rendered once into an environment
        map (no downloads, nothing per frame). Ceiling panels overhead, daylight strips at the windows.
      */}
      <Environment frames={1} resolution={128} environmentIntensity={0.15 + sky.day * 0.2}>
        <Lightformer form="rect" intensity={2.2} color="#fff4e0" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[-8, 8, 4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[8, 8, -4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#dbeafe" position={[0, 3, -12]} scale={[24, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[-12, 3, 0]} rotation-y={Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[12, 3, 0]} rotation-y={-Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#e7e5e4" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[30, 30, 1]} />
      </Environment>
      <hemisphereLight args={[sky.day > 0 ? "#eef5ff" : "#64748b", "#d6c3a5", hemisphere]} />
      <directionalLight
        ref={sun}
        position={sky.position}
        intensity={sky.intensity}
        color={sky.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-near={1}
        shadow-camera-far={100}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <object3D ref={aim} position={[CX, 0, 0]} />
      {lamps.map(([x, z]) => (
        <pointLight key={`${x}${z}`} position={[x, 3.4, z]} intensity={1.5 + night * 12} distance={11} decay={1.7} color="#ffe6c4" />
      ))}
    </>
  );
}

/* ---------- camera ---------- */

/** The view looks at the front of the building from above the car park, like the plan it is based on. */
export const VIEW_TILT = 0.9;
/** The lens: a narrow-ish vertical field of view keeps the perspective gentle. */
export const VIEW_FOV = 32;
const VIEW_TARGET: [number, number, number] = [CX, 0, -0.6];
/** From the view target towards the camera. */
const VIEW_DIRECTION: [number, number, number] = [0, Math.sin(VIEW_TILT), Math.cos(VIEW_TILT)];
const viewAt = (distance: number): [number, number, number] => [
  VIEW_TARGET[0] + VIEW_DIRECTION[0] * distance,
  VIEW_TARGET[1] + VIEW_DIRECTION[1] * distance,
  VIEW_TARGET[2] + VIEW_DIRECTION[2] * distance,
];
/** Where the camera starts, before it is fitted to the screen. */
export const VIEW_POSITION = viewAt(55);

/** Moves the camera back just far enough for the whole building to fill the screen, on any screen. */
function FitCamera() {
  const size = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  useEffect(() => {
    const { camera, controls } = get();
    const lens = camera as PerspectiveCamera;
    const halfV = Math.tan(((VIEW_FOV / 2) * Math.PI) / 180);
    const halfH = halfV * (size.width / size.height);
    // the building is 44 m wide; its depth and walls are foreshortened by the tilt
    const across = (FLOOR.w + 1) / 2 / halfH;
    const down = (FLOOR.d * Math.sin(VIEW_TILT) + WALL_H * Math.cos(VIEW_TILT) + 2) / 2 / halfV;
    // the near (south) edge is closer and looks wider than the middle, so leave a little room
    const distance = Math.min(140, Math.max(across, down) * 1.16);
    lens.fov = VIEW_FOV;
    lens.position.set(...viewAt(distance));
    lens.lookAt(...VIEW_TARGET);
    lens.updateProjectionMatrix();
    const map = controls as unknown as { target?: { set: (x: number, y: number, z: number) => void }; update?: () => void } | null;
    map?.target?.set(...VIEW_TARGET);
    map?.update?.();
  }, [get, size.width, size.height]);
  return null;
}

/**
 * Left-drag moves around the floor and scroll zooms; the angle stays fixed. The handler never
 * changes, so the controls are never reconnected mid-drag (that used to make dragging and zooming
 * stop working).
 */
function PanControls() {
  const controls = useRef<ComponentRef<typeof MapControls>>(null);
  const keepInside = useCallback(() => {
    const current = controls.current;
    if (!current) return;
    const { target, object } = current;
    const x = Math.min(EAST - 4, Math.max(WEST + 4, target.x));
    const z = Math.min(10, Math.max(-10, target.z));
    const dx = x - target.x;
    const dz = z - target.z;
    if (dx === 0 && dz === 0) return;
    target.x = x;
    target.z = z;
    object.position.x += dx;
    object.position.z += dz;
  }, []);
  return (
    <MapControls
      ref={controls}
      makeDefault
      target={VIEW_TARGET}
      enableRotate={false}
      enableDamping
      dampingFactor={0.12}
      screenSpacePanning={false}
      minDistance={8}
      maxDistance={140}
      zoomSpeed={1.2}
      onChange={keepInside}
    />
  );
}

/* ---------- scene ---------- */

const REVIEW_SLOT: Partial<Record<AgentId, number>> = { "technical-reviewer": 0, security: 1, "qa-reviewer": 2 };

/**
 * The trips real work causes, per agent. Each has a key, so it happens once: the lesson writer
 * fetching the first idea at the start of its shift, a new pull request carried to the review room,
 * reviewers going to review, the morning stand-up, and the manager checking on a failed shift.
 */
function buildErrands({
  statuses,
  prs,
  backlog,
  present,
  now,
  liveNow,
}: {
  statuses: Record<AgentId, AgentStatus>;
  prs: AgentPr[];
  backlog: Backlog;
  present: Record<AgentId, boolean>;
  now: number;
  liveNow: number;
}) {
  const errands = Object.fromEntries(AGENTS.map((agent) => [agent.id, [] as Errand[]])) as Record<AgentId, Errand[]>;
  const shift = (id: AgentId) => {
    const info = agentInfo(id);
    return lastScheduled(info.hour, now, info.days, info.every, info.minute);
  };
  const working = (id: AgentId) => statuses[id].state === "working";

  // The lesson writer starts its shift at the board: the first idea, or the next planned module.
  if (working("lesson-writer")) {
    const lanes = boardLanes(backlog);
    const lane = lanes[0].items.length || !lanes[1].items.length ? 0 : 1;
    const hasNote = lanes[lane].items.length > 0;
    errands["lesson-writer"].push({
      key: `pick-${shift("lesson-writer")}`,
      steps: [{ place: boardPlace(laneX(lane)), wait: 3, pose: "reach", pick: hasNote, takeAway: hasNote ? lanes[lane].color : undefined }],
    });
  }

  // A pull request opened in the last 45 minutes: its author carries the folder to the review room.
  for (const pr of prs) {
    if (!pr.author || liveNow - Date.parse(pr.createdAt) > 45 * 60_000) continue;
    errands[pr.author].push({
      key: `deliver-${pr.number}`,
      steps: [{ place: reviewPlace(0), wait: 2, pose: "stand", holding: prColor(pr), deliver: pr.number }],
    });
  }

  // Reviewers on shift: first a meeting with the author of a pull request they review (if the author
  // is in and free), then the folders in the review room, then the review station for the rest of
  // the shift.
  if (prs.length) {
    for (const reviewer of ["technical-reviewer", "security", "qa-reviewer"] as AgentId[]) {
      if (!working(reviewer)) continue;
      const key = `review-${shift(reviewer)}`;
      const steps: ErrandStep[] = [];
      const theirs = prs.filter((pr) => pr.missing.includes(reviewer) || pr.reviews.some((review) => review.agent === reviewer && !review.current));
      const withAuthor = (theirs.length ? theirs : prs).find((pr) => pr.author && pr.author !== reviewer && present[pr.author] && !working(pr.author));
      if (withAuthor?.author) {
        steps.push({ place: MEETING_SPOTS[0], wait: 16, pose: "talk" });
        errands[withAuthor.author].push({ key, steps: [{ place: MEETING_SPOTS[1], wait: 18, pose: "talk", holding: prColor(withAuthor) }] });
      }
      steps.push({ place: reviewPlace(REVIEW_SLOT[reviewer] ?? 0), wait: 4, pose: "inspect" });
      steps.push({ place: stationPlace(REVIEW_SLOT[reviewer] ?? 0), wait: 4 * 3600, pose: "review", whileWorking: true });
      errands[reviewer].push({ key, steps });
    }
  }

  // A pull request ready to merge: its author drops by the owner's office now and then, waiting
  // for approval.
  prs
    .filter((pr) => pr.ready && pr.author && present[pr.author] && !working(pr.author) && statuses[pr.author].state !== "failed")
    .forEach((pr, slot) => {
      errands[pr.author!].push({
        key: `approval-${pr.number}-${Math.floor(liveNow / 1_200_000)}`,
        steps: [{ place: approvalPlace(slot), wait: 40, pose: "stand", holding: prColor(pr) }],
      });
    });

  // Site health starts its morning round in the data center.
  for (const agent of ["site-health"] as AgentId[]) {
    if (!working(agent)) continue;
    errands[agent].push({ key: `datacenter-${shift(agent)}`, steps: [{ place: dataCenterPlace(), wait: 12, pose: "inspect" }] });
  }

  // Morning stand-up: the manager at the board with the agents that finished overnight.
  if (working("manager")) {
    const key = `standup-${shift("manager")}`;
    errands.manager.push({ key, steps: [{ place: standupLeadPlace(), wait: 16, pose: "talk" }] });
    const attendees = AGENTS.filter((agent) => agent.id !== "manager" && agent.hour < agentInfo("manager").hour && statuses[agent.id].state === "done" && present[agent.id]);
    attendees.forEach((agent, index) => {
      errands[agent.id].push({ key, steps: [{ place: standupPlace(index, attendees.length), wait: 14, pose: "stand" }] });
    });
  }

  // The manager checks on anyone whose shift failed, every few minutes.
  if (present.manager && !working("manager")) {
    for (const agent of AGENTS) {
      if (statuses[agent.id].state !== "failed") continue;
      errands.manager.push({
        key: `check-${agent.id}-${Math.floor(liveNow / 300_000)}`,
        steps: [{ place: doorPlace(agent.id), wait: 5, pose: "concern" }],
      });
    }
  }
  return errands;
}

export function OfficeScene({ statuses, prs, backlog, todoCount, liveNow, weather, bubbles, merged, selection, onSelect, onHover, now, seated = false }: SceneProps) {
  const worldRef = useRef<World>({ picked: false, delivered: new Set(), inBuilding: {}, taken: {} });
  const sunDay = useMemo(() => {
    const height = Math.sin(sunPosition(now).altitude);
    return Math.min(1, Math.max(0, (height + 0.03) / 0.25));
  }, [now]);
  const night = 1 - sunDay;
  const present = EVERYONE;
  const errands = useMemo(() => buildErrands({ statuses, prs, backlog, present, now, liveNow }), [statuses, prs, backlog, present, now, liveNow]);
  const arriving = prs.filter((pr) => pr.author && liveNow - Date.parse(pr.createdAt) <= 45 * 60_000).map((pr) => pr.number);
  const trophies = (id: AgentId) => merged.filter((pr) => pr.author === id).length;
  const celebrations = merged.filter((pr) => liveNow - pr.mergedAt < 15 * 60_000);
  const wet = weather.kind === "rain" || weather.kind === "storm" || weather.kind === "snow";
  const readyCount = prs.filter((pr) => pr.ready).length;
  // Whole quarter hours, so the figures do not re-render every second.
  const hour = Math.floor(hourOfDay(now) * 4) / 4;
  const hovers = Object.fromEntries(AGENTS.map((agent) => [agent.id, agentHover(agent.id, statuses[agent.id], liveNow, bubbles[agent.id])])) as Record<AgentId, HoverInfo>;
  return (
    <HoverContext.Provider value={onHover}>
      <CodeScreens>
        <FitCamera />
        <Lighting now={now} weather={weather} />
        <StaticBatch version={`${Math.round(sunDay * 12)}|${wet}`}>
          <Building onFloorClick={() => onSelect(null)} />
          <Grounds day={sunDay} wet={wet} />
          <StreetLamps night={night} />
          <Road />
          <MachineRooms />
          <Workspace />
          <CeilingLights />
          <BreakRoom />
          <ReceptionArea />
          <Collaboration />
        </StaticBatch>
        <ParkedCars worldRef={worldRef} />
        {OFFICES.map((office) => (
          <StaticBatch
            key={office.id}
            version={`${selection?.kind === "agent" && selection.id === office.id}|${statuses[office.id].state}|${trophies(office.id)}`}
          >
            <Office
              spec={office}
              status={statuses[office.id]}
              selected={selection?.kind === "agent" && selection.id === office.id}
              onSelect={() => onSelect({ kind: "agent", id: office.id })}
              lit={present[office.id]}
              night={night}
              trophies={trophies(office.id)}
              hover={hovers[office.id]}
            />
          </StaticBatch>
        ))}
        {celebrations.map((pr) => {
          const office = OFFICES.find((spec) => spec.id === pr.author)!;
          const [x0, x1, z0, z1] = office.area;
          return <Confetti key={pr.number} position={[(x0 + x1) / 2, 3.2, (z0 + z1) / 2]} />;
        })}
        <Clickable onClick={() => onSelect({ kind: "report" })} hover={{ title: "Daily report", detail: "The manager's rundown. Click to read it." }}>
          <Screen
            position={[-19.3, 1.7, -0.5 + 0.1]}
            size={[2.0, 1.05]}
            text="DAILY REPORT"
            color={selection?.kind === "report" ? "#fde68a" : "#fbbf24"}
          />
        </Clickable>
        <Printer position={[IN_W + 0.3, 0.72, 3.1]} printing={statuses.manager.state === "working"} />
        <Steam position={[-11.15, 1.38, 8.0]} />
        <CleaningRobot active={isNight(now)} />
        <StaticBatch version={`${prs.map((pr) => `${pr.number}${pr.ready}${prColor(pr)}`).join(",")}|${selection?.kind}`}>
          <ReviewRoom prs={prs} selection={selection} onSelect={onSelect} arriving={arriving} worldRef={worldRef} />
        </StaticBatch>
        <StaticBatch version={`${JSON.stringify(backlog)}|${selection?.kind === "backlog"}`}>
          <BacklogBoard backlog={backlog} active={selection?.kind === "backlog"} onClick={() => onSelect({ kind: "backlog" })} worldRef={worldRef} />
        </StaticBatch>
        <StaticBatch version={`${todoCount}|${readyCount}|${selection?.kind === "owner"}`}>
          <OwnerOffice todoCount={todoCount} readyCount={readyCount} selected={selection?.kind === "owner"} onSelect={() => onSelect({ kind: "owner" })} />
        </StaticBatch>
        <Suspense fallback={null}>
          {AGENTS.map((agent) => (
            <Figure
              key={agent.id}
              id={agent.id}
              color={agent.color}
              hover={hovers[agent.id]}
              state={statuses[agent.id].state}
              active={selection?.kind === "agent" && selection.id === agent.id}
              onClick={() => onSelect({ kind: "agent", id: agent.id })}
              present={present[agent.id]}
              errands={errands[agent.id]}
              bubble={bubbles[agent.id]}
              worldRef={worldRef}
              hour={hour}
            />
          ))}
        </Suspense>
        <PanControls />
        <DeskFlight seated={seated} />
      </CodeScreens>
    </HoverContext.Provider>
  );
}
