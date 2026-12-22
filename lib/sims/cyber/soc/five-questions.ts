import { initialState } from "./project";
import { FIVE_ASSETS, FIVE_EVENTS, FIVE_LOOKUPS, SPIKE_HOUR, TOP_DENIED_IP, TOP_DEPARTMENT, TOP_USER } from "./scenarios/five-questions";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();

export const answerFiveQuestionsFromTheLogs: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "query-languages-in-depth-kql-and-spl",
  slug: "answer-five-questions-from-the-logs",
  ticket: {
    id: "REQ-4065",
    priority: "Normal",
    from: "Priya Nair - Head of Operations",
    title: "Answer Five Questions from the Logs",
    request:
      "I need answers to five questions about yesterday's activity for Thursday's review. Please keep the searches light: other analysts share the platform, so name the source and the event, and filter before you count. Answer each from the logs, then tell us why the VIP query my analyst drafted came back empty.",
    requirements: [
      "Which account had the most failed Windows logons (4625)?",
      "Which department had the most successful logons (4624)? The department is not in the events: add it from the hr_users table.",
      "Which outside address did the firewall deny most on remote desktop (port 3389)?",
      "Is today's hourly intranet traffic higher than the same day last week? At which hour?",
      "Why did the draft VIP query return no rows?",
    ],
  },
  scenario: { host: "nfs-siem01", hostIp: "10.20.30.200", events: FIVE_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: FIVE_ASSETS, lookups: FIVE_LOOKUPS },
  tabs: ["siem", "findings"],
  siem: { label: "Search Windows, firewall and proxy logs", placeholder: "source=windows_security event_id=4625 | stats count by user | sort -count" },
  findingsForm: {
    intro: "Write each answer from your own search results. Names and addresses must match what the logs show.",
    account: "Q1: account with the most failed logons",
    zero: "Q2: department with the most successful logons",
    ip: "Q3: outside address denied most on port 3389",
    failures: "Q4: hour of today's busiest intranet traffic (two digits, for example 14)",
    controlLegend: "Q5: a draft query joined the VIP watchlist (Alice.Ng@example.test) to sign-in logs (alice.ng@example.test) and returned 0 rows. What is wrong and what is the fix?",
  },
  controls: [
    { id: "case", label: "The keys differ in case and a join silently returns nothing. Lower-case both sides, then check the row count on each side" },
    { id: "none", label: "An empty result proves no VIP signed in last week" },
    { id: "leftanti", label: "Change the join to leftanti to return the VIP sign-ins" },
    { id: "range", label: "Widen the time range to 90 days until rows appear" },
  ],
  tasks: [
    {
      id: "failed",
      title: "Q1: Count failed Windows logons (4625) by account, worst first",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) =>
        found(state, (search) => search.sources.includes("windows_security") && search.terms.some((term) => has(term, "event_id", "4625")) && search.statsBy === "user" && /\|\s*sort\s+-count/i.test(search.query)) && said(state.findings.account, TOP_USER),
    },
    {
      id: "department",
      title: "Q2: Add each user's department from the lookup table and count successful logons",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        found(state, (search) => search.terms.some((term) => has(term, "event_id", "4624")) && search.statsBy === "department" && /\|\s*lookup\s+hr_users\s+user\b/i.test(search.query)) && said(state.findings.zero, TOP_DEPARTMENT),
    },
    {
      id: "rdp",
      title: "Q3: Count firewall denies on port 3389 by source address",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) =>
        found(state, (search) => search.sources.includes("firewall") && search.terms.some((term) => has(term, "dst_port", "3389")) && search.statsBy === "src_ip") && said(state.findings.ip, TOP_DENIED_IP),
    },
    {
      id: "baseline",
      title: "Q4: Count intranet requests by hour for today and for last week",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        found(state, (search) => search.sources.includes("proxy") && search.statsBy === "hour" && search.terms.some((term) => has(term, "day", "today"))) &&
        found(state, (search) => search.sources.includes("proxy") && search.statsBy === "hour" && search.terms.some((term) => has(term, "day", "lastweek"))) &&
        said(state.findings.failures, SPIKE_HOUR),
    },
    {
      id: "empty",
      title: "Q5: Explain why the draft VIP query returned nothing",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.findings.control === "case",
    },
  ],
  initial: () => ({ ...initialState("answer-five-questions-from-the-logs", []), tab: "siem", viewed: ["siem"] }),
};
