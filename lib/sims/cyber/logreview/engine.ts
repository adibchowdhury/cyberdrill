import { ALERTS, IDENTITY_EVENTS, QUESTIONS, SOURCES } from "./scenario";
import { LOGREVIEW_STATE_VERSION, LOGREVIEW_TABS } from "./types";
import type { LogReviewAction, LogReviewProject, LogReviewState, Transport } from "./types";

export const PROJECT_SLUG = "fix-gaps-in-our-logging";

export type Replay = { id: string; label: string; ok: boolean; text: string };

const collected = (state: LogReviewState, id: string) => state.sources[id]?.collect === true;
const identityRight = (state: LogReviewState) => IDENTITY_EVENTS.every((event) => state.identityEvents.includes(event.id) === event.wanted);

/** Replays last month's near miss against the standard as configured. Failures are shown as an investigator would feel them. */
export function replay(state: LogReviewState): Replay[] {
  const { sources, integrity, retention, time } = state;
  const firewall = sources.firewall;
  return [
    {
      id: "who",
      label: "Which account did the attacker use, and when did they sign in?",
      ok: collected(state, "identity") && sources.identity.owner && identityRight(state),
      text: !collected(state, "identity") ? "No identity logs reach the collector: it cannot be answered" : !sources.identity.owner ? "Collected, but nobody owns it, so nobody notices when it stops" : identityRight(state) ? "Successes, failures, MFA and role changes are all there" : "Some events are missing, or noise is crowding the useful ones",
    },
    {
      id: "net",
      label: "What did the attacker reach through the firewall and DNS?",
      ok: collected(state, "firewall") && firewall.transport === "tls" && collected(state, "dns") && sources.dns.transport === "tls",
      text: !collected(state, "firewall") || !collected(state, "dns") ? "A network source is not collected, so there is a gap in the story" : firewall.transport === "tls" && sources.dns.transport === "tls" ? "Both arrive over syslog with TLS (TCP 6514)" : firewall.transport === "udp" ? "UDP syslog can drop events silently and is readable in transit" : "Transport is not protected in transit",
    },
    {
      id: "host",
      label: "What happened on the file server and the web server?",
      ok: collected(state, "fileserver") && collected(state, "web") && sources.fileserver.transport === "tls" && sources.web.transport === "tls",
      text: !collected(state, "fileserver") || !collected(state, "web") ? "Local logs only: the file server's overwrote in two days and the attacker could delete the rest" : sources.fileserver.transport === "tls" && sources.web.transport === "tls" ? "Both forwarded off the host over TLS" : "Forwarded, but not protected in transit",
    },
    {
      id: "order",
      label: "Put events from the web server and the domain controller in order",
      ok: time.webSync === "chrony" && time.domainSync && time.format === "utc",
      text: time.webSync !== "chrony" ? "Web server clock is 7 minutes off: its events land in the wrong place in the timeline" : !time.domainSync ? "Domain members are not syncing from the domain controller" : time.format === "utc" ? "Clocks agree and every line is in UTC" : "Mixed local times can mis-order events around daylight saving",
    },
    {
      id: "weeks",
      label: "Look back 11 months for the card-payment audit",
      ok: retention.hotDays === 90 && retention.totalDays === 365,
      text: retention.totalDays === 0 ? "Keeping everything forever is not required and breaks the duty to delete" : retention.totalDays < 365 ? `Only ${retention.totalDays} days kept: the audit cannot be answered` : retention.hotDays === 90 ? "12 months kept, with the latest 3 months ready to search and the rest in cheaper archive" : `12 months kept, but ${retention.hotDays} days of hot storage is ${retention.hotDays < 90 ? "too short for live investigations" : "more expensive than needed"}`,
    },
    {
      id: "clear",
      label: "The attacker's admin account clears a log on one server",
      ok: integrity.forward && state.alerts.includes("e1102") && !integrity.localOnly,
      text: integrity.localOnly ? "Logs live only on the machine: clearing it destroyed the evidence" : !integrity.forward ? "Events are not forwarded as they happen, so the cleared events are gone" : state.alerts.includes("e1102") ? "The copy at the collector survives and event 1102 raises an alert" : "The copy survives, but nobody is alerted that the log was cleared",
    },
  ];
}

