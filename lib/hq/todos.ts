import { agentInfo, type AgentId } from "@/lib/hq/agents";
import { goesAheadAt } from "@/lib/hq/approvals";
import { healthVerdict, reportTodos, repoUrl, type AgentStatus, type HqData } from "@/lib/hq/data";

/** The owner can add ideas for the lesson writer by editing the backlog on GitHub. */
export const IDEAS_EDIT_URL = `${repoUrl}/edit/main/docs/agents/backlog.md`;

export type OwnerTodo = {
  /** Stable for one occurrence, so a resolved item stays hidden until the thing happens again. */
  key: string;
  text: string;
  /** Where to do it, if it is done on GitHub. */
  url?: string;
  /** Most urgent first. */
  urgency: "now" | "today" | "soon";
  from: string;
  /** What to do about it, in a sentence or two. */
  advice: string;
  /** A pull request that can be merged from the command center: its number and the reviewed commit. */
  merge?: { number: number; sha: string };
  /** An idea the owner approves or declines from the command center. */
  idea?: { path: string; needsYes: boolean; asked: boolean; goesAheadAt: number | null };
};

/** The latest site health verdict and the run log it came from. */
export function siteHealth(data: HqData) {
  const run = data.runs.filter((item) => item.agent === "site-health").at(-1);
  return run ? { verdict: healthVerdict(run.text), run } : null;
}

/**
 * Everything waiting on the owner. Grace keeps this to manual setup only they can do
 * (agent-reports/owner/todo.md); ideas the agents proposed come with Approve and No.
 * Merges, failed runs and fixes are the agents' work and never appear here.
 */
export function ownerTodos(data: HqData | null, _statuses: Record<AgentId, AgentStatus>, resolved?: ReadonlySet<string>): OwnerTodo[] {
  if (!data) return [];
  const todos: OwnerTodo[] = [];

  for (const line of data.ownerTodo ? reportTodos(data.ownerTodo.text) : []) {
    if (/^nothing needs you/i.test(line)) continue;
    const link = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1];
    // Grace writes "<the to-do> — Recommended: <what to do>".
    const [task, recommended] = line.split(/\s+[—–-]+\s*Recommended:\s*/i);
    todos.push({
      key: `todo:${task}`,
      text: task.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
      url: link ?? data.ownerTodo?.url,
      urgency: /urgent/i.test(line) ? "now" : "today",
      from: "Grace, your chief of staff",
      advice: recommended ? recommended.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") : "Open the item for the steps.",
    });
  }

  for (const idea of data.ideas.filter((item) => item.status === "proposed")) {
    const from = idea.from ? agentInfo(idea.from) : null;
    const body = idea.text.split(/\r?\n/).filter((line) => line.trim() && !/^#|^(from|for|lane|asked|decided|by|status|reason|pr):/i.test(line.trim())).join(" ");
    todos.push({
      key: `idea:${idea.path}`,
      text: `Idea: ${idea.title}`,
      url: idea.url,
      urgency: "soon",
      from: from ? `${from.first}, ${from.name.toLowerCase()}` : "An agent",
      advice: body.length > 400 ? `${body.slice(0, 400)}…` : body || "Open the idea for the details.",
      idea: { path: idea.path, needsYes: idea.approval.lane === "needs-yes", asked: idea.approval.asked !== null, goesAheadAt: goesAheadAt(idea.approval) },
    });
  }

  const order = { now: 0, today: 1, soon: 2 };
  return todos.filter((todo) => !resolved?.has(todo.key)).sort((a, b) => order[a.urgency] - order[b.urgency]);
}
