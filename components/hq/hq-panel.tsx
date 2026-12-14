"use client";

import { ExternalLink, X } from "lucide-react";
import type { ReactNode } from "react";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { agentInfo, type AgentId } from "@/lib/hq/agents";
import { STATE_LABEL, formatClock, formatStamp, formatTime, isLive, reportsUrl, repoUrl, type AgentPr, type AgentStatus, type Backlog, type HqData, type LiveStatus, type RunLog } from "@/lib/hq/data";
import { HQ_REPORTS_BRANCH } from "@/lib/hq/agents";
import type { Selection } from "@/components/hq/office-scene";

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

function PrLine({ pr }: { pr: AgentPr }) {
  return (
    <li className="rounded-lg border border-line bg-surface p-3 text-sm">
      <a href={pr.url} target="_blank" rel="noreferrer" className={linkClass}>
        #{pr.number} {pr.title} <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {pr.reviews.map((review) => (
          <span
            key={review.agent}
            className={`rounded px-1.5 py-0.5 text-xs ${
              !review.current ? "bg-raised text-muted" : review.verdict === "PASS" ? "bg-success/15 text-success-text" : "bg-red-500/15 text-red-400"
            }`}
          >
            {agentInfo(review.agent).name}: {review.current ? review.verdict : "outdated"}
          </span>
        ))}
        {pr.missing.map((agent) => (
          <span key={agent} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">
            {agentInfo(agent).name}: not reviewed
          </span>
        ))}
      </div>
      {pr.ready ? <p className="mt-2 text-xs font-medium text-success-text">Ready for you to merge</p> : null}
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
function LiveNow({ live, now }: { live: LiveStatus; now: number }) {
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
  const reviewing = data.prs.filter((pr) => pr.reviews.some((review) => review.agent === id) || pr.missing.includes(id));
  return (
    <>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ background: info.color }} />
          <h2 className="text-lg font-semibold">{info.name}</h2>
        </div>
        <p className="text-sm text-muted">{info.role}</p>
      </div>
      {isLive(live, now) ? (
        <LiveNow live={live} now={now} />
      ) : (
        <Section title="Status">
          <p className="text-sm">
            <strong>{STATE_LABEL[status.state]}</strong>. Next shift {formatClock(status.nextRun)}.
          </p>
        </Section>
      )}
      <Section title="Recent shifts">
        <ShiftLog runs={shifts} />
      </Section>
      {authored.length ? (
        <Section title="Its open pull requests">
          <ul className="space-y-2">
            {authored.map((pr) => (
              <PrLine key={pr.number} pr={pr} />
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

function BacklogDetail({ backlog }: { backlog: Backlog }) {
  const sections = Object.entries(backlog);
  return (
    <>
      <h2 className="text-lg font-semibold">Backlog</h2>
      <p className="text-sm text-muted">Each sticky note on the board is one unfinished item. Reorder the backlog file on GitHub to change what the agents do next.</p>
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

export function HqPanel({
  selection,
  data,
  statuses,
  now,
  onClose,
}: {
  selection: Selection;
  data: HqData;
  statuses: Record<AgentId, AgentStatus>;
  now: number;
  onClose: () => void;
}) {
  let body: ReactNode = null;
  if (selection.kind === "agent") body = <AgentDetail id={selection.id} status={statuses[selection.id]} data={data} now={now} />;
  if (selection.kind === "backlog") body = <BacklogDetail backlog={data.backlog} />;
  if (selection.kind === "pr") {
    const pr = data.prs.find((item) => item.number === selection.number);
    body = pr ? (
      <>
        <h2 className="text-lg font-semibold">Pull request #{pr.number}</h2>
        <ul>
          <PrLine pr={pr} />
        </ul>
        {pr.reviews.map((review) => (
          <Section key={review.agent} title={`${agentInfo(review.agent).name} review`}>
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
      <p className="text-sm text-muted">No daily report yet. The manager writes one every morning at 8am.</p>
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
