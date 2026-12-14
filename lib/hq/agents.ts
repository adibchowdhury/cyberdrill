export const HQ_REPO = "adibchowdhury/cyberdrill";
export const HQ_REPORTS_BRANCH = "agent-reports";
export const HQ_TIME_ZONE = "America/Chicago";

export type AgentId = "lesson-writer" | "technical-reviewer" | "security" | "qa-reviewer" | "manager";

export type AgentInfo = {
  id: AgentId;
  name: string;
  role: string;
  color: string;
  /** Hour of the daily scheduled run, in HQ_TIME_ZONE. */
  hour: number;
  /** Where the agent stands on the warehouse floor. */
  station: [number, number];
};

export const AGENTS: AgentInfo[] = [
  {
    id: "lesson-writer",
    name: "Lesson writer",
    role: "Writes one lesson module per night and opens a pull request.",
    color: "#60a5fa",
    hour: 2,
    station: [-7, -2],
  },
  {
    id: "technical-reviewer",
    name: "Technical reviewer",
    role: "Fact-checks lesson pull requests.",
    color: "#c084fc",
    hour: 4,
    station: [-1.5, 2.5],
  },
  {
    id: "security",
    name: "Security",
    role: "Reviews pull requests for security problems and fixes vulnerabilities.",
    color: "#f87171",
    hour: 5,
    station: [9, -6],
  },
  {
    id: "qa-reviewer",
    name: "QA reviewer",
    role: "Checks CI and reviews the code in every agent pull request.",
    color: "#4ade80",
    hour: 6,
    station: [3.5, 2.5],
  },
  {
    id: "manager",
    name: "Manager",
    role: "Checks the others ran and followed the process, and writes the daily report.",
    color: "#fbbf24",
    hour: 8,
    station: [0, -7],
  },
];

export const REVIEWERS: AgentId[] = ["technical-reviewer", "security", "qa-reviewer"];

export function agentInfo(id: AgentId) {
  return AGENTS.find((agent) => agent.id === id)!;
}

export function isAgentId(value: string): value is AgentId {
  return AGENTS.some((agent) => agent.id === value);
}
