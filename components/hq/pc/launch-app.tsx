"use client";

import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { HQ_TIME_ZONE, agentInfo } from "@/lib/hq/agents";
import { loadLaunchProgress, type LaunchArea, type LaunchProgress } from "@/lib/hq/launch";

const DAY = 86_400_000;

const dateLabel = (at: number) => new Date(at).toLocaleDateString("en-US", { timeZone: HQ_TIME_ZONE, weekday: "short", month: "short", day: "numeric" });
const timeLabel = (at: number) => `${dateLabel(at)}, ${new Date(at).toLocaleTimeString("en-US", { timeZone: HQ_TIME_ZONE, hour: "numeric", minute: "2-digit" })}`;
const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
const daysUntil = (at: number, now: number) => Math.ceil((at - now) / DAY);

type Status = { label: string; tone: string; bar: string };

function statusOf(area: LaunchArea, now: number): Status {
  if (area.done >= area.total && !area.estimated) return { label: "Done", tone: "bg-[#dff6dd] text-[#0e5c0e]", bar: "bg-[#107c10]" };
  if (area.owner === "owner") {
    const late = area.deadline && area.deadline.at < now;
    return late ? { label: "Overdue", tone: "bg-[#fde7e9] text-[#a4262c]", bar: "bg-[#c42b1c]" } : { label: "Needs you", tone: "bg-[#fff4ce] text-[#7a4d00]", bar: "bg-[#d97706]" };
  }
  if (area.owner === null && !area.pace) return { label: "Nobody assigned", tone: "bg-[#fde7e9] text-[#a4262c]", bar: "bg-[#c42b1c]" };
  if (!area.eta) return { label: "No recent progress", tone: "bg-[#fde7e9] text-[#a4262c]", bar: "bg-[#c42b1c]" };
  if (!area.deadline || area.eta <= area.deadline.at - DAY) return { label: "On track", tone: "bg-[#dff6dd] text-[#0e5c0e]", bar: "bg-[#0f6cbd]" };
  if (area.eta <= area.deadline.at) return { label: "Tight", tone: "bg-[#fff4ce] text-[#7a4d00]", bar: "bg-[#d97706]" };
  return { label: "At risk", tone: "bg-[#fde7e9] text-[#a4262c]", bar: "bg-[#c42b1c]" };
}

function etaText(area: LaunchArea, now: number) {
  const remaining = area.total - area.done;
  if (remaining <= 0 && !area.estimated) return "Complete";
  if (area.owner === "owner") return area.deadline ? `${remaining} left · due ${dateLabel(area.deadline.at)}` : `${remaining} left`;
  if (!area.eta || !area.pace) return `${remaining} left · nothing merged recently, so no estimate`;
  const days = Math.max(1, Math.ceil((area.eta - now) / DAY));
  const pace = area.pace >= 1 ? `${area.pace.toFixed(1)} a day` : `about one every ${Math.round(1 / area.pace)} days`;
  return `${remaining} left · about ${days} day${days === 1 ? "" : "s"} at ${area.paceAssumed ? "the team's average pace" : "the recent pace"} (${pace}) · done around ${dateLabel(area.eta)}`;
}

function ownerName(area: LaunchArea) {
  if (area.owner === "owner") return "You";
  if (!area.owner) return "No developer yet";
  const agent = agentInfo(area.owner);
  return `${agent.first}, ${agent.name}`;
}

function Countdown({ target, now }: { target: number; now: number }) {
  const left = Math.max(0, target - now);
  const units = [
    { label: "days", value: Math.floor(left / DAY) },
    { label: "hours", value: Math.floor((left % DAY) / 3_600_000) },
    { label: "minutes", value: Math.floor((left % 3_600_000) / 60_000) },
    { label: "seconds", value: Math.floor((left % 60_000) / 1000) },
  ];
  return (
    <div className="flex gap-2" role="timer" aria-label={`${units[0].value} days ${units[1].value} hours until launch`}>
      {units.map((unit) => (
        <div key={unit.label} className="min-w-[64px] rounded-md bg-white/10 px-2 py-1.5 text-center">
          <div className="text-2xl font-semibold tabular-nums leading-none">{String(unit.value).padStart(unit.label === "days" ? 1 : 2, "0")}</div>
          <div className="mt-1 text-[10px] uppercase tracking-wide text-white/70">{unit.label}</div>
        </div>
      ))}
    </div>
  );
}

