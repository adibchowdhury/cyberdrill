import { evaluate } from "./firewall";
import { HOST, HOST_IP, INTRUDER_ACCOUNT, INTRUDER_FAILURES, INTRUDER_IP, SSH_ALERTS, SSH_ASSETS, SSH_CONNECTIONS, SSH_EVENTS, SSH_PROBES, SSH_PROCESSES, SSH_RULES } from "./scenarios/ssh-web01";
import { SOC_STATE_VERSION } from "./types";
import type { SocProject, SocState } from "./types";

export function initialState(slug: string, rules = SSH_RULES): SocState {
  return {
    version: SOC_STATE_VERSION,
    project: slug,
    tab: "siem",
    viewed: ["siem"],
    lastQuery: "",
    searches: [],
    verdicts: {},
    pcapFilter: "",
    followed: null,
    selectedProc: null,
    rules: rules.map((rule) => ({ ...rule })),
    nextRuleId: Math.max(0, ...rules.map((rule) => rule.id)) + 1,
    ruleMessage: "",
    findings: { ip: "", account: "", failures: "", control: "", zero: "" },
    note: "",
    completedAt: null,
  };
}

const failedTerm = (term: { field: string; op: string; value: string }) => term.field === "action" && term.op === "=" && term.value.toLowerCase() === "failed";
const acceptedTerm = (term: { field: string; op: string; value: string }) => term.field === "action" && term.op === "=" && term.value.toLowerCase() === "accepted";

export const investigateRepeatedSshFailures: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "linux-and-application-logs",
  slug: "investigate-repeated-ssh-failures",
  ticket: {
    id: "INC-4030",
    priority: "Normal",
    from: "Tomas Novak - Web Team Lead",
    title: "Investigate Repeated SSH Failures",
    request: `The public web server ${HOST} (${HOST_IP}) shows many failed SSH attempts. Check its logs and tell us if anyone got in. If they did, cut them off without locking out the admins.`,
    requirements: ["Find failed and successful logins in the auth log", "Summarise failed attempts by source address", "Say whether anyone got in, and who", "Block the attacker without breaking admin or customer access", "Recommend a control"],
  },
  scenario: { host: HOST, hostIp: HOST_IP, events: SSH_EVENTS, alerts: SSH_ALERTS, packets: [], processes: SSH_PROCESSES, connections: SSH_CONNECTIONS, rules: SSH_RULES, probes: SSH_PROBES, assets: SSH_ASSETS },
  tabs: ["siem", "endpoint", "firewall", "findings"],
  controls: [
    { id: "block-noisy", label: "Block the address with the most failed logins and call it done" },
    { id: "keys-restrict", label: "Turn off SSH password logins (keys only) and limit SSH to the admin network, with fail2ban for repeat offenders" },
    { id: "ignore", label: "Do nothing: failed SSH logins on a public server are normal" },
    { id: "delete-logs", label: "Clear the auth log so the failures stop filling it" },
  ],
  tasks: [
    {
      id: "open-log",
      title: "Search the SSH authentication log",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.searches.some((search) => search.ok && search.sources.includes("linux_auth")),
    },
    {
      id: "failed",
      title: "Filter the failed logins",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.searches.some((search) => search.ok && search.matched > 0 && search.terms.some(failedTerm)),
    },
    {
      id: "count",
      title: "Count failed attempts by source address",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.searches.some((search) => search.ok && search.statsBy === "src_ip" && search.terms.some(failedTerm)),
    },
    {
      id: "got-in",
      title: "Find out who got in",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        state.searches.some((search) => search.ok && search.terms.some(acceptedTerm)) &&
        state.findings.ip.trim() === INTRUDER_IP &&
        state.findings.account.trim().toLowerCase() === INTRUDER_ACCOUNT &&
        state.findings.failures.trim() === String(INTRUDER_FAILURES),
    },
    {
      id: "contain",
      title: "Cut off the attacker without locking out admins or customers",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state, scenario) => {
        const verdict = (id: string) => evaluate(state.rules, scenario.probes.find((probe) => probe.id === id)!).action;
        return verdict("intruder-ssh") === "deny" && verdict("admin-ssh") === "allow" && verdict("public-https") === "allow";
      },
    },
    {
      id: "control",
      title: "Recommend a control",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.findings.control === "keys-restrict",
    },
  ],
  initial: () => initialState("investigate-repeated-ssh-failures"),
};
