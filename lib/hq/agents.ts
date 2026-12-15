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
  | "visionary"
  | "web-engineer";

/** The company's departments. Some have no agent yet; they are listed so the gaps stay visible. */
export type DepartmentId = "executive" | "research" | "curriculum" | "engineering" | "qa" | "it-security" | "marketing" | "customer-success" | "finance";

export const DEPARTMENTS: { id: DepartmentId; name: string; does: string }[] = [
  { id: "executive", name: "Executive Management", does: "Business strategy, planning and approvals: you and the manager." },
  { id: "research", name: "Research & Development", does: "Researches new technologies and training opportunities." },
  { id: "curriculum", name: "Curriculum Development", does: "Designs learning paths and creates lessons." },
  { id: "engineering", name: "Engineering", does: "Develops website features, simulations and projects." },
  { id: "qa", name: "Quality Assurance", does: "Tests functionality and verifies technical accuracy." },
  { id: "it-security", name: "IT & Security", does: "Infrastructure, security and system maintenance." },
  { id: "marketing", name: "Marketing", does: "SEO, advertising and customer acquisition." },
  { id: "customer-success", name: "Customer Success", does: "User feedback and customer support." },
  { id: "finance", name: "Finance", does: "Revenue, expenses and operating costs." },
];

export function departmentOf(id: AgentId) {
  const department = agentInfo(id).department;
  return DEPARTMENTS.find((entry) => entry.id === department)!;
}

export type AgentInfo = {
  id: AgentId;
  /** The agent's first name, shown with its role. */
  first: string;
  name: string;
  /** Its section in docs/agents/backlog.md, if it works from one. */
  lane?: string;
  department: DepartmentId;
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
const DEPARTMENTS_TEAM = Date.UTC(2026, 11, 15, 0, 0, 0);

export const AGENTS: AgentInfo[] = [
  { id: "lesson-writer", first: "Maya", name: "Lesson writer", lane: "Lesson writer", department: "curriculum", role: "Turns the first idea on the board (or the next planned module) into a lesson module each night.", color: "#60a5fa", hour: 0, since: ORIGINAL_TEAM },
  { id: "technical-reviewer", first: "Theo", name: "Technical reviewer", department: "qa", role: "Fact-checks lesson, content and visuals pull requests.", color: "#c084fc", hour: 5, since: ORIGINAL_TEAM },
  { id: "security", first: "Rosa", name: "Security", lane: "Security", department: "it-security", role: "Reviews pull requests for security problems and fixes vulnerabilities.", color: "#f87171", hour: 6, since: ORIGINAL_TEAM },
  { id: "qa-reviewer", first: "Sam", name: "QA reviewer", department: "qa", role: "Checks CI and reviews the code in every agent pull request.", color: "#4ade80", hour: 7, since: ORIGINAL_TEAM },
  { id: "manager", first: "Grace", name: "Manager", department: "executive", role: "Checks the others ran and followed the process, and writes the daily report with your to-do list.", color: "#fbbf24", hour: 9, since: ORIGINAL_TEAM },
  { id: "sim-engineer", first: "Kenji", name: "Sim engineer", lane: "Simulator", department: "engineering", role: "Builds working Windows Server simulations for projects, with tests.", color: "#22d3ee", hour: 1, since: EXPANDED_TEAM },
  { id: "visuals-builder", first: "Lena", name: "Visuals builder", lane: "Visuals", department: "curriculum", role: "Builds interactive lesson diagrams and embeds them.", color: "#f472b6", hour: 2, days: [1, 3, 5], since: EXPANDED_TEAM },
  { id: "maintainer", first: "Omar", name: "Maintainer", lane: "Maintenance", department: "it-security", role: "Keeps dependencies current and the code tidy.", color: "#94a3b8", hour: 3, days: [1], since: EXPANDED_TEAM },
  { id: "accessibility", first: "Priya", name: "Accessibility", lane: "Accessibility", department: "qa", role: "Audits and fixes accessibility problems page by page.", color: "#2563eb", hour: 10, since: EXPANDED_TEAM },
  { id: "seo", first: "Diego", name: "SEO", lane: "SEO", department: "marketing", role: "Improves search and sharing: metadata, sitemap, structured data, growth ideas.", color: "#a3e635", hour: 12, since: EXPANDED_TEAM },
  { id: "performance", first: "Jonas", name: "Performance", lane: "Performance", department: "engineering", role: "Measures and improves page speed and bundle size.", color: "#fb923c", hour: 2, days: [2, 4, 6], since: EXPANDED_TEAM },
  { id: "e2e-tester", first: "Ava", name: "End-to-end tester", lane: "Testing", department: "qa", role: "Writes and runs browser tests of the key user journeys.", color: "#818cf8", hour: 11, since: EXPANDED_TEAM },
  { id: "content-editor", first: "Noah", name: "Content editor", lane: "Content editing", department: "curriculum", role: "Edits published lessons for consistency, clarity and cross-links.", color: "#e879f9", hour: 2, days: [0], since: EXPANDED_TEAM },
  { id: "site-health", first: "Zara", name: "Site health", lane: "Site health", department: "it-security", role: "Checks builds, deploys, broken links and routes every morning.", color: "#10b981", hour: 8, since: EXPANDED_TEAM },
  { id: "visionary", first: "Elias", name: "Research lead", department: "research", role: "Researches new technologies and training opportunities, and writes a weekly research memo.", color: "#7c3aed", hour: 13, days: [1], since: EXPANDED_TEAM },
  { id: "web-engineer", first: "Marcus", name: "Web engineer", lane: "Web engineer", department: "engineering", role: "Builds website features from the backlog, one pull request each.", color: "#e879f9", hour: 4, since: DEPARTMENTS_TEAM },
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

/** "Maya, Lesson writer". */
export function agentLabel(id: AgentId) {
  const info = agentInfo(id);
  return `${info.first}, ${info.name}`;
}
