"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { CommandCenter } from "@/components/hq/hq-panel";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { AGENTS, DEPARTMENTS, HQ_REPO, HQ_TIME_ZONE, REVIEWERS, agentInfo, departmentOf, type AgentId, type AgentInfo } from "@/lib/hq/agents";
import { STATE_LABEL, formatShift, formatStamp, isLive, runHours, type AgentRequest, type AgentStatus, type HqData } from "@/lib/hq/data";
import { OUTCOME_LABEL, reportsTo, requestSource, type PcApp } from "./files";

export type AppProps = {
  data: HqData | null;
  statuses: Record<AgentId, AgentStatus>;
  now: number;
  open: (app: PcApp) => void;
  onRefresh: () => void;
};

/**
 * The site's dark colours are compiled into its utility classes, so inside the PC's light windows
 * the ones the shared components use are restyled under `.pc-light`.
 */
export const LIGHT_CSS = `
.pc-light { color: #1a1a1a; }
.pc-light .text-foreground, .pc-light .hover\\:text-foreground:hover { color: #1a1a1a; }
.pc-light .text-muted { color: #5c5c5c; }
.pc-light .text-accent { color: #0f6cbd; }
.pc-light .text-success-text { color: #107c10; }
.pc-light .text-warning-text { color: #9a5b00; }
.pc-light .bg-surface { background-color: #f7f7f7; }
.pc-light .bg-background { background-color: #ffffff; }
.pc-light .bg-raised, .pc-light .hover\\:bg-raised:hover { background-color: #ececec; }
.pc-light .border-line { border-color: #e1e1e1; }
.pc-light .bg-accent { background-color: #0f6cbd; }
`;

const RAW_MAIN = `https://raw.githubusercontent.com/${HQ_REPO}/main`;
const link = "inline-flex items-center gap-1 text-[#0f6cbd] underline-offset-2 hover:underline";
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG_DAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

export function hourLabel(hour: number, minute = 0) {
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "AM" : "PM"}`;
}

export function scheduleText(agent: AgentInfo) {
  if (agent.retired !== undefined) return "Retired";
  const days = agent.days ? agent.days.map((day) => LONG_DAYS[day]).join(", ") : "Every day";
  if (agent.every === 1) return `${days}, every hour at :${String(agent.minute ?? 0).padStart(2, "0")}`;
  if (agent.every && agent.every < 24) return `${days}, every ${agent.every} hours from ${hourLabel(agent.hour % agent.every, agent.minute)}`;
  return `${days} at ${hourLabel(agent.hour, agent.minute)}`;
}

const STATE_TONE: Record<AgentStatus["state"], string> = {
  working: "bg-[#0f6cbd]",
  done: "bg-[#107c10]",
  idle: "bg-[#8a8a8a]",
  waiting: "bg-[#8a8a8a]",
  failed: "bg-[#c42b1c]",
  missed: "bg-[#d97706]",
  paused: "bg-[#a8a8a8]",
  retired: "bg-[#c8c8c8]",
};

function Dot({ state }: { state: AgentStatus["state"] }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${STATE_TONE[state]}`} aria-hidden />;
}

