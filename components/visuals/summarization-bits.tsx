"use client";

import { useState } from "react";
import { buttonClass, VisualFrame } from "@/components/visuals/frame";
import { binaryOctets, formatIp, maskOf, networkOf, parseCidr, sizeOf } from "@/components/visuals/ipv4-math";

type Row = { id: number; text: string };

const maxRows = 8;

export function SummarizationBits() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, text: "10.1.0.0/24" },
    { id: 2, text: "10.1.1.0/24" },
    { id: 3, text: "10.1.2.0/24" },
    { id: 4, text: "10.1.3.0/24" },
  ]);
  const [nextId, setNextId] = useState(5);

  const parsed = rows.map((row) => {
    const cidr = parseCidr(row.text);
    return { ...row, network: cidr ? networkOf(cidr.address, cidr.prefix) : null, prefix: cidr?.prefix ?? 0, ok: cidr !== null && cidr.prefix >= 1 };
  });
  const good = parsed.filter((row) => row.ok && row.network !== null) as (Row & { network: number; prefix: number; ok: true })[];

  let common = 0;
  let summary = 0;
  let extra = 0;
  if (good.length > 0) {
    const first = good[0].network;
    const diff = good.reduce((acc, row) => (acc | (row.network ^ first)) >>> 0, 0);
    common = Math.min(Math.min(...good.map((row) => row.prefix)), diff === 0 ? 32 : Math.clz32(diff));
    summary = networkOf(first, common);
    // Addresses covered by the summary that are not in any listed network (union of intervals).
    const spans = good.map((row) => [row.network, row.network + sizeOf(row.prefix)] as const).sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let reach = -1;
    for (const [from, to] of spans) {
      const lo = Math.max(from, reach);
      if (to > lo) covered += to - lo;
      reach = Math.max(reach, to);
    }
    extra = sizeOf(common) - covered;
  }
  const hasBad = parsed.some((row) => !row.ok);

  return (
    <VisualFrame
      title="Summarization bits"
      caption="The summary keeps the bits every network shares. If it covers addresses you did not list, it is not an exact summary."
      description="Enter two to eight IPv4 networks in CIDR form, default 10.1.0.0/24 to 10.1.3.0/24. The diagram writes each network in binary, marks the leading bits that all of them share, and builds the summary route from those bits. The default four /24 networks share 22 bits, so the summary is 10.1.0.0/22. If the summary covers addresses that are not in the listed networks, for example because a network is missing from the middle, a warning explains that traffic for those addresses could be black-holed."
    >
      <ul className="grid gap-2 min-[640px]:grid-cols-2">
        {rows.map((row, index) => {
          const info = parsed[index];
          return (
            <li key={row.id} className="flex items-end gap-2">
              <label className="flex-1 text-[13px] text-muted">
                Network {index + 1}
                <input
                  className="mt-1 w-full rounded-md border border-line bg-background px-2 py-2 font-mono text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  autoComplete="off"
                  value={row.text}
                  aria-invalid={!info.ok}
                  onChange={(event) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, text: event.target.value } : r)))}
                />
              </label>
              <button
                type="button"
                className={buttonClass}
                disabled={rows.length <= 1}
                aria-label={`Remove network ${index + 1}`}
                onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-2">
        <button
          type="button"
          className={buttonClass}
          disabled={rows.length >= maxRows}
          onClick={() => {
            setRows((current) => [...current, { id: nextId, text: "" }]);
            setNextId((value) => value + 1);
          }}
        >
          Add network
        </button>
      </div>
      {hasBad ? (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          Some rows are not valid CIDR (for example 10.1.0.0/24) and are ignored.
        </p>
      ) : null}

      {good.length > 0 ? (
        <div className="mt-3" aria-live="polite">
          <div className="overflow-x-auto">
            <table className="min-w-max border-collapse text-left font-mono text-[13px] text-foreground">
              <caption className="sr-only">Each network in binary. The first {common} bits are shared by all networks.</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Network</th>
                  <th scope="col">Binary</th>
                </tr>
              </thead>
              <tbody>
                {good.map((row) => (
                  <BitRow key={row.id} label={`${formatIp(row.network)}/${row.prefix}`} value={row.network} shared={common} />
                ))}
                <BitRow label={`${formatIp(summary)}/${common}`} value={summary} shared={common} summary />
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[13px] text-muted">Highlighted bits are shared by every network. The last row is the summary: shared bits, then zeros.</p>
          <dl className="mt-2 grid gap-2 text-[13px] min-[640px]:grid-cols-3">
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">Shared bits</dt>
              <dd className="font-mono text-foreground">{common}</dd>
            </div>
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">Summary route</dt>
              <dd className="font-mono text-foreground">
                {formatIp(summary)}/{common}
              </dd>
            </div>
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">Summary mask</dt>
              <dd className="font-mono text-foreground">{formatIp(maskOf(common))}</dd>
            </div>
          </dl>
          {extra === 0 ? (
            <p className="mt-2 rounded-lg border border-success bg-background px-3 py-2 text-[13px] text-success-text">
              Exact summary: the route covers exactly the networks you listed.
            </p>
          ) : (
            <p className="mt-2 rounded-lg border border-warning bg-background px-3 py-2 text-[13px] leading-5 text-warning-text">
              Not exact: {formatIp(summary)}/{common} also covers {extra.toLocaleString("en-US")} addresses that are not in your list. Advertising it pulls in traffic for space you may not own, which can cause black holes. Use several smaller summaries instead.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-[13px] text-muted">Enter at least one valid network.</p>
      )}
    </VisualFrame>
  );
}

function BitRow({ label, value, shared, summary = false }: { label: string; value: number; shared: number; summary?: boolean }) {
  const groups = binaryOctets(value);
  return (
    <tr className={summary ? "border-t border-line" : ""}>
      <th scope="row" className="py-1 pr-4 text-left font-normal">
        <span className={summary ? "font-semibold" : ""}>{label}</span>
      </th>
      <td className="py-1" aria-label={groups.join(" ")}>
        <span className="flex gap-2" aria-hidden="true">
          {groups.map((group, g) => (
            <span key={g} className="flex">
              {group.split("").map((bit, b) => {
                const isShared = g * 8 + b < shared;
                return (
                  <span key={b} className={`w-3 text-center ${isShared ? "rounded-sm bg-selected font-semibold text-foreground" : "text-muted"}`}>
                    {bit}
                  </span>
                );
              })}
            </span>
          ))}
        </span>
      </td>
    </tr>
  );
}
