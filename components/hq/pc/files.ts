import { AGENTS, DEPARTMENTS, HQ_REPO, agentInfo, type AgentId } from "@/lib/hq/agents";
import type { AgentRequest, HqData } from "@/lib/hq/data";

/** What a window on the founder's PC shows. */
export type PcApp =
  | { app: "explorer"; path: string[] }
  | { app: "document"; title: string; markdown?: string; source?: string; link?: string }
  | { app: "command-center" }
  | { app: "calendar" }
  | { app: "mail" }
  | { app: "tasks" }
  | { app: "performance" }
  | { app: "usage" }
  | { app: "org-chart" }
  | { app: "profile"; id: AgentId }
  | { app: "recycle" };

export type PcIcon = "folder" | "doc" | "command" | "calendar" | "mail" | "tasks" | "chart" | "budget" | "org" | "person" | "recycle" | "log";

export type PcItem =
  | { kind: "folder"; name: string; children: PcItem[]; icon?: PcIcon }
  | { kind: "file"; name: string; type: string; icon: PcIcon; open: PcApp; modified?: string };

const RAW = `https://raw.githubusercontent.com/${HQ_REPO}`;
const BLOB = `https://github.com/${HQ_REPO}/blob`;

/** A file in the repository, read from GitHub when it is opened. */
function repoDoc(name: string, title: string, path: string, branch = "main"): PcItem {
  return { kind: "file", name, type: "Markdown document", icon: "doc", open: { app: "document", title, source: `${RAW}/${branch}/${path}`, link: `${BLOB}/${branch}/${path}` } };
}

/** The raw text of a request file, from its GitHub page. */
export function requestSource(request: AgentRequest) {
  return request.url.replace("https://github.com/", "https://raw.githubusercontent.com/").replace("/blob/", "/");
}

export const OUTCOME_LABEL = { "did work": "Did work", "nothing to do": "Nothing to do", failed: "Failed", unknown: "Logged" } as const;

/** Everything on the founder's PC, built from the HQ's live data. */
export function buildDesktop(data: HqData | null): PcItem[] {
  const runs = data?.runs ?? [];
  const briefings: PcItem[] = [];
  if (data?.report) {
    briefings.push({
      kind: "file",
      name: `Daily report ${data.report.date}.md`,
      type: "Executive briefing",
      icon: "doc",
      modified: data.report.date,
      open: { app: "document", title: `Daily report, ${data.report.date}`, markdown: data.report.text, link: data.report.url },
    });
  }
  if (data?.vision) {
    briefings.push({
      kind: "file",
      name: `Research memo ${data.vision.date}.md`,
      type: "Research memo",
      icon: "doc",
      modified: data.vision.date,
      open: { app: "document", title: `Research memo, ${data.vision.date}`, markdown: data.vision.text, link: data.vision.url },
    });
  }
  briefings.push({
    kind: "folder",
    name: "Shift logs",
    children: AGENTS.map((agent) => ({
      kind: "folder" as const,
      name: `${agent.first}, ${agent.name}`,
      children: runs
        .filter((run) => run.agent === agent.id)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((run) => ({
          kind: "file" as const,
          name: `${run.date} ${OUTCOME_LABEL[run.outcome]}.md`,
          type: "Shift log",
          icon: "log" as const,
          modified: run.date,
          open: { app: "document" as const, title: `${agent.first}'s shift log, ${run.date}`, markdown: run.text, link: `${BLOB}/agent-reports/${run.path}` },
        })),
    })),
  });

  const directory: PcItem[] = [
    { kind: "file", name: "Org chart", type: "Application", icon: "org", open: { app: "org-chart" } },
    ...DEPARTMENTS.filter((department) => department.id !== "customer-success" && department.id !== "finance").map((department) => ({
      kind: "folder" as const,
      name: department.name,
      children: AGENTS.filter((agent) => agent.department === department.id).map((agent) => ({
        kind: "file" as const,
        name: `${agent.first}, ${agent.name}`,
        type: "Employee profile",
        icon: "person" as const,
        open: { app: "profile" as const, id: agent.id },
      })),
    })),
  ];

  const knowledge: PcItem[] = [
    repoDoc("Company rules.md", "Company rules (AGENTS.md)", "AGENTS.md"),
    repoDoc("How the agents work.md", "How the agents work (conventions)", "docs/agents/conventions.md"),
    repoDoc("Backlog.md", "Backlog", "docs/agents/backlog.md"),
    {
      kind: "folder",
      name: "Job descriptions",
      children: AGENTS.map((agent) => repoDoc(`${agent.first}, ${agent.name}.md`, `Job description: ${agent.first}, ${agent.name}`, `.claude/agents/${agent.id}.md`)),
    },
  ];

  return [
    { kind: "file", name: "Command Center", type: "Application", icon: "command", open: { app: "command-center" } },
    { kind: "folder", name: "Executive Briefings", children: briefings },
    { kind: "folder", name: "Employee Directory", children: directory },
    { kind: "file", name: "Company Calendar", type: "Application", icon: "calendar", open: { app: "calendar" } },
    { kind: "file", name: "Messages", type: "Application", icon: "mail", open: { app: "mail" } },
    { kind: "file", name: "Task Board", type: "Application", icon: "tasks", open: { app: "tasks" } },
    { kind: "file", name: "Performance", type: "Application", icon: "chart", open: { app: "performance" } },
    { kind: "file", name: "Budget and Usage", type: "Application", icon: "budget", open: { app: "usage" } },
    { kind: "folder", name: "Knowledge Base", children: knowledge },
  ];
}

/** The folder at a path of names, or null. */
export function folderAt(desktop: PcItem[], path: string[]): PcItem[] | null {
  let items = desktop;
  for (const name of path) {
    const next = items.find((item) => item.kind === "folder" && item.name === name);
    if (!next || next.kind !== "folder") return null;
    items = next.children;
  }
  return items;
}

/** Who an agent reports to: the manager reports to the founder, everyone else to the manager. */
export function reportsTo(id: AgentId) {
  return id === "manager" ? "You (Founder)" : `${agentInfo("manager").first}, ${agentInfo("manager").name}`;
}