function Swatch({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} aria-hidden />;
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-[#d1d1d1] p-4 text-sm text-[#5c5c5c]">{children}</p>;
}

/* ---------- documents ---------- */

const remote = new Map<string, string>();

/** Text from GitHub, fetched once per visit. */
function useRemoteText(url: string | undefined) {
  const [state, setState] = useState<{ url?: string; text: string | null; error: boolean }>({ text: null, error: false });
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    const cached = remote.get(url);
    const load = cached !== undefined ? Promise.resolve(cached) : fetch(url, { cache: "no-store" }).then((response) => (response.ok ? response.text() : Promise.reject(new Error(String(response.status)))));
    load
      .then((text) => {
        remote.set(url, text);
        if (!cancelled) setState({ url, text, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ url, text: null, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);
  return state.url === url ? state : { text: null, error: false };
}

/**
 * Readies an agent's markdown file for display: drops front matter, HTML comments and the record header lines
 * (`to:`, `status:` and the like, shown elsewhere), and makes every heading a section heading.
 */
function tidy(text: string) {
  return text
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\r?\n/)
    .filter((line, index, lines) => !(/^(to|from|status|pr|source|started|finished|updated|task):\s/i.test(line) && lines.slice(0, index).every((before) => !before.trim() || /^#\s|^[a-z]+:\s/i.test(before))))
    // The lesson renderer only knows "###" headings.
    .map((line) => line.replace(/^#{1,6}\s+/, "### "))
    .join("\n");
}

/** Markdown on a white page, like a word processor. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="pc-light text-[15px] [&_div]:!text-[15px] [&_div]:!leading-relaxed">
      <LessonMarkdown markdown={tidy(text)} />
    </div>
  );
}

export function DocumentApp({ app }: { app: Extract<PcApp, { app: "document" }> }) {
  const fetched = useRemoteText(app.markdown === undefined ? app.source : undefined);
  const text = app.markdown ?? fetched.text;
  return (
    <div className="flex h-full flex-col bg-[#e9e9e9]">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-[#dcdcdc] bg-[#f9f9f9] px-3 text-xs text-[#3f3f46]">
        <span className="truncate font-medium">{app.title}</span>
        {app.link ? (
          <a href={app.link} target="_blank" rel="noreferrer" className={`${link} ml-auto shrink-0`}>
            Open on GitHub <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <article className="mx-auto max-w-[760px] bg-white px-10 py-8 shadow-[0_1px_4px_rgba(0,0,0,0.15)]">
          {text !== null ? <Markdown text={text} /> : fetched.error ? <Empty>This file could not be loaded from GitHub. Try again in a minute.</Empty> : <p className="text-sm text-[#5c5c5c]">Opening…</p>}
        </article>
      </div>
    </div>
  );
}

/* ---------- command center ---------- */

export function CommandCenterApp({ data, statuses, now, open, onRefresh }: AppProps) {
  if (!data) return <p className="p-6 text-sm">Connecting to GitHub…</p>;
  return (
    <div className="pc-light h-full space-y-5 overflow-y-auto bg-white px-6 py-5">
      <CommandCenter
        data={data}
        statuses={statuses}
        now={now}
        onRefresh={onRefresh}
        onSelect={(selection) => {
          if (selection.kind === "agent") open({ app: "profile", id: selection.id });
          else if (selection.kind === "backlog") open({ app: "document", title: "Backlog", source: `${RAW_MAIN}/docs/agents/backlog.md` });
          else if (selection.kind === "report" && data.report) open({ app: "document", title: `Daily report, ${data.report.date}`, markdown: data.report.text, link: data.report.url });
        }}
      />
    </div>
  );
}

/* ---------- employee directory ---------- */

/** What an agent may change, from its job description: its "May change" line, or what it says it never changes. */
function permissionsOf(text: string | null) {
  if (!text) return null;
  const line = text.split(/\r?\n/).find((entry) => /^(may change|only change)/i.test(entry.trim()));
  if (line) return line.trim();
  const never = /you never change[^.]*\.(\s+(you only|the only things you write)[^.]*\.)?/i.exec(text);
  return never ? never[0] : "Not spelled out in the job description; the company rules apply.";
}

export function ProfileApp({ app, data, statuses, now, open }: AppProps & { app: Extract<PcApp, { app: "profile" }> }) {
  const agent = agentInfo(app.id);
  const status = statuses[app.id];
  const job = useRemoteText(`${RAW_MAIN}/.claude/agents/${app.id}.md`);
  const permissions = permissionsOf(job.text);
  const live = data?.live[app.id];
  const prs = data?.prs.filter((pr) => pr.author === app.id) ?? [];
  const merged = data?.merged.filter((pr) => pr.author === app.id) ?? [];
  const toThem = data?.requests.filter((request) => request.to === app.id && (request.status === "open" || request.status === "taken")) ?? [];
  const runs = (data?.runs ?? []).filter((run) => run.agent === app.id).sort((a, b) => b.date.localeCompare(a.date));
  const rows: [string, ReactNode][] = [
    ["Role", agent.role],
    ["Department", departmentOf(app.id).name],
    ["Reports to", reportsTo(app.id)],
    ["Schedule", agent.retired !== undefined ? "Retired" : `${scheduleText(agent)}, Chicago time`],
    [
      "Right now",
      <span key="now" className="inline-flex items-center gap-1.5">
        <Dot state={status.state} />
        {status.state === "working" && isLive(live, now) ? `Working: ${live.task || live.steps.at(-1)?.text || "on shift"}` : STATE_LABEL[status.state]}
      </span>,
    ],
    ["Next run", formatShift(status.nextRun, now)],
    ["Permissions", permissions ?? (job.error ? "Could not load the job description." : "Loading…")],
  ];
  return (
    <div className="h-full overflow-y-auto bg-white p-6 text-sm text-[#1a1a1a]">
      <div className="flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full text-2xl font-semibold text-white" style={{ backgroundColor: agent.color }}>
          {agent.first[0]}
        </span>
        <div>
          <h2 className="text-xl font-semibold">{agent.first}</h2>
          <p className="text-[#5c5c5c]">{agent.name}</p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-[#5c5c5c]">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        className={`${link} mt-3`}
        onClick={() => open({ app: "document", title: `Job description: ${agent.first}, ${agent.name}`, source: `${RAW_MAIN}/.claude/agents/${app.id}.md` })}
      >
        Read the full job description
      </button>
      <h3 className="mt-6 font-semibold">Work</h3>
      <ul className="mt-2 space-y-1">
        <li>
          {prs.length} open pull request{prs.length === 1 ? "" : "s"}, {merged.length} merged recently
        </li>
        <li>
          {toThem.length} request{toThem.length === 1 ? "" : "s"} waiting for them
        </li>
      </ul>
      <h3 className="mt-6 font-semibold">Recent shifts</h3>
      {runs.length ? (
        <ul className="mt-2 space-y-1">
          {runs.map((run) => (
            <li key={run.path}>
              <button type="button" className={link} onClick={() => open({ app: "document", title: `${agent.first}'s shift log, ${run.date}`, markdown: run.text })}>
                {run.date}: {OUTCOME_LABEL[run.outcome]}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[#5c5c5c]">No shift logs yet.</p>
      )}
    </div>
  );
}

export function OrgChartApp({ statuses, open }: AppProps) {
  const manager = agentInfo("manager");
  const person = (agent: AgentInfo) => (
    <button
      key={agent.id}
      type="button"
      onClick={() => open({ app: "profile", id: agent.id })}
      className="flex w-full items-center gap-2 rounded-md border border-[#e1e1e1] bg-white px-2 py-1.5 text-left text-xs shadow-sm outline-none hover:border-[#0f6cbd] focus-visible:ring-2 focus-visible:ring-[#0f6cbd]"
    >
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ backgroundColor: agent.color }}>
        {agent.first[0]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{agent.first}</span>
        <span className="block truncate text-[#5c5c5c]">{agent.name}</span>
      </span>
      <Dot state={statuses[agent.id].state} />
    </button>
  );
  return (
    <div className="h-full overflow-auto bg-[#fafafa] p-6 text-[#1a1a1a]">
      <div className="mx-auto flex w-56 flex-col items-center gap-2">
        <div className="w-full rounded-md border-2 border-[#f59e0b] bg-white px-3 py-2 text-center text-sm">
          <p className="font-semibold">You</p>
          <p className="text-xs text-[#5c5c5c]">Founder</p>
        </div>
        <span className="h-4 w-px bg-[#b3b3b3]" aria-hidden />
        <div className="w-full">{person(manager)}</div>
        <span className="h-4 w-px bg-[#b3b3b3]" aria-hidden />
      </div>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
        {DEPARTMENTS.filter((department) => department.id !== "executive").map((department) => {
          const members = AGENTS.filter((agent) => agent.department === department.id);
          return (
            <section key={department.id} className="rounded-lg border border-[#e1e1e1] bg-[#f3f3f3] p-2">
              <h3 className="px-1 pb-1.5 text-xs font-semibold">{department.name}</h3>
              <div className="space-y-1.5">{members.length ? members.map(person) : <p className="px-1 text-xs text-[#5c5c5c]">No agent yet</p>}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- calendar ---------- */

/** The weekday (0 = Sunday) at an instant, in Chicago. */
function chicagoWeekday(instant: number) {
  return DAY_NAMES.indexOf(new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, weekday: "short" }).format(new Date(instant)));
}

export function CalendarApp({ statuses, now, open }: AppProps) {
  const today = chicagoWeekday(now);
  const order = [1, 2, 3, 4, 5, 6, 0];
  const active = AGENTS.filter((agent) => agent.retired === undefined);
  const hours = [...new Set(active.flatMap((agent) => runHours(agent.hour, agent.every)))].sort((a, b) => a - b);
  const shiftsAt = (day: number, hour: number) =>
    active.filter((agent) => runHours(agent.hour, agent.every).includes(hour) && (!agent.days || agent.days.includes(day)));
  const standup = agentInfo("manager").hour;
  return (
    <div className="flex h-full flex-col bg-white text-[#1a1a1a]">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#e1e1e1] px-4 py-2 text-xs text-[#5c5c5c]">
        <span className="text-sm font-semibold text-[#1a1a1a]">Run schedule</span>
        <span>Chicago time. Builders run every hour from :00 to :30, reviewers and site health from :40 to :55, the manager at :58; today is highlighted.</span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-[#f59e0b] bg-[#fef3c7]" aria-hidden /> Meeting
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full table-fixed border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-white">
            <tr>
              <th className="w-16 border-b border-[#e1e1e1] p-1.5" />
              {order.map((day) => (
                <th key={day} className={`border-b border-l border-[#e1e1e1] p-1.5 font-semibold ${day === today ? "bg-[#e5f1fb] text-[#0f6cbd]" : ""}`}>
                  {DAY_NAMES[day]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hours.map((hour) => (
              <tr key={hour}>
                <th className="border-b border-[#e1e1e1] p-1.5 text-right align-top font-normal whitespace-nowrap text-[#5c5c5c]">{hourLabel(hour)}</th>
                {order.map((day) => (
                  <td key={day} className={`border-b border-l border-[#e1e1e1] p-1 align-top ${day === today ? "bg-[#f5faff]" : ""}`}>
                    <div className="space-y-1">
                      {shiftsAt(day, hour).map((agent) => (
                        <button
                          key={agent.id}
                          type="button"
                          onClick={() => open({ app: "profile", id: agent.id })}
                          title={`${agent.first}, ${agent.name}`}
                          className="flex w-full items-center gap-1 truncate rounded border-l-[3px] bg-[#f3f3f3] px-1 py-0.5 text-left outline-none hover:bg-[#e8e8e8] focus-visible:ring-2 focus-visible:ring-[#0f6cbd]"
                          style={{ borderLeftColor: agent.color }}
                        >
                          {day === today ? <Dot state={statuses[agent.id].state} /> : null}
                          <span className="truncate">{agent.first}</span>
                        </button>
                      ))}
                      {hour === standup ? (
                        <p className="truncate rounded border border-[#f59e0b] bg-[#fef3c7] px-1 py-0.5" title="Morning stand-up: the manager with the agents who finished overnight">
                          Stand-up
                        </p>
                      ) : null}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- messages ---------- */

type Message = { key: string; from: string; to: string; subject: string; date: string; folder: "To you" | "Requests" | "Reviews"; body?: string; source?: string; link?: string; tag?: string };

const REQUEST_TAG: Record<AgentRequest["status"], string> = { open: "Waiting", taken: "In progress", done: "Done", declined: "Declined" };

function messagesFrom(data: HqData | null): Message[] {
  if (!data) return [];
  const name = (id: AgentId | null) => (id ? agentInfo(id).first : "Unknown");
  const messages: Message[] = [];
  if (data.report) {
    messages.push({ key: "report", from: "Grace", to: "You", subject: `Daily report, ${data.report.date}`, date: data.report.date, folder: "To you", body: data.report.text, link: data.report.url });
  }
  for (const mail of data.mail ?? []) {
    messages.push({
      key: mail.url,
      from: name(mail.from),
      to: "You",
      subject: mail.subject,
      date: mail.sent,
      folder: "To you",
      body: mail.text,
      link: mail.url,
      tag: mail.open ? `${mail.urgent ? "Urgent: action needed" : "Action needed"}${mail.due ? `, due ${mail.due}` : ""}` : "Done",
    });
  }
  for (const request of data.requests) {
    messages.push({
      key: request.url,
      from: name(request.from),
      to: name(request.to),
      subject: request.title,
      date: request.filed,
      folder: "Requests",
      source: requestSource(request),
      link: request.url,
      tag: REQUEST_TAG[request.status],
    });
  }
  for (const pr of data.prs) {
    for (const review of pr.reviews) {
      messages.push({
        key: `${pr.number}-${review.agent}`,
        from: name(review.agent),
        to: name(pr.author),
        subject: `Review of #${pr.number}: ${pr.title.replace(/^\[[a-z-]+\]\s*/, "")}`,
        date: pr.createdAt.slice(0, 10),
        folder: "Reviews",
        body: review.text,
        link: pr.url,
        tag: `${review.verdict === "PASS" ? "Pass" : review.verdict === "CHANGES NEEDED" ? "Changes needed" : "Review"}${review.current ? "" : " (older commit)"}`,
      });
    }
  }
  return messages.sort((a, b) => b.date.localeCompare(a.date));
}

export function MailApp({ data }: AppProps) {
  const all = messagesFrom(data);
  const [folder, setFolder] = useState<"All" | Message["folder"]>("All");
  const [selected, setSelected] = useState<string | null>(null);
  const shown = folder === "All" ? all : all.filter((message) => message.folder === folder);
  const current = all.find((message) => message.key === selected) ?? null;
  const fetched = useRemoteText(current && current.body === undefined ? current.source : undefined);
  const body = current?.body ?? fetched.text;
  return (
    <div className="flex h-full bg-white text-[#1a1a1a]">
      <nav className="w-36 shrink-0 space-y-0.5 border-r border-[#e1e1e1] bg-[#f7f7f7] p-2 text-sm" aria-label="Folders">
        {(["All", "To you", "Requests", "Reviews"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={folder === name}
            onClick={() => setFolder(name)}
            className={`flex w-full items-center justify-between rounded px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0f6cbd] ${folder === name ? "bg-[#e5f1fb] font-medium" : "hover:bg-black/5"}`}
          >
            {name}
            <span className="text-xs text-[#5c5c5c]">{name === "All" ? all.length : all.filter((message) => message.folder === name).length}</span>
          </button>
        ))}
      </nav>
      <ul className="w-72 shrink-0 overflow-y-auto border-r border-[#e1e1e1]">
        {shown.length === 0 ? <li className="p-4 text-sm text-[#5c5c5c]">No messages here.</li> : null}
        {shown.map((message) => (
          <li key={message.key}>
            <button
              type="button"
              onClick={() => setSelected(message.key)}
              className={`block w-full border-b border-[#efefef] px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0f6cbd] ${selected === message.key ? "bg-[#e5f1fb]" : "hover:bg-[#f5f5f5]"}`}
            >
              <span className="flex items-baseline justify-between gap-2 text-xs">
                <span className="truncate font-semibold">
                  {message.from} → {message.to}
                </span>
                <span className="shrink-0 text-[#5c5c5c]">{message.date}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm">{message.subject}</span>
              {message.tag ? <span className="mt-0.5 block text-xs text-[#5c5c5c]">{message.tag}</span> : null}
            </button>
          </li>
        ))}
      </ul>
      <div className="min-w-0 flex-1 overflow-y-auto p-5">
        {current ? (
          <>
            <h2 className="text-lg font-semibold">{current.subject}</h2>
            <p className="mt-1 text-xs text-[#5c5c5c]">
              From {current.from} to {current.to} · {current.date}
              {current.link ? (
                <>
                  {" · "}
                  <a href={current.link} target="_blank" rel="noreferrer" className={link}>
                    Open on GitHub <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </>
              ) : null}
            </p>
            <div className="mt-4">{body !== null ? <Markdown text={body} /> : <p className="text-sm text-[#5c5c5c]">{fetched.error ? "Could not load this message." : "Opening…"}</p>}</div>
          </>
        ) : (
          <p className="grid h-full place-items-center text-sm text-[#5c5c5c]">
            {all.length ? "Pick a message to read it." : "No messages yet. Requests between agents, reviews and the daily report appear here."}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- task board ---------- */

type Card = { key: string; title: string; who?: AgentId | null; note?: string; url?: string };

export function TasksApp({ data, statuses, now }: AppProps) {
  if (!data) return <p className="p-6 text-sm">Connecting to GitHub…</p>;
  const short = (title: string) => title.replace(/^\[[a-z-]+\]\s*/, "");
  const nextPlanned: Card[] = AGENTS.flatMap((agent) => {
    const item = agent.lane ? (data.backlog[agent.lane] ?? []).find((entry) => !entry.done) : undefined;
    return item ? [{ key: `plan-${agent.id}`, title: item.text, who: agent.id, note: "Next on the backlog" }] : [];
  });
  const columns: { title: string; hint: string; cards: Card[] }[] = [
    {
      title: "Assigned",
      hint: "Requests waiting for an agent, and the next backlog item in each lane",
      cards: [
        ...data.requests.filter((request) => request.status === "open").map((request) => ({ key: request.url, title: request.title, who: request.to, note: `Request from ${request.from ? agentInfo(request.from).first : "an agent"}`, url: request.url })),
        ...nextPlanned,
      ],
    },
    {
      title: "In progress",
      hint: "Agents on shift now, and requests they have taken",
      cards: [
        ...AGENTS.filter((agent) => statuses[agent.id].state === "working").map((agent) => {
          const live = data.live[agent.id];
          return { key: `live-${agent.id}`, title: isLive(live, now) ? live.task || live.steps.at(-1)?.text || "On shift" : "On shift", who: agent.id, note: "Working now" };
        }),
        ...data.requests.filter((request) => request.status === "taken").map((request) => ({ key: request.url, title: request.title, who: request.to, note: request.pr ? `Pull request #${request.pr}` : "Request taken", url: request.url })),
      ],
    },
    {
      title: "Under review",
      hint: "Open pull requests the reviewers have not all passed",
      cards: data.prs
        .filter((pr) => !pr.ready)
        .map((pr) => ({ key: `pr-${pr.number}`, title: `#${pr.number} ${short(pr.title)}`, who: pr.author, note: pr.missing.length ? `Waiting on ${pr.missing.map((id) => agentInfo(id).first).join(", ")}` : "Changes needed", url: pr.url })),
    },
    {
      title: "Approved",
      hint: "Passed every review: yours to merge",
      cards: data.prs.filter((pr) => pr.ready).map((pr) => ({ key: `pr-${pr.number}`, title: `#${pr.number} ${short(pr.title)}`, who: pr.author, note: "Ready to merge", url: pr.url })),
    },
    {
      title: "Completed",
      hint: "Merged recently",
      cards: data.merged.slice(0, 20).map((pr) => ({ key: `merged-${pr.number}`, title: `#${pr.number} ${short(pr.title)}`, who: pr.author, note: `Merged ${formatStamp(pr.mergedAt)}`, url: pr.url })),
    },
  ];
  return (
    <div className="flex h-full gap-3 overflow-x-auto bg-[#f3f3f3] p-3 text-[#1a1a1a]">
      {columns.map((column) => (
        <section key={column.title} className="flex min-w-[190px] flex-1 flex-col rounded-lg bg-[#e9e9e9]">
          <header className="px-3 pt-2.5 pb-1.5" title={column.hint}>
            <h3 className="text-sm font-semibold">
              {column.title} <span className="font-normal text-[#5c5c5c]">{column.cards.length}</span>
            </h3>
            <p className="text-[11px] leading-snug text-[#5c5c5c]">{column.hint}</p>
          </header>
          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
            {column.cards.length === 0 ? <li className="px-1 text-xs text-[#5c5c5c]">Nothing here.</li> : null}
            {column.cards.map((card) => {
              const who = card.who ? agentInfo(card.who) : null;
              return (
                <li key={card.key} className="rounded-md bg-white p-2 text-xs shadow-sm" style={who ? { borderLeft: `3px solid ${who.color}` } : undefined}>
                  <p className="text-[13px] leading-snug">{card.url ? <a href={card.url} target="_blank" rel="noreferrer" className="hover:underline">{card.title}</a> : card.title}</p>
                  <p className="mt-1 text-[#5c5c5c]">
                    {who ? `${who.first} · ` : ""}
                    {card.note}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------- performance ---------- */

export function PerformanceApp({ data, statuses, open }: AppProps) {
  if (!data) return <p className="p-6 text-sm">Connecting to GitHub…</p>;
  const rows = AGENTS.map((agent) => {
    const runs = data.runs.filter((run) => run.agent === agent.id);
    const count = (outcome: string) => runs.filter((run) => run.outcome === outcome).length;
    // First-time quality: current reviews on this agent's open pull requests that passed.
    const reviews = data.prs.filter((pr) => pr.author === agent.id).flatMap((pr) => pr.reviews.filter((review) => review.current));
    const passed = reviews.filter((review) => review.verdict === "PASS").length;
    return {
      agent,
      logged: runs.length,
      work: count("did work"),
      idle: count("nothing to do"),
      failed: count("failed"),
      open: data.prs.filter((pr) => pr.author === agent.id).length,
      merged: data.merged.filter((pr) => pr.author === agent.id).length,
      reviews: reviews.length ? `${passed} of ${reviews.length}` : "–",
      reviewed: REVIEWERS.includes(agent.id) ? data.prs.filter((pr) => pr.reviews.some((review) => review.agent === agent.id)).length : null,
    };
  });
  const cell = "border-b border-[#efefef] px-2 py-1.5 text-right tabular-nums";
  return (
    <div className="flex h-full flex-col bg-white text-[#1a1a1a]">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 bg-[#f7f7f7] text-[#3f3f46]">
            <tr>
              {["Agent", "Now", "Shifts logged", "Did work", "Nothing to do", "Failed", "Open PRs", "Merged", "Reviews passed", "Cost"].map((heading, index) => (
                <th key={heading} className={`border-b border-[#e1e1e1] px-2 py-2 font-semibold ${index < 2 ? "text-left" : "text-right"}`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.agent.id} className="hover:bg-[#f7fbff]">
                <td className="border-b border-[#efefef] px-2 py-1.5">
                  <button type="button" className="inline-flex items-center gap-1.5 hover:underline" onClick={() => open({ app: "profile", id: row.agent.id })}>
                    <Swatch color={row.agent.color} />
                    {row.agent.first} <span className="text-[#5c5c5c]">· {row.agent.name}</span>
                  </button>
                </td>
                <td className="border-b border-[#efefef] px-2 py-1.5 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Dot state={statuses[row.agent.id].state} />
                    {STATE_LABEL[statuses[row.agent.id].state]}
                  </span>
                </td>
                <td className={cell}>{row.logged}</td>
                <td className={cell}>{row.work}</td>
                <td className={cell}>{row.idle}</td>
                <td className={`${cell} ${row.failed ? "font-semibold text-[#c42b1c]" : ""}`}>{row.failed}</td>
                <td className={cell}>{row.open}</td>
                <td className={cell}>{row.merged}</td>
                <td className={cell}>{row.reviewed !== null ? `${row.reviewed} PRs reviewed` : row.reviews}</td>
                <td className={`${cell} text-[#8a8a8a]`}>Not tracked</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="shrink-0 border-t border-[#e1e1e1] bg-[#f7f7f7] px-3 py-2 text-[11px] leading-snug text-[#5c5c5c]">
        From each agent&apos;s last seven shift logs, open pull requests, and the last 50 closed pull requests. &ldquo;Reviews passed&rdquo; counts reviews of the current commit on the agent&apos;s
        open pull requests. Costs are not tracked yet: the repository is public, so spending stays out of it.
      </p>
    </div>
  );
}

/* ---------- budget and usage ---------- */

export function UsageApp({ data, now }: AppProps) {
  const weekAgo = new Date(now - 7 * 86_400_000).toISOString().slice(0, 10);
  const perWeek = (agent: AgentInfo) => (agent.days ? agent.days.length : 7);
  const departments = DEPARTMENTS.map((department) => {
    const members = AGENTS.filter((agent) => agent.department === department.id);
    return {
      department,
      members,
      scheduled: members.reduce((sum, agent) => sum + perWeek(agent), 0),
      logged: (data?.runs ?? []).filter((run) => run.date >= weekAgo && members.some((agent) => agent.id === run.agent)).length,
    };
  });
  const total = departments.reduce((sum, row) => sum + row.scheduled, 0);
  return (
    <div className="h-full overflow-y-auto bg-white p-5 text-sm text-[#1a1a1a]">
      <div className="rounded-md border border-[#f0c36d] bg-[#fff8e6] p-3 text-[13px] leading-relaxed">
        <p className="font-semibold">Spending is not tracked here yet.</p>
        <p className="mt-1">
          The HQ reads only the public repository, so it cannot see Claude usage or bills, and no spending limits are set. Check usage in your Claude account. Below is the work each
          department is scheduled for, which is what drives usage: night builders can do up to three tasks a shift.
        </p>
      </div>
      <table className="mt-4 w-full border-collapse text-xs">
        <thead className="bg-[#f7f7f7] text-[#3f3f46]">
          <tr>
            {["Department", "Agents", "Shifts a week", "Share", "Shifts logged, last 7 days", "Spending limit"].map((heading, index) => (
              <th key={heading} className={`border-b border-[#e1e1e1] px-2 py-2 font-semibold ${index === 0 ? "text-left" : "text-right"}`}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {departments.map((row) => (
            <tr key={row.department.id}>
              <td className="border-b border-[#efefef] px-2 py-1.5">{row.department.name}</td>
              <td className="border-b border-[#efefef] px-2 py-1.5 text-right">{row.members.length ? row.members.map((agent) => agent.first).join(", ") : "None"}</td>
              <td className="border-b border-[#efefef] px-2 py-1.5 text-right tabular-nums">{row.scheduled}</td>
              <td className="border-b border-[#efefef] px-2 py-1.5 text-right tabular-nums">{total ? `${Math.round((row.scheduled / total) * 100)}%` : "–"}</td>
              <td className="border-b border-[#efefef] px-2 py-1.5 text-right tabular-nums">{row.members.length ? row.logged : "–"}</td>
              <td className="border-b border-[#efefef] px-2 py-1.5 text-right text-[#8a8a8a]">Not set</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="px-2 py-1.5">Company</td>
            <td className="px-2 py-1.5 text-right">{AGENTS.length} agents</td>
            <td className="px-2 py-1.5 text-right tabular-nums">{total}</td>
            <td className="px-2 py-1.5 text-right">100%</td>
            <td className="px-2 py-1.5 text-right tabular-nums">{(data?.runs ?? []).filter((run) => run.date >= weekAgo).length}</td>
            <td className="px-2 py-1.5 text-right text-[#8a8a8a]">Not set</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