const replayOk = (state: LogReviewState, id: string) => replay(state).find((item) => item.id === id)?.ok ?? false;

export const sourcesRight = (state: LogReviewState) => SOURCES.every((source) => collected(state, source.id) && state.sources[source.id].owner && (source.kind === "cloud" || state.sources[source.id].transport === "tls")) && identityRight(state) && ["who", "net", "host"].every((id) => replayOk(state, id));
export const timeRight = (state: LogReviewState) => replayOk(state, "order");
export const retentionRight = (state: LogReviewState) => replayOk(state, "weeks");
export const integrityRight = (state: LogReviewState) => {
  const { integrity } = state;
  return integrity.forward && !integrity.localOnly && integrity.separateAdmins && integrity.worm && integrity.hashes === "apart";
};
export const alertsRight = (state: LogReviewState) => ALERTS.every((alert) => state.alerts.includes(alert.id) === alert.wanted);
export const questionsRight = (state: LogReviewState) => QUESTIONS.every((item) => state.answers[item.id] === item.answer);

export function initialLogReviewState(): LogReviewState {
  return {
    version: LOGREVIEW_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "sources",
    viewed: ["sources"],
    sources: Object.fromEntries(SOURCES.map((source) => [source.id, { collect: source.id === "firewall", owner: false, transport: source.id === "firewall" ? "udp" : "" }])),
    identityEvents: [],
    time: { webSync: "", domainSync: false, format: "local" },
    retention: { hotDays: 30, totalDays: 30 },
    integrity: { forward: false, separateAdmins: false, worm: false, hashes: "", localOnly: true },
    alerts: [],
    answers: {},
    completedAt: null,
  };
}

const pick = <T,>(value: unknown, allowed: readonly T[]): value is T => allowed.includes(value as T);
const toggle = (list: string[], id: string, value: boolean) => (value ? (list.includes(id) ? list : [...list, id]) : list.filter((item) => item !== id));

export function applyAction(project: LogReviewProject, state: LogReviewState, action: LogReviewAction): LogReviewState {
  switch (action.type) {
    case "tab.open":
      if (!LOGREVIEW_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "source.set": {
      const current = state.sources[action.id];
      if (!current) return state;
      const next = { ...current };
      if (typeof action.settings.collect === "boolean") next.collect = action.settings.collect;
      if (typeof action.settings.owner === "boolean") next.owner = action.settings.owner;
      if (pick<Transport>(action.settings.transport, ["", "udp", "tcp", "tls"])) next.transport = action.settings.transport;
      return { ...state, sources: { ...state.sources, [action.id]: next } };
    }
    case "identity.event":
      return IDENTITY_EVENTS.some((event) => event.id === action.id) ? { ...state, identityEvents: toggle(state.identityEvents, action.id, action.value) } : state;
    case "time.set": {
      const s = action.settings;
      const next = { ...state.time };
      if (pick(s.webSync, ["", "chrony"] as const)) next.webSync = s.webSync;
      if (typeof s.domainSync === "boolean") next.domainSync = s.domainSync;
      if (pick(s.format, ["local", "utc"] as const)) next.format = s.format;
      return { ...state, time: next };
    }
    case "retention.set": {
      const s = action.settings;
      const next = { ...state.retention };
      if (pick(s.hotDays, [30, 90, 365] as const)) next.hotDays = s.hotDays;
      if (pick(s.totalDays, [30, 90, 365, 0] as const)) next.totalDays = s.totalDays;
      return { ...state, retention: next };
    }
    case "integrity.set": {
      const s = action.settings;
      const next = { ...state.integrity };
      for (const key of ["forward", "separateAdmins", "worm", "localOnly"] as const) if (typeof s[key] === "boolean") next[key] = s[key];
      if (pick(s.hashes, ["", "same", "apart"] as const)) next.hashes = s.hashes;
      return { ...state, integrity: next };
    }
    case "alert.set":
      return ALERTS.some((alert) => alert.id === action.id) ? { ...state, alerts: toggle(state.alerts, action.id, action.value) } : state;
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.id);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
