import { filterPackets } from "./packets";
import { runQuery } from "./query";
import { evaluate, validateAddress, validatePort } from "./firewall";
import { applyIdsAction } from "./ids";
import { SOC_TABS } from "./types";
import type { SocAction, SocProject, SocState } from "./types";

const MAX_NOTE = 4000;
const MAX_SEARCHES = 60;
const MAX_FIELD = 200;

export function applyAction(project: SocProject, state: SocState, action: SocAction): SocState {
  switch (action.type) {
    case "tab.open":
      if (!SOC_TABS.includes(action.tab) || !project.tabs.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "search.run": {
      const query = action.query.slice(0, 500);
      const result = runQuery(project.scenario, query);
      const summary = result.ok ? result.summary : { query: query.trim(), ok: false, sources: [], terms: [], statsBy: null, matched: 0 };
      return { ...state, lastQuery: query, searches: [...state.searches, summary].slice(-MAX_SEARCHES) };
    }
    case "alert.close": {
      if (!project.scenario.alerts.some((alert) => alert.id === action.id)) return state;
      if (!["false-positive", "true-positive", "escalate"].includes(action.verdict)) return state;
      return { ...state, verdicts: { ...state.verdicts, [action.id]: { verdict: action.verdict, note: action.note.slice(0, 1000) } } };
    }
    case "alert.reopen": {
      const verdicts = { ...state.verdicts };
      delete verdicts[action.id];
      return { ...state, verdicts };
    }
    case "pcap.filter": {
      const value = action.value.slice(0, 300);
      const accepted = value.trim() !== "" && filterPackets(project.scenario.packets, value).ok;
      const filters = accepted && !(state.filters ?? []).includes(value.trim()) ? [...(state.filters ?? []), value.trim()].slice(-40) : state.filters;
      return { ...state, pcapFilter: value, filters };
    }
    case "pcap.follow": {
      const valid = action.stream !== null && project.scenario.packets.some((packet) => packet.stream === action.stream);
      const followedStreams = valid && !(state.followedStreams ?? []).includes(action.stream as number) ? [...(state.followedStreams ?? []), action.stream as number] : state.followedStreams;
      return { ...state, followed: valid ? action.stream : null, followedStreams };
    }
    case "proc.select":
      return { ...state, selectedProc: project.scenario.processes.some((proc) => proc.pid === action.pid) ? action.pid : null };
    case "rule.add": {
      const { rule } = action;
      const problem = validateAddress(rule.src) ?? validateAddress(rule.dst) ?? validatePort(rule.port);
      if (problem) return { ...state, ruleMessage: problem };
      if (!["allow", "deny"].includes(rule.action) || !["tcp", "udp", "any"].includes(rule.proto)) return { ...state, ruleMessage: "Choose an action and a protocol." };
      if (rule.proto === "any" && rule.port !== "any") return { ...state, ruleMessage: "A rule for one port needs tcp or udp, not any." };
      const created = { id: state.nextRuleId, action: rule.action, proto: rule.proto, src: rule.src, dst: rule.dst, port: rule.port, comment: rule.comment.slice(0, 80) };
      const at = Math.min(Math.max(rule.position ?? state.rules.length, 0), state.rules.length);
      const rules = [...state.rules.slice(0, at), created, ...state.rules.slice(at)];
      return { ...state, rules, nextRuleId: state.nextRuleId + 1, ruleMessage: `Added rule ${at + 1}.` };
    }
    case "rule.delete":
      if (!state.rules.some((rule) => rule.id === action.id)) return state;
      return { ...state, rules: state.rules.filter((rule) => rule.id !== action.id), ruleMessage: "Rule deleted." };
    case "rule.move": {
      const index = state.rules.findIndex((rule) => rule.id === action.id);
      const target = action.direction === "up" ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= state.rules.length) return state;
      const rules = [...state.rules];
      [rules[index], rules[target]] = [rules[target], rules[index]];
      return { ...state, rules, ruleMessage: `Moved to position ${target + 1}.` };
    }
    case "ids.sensor":
    case "ids.mgmt":
    case "ids.mode":
    case "ids.entry.add":
    case "ids.entry.remove":
    case "ids.replay":
      return applyIdsAction(project, state, action);
    case "finding.set":
      if (!(action.field in state.findings)) return state;
      return { ...state, findings: { ...state.findings, [action.field]: action.value.slice(0, MAX_FIELD) } };
    case "choice.set": {
      const row = project.findingsForm?.choices?.find((choice) => choice.id === action.id);
      if (!row || (action.value !== "" && !row.options.some((option) => option.id === action.value))) return state;
      return { ...state, choices: { ...(state.choices ?? {}), [action.id]: action.value } };
    }
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state, project.scenario)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** The firewall test: each probe the project defines, sent through the learner's rule table. */
export function probeResults(project: SocProject, state: SocState) {
  return project.scenario.probes.map((probe) => ({ probe, ...evaluate(state.rules, probe) }));
}
