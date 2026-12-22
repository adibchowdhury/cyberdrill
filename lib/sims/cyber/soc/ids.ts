import { addressMatches, validateAddress } from "./firewall";
import { initialState } from "./project";
import { IDS_SCENARIO, SID_DB, SID_SCAN, SID_SSH, SID_TOMCAT, SCANNER_IP } from "./scenarios/ids-northwind";
import type { IdsEntry, IdsPriority, IdsScenario, IdsState, SocAction, SocProject, SocState } from "./types";

export const IDS_STATE_EMPTY: IdsState = { sensors: [], mgmt: "", entries: [], nextEntryId: 1, modes: {}, message: "", replaySig: null };
export const idsOf = (state: SocState): IdsState => state.ids ?? IDS_STATE_EMPTY;

const MAX_ENTRIES = 40;
const MIN_REASON = 10;

const point = (ids: IdsScenario, id: string) => ids.points.find((candidate) => candidate.id === id);

/** A sensor is overloaded when the traffic mirrored to it is more than its monitoring port can carry. */
export function overload(ids: IdsScenario, pointId: string) {
  const found = point(ids, pointId);
  if (!found || found.mbps <= ids.sensorMbps) return 0;
  return Math.round(((found.mbps - ids.sensorMbps) / found.mbps) * 100);
}

/** For each flow, whether a sensor that is not dropping packets can see it. */
export function coverage(ids: IdsScenario, state: SocState) {
  const sensors = idsOf(state).sensors;
  return ids.flows.map((flow) => ({ flow, seen: sensors.some((sensor) => flow.points.includes(sensor.point) && overload(ids, sensor.point) === 0) }));
}

export function sensorsOverloaded(ids: IdsScenario, state: SocState) {
  return idsOf(state).sensors.filter((sensor) => overload(ids, sensor.point) > 0);
}

/** What the tuning does to the trial: the alerts each group would raise now, and their priority. */
export function tuned(ids: IdsScenario, state: SocState) {
  const { entries } = idsOf(state);
  return ids.groups.map((group) => {
    const mine = entries.filter((entry) => entry.sid === group.sid);
    const rule = ids.rules.find((candidate) => candidate.sid === group.sid)!;
    let after = group.count;
    if (mine.some((entry) => entry.kind === "disable")) after = 0;
    if (mine.some((entry) => entry.kind === "suppress" && addressMatches(entry.ip, group.src))) after = 0;
    const limits = mine.filter((entry) => entry.kind === "threshold").map((entry) => Math.max(1, Math.ceil(group.span / entry.seconds)));
    if (limits.length) after = Math.min(after, ...limits);
    const levels = mine.filter((entry) => entry.kind === "priority");
    const priority: IdsPriority = levels.length ? levels[levels.length - 1].level : rule.priority;
    return { group, before: group.count, after, priority };
  });
}

export const totalAlerts = (ids: IdsScenario, state: SocState) => tuned(ids, state).reduce((sum, row) => sum + row.after, 0);
export const signature = (state: SocState) => JSON.stringify([idsOf(state).entries.map((entry) => entry.id), idsOf(state).modes]);

export function applyIdsAction(project: SocProject, state: SocState, action: SocAction): SocState {
  const ids = project.scenario.ids;
  if (!ids) return state;
  const current = idsOf(state);
  const put = (next: Partial<IdsState>): SocState => ({ ...state, ids: { ...current, ...next } });
  switch (action.type) {
    case "ids.sensor": {
      if (!point(ids, action.point)) return state;
      const others = current.sensors.filter((sensor) => sensor.point !== action.point);
      if (action.method === null) return put({ sensors: others, message: "Sensor removed.", replaySig: null });
      if (action.method !== "span" && action.method !== "tap") return state;
      if (others.length >= ids.maxSensors) return put({ message: `The budget covers ${ids.maxSensors} sensors. Remove one first.` });
      return put({ sensors: [...others, { point: action.point, method: action.method }], message: action.method === "tap" ? "Tap fitted. Installing it needs a short outage." : "SPAN session configured." });
    }
    case "ids.mgmt":
      return ids.nets.some((net) => net.id === action.net) ? put({ mgmt: action.net }) : state;
    case "ids.mode": {
      if (!ids.rules.some((rule) => rule.sid === action.sid) || (action.mode !== "alert" && action.mode !== "drop")) return state;
      return put({ modes: { ...current.modes, [action.sid]: action.mode }, message: action.mode === "drop" ? `Rule ${action.sid} will drop matching traffic once the sensor is inline.` : `Rule ${action.sid} alerts only.`, replaySig: null });
    }
    case "ids.entry.add": {
      if (!ids.rules.some((rule) => rule.sid === action.sid)) return state;
      if (current.entries.length >= MAX_ENTRIES) return put({ message: "The tuning record is full. Remove an entry first." });
      const reason = action.reason.trim().slice(0, 200);
      if (reason.length < MIN_REASON) return put({ message: "Write why in the record (at least 10 characters). A change nobody can explain gets undone." });
      let ip = "";
      let seconds = 0;
      let level: IdsPriority = "medium";
      if (action.kind === "suppress") {
        ip = (action.ip ?? "").trim();
        const problem = validateAddress(ip);
        if (problem || ip === "any") return put({ message: problem ?? 'Name the source to suppress: an address or a CIDR block, not "any".' });
      } else if (action.kind === "threshold") {
        seconds = Math.floor(action.seconds ?? 0);
        if (!(seconds >= 1 && seconds <= 3600)) return put({ message: "A threshold needs a window between 1 and 3600 seconds." });
      } else if (action.kind === "priority") {
        if (!["low", "medium", "high"].includes(action.level ?? "")) return state;
        level = action.level as IdsPriority;
      } else if (action.kind !== "disable") return state;
      const entry: IdsEntry = { id: current.nextEntryId, kind: action.kind, sid: action.sid, ip, seconds, level, reason };
      return put({ entries: [...current.entries, entry], nextEntryId: current.nextEntryId + 1, message: "Recorded. Replay the trial to see the effect.", replaySig: null });
    }
    case "ids.entry.remove":
      if (!current.entries.some((entry) => entry.id === action.id)) return state;
      return put({ entries: current.entries.filter((entry) => entry.id !== action.id), message: "Entry removed.", replaySig: null });
    case "ids.replay":
      return put({ replaySig: signature(state), message: "Trial replayed with the current tuning." });
    default:
      return state;
  }
}

