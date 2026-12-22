import { initialState } from "./project";
import { runQuery } from "./query";
import { DRAFT_ALERTS, EXCLUDED_PARENT, FINISHED_ALERTS, PRECISION_PERCENT, REPLAY, SIGMA_ASSETS, SIGMA_EVENTS } from "./scenarios/sigma-replay";
import type { SocProject, SocScenario, SocState } from "./types";

/** The ids of the replayed events a search returns, run again against the replay, with its terms. */
function runs(state: SocState, scenario: SocScenario) {
  return state.searches.filter((search) => search.ok && search.statsBy === null).map((search) => {
    const result = runQuery(scenario, search.query);
    return { terms: search.terms, ids: result.ok && result.kind === "events" ? result.events.map((e) => e.id) : [] };
  });
}
const same = (a: number[], b: number[]) => a.length === b.length && b.every((id) => a.includes(id));
const number = (value: string | undefined) => (value ?? "").trim().replace(/%$/, "").trim();

const { notes, lab, deploy, backup, pwsh, attack } = REPLAY;
const hasAll = (ids: number[], wanted: number[]) => wanted.every((id) => ids.includes(id));
const hasNone = (ids: number[], unwanted: number[]) => unwanted.every((id) => !ids.includes(id));

export const convertASigmaRuleAndProveItFires: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "detection-engineering-as-code",
  slug: "convert-a-sigma-rule-and-prove-it-fires",
  ticket: {
    id: "REQ-4079",
    priority: "Normal",
    from: "Marcus Bell - Detection Engineering Lead",
    title: "Convert a Sigma Rule and Prove It Fires",
    request:
      "A colleague drafted a Sigma rule for suspicious encoded PowerShell: Image contains 'powershell', and CommandLine contains ' -enc ' or ' -EncodedCommand '. It alerted on an odd file in a user's Downloads folder and it never covers pwsh.exe or the slash style of switch. Rewrite its logic as SIEM searches using our field names, and prove each one against the replayed events before it goes into a pull request.",
    requirements: [
      "Match the program by the end of its path, so the look-alike in Downloads is not caught",
      "Cover PowerShell 7 and the slash style of switch, and do not match a script that only has 'enc' in its name",
      "Exclude the approved deployment tool by its parent program, without hiding the real attack",
      "Count the draft rule's alerts and the finished rule's alerts on the replay, and work out last month's precision",
      "Choose how the fixed rule reaches production",
    ],
  },
  scenario: { host: "SIEM replay", hostIp: "10.20.1.5", events: SIGMA_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: [], probes: [], assets: SIGMA_ASSETS },
  tabs: ["siem", "findings"],
  siem: { label: "Replay process events against your rule", placeholder: "source=windows_security event_id=4688 process=*\\powershell.exe command_line=*-enc*" },
  findingsForm: {
    intro: "Write each number from your own searches and the asset list. The draft's logic is process contains powershell and command_line contains enc.",
    failures: "Alerts the draft rule raises on the replay (run its logic as one search)",
    zero: "Alerts the finished rule raises on the replay (distinct events your three searches match)",
    ip: "Last month's precision of the draft rule, in percent",
    controlLegend: "How does the fixed rule reach production?",
  },
  controls: [
    { id: "pr", label: "A pull request with the rule, its replay test cases and a note on the known false positive; after review, the pipeline deploys it in alert-only mode and precision is measured next month" },
    { id: "console", label: "Paste the new query straight into the production SIEM and switch it to blocking" },
    { id: "prod", label: "Run the atomic test on the production file server in business hours to prove it" },
    { id: "off", label: "Switch the rule off, because a rule with 20 percent precision cannot be useful" },
  ],
  tasks: [
    {
      id: "endswith",
      title: "Match PowerShell by the end of its path: catch the lab test and the real attack, not Amy's Downloads file",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state, scenario) => runs(state, scenario).some((r) => hasAll(r.ids, [lab, attack]) && hasNone(r.ids, [notes, backup]) && r.terms.some((t) => t.field === "process" && t.op === "=" && t.value.toLowerCase().endsWith("powershell.exe"))),
    },
    {
      id: "pwsh",
      title: "Cover PowerShell 7 and the slash style (/enc) without matching the backup script",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state, scenario) => runs(state, scenario).some((r) => hasAll(r.ids, [pwsh]) && hasNone(r.ids, [notes, backup])),
    },
    {
      id: "exclude",
      title: "Exclude the approved deployment tool by its parent program, and still catch the attack",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => runs(state, scenario).some((r) => hasAll(r.ids, [attack, lab]) && hasNone(r.ids, [deploy, notes, backup]) && r.terms.some((t) => t.field === "parent" && t.op === "!=" && t.value.toLowerCase().includes(EXCLUDED_PARENT.toLowerCase()))),
    },
    {
      id: "draft",
      title: "Run the draft's logic and count its alerts",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => runs(state, scenario).some((r) => same(r.ids, SIGMA_EVENTS.map((e) => e.id))) && number(state.findings.failures) === String(DRAFT_ALERTS),
    },
    {
      id: "finished",
      title: "Count what the finished rule alerts on",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state, scenario) => {
        const all = runs(state, scenario);
        const ok = all.some((r) => hasAll(r.ids, [attack, lab]) && hasNone(r.ids, [deploy, notes, backup])) && all.some((r) => hasAll(r.ids, [pwsh]) && hasNone(r.ids, [notes, backup]));
        return ok && number(state.findings.zero) === String(FINISHED_ALERTS);
      },
    },
    { id: "precision", title: "Work out last month's precision", lesson: 5, lessonSlug: "lesson-5", check: (state) => number(state.findings.ip) === String(PRECISION_PERCENT) },
    { id: "ship", title: "Choose how the rule reaches production", lesson: 3, lessonSlug: "lesson-3", check: (state) => state.findings.control === "pr" },
  ],
  initial: () => initialState("convert-a-sigma-rule-and-prove-it-fires", []),
};
