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
 * missed shifts, site health, the manager's to-do list in the daily report, the visionary's memo
 * and an empty idea lane.
 */
export function ownerTodos(data: HqData | null, statuses: Record<AgentId, AgentStatus>): OwnerTodo[] {
  if (!data) return [];
  const todos: OwnerTodo[] = [];

  const health = siteHealth(data);
  if (health?.verdict === "red") {
    todos.push({
      text: "Site health is red: read the site health log and fix what it found",
      url: `${repoUrl}/blob/agent-reports/${health.run.path}`,
      urgency: "now",
      from: "Site health",
      advice: "Something users can see is broken: a failed build or deploy, or a page that errors. Open the log, find the failing check, and fix it before merging anything else. If the fix is code, ask Claude Code to make it.",
    });
  }

  for (const pr of data.prs.filter((item) => item.ready)) {
    const reviewers = pr.reviews.map((review) => agentInfo(review.agent).first);
    const earlier = data.prs.filter((other) => other.number < pr.number && other.author && other.author === pr.author && !other.ready);
    todos.push({
      text: `Merge #${pr.number}: ${pr.title}`,
      url: pr.url,
      urgency: "now",
      from: "Review room",
      advice:
        `Every review it needs passed on its latest commit (${reviewers.join(", ")}). Merge it: it is squashed into one commit on main, and Vercel deploys main within a few minutes. ` +
        (earlier.length ? `It came after #${earlier.map((other) => other.number).join(", #")} from the same agent, which is still in review: check the pull request does not depend on it. ` : "") +
        "If its description lists anything the agent was unsure about, read that first.",
      merge: { number: pr.number, sha: pr.headSha },
    });
  }

  for (const agent of AGENTS) {
    const state = statuses[agent.id]?.state;
    if (state === "failed") {
      todos.push({
        text: `${agent.first} (${agent.name.toLowerCase()})'s last shift failed: read its log`,
        urgency: "today",
        from: agent.name,
        advice: "Click the agent in the office to read its log and see where it stopped. A one-off (a network error or a time-out) needs nothing: it runs again next shift. If it fails twice in a row, fix the cause or ask Claude Code to.",
      });
    }
    if (state === "missed") {
      todos.push({
        text: `${agent.first} (${agent.name.toLowerCase()}) missed a shift: check its scheduled task`,
        url: "https://claude.ai/code/routines",
        urgency: "today",
        from: agent.name,
        advice: "Open its scheduled task: check it is turned on, then look at its latest run for an error (often a usage limit). Press Run now to catch up, or leave it for its next shift.",
      });
    }
  }

  if (health?.verdict === "amber") {
    todos.push({
      text: "Site health is amber: skim the site health log",
      url: `${repoUrl}/blob/agent-reports/${health.run.path}`,
      urgency: "today",
      from: "Site health",
      advice: "Something minor is off, such as a slow page, a warning or a broken link. Skim the log: if nothing is broken for users, leave it to the agents, who pick these up from their backlog.",
    });
  }

  // The manager's list, minus pull requests to merge (already above, from live data).
  const merging = new Set(data.prs.map((pr) => `#${pr.number}`));
  for (const line of data.report ? reportTodos(data.report.text) : []) {
    if ([...merging].some((number) => line.includes(number)) && /merge/i.test(line)) continue;
    const link = /\((https:\/\/[^)\s]+)\)/.exec(line)?.[1];
    // The manager writes "<the to-do> — Recommended: <what to do>".
    const [task, recommended] = line.split(/\s+[—–-]+\s*Recommended:\s*/i);
    todos.push({
      text: task.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
      url: link,
      urgency: "today",
      from: "Manager",
      advice: recommended
        ? recommended.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        : "Raised in today's daily report: open the report for the details. If it needs a code change, add it to the right lane of the backlog and an agent will pick it up.",
    });
  }

  if (data.vision) {
    todos.push({
      text: `Read the vision memo of ${data.vision.date} and pick what to act on`,
      url: data.vision.url,
      urgency: "soon",
      from: agentInfo("visionary").name,
      advice: "Start with its one thing to do this week. If you agree, add it to the backlog so an agent picks it up; if not, ignore it. The research lead never changes the site itself.",
    });
  }

  const ideas = (data.backlog.Ideas ?? []).filter((item) => !item.done);
  if (ideas.length === 0) {
    todos.push({
      text: "The Ideas lane is empty: add ideas for the lesson writer",
      url: IDEAS_EDIT_URL,
      urgency: "soon",
      from: "Backlog board",
      advice: "Add two or three lesson ideas under Ideas in the backlog. The lesson writer takes the first one each night; with none, it writes the next planned module, which is fine too.",
    });
  }

  const order = { now: 0, today: 1, soon: 2 };
  return todos.sort((a, b) => order[a.urgency] - order[b.urgency]);
}