const rowFor = (project: SocProject, state: SocState, id: string) => tuned(project.scenario.ids!, state).find((row) => row.group.id === id)!;
const anyDrop = (state: SocState) => Object.values(idsOf(state).modes).includes("drop");

export const placeAndTuneAnIds: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "network-defence",
  module: "ids-and-ips-for-defenders",
  slug: "place-and-tune-an-ids",
  ticket: {
    id: "REQ-4020",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Place and Tune an IDS",
    request:
      "Management wants an intrusion detection system on the main network. Put the sensors where they will see what matters without overloading them, then tune the one-day trial's noisy rules so the alerts are worth reading. Do not block anything we do not understand, and keep a record of every change.",
    requirements: [
      "Place sensors so the four kinds of traffic Ben cares about are all seen, within the budget",
      "Keep every sensor within what its monitoring port can carry, and put their management on a protected network",
      "Tune the noisy rules with the narrowest change that works, and write the reason for each",
      "Replay the trial to prove the real detections still fire",
      "Choose how the system should start",
    ],
  },
  scenario: { host: "nfs-ids01", hostIp: "10.20.40.60", events: [], alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: [], ids: IDS_SCENARIO },
  tabs: ["ids", "findings"],
  findingsForm: { intro: "One last decision. Ben does not want to block anything he does not understand, and the web shop must not go down.", controlLegend: "How should the new system start?" },
  controls: [
    { id: "ids-first", label: "As an IDS on a copy of the traffic, watching alerts for weeks, then switching only well-understood, high-confidence rules to blocking" },
    { id: "ips-all", label: "As an inline IPS on the internet link with every rule set to drop, to stop attacks from day one" },
    { id: "ips-staff", label: "As an IPS in the staff VLAN only, because staff cannot be blocked by mistake" },
    { id: "ids-only", label: "As an IDS forever, because blocking is never a good idea" },
  ],
  tasks: [
    {
      id: "cover",
      title: "Place sensors that see all four kinds of traffic, within the budget",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => coverage(scenario.ids!, state).every((row) => row.seen) && idsOf(state).sensors.length <= scenario.ids!.maxSensors,
    },
    {
      id: "capacity",
      title: "Make sure no sensor is shown more traffic than its port can carry",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => idsOf(state).sensors.length > 0 && sensorsOverloaded(scenario.ids!, state).length === 0,
    },
    {
      id: "mgmt",
      title: "Put the sensors' management traffic on the security VLAN",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => idsOf(state).mgmt === "security",
    },
    {
      id: "scanner",
      title: "Quiet the scanner's alerts for the scanner only",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const entries = idsOf(state).entries.filter((entry) => entry.sid === SID_SCAN);
        const own = entries.some((entry) => entry.kind === "suppress" && entry.ip === SCANNER_IP);
        return own && rowFor(placeAndTuneAnIds, state, "scanner").after === 0 && rowFor(placeAndTuneAnIds, state, "staff-sweep").after > 0;
      },
    },
    {
      id: "tomcat",
      title: "Switch off the rule for software that is not run here",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => idsOf(state).entries.some((entry) => entry.kind === "disable" && entry.sid === SID_TOMCAT) && rowFor(placeAndTuneAnIds, state, "tomcat").after === 0,
    },
    {
      id: "ssh",
      title: "Limit the SSH rule to one alert per source per minute, without losing it",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const row = rowFor(placeAndTuneAnIds, state, "ssh");
        return idsOf(state).entries.some((entry) => entry.kind === "threshold" && entry.sid === SID_SSH && entry.seconds >= 30 && entry.seconds <= 300) && row.after > 0 && row.after < 60;
      },
    },
    {
      id: "db",
      title: "Keep the database rule and raise its priority to high",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const row = rowFor(placeAndTuneAnIds, state, "db");
        return row.after > 0 && row.priority === "high" && idsOf(state).entries.some((entry) => entry.kind === "priority" && entry.sid === SID_DB);
      },
    },
    {
      id: "replay",
      title: "Replay the trial with your tuning: every real detection still fires and nothing is set to block",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state, scenario) => {
        const ids = scenario.ids!;
        return idsOf(state).replaySig === signature(state) && tuned(ids, state).filter((row) => row.group.real).every((row) => row.after > 0) && !anyDrop(state) && totalAlerts(ids, state) < 100;
      },
    },
    {
      id: "start",
      title: "Choose how the system starts",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.findings.control === "ids-first",
    },
  ],
  initial: () => ({ ...initialState("place-and-tune-an-ids", []), tab: "ids", viewed: ["ids"], ids: { ...IDS_STATE_EMPTY, sensors: [], entries: [], modes: {} } }),
};