function AreaRow({ area, now }: { area: LaunchArea; now: number }) {
  const [open, setOpen] = useState(false);
  const status = statusOf(area, now);
  const percent = pct(area.done, area.total);
  const expandable = Boolean(area.parts?.length || area.note);
  return (
    <li className="border-b border-[#efefef] py-2.5 last:border-b-0">
      <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => expandable && setOpen(!open)} aria-expanded={expandable ? open : undefined} disabled={!expandable}>
        <span className="w-4 shrink-0 text-[#8a8a8a]">{expandable ? open ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : null}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate font-semibold">{area.title}</span>
            <span className="shrink-0 tabular-nums text-[#3f3f46]">
              {area.estimated ? "about " : ""}
              {area.done} of {area.total} {area.unit} · <span className="font-semibold">{percent}%</span>
            </span>
          </span>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[#ececec]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${area.title} ${percent}% complete`}>
            <span className={`block h-full rounded-full ${status.bar}`} style={{ width: `${percent}%` }} />
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#5c5c5c]">
            <span className={`rounded px-1.5 py-px text-[10.5px] font-semibold ${status.tone}`}>{status.label}</span>
            <span>{ownerName(area)}</span>
            <span aria-hidden>·</span>
            <span>{etaText(area, now)}</span>
            {area.deadline && area.owner !== "owner" ? <span className="text-[#8a8a8a]">· needed by {dateLabel(area.deadline.at)}</span> : null}
          </span>
        </span>
      </button>
      {open ? (
        <div className="mt-2 ml-6 rounded-md bg-[#f7f7f7] p-2.5 text-[12px] text-[#3f3f46]">
          {area.note ? <p className="leading-snug">{area.note}</p> : null}
          {area.parts?.length ? (
            <ul className={area.note ? "mt-2 space-y-1" : "space-y-1"}>
              {area.parts.map((part) => (
                <li key={part.title} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate" title={part.title}>
                    {part.total === 1 ? (part.done ? "✓ " : "○ ") : ""}
                    {part.title}
                  </span>
                  {part.total > 1 ? (
                    <>
                      <span className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-[#e1e1e1]">
                        <span className="block h-full rounded-full bg-[#0f6cbd]" style={{ width: `${pct(part.done, part.total)}%` }} />
                      </span>
                      <span className="w-14 shrink-0 text-right tabular-nums">
                        {part.done}/{part.total}
                      </span>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function LaunchProgressApp() {
  const [progress, setProgress] = useState<LaunchProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => {
    loadLaunchProgress()
      .then((result) => {
        setProgress(result);
        setFailure(null);
      })
      .catch((error: Error) => setFailure(error.message))
      .finally(() => setLoading(false));
  }, []);

  const refresh = () => {
    setLoading(true);
    load();
  };

  useEffect(() => {
    load();
    const reload = window.setInterval(load, 10 * 60_000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(reload);
      window.clearInterval(tick);
    };
  }, [load]);

  if (!progress) {
    return <p className="p-6 text-sm text-[#1a1a1a]">{failure ? `Could not load progress: ${failure}` : "Measuring progress from GitHub…"}</p>;
  }

  const overall = pct(progress.done, progress.total);
  const working = progress.areas.filter((area) => area.owner !== "owner" && area.total > area.done);
  const unestimated = working.filter((area) => !area.eta);
  const finish = working.length && !unestimated.length ? Math.max(...working.map((area) => area.eta ?? 0)) : null;
  const nextMilestone = progress.milestones.find((milestone) => milestone.at > now);
  const release = progress.release;
  const launchDate = progress.launchDate;
  const launchAt = launchDate?.at ?? release?.at ?? null;
  const yearOf = (at: number) => new Date(at).toLocaleDateString("en-US", { timeZone: HQ_TIME_ZONE, year: "numeric" });
  const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
  const partsText = launchDate?.parts
    .filter((part) => part.left > 0)
    .map((part) => `${part.title.toLowerCase()} ${part.at ? `around ${timeLabel(part.at)}` : "(no forecast)"}`)
    .join("; ");
  let launchNote = "";
  if (launchDate?.basis === "ready") launchNote = "Everything for launch is done: ready to launch.";
  else if (launchDate?.basis === "forecast")
    launchNote = `Launch is when everything is done. ${list(launchDate.setBy)} finish${launchDate.setBy.length === 1 ? "es" : ""} last. At the recent pace: ${partsText}.${release ? ` Latest date: ${dateLabel(release.at)}.` : ""}`;
  else if (launchDate?.basis === "release")
    launchNote = `Counting down to the latest date, because ${list(launchDate.setBy.map((title) => title.toLowerCase()))} ${
      launchDate.parts.some((part) => launchDate.setBy.includes(part.title) && part.at === null) ? "cannot be forecast yet (nothing merged recently)" : "would finish after it"
    }. At the recent pace: ${partsText}.`;
  const groups = [...new Set(progress.areas.map((area) => area.group))];

  let forecast: string;
  if (!working.length) forecast = "Everything the agents do for launch is merged.";
  else if (unestimated.length)
    forecast = `No forecast for ${list(unestimated.map((area) => area.title))}: nothing merged there recently${progress.milestones.some((milestone) => /content sprint/i.test(milestone.text) && milestone.at > now) ? " (most agents are on the content sprint until it ends)" : ""}.`;
  else forecast = finish ? `At the recent pace, all of the agents' work here is done around ${timeLabel(finish)}.` : "";
  const yours = progress.areas.filter((area) => area.owner === "owner" && area.total > area.done);
  const yoursLeft = yours.reduce((sum, area) => sum + area.total - area.done, 0);
  const yoursDue = yours.map((area) => area.deadline?.at ?? Infinity).sort((x, y) => x - y)[0];
  if (yoursLeft)
    forecast += ` You have ${yoursLeft} launch task${yoursLeft === 1 ? "" : "s"} left (decisions, payments, accounts, legal)${Number.isFinite(yoursDue) ? `; the first ${yours.length > 1 ? "group is" : "is"} due ${dateLabel(yoursDue)}` : ""}.`;

  return (
    <div className="flex h-full flex-col bg-white text-[#1a1a1a]">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="bg-gradient-to-br from-[#0f3e6b] to-[#0f6cbd] px-5 py-4 text-white">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                {launchDate?.basis === "forecast" ? "Forecast launch" : launchDate?.basis === "ready" ? "Launch" : "Countdown to launch"}
              </p>
              <p className="mt-0.5 text-lg font-semibold">{launchAt !== null ? (launchDate?.basis === "forecast" ? timeLabel(launchAt) : `${dateLabel(launchAt)}, ${yearOf(launchAt)}`) : "No release date in the backlog"}</p>
              {launchNote ? <p className="mt-1 max-w-md text-[12px] leading-snug text-white/80">{launchNote}</p> : null}
              {nextMilestone && nextMilestone !== release ? (
                <p className="mt-1 max-w-md text-[12px] leading-snug text-white/80">
                  Next: <span className="font-semibold text-white">{dateLabel(nextMilestone.at)}</span> ({daysUntil(nextMilestone.at, now)} days) · {nextMilestone.text}
                </p>
              ) : null}
            </div>
            {launchAt !== null ? <Countdown target={launchAt} now={now} /> : null}
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold">Launch readiness</p>
              <p className="tabular-nums">
                <span className="text-3xl font-bold">{overall}%</span>
                <span className="ml-2 text-[12px] text-white/75">
                  {progress.done} of {progress.total} tasks
                </span>
              </p>
            </div>
            <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100} aria-label={`Launch ${overall}% complete`}>
              <div className="flex h-full">
                {progress.areas.map((area) => (
                  <span
                    key={area.key}
                    title={`${area.title}: ${area.done} of ${area.total}`}
                    className="h-full border-r border-[#0f3e6b]/40 bg-white last:border-r-0"
                    style={{ width: `${(area.done / progress.total) * 100}%`, opacity: 0.55 + 0.45 * (area.done / Math.max(1, area.total)) }}
                  />
                ))}
              </div>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-white/85">{forecast}</p>
          </div>
        </section>

        <div className="px-5 pb-4">
          {groups.map((group) => (
            <section key={group} className="mt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5c5c]">{group}</h3>
              <ul className="mt-1">
                {progress.areas
                  .filter((area) => area.group === group)
                  .sort((a, b) => (a.owner === "owner" && b.owner === "owner" ? (a.deadline?.at ?? Infinity) - (b.deadline?.at ?? Infinity) : 0) || pct(a.done, a.total) - pct(b.done, b.total))
                  .map((area) => (
                    <AreaRow key={area.key} area={area} now={now} />
                  ))}
              </ul>
            </section>
          ))}

          <section className="mt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#5c5c5c]">Milestones</h3>
            <ol className="mt-2 space-y-1.5 text-[12.5px]">
              {progress.milestones.map((milestone) => {
                const past = milestone.at <= now;
                return (
                  <li key={milestone.at} className={`flex gap-3 ${past ? "text-[#8a8a8a]" : ""}`}>
                    <span className="w-24 shrink-0 font-semibold tabular-nums">{dateLabel(milestone.at)}</span>
                    <span className="min-w-0 flex-1 leading-snug">{milestone.text}</span>
                    <span className="shrink-0 tabular-nums text-[#5c5c5c]">{past ? "passed" : `${daysUntil(milestone.at, now)} days`}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>

      <div className="flex shrink-0 items-start gap-3 border-t border-[#e1e1e1] bg-[#f7f7f7] px-3 py-2 text-[11px] leading-snug text-[#5c5c5c]">
        <p className="min-w-0 flex-1">
          Measured live from GitHub: for each path&apos;s launch modules (marked in its curriculum), the lesson file on main and a diagram in it; ticked items in the backlog; and your
          tasks in &ldquo;Owner launch work&rdquo;; while the content sprint runs, each of its lessons and diagrams, done when a merged pull request names its id. Every task counts the same. The countdown is to when all of it is done, never later than the release date. Estimates use pull requests merged over the last {progress.paceDays >= 1.5 ? `${Math.round(progress.paceDays)} days` : `${Math.round(progress.paceDays * 24)} hours`}, so they move as the pace
          changes; a new path or backlog section appears on the next refresh.
          {progress.errors.length ? <span className="text-[#a4262c]"> Some data is missing: {progress.errors.join("; ")}.</span> : null}
        </p>
        <button type="button" onClick={refresh} disabled={loading} className="inline-flex shrink-0 items-center gap-1 rounded border border-[#d1d1d1] bg-white px-2 py-1 text-[#1a1a1a] hover:bg-[#f0f0f0] disabled:opacity-60">
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>
    </div>
  );
}
