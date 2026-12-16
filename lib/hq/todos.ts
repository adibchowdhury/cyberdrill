import { AGENTS, agentInfo, type AgentId } from "@/lib/hq/agents";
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
};

/** The latest site health verdict and the run log it came from. */
export function siteHealth(data: HqData) {
  const run = data.runs.filter((item) => item.agent === "site-health").at(-1);
  return run ? { verdict: healthVerdict(run.text), run } : null;
}

/**
 * Everything waiting on the owner, gathered from the live data: pull requests to merge, failed or
 * missed shifts, a red site health check, the manager's to-do list in the daily report
 * and an empty idea lane.
 */
export function ownerTodos(data: HqData | null, statuses: Record<AgentId, AgentStatus>, resolved?: ReadonlySet<string>): OwnerTodo[] {
  if (!data) return [];
  const todos: OwnerTodo[] = [];

  const health = siteHealth(data);
  if (health?.verdict === "red") {
    todos.push({
      key: `health:${health.run.path}`,
      text: "Site health is red: read the site health log and fix what it found",
      url: `${repoUrl}/blob/agent-reports/${health.run.path}`,
      urgency: "now",
      from: "Site health",
      advice: "Something users can see is broken: a failed build or deploy, or a page that errors. Open the log, find the failing check, and fix it before merging anything else. If the fix is code, ask Claude Code to make it.",
    });
  }

  // Grace merges the rest within the hour, rebasing conflicting ones; only owner-only changes wait for the owner.
  for (const pr of data.prs.filter((item) => item.ready && item.ownerOnly && !item.conflicting)) {
    const reviewers = pr.reviews.map((review) => agentInfo(review.agent).first);
    const earlier = data.prs.filter((other) => other.number < pr.number && other.author && other.author === pr.author && !other.ready);
    todos.push({
      key: `merge:${pr.number}:${pr.headSha}`,
      text: `Merge #${pr.number}: ${pr.title}`,
      url: pr.url,
      urgency: "now",
      from: "Review room",
      advice:
        `Every review it needs passed on its latest commit (${reviewers.join(", ")}), but it changes files only you may merge (settings, sign-in, packages, agent rules), so Grace leaves it to you. It is squashed into one commit on main, and Vercel deploys main within a few minutes. ` +
        (earlier.length ? `It came after #${earlier.map((other) => other.number).join(", #")} from the same agent, which is still in review: check the pull request does not depend on it. ` : "") +
        "If its description lists anything the agent was unsure about, read that first.",
      merge: { number: pr.number, sha: pr.headSha },
    });
  }

  for (const agent of AGENTS) {
    const state = statuses[agent.id]?.state;
    if (state === "failed") {
      todos.push({
        key: `failed:${agent.id}:${statuses[agent.id].lastRun?.path ?? ""}`,
        text: `${agent.first} (${agent.name.toLowerCase()})'s last shift failed: read its log`,
        urgency: "today",
        from: agent.name,
        advice: "Click the agent in the office to read its log and see where it stopped. A one-off (a network error or a time-out) needs nothing: it runs again next shift. If it fails twice in a row, fix the cause or ask Claude Code to.",
      });
    }
    if (state === "missed") {
      todos.push({
        // The next shift is part of the key: if that one is missed too, it shows again.
        key: `missed:${agent.id}:${statuses[agent.id].nextRun}`,
        text: `${agent.first} (${agent.name.toLowerCase()}) missed a shift: check its scheduled task`,
        url: "https://claude.ai/code/routines",
        urgency: "today",
        from: agent.name,
        advice: "Open its scheduled task: check it is turned on, then look at its latest run for an error (often a usage limit). Press Run now to catch up, or leave it for its next shift.",
      });
    }
  }

  // Amber findings are left to the agents: whoever found them files a request to the agent who can fix them.

  // The manager's list, minus pull requests to merge (already above, from live data).
  const merging = new Set(data.prs.map((pr) => `#${pr.number}`));
  for (const line of data.report ? reportTodos(data.report.text) : []) {
    if ([...merging].some((number) => line.includes(number)) && /merge/i.test(line)) continue;
    const link = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1];
    // The manager writes "<the to-do> — Recommended: <what to do>".
    const [task, recommended] = line.split(/\s+[—–-]+\s*Recommended:\s*/i);
    todos.push({
      key: `report:${data.report?.date}:${task}`,
      text: task.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
      url: link,
      urgency: "today",
      from: "Manager",
      advice: recommended
        ? recommended.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        : "Raised in today's daily report: open the report for the details. If it needs a code change, add it to the right lane of the backlog and an agent will pick it up.",
    });
  }

  // Only when the lesson writer has nothing at all to do next: with planned modules left, an empty Ideas lane is fine.
  const open = (lane: string) => (data.backlog[lane] ?? []).filter((item) => !item.done).length;
  if (open("Ideas") === 0 && open("Lesson writer") === 0) {
    todos.push({
      key: `ideas:${data.fetchedAt.slice(0, 10)}`,
      text: "The lesson writer has run out of work: add ideas",
      url: IDEAS_EDIT_URL,
      urgency: "soon",
      from: "Backlog board",
      advice: "Both the Ideas lane and the planned modules are empty. Add two or three lesson ideas under Ideas in the backlog; the lesson writer takes the first one each night. With none, it invents an original module.",
    });
  }

  const order = { now: 0, today: 1, soon: 2 };
  return todos.filter((todo) => !resolved?.has(todo.key)).sort((a, b) => order[a.urgency] - order[b.urgency]);
}
