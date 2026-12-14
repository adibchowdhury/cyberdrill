import { AGENTS, agentInfo, type AgentId } from "@/lib/hq/agents";
import { healthVerdict, reportTodos, repoUrl, type AgentStatus, type HqData } from "@/lib/hq/data";

/** The owner can add ideas for the lesson writer by editing the backlog on GitHub. */
export const IDEAS_EDIT_URL = `${repoUrl}/edit/main/docs/agents/backlog.md`;

export type OwnerTodo = {
  text: string;
  /** Where to do it, if it is done on GitHub. */
  url?: string;
  /** Most urgent first. */
  urgency: "now" | "today" | "soon";
  from: string;
};

/** The latest site health verdict and the run log it came from. */
export function siteHealth(data: HqData) {
  const run = data.runs.filter((item) => item.agent === "site-health").at(-1);
  return run ? { verdict: healthVerdict(run.text), run } : null;
}

/**
 * Everything waiting on the owner, gathered from the live data: pull requests to merge, failed or
 * missed shifts, site health, the manager's to-do list in the daily report, the visionary's memo
 * and an empty idea lane.
 */
export function ownerTodos(data: HqData | null, statuses: Record<AgentId, AgentStatus>): OwnerTodo[] {
  if (!data) return [];
  const todos: OwnerTodo[] = [];

  const health = siteHealth(data);
  if (health?.verdict === "red") {
    todos.push({ text: "Site health is red: read the site health log and fix what it found", url: `${repoUrl}/blob/agent-reports/${health.run.path}`, urgency: "now", from: "Site health" });
  }

  for (const pr of data.prs.filter((item) => item.ready)) {
    todos.push({ text: `Merge #${pr.number}: ${pr.title}`, url: pr.url, urgency: "now", from: "Review room" });
  }

  for (const agent of AGENTS) {
    const state = statuses[agent.id]?.state;
    if (state === "failed") todos.push({ text: `${agent.first} (${agent.name.toLowerCase()})'s last shift failed: read its log`, urgency: "today", from: agent.name });
    if (state === "missed") todos.push({ text: `${agent.first} (${agent.name.toLowerCase()}) missed a shift: check its scheduled task`, url: "https://claude.ai/code/routines", urgency: "today", from: agent.name });
  }

  if (health?.verdict === "amber") {
    todos.push({ text: "Site health is amber: skim the site health log", url: `${repoUrl}/blob/agent-reports/${health.run.path}`, urgency: "today", from: "Site health" });
  }

  // The manager's list, minus pull requests to merge (already above, from live data).
  const merging = new Set(data.prs.map((pr) => `#${pr.number}`));
  for (const line of data.report ? reportTodos(data.report.text) : []) {
    if ([...merging].some((number) => line.includes(number)) && /merge/i.test(line)) continue;
    const link = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1];
    todos.push({ text: line.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"), url: link, urgency: "today", from: "Manager" });
  }

  if (data.vision) {
    todos.push({ text: `Read the vision memo of ${data.vision.date} and pick what to act on`, url: data.vision.url, urgency: "soon", from: agentInfo("visionary").name });
  }

  const ideas = (data.backlog.Ideas ?? []).filter((item) => !item.done);
  if (ideas.length === 0) {
    todos.push({ text: "The Ideas lane is empty: add ideas for the lesson writer", url: IDEAS_EDIT_URL, urgency: "soon", from: "Backlog board" });
  }

  const order = { now: 0, today: 1, soon: 2 };
  return todos.sort((a, b) => order[a.urgency] - order[b.urgency]);
}
