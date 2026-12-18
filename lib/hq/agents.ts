export const HQ_REPO = "adibchowdhury/cyberdrill";
export const HQ_REPORTS_BRANCH = "agent-reports";
export const HQ_TIME_ZONE = "America/Chicago";

export type AgentId =
  | "lesson-writer"
  | "technical-reviewer"
  | "security"
  | "appsec"
  | "qa-reviewer"
  | "manager"
  | "sim-engineer"
  | "site-health"
  | "web-engineer"
  | "network-writer"
  | "linux-writer"
  | "cyber-writer"
  | "cloud-writer"
  | "network-sim"
  | "linux-sim"
  | "cyber-sim"
  | "cloud-sim"
  | "accounts-ux"
  | "legal-counsel"
  | "cpa"
  | "secretary";

/** The company's departments. Some have no agent yet; they are listed so the gaps stay visible. */
export type DepartmentId = "executive" | "research" | "curriculum" | "engineering" | "qa" | "it-security" | "legal" | "marketing" | "customer-success" | "finance";

export const DEPARTMENTS: { id: DepartmentId; name: string; does: string }[] = [
  { id: "executive", name: "Executive Management", does: "Business strategy, planning and approvals: you and the manager." },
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

/** The team moved from one nightly shift to runs around the clock. */
const AROUND_THE_CLOCK = Date.UTC(2026, 11, 15, 8, 0, 0);
/** One curriculum developer per path. */
const PATH_WRITERS = Date.UTC(2026, 11, 15, 9, 30, 0);
/** Accounts and UX, legal counsel and the CPA joined. */
const BUSINESS_TEAM = Date.UTC(2026, 11, 17, 6, 0, 0);
/** One simulator engineer per path joined (Linux, Network, Cybersecurity, Cloud). */
const PATH_SIMS = Date.UTC(2026, 11, 17, 12, 0, 0);
/** A second application security engineer joined to split pull request reviews with Rosa. */
const SECOND_APPSEC = Date.UTC(2026, 11, 17, 21, 0, 0);
/** Paused by the owner on Dec 17, 2026 until every path's content is written. */
const REVIEWERS_PAUSED = "Paused until all content is written. Grace merges on green CI meanwhile.";
/** Paused by the owner on Dec 18, 2026: security reviews no longer gate merges. */
const APPSEC_PAUSED = "Paused: security reviews no longer hold up merges. Rosa checks merged pull requests instead.";
/** The secretary joined. */
const SECRETARY_STARTS = Date.UTC(2026, 11, 17, 6, 0, 0);

export const AGENTS: AgentInfo[] = [
  { id: "lesson-writer", first: "Maya", name: "Windows curriculum developer", lane: "Lesson writer", department: "curriculum", role: "Windows Administration expert: writes its lesson modules and animated diagrams, and edits them on Sundays. Up to three tasks a run, every hour.", color: "#60a5fa", hour: 0, minute: 0, every: 1, since: AROUND_THE_CLOCK },
  { id: "technical-reviewer", first: "Theo", name: "Technical reviewer", department: "qa", role: "Fact-checks lesson, content and diagram pull requests, every hour.", color: "#c084fc", hour: 0, minute: 40, every: 1, since: AROUND_THE_CLOCK, paused: REVIEWERS_PAUSED },
  { id: "security", first: "Rosa", name: "Application security", lane: "Security", department: "it-security", role: "Owns the security of the site's code: checks merged pull requests, reviews database migrations, and audits and fixes sign-in, sessions, access checks and injection, every hour.", color: "#f87171", hour: 0, minute: 45, every: 1, since: AROUND_THE_CLOCK },
  { id: "appsec", first: "Victor", name: "Application security (second)", lane: "Security", department: "it-security", role: "Reviewed the odd-numbered pull requests for security problems with Rosa, every hour, until security reviews stopped holding up merges.", color: "#fb923c", hour: 0, minute: 15, every: 1, since: SECOND_APPSEC, paused: APPSEC_PAUSED },
  { id: "qa-reviewer", first: "Sam", name: "QA reviewer", department: "qa", role: "Checks CI, code, accessibility and the rules in every agent pull request, every hour.", color: "#4ade80", hour: 0, minute: 50, every: 1, since: AROUND_THE_CLOCK, paused: REVIEWERS_PAUSED },
  { id: "manager", first: "Grace", name: "Manager", department: "executive", role: "Checks the others ran and followed the process, merges pull requests once CI passes, and keeps the day's report with your to-do list, every hour.", color: "#fbbf24", hour: 0, minute: 58, every: 1, since: AROUND_THE_CLOCK },
  { id: "sim-engineer", first: "Kenji", name: "Sim engineer", lane: "Simulator", department: "engineering", role: "Builds working Windows Server simulations for projects, with tests, every hour.", color: "#22d3ee", hour: 0, minute: 15, every: 1, since: AROUND_THE_CLOCK },
  { id: "site-health", first: "Zara", name: "Site security and health", lane: "Site health", department: "it-security", role: "Owns the site as a whole: builds, deploys, the live site's uptime, certificate and headers, links and routes, dependencies and security alerts, every hour.", color: "#10b981", hour: 0, minute: 55, every: 1, since: AROUND_THE_CLOCK },
  { id: "web-engineer", first: "Marcus", name: "Web engineer", lane: "Web engineer", department: "engineering", role: "Builds website features with their browser tests, and fixes accessibility problems and slow pages, every hour.", color: "#e879f9", hour: 0, minute: 30, every: 1, since: AROUND_THE_CLOCK },
  { id: "network-writer", first: "Diego", name: "Network curriculum developer", lane: "Network writer", department: "curriculum", role: "Network Engineering expert: writes its lesson modules and animated diagrams. Up to three tasks a run, every hour.", color: "#2dd4bf", hour: 0, minute: 5, every: 1, since: PATH_WRITERS, paused: "Paused: Network Engineering is fully written (62 of 62 modules)." },
  { id: "linux-writer", first: "Priya", name: "Linux curriculum developer", lane: "Linux writer", department: "curriculum", role: "Linux Administration expert: designs the path's curriculum, then writes its lessons and diagrams. Up to three tasks a run, every hour.", color: "#fb923c", hour: 0, minute: 10, every: 1, since: PATH_WRITERS },
  { id: "cyber-writer", first: "Omar", name: "Cybersecurity curriculum developer", lane: "Cyber writer", department: "curriculum", role: "Cybersecurity expert: designs the path's curriculum, then writes its lessons and diagrams. Up to three tasks a run, every hour.", color: "#a78bfa", hour: 0, minute: 20, every: 1, since: PATH_WRITERS },
  { id: "cloud-writer", first: "Lena", name: "Cloud curriculum developer", lane: "Cloud writer", department: "curriculum", role: "Cloud Administration expert: designs the path's curriculum, then writes its lessons and diagrams. Up to three tasks a run, every hour.", color: "#7dd3fc", hour: 0, minute: 25, every: 1, since: PATH_WRITERS },
  { id: "network-sim", first: "Ravi", name: "Network sim engineer", lane: "Network simulator", department: "engineering", role: "Builds the Network Engineering simulator and one working project per module from its lessons, with tests. Up to three tasks a run, every hour.", color: "#14b8a6", hour: 0, minute: 8, every: 1, since: PATH_SIMS },
  { id: "linux-sim", first: "Ines", name: "Linux sim engineer", lane: "Linux simulator", department: "engineering", role: "Builds the Linux Administration simulator and one working project per module from its lessons, with tests. Up to three tasks a run, every hour.", color: "#f97316", hour: 0, minute: 13, every: 1, since: PATH_SIMS },
  { id: "cyber-sim", first: "Sofia", name: "Cybersecurity sim engineer", lane: "Cyber simulator", department: "engineering", role: "Builds the Cybersecurity simulations, each fitted to its module's lessons, with tests. Up to three tasks a run, every hour.", color: "#8b5cf6", hour: 0, minute: 18, every: 1, since: PATH_SIMS },
  { id: "cloud-sim", first: "Malik", name: "Cloud sim engineer", lane: "Cloud simulator", department: "engineering", role: "Builds the Cloud Administration simulator (an Azure-style portal and cloud shell) and one working project per module from its lessons, with tests. Up to three tasks a run, every hour.", color: "#38bdf8", hour: 0, minute: 23, every: 1, since: PATH_SIMS },
  { id: "accounts-ux", first: "Jordan", name: "Accounts and UX engineer", lane: "Accounts and UX", department: "customer-success", role: "Owns sign-up, sign-in, the dashboard, saved progress and the Supabase database behind them, and makes the whole site easy for learners. Up to three tasks a run, every hour.", color: "#f472b6", hour: 0, minute: 35, every: 1, since: BUSINESS_TEAM },
  { id: "legal-counsel", first: "Nadia", name: "Legal counsel", lane: "Legal counsel", department: "legal", role: "Keeps the Terms, privacy policy, pricing and marketing lawful, and reviews pull requests that touch them, every hour. Not a licensed attorney.", color: "#94a3b8", hour: 0, minute: 37, every: 1, since: BUSINESS_TEAM },
  { id: "cpa", first: "Felix", name: "CPA", lane: "Finance", department: "finance", role: "Owns the money side: the Stripe setup, subscription health, costs, tax dates and records, and mails you what only you can do, every hour. Not a licensed CPA.", color: "#facc15", hour: 0, minute: 33, every: 1, since: BUSINESS_TEAM },
  { id: "secretary", first: "Hannah", name: "Secretary", department: "executive", role: "Your secretary, in your office: keeps your to-do list down to manual setup and ideas to approve, routes everything else to the agents, and checks and merges the risky pull requests, every hour.", color: "#fb7185", hour: 0, minute: 3, every: 1, since: SECRETARY_STARTS },
];

/** Agents whose pull requests change lesson content, and so also need the technical reviewer. */
export const CONTENT_AUTHORS: AgentId[] = ["lesson-writer", "network-writer", "linux-writer", "cyber-writer", "cloud-writer"];

export const REVIEWERS: AgentId[] = ["technical-reviewer", "security", "appsec", "qa-reviewer"];

/** Reviewers whose verdict a pull request needs right now (paused reviewers are left out). */
export function requiredReviewers(author: AgentId | null): AgentId[] {
  const all: AgentId[] = ["qa-reviewer"];
  if (author && CONTENT_AUTHORS.includes(author)) all.unshift("technical-reviewer");
  return all.filter((id) => !agentInfo(id).paused);
}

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
