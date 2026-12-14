export const HQ_REPO = "adibchowdhury/cyberdrill";
export const HQ_REPORTS_BRANCH = "agent-reports";
export const HQ_TIME_ZONE = "America/Chicago";

export type AgentId =
  | "lesson-writer"
  | "technical-reviewer"
  | "security"
  | "qa-reviewer"
  | "manager"
  | "sim-engineer"
  | "visuals-builder"
  | "maintainer"
  | "accessibility"
  | "seo"
  | "performance"
  | "e2e-tester"
  | "content-editor"
  | "site-health"
  | "visionary";

export type AgentInfo = {
  id: AgentId;
  name: string;
  role: string;
  color: string;
  /** Hour of the scheduled run, in HQ_TIME_ZONE. */
  hour: number;
  /** Days of the week it runs (0 = Sunday). Every day when left out. */
  days?: number[];
  /** First scheduled run; earlier missing runs are not failures. */
  since: number;
};

const ORIGINAL_TEAM = Date.UTC(2026, 11, 14, 0, 0, 0);
const EXPANDED_TEAM = Date.UTC(2026, 11, 14, 7, 30, 0);

export const AGENTS: AgentInfo[] = [
  { id: "lesson-writer", name: "Lesson writer", role: "Turns the first idea on the board (or the next planned module) into a lesson module each night.", color: "#60a5fa", hour: 2, since: ORIGINAL_TEAM },
  { id: "technical-reviewer", name: "Technical reviewer", role: "Fact-checks lesson, content and visuals pull requests.", color: "#c084fc", hour: 4, since: ORIGINAL_TEAM },
  { id: "security", name: "Security", role: "Reviews pull requests for security problems and fixes vulnerabilities.", color: "#f87171", hour: 5, since: ORIGINAL_TEAM },
  { id: "qa-reviewer", name: "QA reviewer", role: "Checks CI and reviews the code in every agent pull request.", color: "#4ade80", hour: 6, since: ORIGINAL_TEAM },
  { id: "manager", name: "Manager", role: "Checks the others ran and followed the process, and writes the daily report with your to-do list.", color: "#fbbf24", hour: 8, since: ORIGINAL_TEAM },
  { id: "sim-engineer", name: "Sim engineer", role: "Builds working Windows Server simulations for projects, with tests.", color: "#22d3ee", hour: 3, since: EXPANDED_TEAM },
  { id: "visuals-builder", name: "Visuals builder", role: "Builds interactive lesson diagrams and embeds them.", color: "#f472b6", hour: 3, days: [1, 3, 5], since: EXPANDED_TEAM },
  { id: "maintainer", name: "Maintainer", role: "Keeps dependencies current and the code tidy.", color: "#94a3b8", hour: 1, days: [1], since: EXPANDED_TEAM },
  { id: "accessibility", name: "Accessibility", role: "Audits and fixes accessibility problems page by page.", color: "#2563eb", hour: 2, since: EXPANDED_TEAM },
  { id: "seo", name: "SEO", role: "Improves search and sharing: metadata, sitemap, structured data, growth ideas.", color: "#a3e635", hour: 1, since: EXPANDED_TEAM },
  { id: "performance", name: "Performance", role: "Measures and improves page speed and bundle size.", color: "#fb923c", hour: 3, days: [2, 4, 6], since: EXPANDED_TEAM },
  { id: "e2e-tester", name: "End-to-end tester", role: "Writes and runs browser tests of the key user journeys.", color: "#818cf8", hour: 3, since: EXPANDED_TEAM },
  { id: "content-editor", name: "Content editor", role: "Edits published lessons for consistency, clarity and cross-links.", color: "#e879f9", hour: 3, days: [0], since: EXPANDED_TEAM },
  { id: "site-health", name: "Site health", role: "Checks builds, deploys, broken links and routes every morning.", color: "#10b981", hour: 7, since: EXPANDED_TEAM },
  { id: "visionary", name: "Visionary", role: "Writes a weekly memo of ways to grow the business, the content and the customer experience.", color: "#7c3aed", hour: 9, days: [1], since: EXPANDED_TEAM },
];

/** Agents whose pull requests change lesson content, and so also need the technical reviewer. */
export const CONTENT_AUTHORS: AgentId[] = ["lesson-writer", "content-editor", "visuals-builder"];

export const REVIEWERS: AgentId[] = ["technical-reviewer", "security", "qa-reviewer"];

export function agentInfo(id: AgentId) {
  return AGENTS.find((agent) => agent.id === id)!;
}

export function isAgentId(value: string): value is AgentId {
  return AGENTS.some((agent) => agent.id === value);
}
