"use client";

import { useState } from "react";
import { coverage, idsOf, overload, tuned, totalAlerts } from "@/lib/sims/cyber/soc/ids";
import type { IdsEntryKind, IdsPriority, SocAction, SocProject, SocState } from "@/lib/sims/cyber/soc/types";

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent";

const KIND_LABELS: Record<IdsEntryKind, string> = {
  suppress: "Suppress for one source",
  threshold: "Threshold: one alert per source per window",
  disable: "Disable the rule",
  priority: "Change the priority",
};

function describe(entry: ReturnType<typeof idsOf>["entries"][number]) {
  if (entry.kind === "suppress") return `suppress gen_id 1, sig_id ${entry.sid}, track by_src, ip ${entry.ip}`;
  if (entry.kind === "threshold") return `threshold gen_id 1, sig_id ${entry.sid}, type limit, track by_src, count 1, seconds ${entry.seconds}`;
  if (entry.kind === "disable") return `disable sid ${entry.sid}`;
  return `priority of sid ${entry.sid} set to ${entry.level}`;
}

export function IdsPanel({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: (action: SocAction) => void }) {
  const ids = definition.scenario.ids!;
  const current = idsOf(state);
  const [draft, setDraft] = useState({ sid: String(ids.rules[0].sid), kind: "suppress" as IdsEntryKind, ip: "", seconds: "60", level: "high" as IdsPriority, reason: "" });
  const rows = tuned(ids, state);
  const replayed = current.replaySig !== null && current.replaySig === JSON.stringify([current.entries.map((entry) => entry.id), current.modes]);
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft({ ...draft, [key]: value });

  return (
    <div className="space-y-6">
      <section aria-labelledby="ids-sensors">
        <h2 id="ids-sensors" className="text-sm font-semibold">
          1. Sensors (budget: {ids.maxSensors}, each monitoring port carries {ids.sensorMbps} Mbps)
        </h2>
        <p className="mt-1 text-xs text-muted">A SPAN session copies traffic from the switch and can drop packets when it is busy. A tap is passive but needs a short outage to fit. Mirror a link that carries more than the port can take and the sensor loses packets.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <caption className="sr-only">Places a sensor can be connected</caption>
            <thead>
              <tr>
                {["Connect at", "Traffic", "Sensor"].map((heading) => (
                  <th key={heading} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ids.points.map((point) => {
                const sensor = current.sensors.find((candidate) => candidate.point === point.id);
                const lost = sensor ? overload(ids, point.id) : 0;
                return (
                  <tr key={point.id} className="align-top">
                    <th scope="row" className="px-2 py-1 text-left font-normal">
                      {point.label}
                      <span className="block text-muted">{point.detail}</span>
                    </th>
                    <td className="whitespace-nowrap px-2 py-1 font-mono">{point.mbps} Mbps</td>
                    <td className="px-2 py-1">
                      <label className="sr-only" htmlFor={`sensor-${point.id}`}>
                        Sensor at {point.label}
                      </label>
                      <select id={`sensor-${point.id}`} className={field} value={sensor?.method ?? "none"} onChange={(event) => dispatch({ type: "ids.sensor", point: point.id, method: event.target.value === "none" ? null : (event.target.value as "span" | "tap") })}>
                        <option value="none">No sensor</option>
                        <option value="span">SPAN port</option>
                        <option value="tap">Network tap</option>
                      </select>
                      {sensor ? (
                        <span className={`mt-1 block ${lost ? "text-warning-text" : "text-muted"}`}>
                          {lost ? `Dropping about ${lost}% of packets (capture.kernel_drops)` : "Keeping up: no drops"}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <label className="mt-3 block text-sm">
          Network the sensors are managed from
          <select className={`${field} mt-1 max-w-md`} value={current.mgmt} onChange={(event) => dispatch({ type: "ids.mgmt", net: event.target.value })}>
            <option value="">Choose a network</option>
            {ids.nets.map((net) => (
              <option key={net.id} value={net.id}>
                {net.label}
              </option>
            ))}
          </select>
        </label>
        <h3 className="mt-3 text-sm font-medium">What the sensors can see</h3>
        <ul className="mt-1 space-y-1 text-sm">
          {coverage(ids, state).map(({ flow, seen }) => (
            <li key={flow.id}>
              <span className={seen ? "font-medium text-success" : "font-medium text-warning-text"}>{seen ? "Seen: " : "Missed: "}</span>
              {flow.label}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ids-rules">
        <h2 id="ids-rules" className="text-sm font-semibold">
          2. The one-day trial: which rules fire
        </h2>
        <p className="mt-1 text-xs text-muted">Alerts per rule and source from Ben&apos;s trial, with your tuning applied. Check what each source really is before you change a rule.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <caption className="sr-only">Trial alerts by rule and source</caption>
            <thead>
              <tr>
                {["SID", "Rule", "Source", "Destination", "Trial", "With tuning", "Priority", "Mode"].map((heading) => (
                  <th key={heading} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ group, before, after, priority }) => {
                const rule = ids.rules.find((candidate) => candidate.sid === group.sid)!;
                const mode = current.modes[rule.sid] ?? rule.mode;
                return (
                  <tr key={group.id} className="align-top">
                    <td className="px-2 py-1 font-mono">{rule.sid}</td>
                    <td className="px-2 py-1">
                      {rule.msg}
                      <span className="block text-muted">{rule.note}</span>
                    </td>
                    <td className="px-2 py-1 font-mono">{group.src}</td>
                    <td className="px-2 py-1 font-mono">{group.dst}</td>
                    <td className="px-2 py-1 font-mono">{before.toLocaleString()}</td>
                    <td className="px-2 py-1 font-mono">{after.toLocaleString()}</td>
                    <td className="px-2 py-1">{priority}</td>
                    <td className="px-2 py-1">
                      <label className="sr-only" htmlFor={`mode-${group.id}`}>
                        Mode of rule {rule.sid}
                      </label>
                      <select id={`mode-${group.id}`} className={field} value={mode} onChange={(event) => dispatch({ type: "ids.mode", sid: rule.sid, mode: event.target.value as "alert" | "drop" })}>
                        <option value="alert">alert</option>
                        <option value="drop">drop</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-xs text-muted">Total alerts in the trial with your tuning: {totalAlerts(ids, state).toLocaleString()}. A rule set to drop only blocks once a sensor runs inline.</p>
      </section>

      <section aria-labelledby="ids-tuning">
        <h2 id="ids-tuning" className="text-sm font-semibold">
          3. Tuning record
        </h2>
        <form
          className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "ids.entry.add", kind: draft.kind, sid: Number(draft.sid), ip: draft.ip, seconds: Number(draft.seconds), level: draft.level, reason: draft.reason });
          }}
        >
          <label className="text-xs">
            Rule
            <select className={`${field} mt-0.5`} value={draft.sid} onChange={(event) => set("sid", event.target.value)}>
              {ids.rules.map((rule) => (
                <option key={rule.sid} value={rule.sid}>
                  {rule.sid} {rule.msg}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Change
            <select className={`${field} mt-0.5`} value={draft.kind} onChange={(event) => set("kind", event.target.value as IdsEntryKind)}>
              {(Object.keys(KIND_LABELS) as IdsEntryKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </label>
          {draft.kind === "suppress" ? (
            <label className="text-xs">
              Source address or CIDR
              <input className={`${field} mt-0.5 font-mono`} value={draft.ip} onChange={(event) => set("ip", event.target.value)} spellCheck={false} placeholder="192.0.2.50" />
            </label>
          ) : null}
          {draft.kind === "threshold" ? (
            <label className="text-xs">
              Window in seconds
              <input inputMode="numeric" className={`${field} mt-0.5 font-mono`} value={draft.seconds} onChange={(event) => set("seconds", event.target.value)} />
            </label>
          ) : null}
          {draft.kind === "priority" ? (
            <label className="text-xs">
              New priority
              <select className={`${field} mt-0.5`} value={draft.level} onChange={(event) => set("level", event.target.value as IdsPriority)}>
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </label>
          ) : null}
          <label className="text-xs sm:col-span-4">
            Why (kept in the record with who approved it)
            <input className={`${field} mt-0.5`} value={draft.reason} onChange={(event) => set("reason", event.target.value)} />
          </label>
          <div className="sm:col-span-4">
            <button type="submit" className={primary}>
              Add to the record
            </button>
          </div>
        </form>
        <p className="mt-2 text-sm" role="status">
          {current.message}
        </p>
        {current.entries.length ? (
          <ul className="mt-2 space-y-1 text-xs">
            {current.entries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start gap-2 rounded border border-line bg-surface px-2 py-1">
                <span className="min-w-0 flex-1">
                  <code className="break-all">{describe(entry)}</code>
                  <span className="block text-muted">{entry.reason}</span>
                </span>
                <button type="button" className={`${button} px-2 py-0.5 text-xs`} aria-label={`Remove entry ${entry.id}`} onClick={() => dispatch({ type: "ids.entry.remove", id: entry.id })}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted">No changes yet.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={primary} onClick={() => dispatch({ type: "ids.replay" })}>
            Replay the trial with this tuning
          </button>
          <span className="text-xs text-muted">{replayed ? "Replayed with the current tuning." : "Replay again after every change, as you would with a saved capture in a lab."}</span>
        </div>
        {replayed ? (
          <div className="mt-2 text-sm">
            <p>Real events still raising alerts:</p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {rows
                .filter((row) => row.group.real)
                .map((row) => (
                  <li key={row.group.id}>
                    {ids.rules.find((rule) => rule.sid === row.group.sid)!.msg} from {row.group.src}: {row.after === 0 ? "now silent, you would miss this" : `${row.after} alert${row.after === 1 ? "" : "s"}`}
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
