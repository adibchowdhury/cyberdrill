export const HQ_REPO = "adibchowdhury/cyberdrill";
export const HQ_REPORTS_BRANCH = "agent-reports";
/** The switch every agent reads before it does anything: `state: off` makes each scheduled run stop at once. */
export const AGENT_SWITCH_PATH = "agent-reports/schedules.md";
export const HQ_TIME_ZONE = "America/Chicago";

export type AgentId =
  | "manager"
  | "lesson-writer"
  | "sim-engineer"
  | "site-health"
  | "accounts-ux"
  | "legal-counsel"
  | "content-marketer"
  | "social-media"
  | "business-analyst"
  | "product-engineer"
  | "quality-tester";

/** The company's departments. Some have no agent yet; they are listed so the gaps stay visible. */
export type DepartmentId = "executive" | "research" | "curriculum" | "engineering" | "qa" | "it-security" | "legal" | "marketing" | "customer-success" | "finance";

export const DEPARTMENTS: { id: DepartmentId; name: string; does: string }[] = [
  { id: "executive", name: "Executive Management", does: "Business strategy, planning and approvals: you and your chief of staff." },
  { id: "research", name: "Research & Development", does: "Researches new technologies and training opportunities." },
  { id: "curriculum", name: "Curriculum Development", does: "Designs learning paths and creates lessons." },
  { id: "engineering", name: "Engineering", does: "Develops website features, simulations and projects." },
  { id: "qa", name: "Quality Assurance", does: "Tests functionality and verifies technical accuracy." },
  { id: "it-security", name: "IT & Security", does: "Infrastructure, security and system maintenance." },
  { id: "legal", name: "Legal", does: "Terms, privacy, compliance and anything with legal risk." },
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
  /** Hour of its first run each day, in HQ_TIME_ZONE. */
  hour: number;
  /** Minutes past the hour it starts (the cloud schedules are staggered). 0 when left out. */
  minute?: number;
  /** Hours between runs. Once a day when left out. */
  every?: number;
  /** Days of the week it runs (0 = Sunday). Every day when left out. */
  days?: number[];
  /** First scheduled run; earlier missing runs are not failures. */
  since: number;
  /** When it retired: it no longer runs, and HQ shows it as retired. */
  retired?: number;
  /** Why its schedule is switched off for now. HQ shows it as paused. */
  paused?: string;
};

/** The team of eleven started (25 December 2026, late evening in Chicago). Earlier runs belong to the old team. */
const COMPANY_TEAM = Date.UTC(2026, 11, 26, 7, 0, 0);

/** Everyone runs once an hour, a few minutes apart (the cloud schedules; see "Who is on the team" in the conventions). */
export const AGENTS: AgentInfo[] = [
  { id: "manager", first: "Grace", name: "Chief of Staff", department: "executive", role: "Assigns the work, checks it was done, merges what passed, runs the 48-hour clock on ideas, and writes your daily report each morning.", color: "#fbbf24", hour: 0, minute: 55, every: 1, since: COMPANY_TEAM },
  { id: "lesson-writer", first: "Maya", name: "Head of Curriculum", lane: "Lesson writer", department: "curriculum", role: "Keeps every lesson in all five paths accurate and clear, with its diagrams.", color: "#60a5fa", hour: 0, minute: 0, every: 1, since: COMPANY_TEAM },
  { id: "sim-engineer", first: "Kenji", name: "Head of Projects", lane: "Simulator", department: "engineering", role: "Brings the projects in all five paths up to your standard, free modules first, one at a time.", color: "#22d3ee", hour: 0, minute: 5, every: 1, since: COMPANY_TEAM },
  { id: "product-engineer", first: "Marcus", name: "Product Engineer", lane: "Web engineer", department: "engineering", role: "Builds and fixes the site's own features: sign-up, onboarding, the dashboard, emails and checkout. Changes to the look wait for your yes.", color: "#38bdf8", hour: 0, minute: 10, every: 1, since: COMPANY_TEAM },
  { id: "accounts-ux", first: "Jordan", name: "Customer Success", lane: "Accounts and UX", department: "customer-success", role: "Looks after learners once they arrive: accounts, saved progress, onboarding and help, and the database behind them.", color: "#f472b6", hour: 0, minute: 15, every: 1, since: COMPANY_TEAM },
  { id: "content-marketer", first: "Owen", name: "Content Marketer", department: "marketing", role: "Writes one full article a day for the blog, keeps a week in reserve, and studies what good blogs do well.", color: "#a78bfa", hour: 0, minute: 20, every: 1, since: COMPANY_TEAM },
  { id: "social-media", first: "Tessa", name: "Social Media Manager", department: "marketing", role: "Prepares posts, short video scripts and community answers. Nothing is posted until you have set up the accounts and said yes.", color: "#fb7185", hour: 0, minute: 25, every: 1, since: COMPANY_TEAM },
  { id: "business-analyst", first: "Felix", name: "Business Analyst", department: "finance", role: "Finds where people are lost between finding the site and coming back, and what to fix or try next.", color: "#14b8a6", hour: 0, minute: 30, every: 1, since: COMPANY_TEAM },
  { id: "quality-tester", first: "Sam", name: "Quality Tester", department: "qa", role: "Uses the site like a learner every day, and checks articles, projects and site changes before they go live.", color: "#f97316", hour: 0, minute: 35, every: 1, since: COMPANY_TEAM },
  { id: "site-health", first: "Zara", name: "Site and Security Engineer", lane: "Site health", department: "it-security", role: "Keeps the site up, fast and secure, and reviews risky code and database changes before they merge.", color: "#10b981", hour: 0, minute: 40, every: 1, since: COMPANY_TEAM },
  { id: "legal-counsel", first: "Nadia", name: "Legal", lane: "Legal counsel", department: "legal", role: "Keeps the Terms, privacy, pricing and marketing lawful, when there is something to review. Not a licensed attorney.", color: "#94a3b8", hour: 0, minute: 45, every: 1, since: COMPANY_TEAM },
];

export const REVIEWERS: AgentId[] = ["quality-tester"];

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
