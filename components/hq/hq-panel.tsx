"use client";

import { Check, ChevronDown, ExternalLink, GitMerge, Plus, X } from "lucide-react";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { decideIdea, mergePullRequest, readNumbers, type MergeResult } from "@/app/hq/actions";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { AGENTS, DEPARTMENTS, REVIEWERS, agentInfo, agentLabel, departmentOf, type AgentId } from "@/lib/hq/agents";
import { STATE_LABEL, formatShift, formatStamp, formatTime, isLive, lastScheduled, reportsUrl, repoUrl, type AgentPr, type AgentRequest, type AgentStatus, type Backlog, type HqData, type LiveStatus, type RunLog } from "@/lib/hq/data";
import { HQ_REPORTS_BRANCH, HQ_TIME_ZONE } from "@/lib/hq/agents";
import type { Selection } from "@/components/hq/office-scene";
import type { BusinessNumbers } from "@/lib/hq/numbers";
import { IDEAS_EDIT_URL, ownerTodos, siteHealth, type OwnerTodo } from "@/lib/hq/todos";
import { useResolvedTodos } from "@/lib/hq/resolved";

const linkClass = "inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Drops the file's title line and turns section headings into the sub-headings the lesson renderer draws. */
function stripHeading(text: string) {
  return text
    .replace(/^#\s+.*\r?\n/, "")
    .replace(/^##\s+/gm, "### ")
    .trim();
}

/** How far a pull request is through its reviews: passed reviews out of those it needs. */
function ReviewProgress({ pr }: { pr: AgentPr }) {
  const passed = pr.reviews.filter((review) => review.current && review.verdict === "PASS").length;
  const needed = pr.reviews.length + pr.missing.length;
  if (!needed) return null;
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-muted">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
        <div className={`h-full rounded-full ${pr.ready ? "bg-success" : "bg-accent"}`} style={{ width: `${(passed / needed) * 100}%` }} />
      </div>
      <span className="tabular-nums">
        {passed}/{needed} reviews passed
      </span>
    </div>
  );
}

/** Where the agent is and what it is doing in the office right now, by the same rules the scene uses. */
function whereNow(id: AgentId, status: AgentStatus, data: HqData, now: number) {
  const working = status.state === "working";
  if (working) {
    if (REVIEWERS.includes(id) && data.prs.length) return "Reviewing pull requests at the review station.";
    return "At its desk, working.";
  }
  if (status.state === "failed") return "At its desk. Its last shift failed.";
  const ready = data.prs.filter((pr) => pr.author === id && pr.ready);
  if (ready.length) {
    return `${ready.map((pr) => `#${pr.number}`).join(", ")} passed review; Grace merges ${ready.length === 1 ? "it" : "them"} soon.`;
  }
  if (status.state === "retired") return "Retired: it no longer runs. Its work moved to other agents.";
  if (status.state === "paused") return agentInfo(id).paused ?? "Paused: its schedule is off.";
  const hour = new Date(now).toLocaleString("en-US", { timeZone: HQ_TIME_ZONE, hour: "numeric", hourCycle: "h23" });
  const night = Number(hour) >= 22 || Number(hour) < 6;
  return night
    ? `Between runs and asleep in the office: dozing at its desk or napping on a sofa until its next run, ${formatShift(status.nextRun, now)}.`
    : `Between runs and taking it easy in the office: on a break, in the lounge or at its desk until its next run, ${formatShift(status.nextRun, now)}.`;
}

const REQUEST_LABEL: Record<AgentRequest["status"], string> = { open: "Waiting", taken: "In progress", done: "Done", declined: "Declined" };

/** Requests between agents: what, from whom to whom, and where it stands. */
function RequestList({ requests }: { requests: AgentRequest[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {requests.map((request) => (
        <li key={request.url} className="rounded-lg border border-line bg-surface p-2.5">
          <a href={request.url} target="_blank" rel="noreferrer" className={linkClass}>
            {request.title} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
          </a>
          <p className="mt-1 text-xs text-muted">
            {request.from ? agentInfo(request.from).first : "An agent"} → {agentInfo(request.to).first} ({agentInfo(request.to).name.toLowerCase()}) · {REQUEST_LABEL[request.status]}
            {request.pr ? ` · #${request.pr}` : ""} · filed {request.filed}
          </p>
        </li>
      ))}
    </ul>
  );
}

function PrLine({ pr }: { pr: AgentPr }) {
  return (
    <li className="rounded-lg border border-line bg-surface p-3 text-sm">
      <a href={pr.url} target="_blank" rel="noreferrer" className={linkClass}>
        #{pr.number} {pr.title} <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
      <ReviewProgress pr={pr} />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {pr.reviews.map((review) => (
          <span
            key={review.agent}
            className={`rounded px-1.5 py-0.5 text-xs ${
              !review.current ? "bg-raised text-muted" : review.verdict === "PASS" ? "bg-success/15 text-success-text" : "bg-red-500/15 text-red-400"
            }`}
          >
            {agentInfo(review.agent).first}: {review.current ? review.verdict : "outdated"}
          </span>
        ))}
        {pr.missing.map((agent) => (
          <span key={agent} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">
            {agentInfo(agent).first}: not reviewed
          </span>
        ))}
      </div>
      {pr.ready ? (
        <p className="mt-2 text-xs font-medium text-success-text">
          {pr.conflicting ? "Reviews passed; Grace rebases it onto main and merges it" : pr.ownerOnly ? "Reviews passed; Zara checks the risky files, then Grace merges it" : "Reviews passed; Grace merges it within the hour"}
        </p>
      ) : null}
    </li>
  );
}

const OUTCOME_STYLE: Record<RunLog["outcome"], string> = {
  "did work": "border-success/40 text-success-text",
  "nothing to do": "border-line text-muted",
  failed: "border-red-500/40 text-red-400",
  unknown: "border-line text-muted",
};

function minutesAgo(instant: number, now: number) {
  const minutes = Math.max(0, Math.round((now - instant) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min ago`;
}

/** What the agent is doing right now, from the status file it keeps current while it works. */
function LiveNow({ live, now, pick }: { live: LiveStatus; now: number; pick?: string }) {
  return (
    <Section title="Working on now">
      <div className="space-y-3 rounded-lg border border-accent/40 bg-surface p-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
          <span className="font-semibold">Live</span>
          <span className="text-xs text-muted">
            {live.started ? `since ${formatTime(live.started)}` : null}
            {live.updated ? ` · updated ${minutesAgo(live.updated, now)}` : null}
          </span>
        </div>
        {live.task ? <p className="font-medium">{live.task}</p> : null}
        {pick ? (
          <p className="text-xs">
            <span className="text-muted">First in its backlog: </span>
            {pick}
          </p>
        ) : null}
        {live.steps.length ? (
          <ol className="space-y-1.5 border-l border-line pl-3">
            {[...live.steps].reverse().map((step, index) => (
              <li key={`${step.at}${index}`} className={index === 0 ? "" : "text-muted"}>
                {step.at ? <span className="mr-2 font-mono text-xs text-muted tabular-nums">{formatTime(step.at)}</span> : null}
                {step.text}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </Section>
  );
}

/** The agent's recent shifts, newest first, from its run logs. */
function ShiftLog({ runs }: { runs: RunLog[] }) {
  if (!runs.length) return <p className="text-sm text-muted">No shifts logged yet.</p>;
  return (
    <ol className="space-y-3">
      {runs.map((run) => {
        const when = run.started
          ? `${formatStamp(run.started)}${run.finished ? ` – ${formatTime(run.finished)}` : ""}`
          : run.loggedAt
            ? `Logged ${formatStamp(run.loggedAt)}`
            : run.date;
        return (
          <li key={run.path} className="rounded-lg border border-line bg-surface p-3 text-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <a
                href={`${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${run.path}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium tabular-nums hover:underline"
              >
                {when}
              </a>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] ${OUTCOME_STYLE[run.outcome]}`}>{run.outcome}</span>
            </div>
            <LessonMarkdown markdown={stripHeading(run.text) || "No details logged."} />
          </li>
        );
      })}
    </ol>
  );
}

function AgentDetail({ id, status, data, now }: { id: AgentId; status: AgentStatus; data: HqData; now: number }) {
  const info = agentInfo(id);
  const live = data.live[id];
  const shifts = data.runs
    .filter((run) => run.agent === id)
    .sort((a, b) => (b.started ?? b.loggedAt ?? Date.parse(b.date)) - (a.started ?? a.loggedAt ?? Date.parse(a.date)))
    .slice(0, 7);
  const authored = data.prs.filter((pr) => pr.author === id);
  const done = data.merged.filter((pr) => pr.author === id).slice(0, 8);
  const reviewing = data.prs.filter((pr) => pr.reviews.some((review) => review.agent === id) || pr.missing.includes(id));
  return (
    <>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ background: info.color }} />
          <h2 className="text-lg font-semibold">
            {info.first} <span className="font-normal text-muted">· {info.name}</span>
          </h2>
        </div>
        <p className="text-sm text-muted">{info.role}</p>
        <p className="text-xs text-muted">Department: {departmentOf(id).name}</p>
      </div>
      {isLive(live, now) ? (
        <LiveNow live={live} now={now} pick={nextUp(id, data)} />
      ) : status.state === "working" ? (
        <WorkingNoStatus id={id} data={data} now={now} />
      ) : (
        <Section title="Status">
          <p className="text-sm">
            <strong>{STATE_LABEL[status.state]}</strong>. Next run {formatShift(status.nextRun, now)}.
          </p>
        </Section>
      )}
      <Section title="Right now">
        <p className="text-sm">{whereNow(id, status, data, now)}</p>
      </Section>
      <Section title="Recent shifts">
        <ShiftLog runs={shifts} />
      </Section>
      {data.requests.some((request) => request.status !== "done" && request.status !== "declined" && (request.to === id || request.from === id)) ? (
        <Section title="Requests">
          <RequestList requests={data.requests.filter((request) => request.status !== "done" && request.status !== "declined" && (request.to === id || request.from === id))} />
        </Section>
      ) : null}
      {authored.length ? (
        <Section title="Its open pull requests">
          <ul className="space-y-2">
            {authored.map((pr) => (
              <PrLine key={pr.number} pr={pr} />
            ))}
          </ul>
        </Section>
      ) : null}
      {done.length ? (
        <Section title={`Merged work · ${done.length}`}>
          <ul className="space-y-1.5 text-sm">
            {done.map((pr) => (
              <li key={pr.number} className="flex gap-2">
                <span className="shrink-0 text-xs text-muted tabular-nums">{formatStamp(pr.mergedAt)}</span>
                <a href={pr.url} target="_blank" rel="noreferrer" className={linkClass}>
                  #{pr.number} {pr.title}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {id !== "lesson-writer" && id !== "manager" && reviewing.length ? (
        <Section title="Pull requests it reviews">
          <ul className="space-y-2">
            {reviewing.map((pr) => (
              <PrLine key={pr.number} pr={pr} />
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}

/** What an agent picks up when its shift starts: the oldest open request to it, then its backlog (the lesson writer takes the first idea). */
function nextUp(id: AgentId, data: HqData) {
  const request = data.requests.find((item) => item.to === id && item.status === "open");
  if (request) return `${request.title} (a request from ${request.from ? agentInfo(request.from).first : "another agent"})`;
  const backlog = data.backlog;
  const open = (lane: string) => (backlog[lane] ?? []).find((item) => !item.done)?.text;
  if (id === "lesson-writer") return open("Ideas") ?? open("Lesson writer") ?? "An original module (the Ideas lane and planned modules are empty)";
  const lane = agentInfo(id).lane;
  return lane ? open(lane) : undefined;
}

/** On shift, but its live status has not been read (not posted yet, or GitHub could not be reached). */
function WorkingNoStatus({ id, data, now }: { id: AgentId; data: HqData; now: number }) {
  const info = agentInfo(id);
  const started = lastScheduled(info.hour, now, info.days, info.every, info.minute);
  const pick = nextUp(id, data);
  return (
    <Section title="Working on now">
      <div className="space-y-2 rounded-lg border border-accent/40 bg-surface p-3 text-sm">
        <p>
          <strong>On shift</strong> since {formatTime(started)} ({minutesAgo(started, now)}).
        </p>
        {pick ? (
          <p>
            <span className="text-muted">Picked up from the backlog: </span>
            <span className="font-medium">{pick}</span>
          </p>
        ) : (
          <p className="text-muted">{info.role}</p>
        )}
        <p className="text-xs text-muted">Its step-by-step progress appears here once it posts its first status update.</p>
      </div>
    </Section>
  );
}

function AddIdea() {
  return (
    <a
      href={IDEAS_EDIT_URL}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
    >
      <Plus className="h-4 w-4" aria-hidden /> Add an idea
    </a>
  );
}

function BacklogDetail({ backlog }: { backlog: Backlog }) {
  const ideas = (backlog.Ideas ?? []).filter((item) => !item.done);
  const sections = Object.entries(backlog).filter(([name]) => name !== "Ideas");
  return (
    <>
      <h2 className="text-lg font-semibold">Backlog</h2>
      <p className="text-sm text-muted">Each sticky note is one unfinished item. Every night the lesson writer walks to the board and takes the first idea; with no ideas it takes the next planned module, and with none of those it writes an original one.</p>
      <Section title={`Ideas · ${ideas.length} waiting`}>
        {ideas.length ? (
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {ideas.map((item, index) => (
              <li key={item.text} className={index === 0 ? "font-medium" : ""}>
                {item.text}
                {index === 0 ? <span className="ml-2 text-xs font-normal text-muted">next</span> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No ideas yet.</p>
        )}
        <AddIdea />
        <p className="text-xs text-muted">
          Opens the backlog on GitHub. Add a line like <code>- [ ] Intro to Active Directory</code> under <strong>Ideas</strong> and commit it to main. Put the most important idea first.
        </p>
      </Section>
      {sections.length === 0 ? <p className="text-sm text-muted">The backlog could not be loaded.</p> : null}
      {sections.map(([name, items]) => (
        <Section key={name} title={`${name} · ${items.filter((item) => !item.done).length} left`}>
          <ol className="space-y-1 text-sm">
            {items.map((item) => (
              <li key={item.text} className={item.done ? "text-muted line-through" : ""}>
                {item.text}
              </li>
            ))}
          </ol>
        </Section>
      ))}
    </>
  );
}

const STATE_DOT: Record<AgentStatus["state"], string> = {
  working: "bg-sky-400",
  done: "bg-success",
  idle: "bg-zinc-400",
  waiting: "bg-zinc-400",
  failed: "bg-red-500",
  missed: "bg-amber-500",
  paused: "bg-zinc-500",
  retired: "bg-zinc-600",
};

const URGENCY_STYLE = {
  now: "border-amber-500/50 bg-amber-500/10",
  today: "border-line bg-surface",
  soon: "border-line bg-surface",
};

/** The owner's office: everything going on, and everything waiting on the owner, in one place. */
/** Squash-merges a ready pull request into main, through the owner-only server action. */
function MergeButton({ number, sha, onMerged }: { number: number; sha: string; onMerged: () => void }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; signIn?: boolean } | null>(null);
  if (result?.ok) return <p className="mt-2 text-xs font-medium text-success-text">{result.text}</p>;
  const merge = () =>
    startTransition(async () => {
      const outcome: MergeResult = await mergePullRequest(number, sha).catch(() => ({ ok: false, error: "Could not reach the server. Try again." }));
      setConfirming(false);
      if (outcome.ok) {
        setResult({ ok: true, text: `Merged #${number} into main. Vercel deploys it in a few minutes.` });
        onMerged();
      } else setResult({ ok: false, text: outcome.error, signIn: outcome.signIn });
    });
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <button
              type="button"
              onClick={merge}
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-md bg-success px-2.5 py-1 text-xs font-semibold text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
            >
              <GitMerge className="h-3.5 w-3.5" aria-hidden />
              {pending ? "Merging…" : `Yes, merge #${number} into main`}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="rounded-md px-2 py-1 text-xs text-muted hover:underline">
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setConfirming(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-success/50 px-2.5 py-1 text-xs font-semibold text-success-text outline-none hover:bg-success/10 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <GitMerge className="h-3.5 w-3.5" aria-hidden />
            Merge
          </button>
        )}
      </div>
      {result && !result.ok ? (
        <p className="text-xs text-red-400">
          {result.text}{" "}
          {result.signIn ? (
            <a href="/login?next=/hq" className={linkClass}>
              Sign in
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** Approve or decline an agent's idea, through the owner-only server action. */
function IdeaDecision({ path, onDone }: { path: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  if (result?.ok) return <p className="mt-2 text-xs font-medium text-success-text">{result.text}</p>;
  const decide = (decision: "approved" | "declined") =>
    startTransition(async () => {
      const outcome: MergeResult = await decideIdea(path, decision).catch(() => ({ ok: false, error: "Could not reach the server. Try again." }));
      if (outcome.ok) {
        setResult({ ok: true, text: decision === "approved" ? "Approved. Grace assigns it on her next run." : "Stopped. It will not happen." });
        onDone();
      } else setResult({ ok: false, text: outcome.error });
    });
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => decide("approved")} disabled={pending} className="inline-flex items-center gap-1.5 rounded-md bg-success px-2.5 py-1 text-xs font-semibold text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">
          <Check className="h-3.5 w-3.5" aria-hidden />
          Approve
        </button>
        <button type="button" onClick={() => decide("declined")} disabled={pending} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-semibold outline-none hover:border-danger/60 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">
          <X className="h-3.5 w-3.5" aria-hidden />
          No
        </button>
        {pending ? <span className="text-xs text-muted">Saving…</span> : null}
      </div>
      {result && !result.ok ? <p className="text-xs text-danger">{result.text}</p> : null}
    </div>
  );
}

/** What happens to an idea if the owner says nothing. */
function ideaClock(idea: NonNullable<OwnerTodo["idea"]>) {
  if (idea.needsYes) return "Waits for your yes, however long it takes.";
  if (idea.goesAheadAt === null) return "Goes ahead 48 hours after it is in your daily report, unless you say no.";
  const when = new Date(idea.goesAheadAt).toLocaleString("en-US", { timeZone: HQ_TIME_ZONE, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `Goes ahead ${when} unless you say no.`;
}

/** The business in five numbers. Private: read from the server for the owner, never from the public repository. */
function YourNumbers() {
  const [numbers, setNumbers] = useState<BusinessNumbers | null | "loading">("loading");
  useEffect(() => {
    let live = true;
    void readNumbers()
      .catch(() => null)
      .then((value) => {
        if (live) setNumbers(value);
      });
    return () => {
      live = false;
    };
  }, []);
  if (numbers === "loading") return <p className="text-sm text-muted">Reading your numbers…</p>;
  if (!numbers) return <p className="text-sm text-muted">Your numbers could not be read just now.</p>;
  const rows: [string, string][] = [
    ["Monthly income", numbers.monthlyIncome.toLocaleString("en-US", { style: "currency", currency: "USD" })],
    ["Subscribers", numbers.subscribers.toLocaleString("en-US")],
    ["Accounts", numbers.accounts.toLocaleString("en-US")],
    ["New sign-ups, last 24 hours", numbers.signupsDay.toLocaleString("en-US")],
    ["New sign-ups, last 7 days", numbers.signupsWeek.toLocaleString("en-US")],
    ["Learners active, last 7 days", numbers.learnersWeek.toLocaleString("en-US")],
  ];
  return (
    <>
      <dl className="space-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">Includes your own accounts. Only you can see this. Visitors are in Vercel, under Analytics.</p>
    </>
  );
}

/** One thing for the owner: what it is, where to do it, and (folded away) what we recommend. */
function TodoItem({ todo, onMerged, onResolve }: { todo: OwnerTodo; onMerged: () => void; onResolve: () => void }) {
  return (
    <li className={`rounded-lg border p-3 text-sm ${URGENCY_STYLE[todo.urgency]}`}>
      <div className="flex items-start justify-between gap-3">
        <span>{todo.text}</span>
        <span className="flex shrink-0 items-center gap-2">
          {todo.url ? (
            <a href={todo.url} target="_blank" rel="noreferrer" className={`${linkClass} text-xs`}>
              Open <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          ) : null}
          {/* An idea is answered with Approve or No: hiding it would leave its clock running. */}
          {todo.idea ? null : (
            <button
              type="button"
              onClick={onResolve}
              title="Mark as resolved and hide it"
              className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs font-medium outline-none hover:border-success/60 hover:text-success-text focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Check className="h-3 w-3" aria-hidden />
              Resolved
            </button>
          )}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">
        {todo.urgency === "now" ? "Do now" : todo.urgency === "today" ? "Today" : "This week"} · from {todo.from}
      </p>
      {todo.idea ? <p className="mt-1 text-xs font-medium">{ideaClock(todo.idea)}</p> : null}
      {todo.merge ? <MergeButton number={todo.merge.number} sha={todo.merge.sha} onMerged={onMerged} /> : null}
      <details className="group mt-2">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden />
          Recommended action
        </summary>
        <p className="mt-1.5 text-xs leading-relaxed">{todo.advice}</p>
      </details>
      {todo.idea ? <IdeaDecision path={todo.idea.path} onDone={onMerged} /> : null}
    </li>
  );
}

export function CommandCenter({
  data,
  statuses,
  now,
  onSelect,
  onRefresh,
}: {
  data: HqData;
  statuses: Record<AgentId, AgentStatus>;
  now: number;
  onSelect: (selection: Selection) => void;
  onRefresh: () => void;
}) {
  const { resolved, resolve, restore } = useResolvedTodos();
  const todos = ownerTodos(data, statuses, resolved);
  // Resolved items that would still be on the list, so they can be brought back.
  const hidden = ownerTodos(data, statuses).filter((todo) => resolved.has(todo.key));
  const health = siteHealth(data);
  const working = AGENTS.filter((agent) => statuses[agent.id].state === "working");
  const upcoming = AGENTS.filter((agent) => Number.isFinite(statuses[agent.id].nextRun)).sort((a, b) => statuses[a.id].nextRun - statuses[b.id].nextRun);
  const nextUpAt = upcoming.length ? statuses[upcoming[0].id].nextRun : null;
  const nextUp = upcoming.filter((agent) => statuses[agent.id].nextRun === nextUpAt);
  const ready = data.prs.filter((pr) => pr.ready);
  const waiting = data.prs.filter((pr) => !pr.ready);
  return (
    <>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Command center</h2>
        <p className="text-sm text-muted">
          {working.length ? `${working.map((agent) => agent.first).join(", ")} ${working.length === 1 ? "is" : "are"} working now. ` : "Nobody is working right now. "}
          {nextUpAt !== null ? `Next up: ${nextUp.map((agent) => agent.first).join(", ")} at ${formatTime(nextUpAt)}. ` : null}
          {data.prs.length} open pull request{data.prs.length === 1 ? "" : "s"}, {ready.length} ready to merge.
        </p>
      </div>

      <Section title={`Your to-do · ${todos.length}`}>
        {todos.length ? (
          <ol className="space-y-2">
            {todos.map((todo) => (
              <TodoItem key={todo.key} todo={todo} onMerged={onRefresh} onResolve={() => resolve(todo.key)} />
            ))}
          </ol>
        ) : (
          <p className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm text-success-text">Nothing is waiting on you. The agents have it.</p>
        )}
        {hidden.length ? (
          <p className="text-xs text-muted">
            {hidden.length} marked resolved.{" "}
            <button type="button" onClick={() => restore(hidden.map((todo) => todo.key))} className="text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
              Bring {hidden.length === 1 ? "it" : "them"} back
            </button>
          </p>
        ) : null}
      </Section>

      <Section title="Your numbers">
        <YourNumbers />
      </Section>

      <Section title="The team, by department">
        <div className="space-y-3">
          {DEPARTMENTS.map((department) => {
            const members = AGENTS.filter((agent) => agent.department === department.id);
            return (
              <div key={department.id} className="space-y-0.5">
                <p className="px-2 text-xs font-medium" title={department.does}>
                  {department.name}
                </p>
                <ul className="space-y-0.5 text-sm">
                  {department.id === "executive" ? (
                    <li className="flex items-center gap-2 px-2 py-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">
                        You <span className="text-muted">· Founder</span>
                      </span>
                    </li>
                  ) : null}
                  {members.map((agent) => {
                    const status = statuses[agent.id];
                    return (
                      <li key={agent.id}>
                        <button
                          type="button"
                          onClick={() => onSelect({ kind: "agent", id: agent.id })}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <span className={`h-2 w-2 shrink-0 rounded-full ${STATE_DOT[status.state]}`} aria-hidden />
                          <span className="min-w-0 flex-1 truncate">
                            {agent.first} <span className="text-muted">· {agent.name}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end text-xs leading-tight text-muted">
                            <span>{status.state === "working" ? "Working now" : STATE_LABEL[status.state]}</span>
                            {Number.isFinite(status.nextRun) ? <span className="text-[11px]">Next run {formatShift(status.nextRun, now)}</span> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {members.length === 0 && department.id !== "executive" ? <li className="px-2 py-1 text-xs text-muted">No agent yet. {department.does}</li> : null}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-muted">Click an agent for what it is doing and its recent runs. Times are Chicago time.</p>
      </Section>

      <Section title={`Requests between agents · ${data.requests.filter((request) => request.status === "open" || request.status === "taken").length} open`}>
        {data.requests.some((request) => request.status === "open" || request.status === "taken") ? (
          <p className="text-xs text-muted">
            Work agents handed to each other. Nothing here needs you: &quot;Waiting&quot; is in that agent&apos;s queue for its next shift, &quot;In progress&quot; has a pull request open, and the manager closes each one when its pull request is merged.
          </p>
        ) : null}
        {data.requests.some((request) => request.status === "open" || request.status === "taken") ? (
          <RequestList requests={data.requests.filter((request) => request.status === "open" || request.status === "taken")} />
        ) : (
          <p className="text-sm text-muted">None open. When an agent finds a problem another agent can fix, it files a request here and that agent takes it on its next shift.</p>
        )}
      </Section>

      <Section title="Site health">
        <p className="text-sm">
          {health?.verdict ? (
            <>
              <strong className={health.verdict === "green" ? "text-success-text" : health.verdict === "amber" ? "text-amber-500" : "text-red-400"}>{health.verdict}</strong>{" "}
              <span className="text-muted">as of the {health.run.date} check</span>
            </>
          ) : (
            <span className="text-muted">No site health check yet. It runs every hour.</span>
          )}
        </p>
      </Section>

      <Section title="Pull requests">
        {data.prs.length ? (
          <ul className="space-y-2">
            {[...ready, ...waiting].map((pr) => (
              <PrLine key={pr.number} pr={pr} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No open agent pull requests.</p>
        )}
      </Section>


      <Section title="Ideas for the lesson writer">
        <p className="text-sm text-muted">
          {(data.backlog.Ideas ?? []).filter((item) => !item.done).length} waiting.{" "}
          <button type="button" onClick={() => onSelect({ kind: "backlog" })} className="text-accent hover:underline">
            See the board
          </button>
        </p>
        <AddIdea />
      </Section>

      <p className="text-xs text-muted">Updated {minutesAgo(Date.parse(data.fetchedAt), now)} from GitHub.</p>
    </>
  );
}

export function HqPanel({
  selection,
  data,
  statuses,
  now,
  onClose,
  onSelect,
  onRefresh,
}: {
  selection: Selection;
  data: HqData;
  statuses: Record<AgentId, AgentStatus>;
  now: number;
  onClose: () => void;
  onSelect: (selection: Selection) => void;
  /** Reloads the live data, after a merge. */
  onRefresh: () => void;
}) {
  let body: ReactNode = null;
  if (selection.kind === "agent") body = <AgentDetail id={selection.id} status={statuses[selection.id]} data={data} now={now} />;
  if (selection.kind === "backlog") body = <BacklogDetail backlog={data.backlog} />;
  if (selection.kind === "owner") body = <CommandCenter data={data} statuses={statuses} now={now} onSelect={onSelect} onRefresh={onRefresh} />;
  if (selection.kind === "pr") {
    const pr = data.prs.find((item) => item.number === selection.number);
    body = pr ? (
      <>
        <h2 className="text-lg font-semibold">Pull request #{pr.number}</h2>
        <ul>
          <PrLine pr={pr} />
        </ul>
        {pr.reviews.map((review) => (
          <Section key={review.agent} title={`${agentLabel(review.agent)} review`}>
            <div className="rounded-lg border border-line bg-surface p-3 text-sm">
              <LessonMarkdown markdown={stripHeading(review.text)} />
            </div>
          </Section>
        ))}
      </>
    ) : (
      <p className="text-sm text-muted">This pull request is no longer open.</p>
    );
  }
  if (selection.kind === "report") {
    body = data.report ? (
      <>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Daily report</h2>
          <a href={data.report.url} target="_blank" rel="noreferrer" className={`${linkClass} text-sm`}>
            {data.report.date} <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </div>
        <LessonMarkdown markdown={stripHeading(data.report.text)} />
        <a href={reportsUrl} target="_blank" rel="noreferrer" className={`${linkClass} text-sm`}>
          All reports and run logs <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </>
    ) : (
      <p className="text-sm text-muted">No daily report yet. Grace writes one each morning, by 8 AM.</p>
    );
  }

  return (
    <aside className="absolute top-3 right-3 bottom-3 z-10 flex w-[min(420px,calc(100%-1.5rem))] flex-col rounded-xl border border-line bg-background/95 shadow-xl backdrop-blur">
      <div className="flex justify-end p-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="grid h-9 w-9 place-items-center rounded-lg text-muted outline-none hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-5">{body}</div>
    </aside>
  );
}
