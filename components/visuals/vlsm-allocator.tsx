"use client";

import { useId, useState } from "react";
import { buttonClass, VisualFrame } from "@/components/visuals/frame";
import { broadcastOf, formatIp, networkOf, parseCidr, sizeOf } from "@/components/visuals/ipv4-math";

type Need = { id: number; hosts: number };

const maxNeeds = 8;

/** Smallest prefix whose usable hosts (2^h - 2) cover the need. A /30 is the smallest used here. */
function prefixFor(hosts: number): number {
  let hostBits = 2;
  while (2 ** hostBits - 2 < hosts) hostBits += 1;
  return 32 - hostBits;
}

export function VlsmAllocator() {
  const blockId = useId();
  const [blockText, setBlockText] = useState("10.1.0.0/24");
  const [needs, setNeeds] = useState<Need[]>([
    { id: 1, hosts: 100 },
    { id: 2, hosts: 50 },
    { id: 3, hosts: 20 },
    { id: 4, hosts: 2 },
    { id: 5, hosts: 2 },
  ]);
  const [nextId, setNextId] = useState(6);

  const block = parseCidr(blockText);
  const valid = block !== null && block.prefix >= 8 && block.prefix <= 28;
  const start = valid ? networkOf(block.address, block.prefix) : 0;
  const total = valid ? sizeOf(block.prefix) : 0;
  const end = start + total;

  // Largest first; the sort is stable so equal needs keep the order they were entered in.
  const sorted = [...needs].filter((n) => n.hosts >= 1 && n.hosts <= 2 ** 24).sort((a, b) => b.hosts - a.hosts);
  let cursor = start;
  const plan = valid
    ? sorted.map((need) => {
        const prefix = prefixFor(need.hosts);
        const size = sizeOf(prefix);
        const network = Math.ceil(cursor / size) * size; // start on a multiple of the block size
        const fits = network + size <= end;
        if (fits) cursor = network + size;
        return { need, prefix, size, network, fits };
      })
    : [];
  const used = plan.reduce((sum, row) => (row.fits ? sum + row.size : sum), 0);
  const freeFrom = cursor;
  const anyFail = plan.some((row) => !row.fits);

  function update(id: number, value: string) {
    const hosts = Number(value);
    setNeeds((current) => current.map((n) => (n.id === id ? { ...n, hosts: Number.isFinite(hosts) ? Math.max(0, Math.floor(hosts)) : 0 } : n)));
  }

  return (
    <VisualFrame
      title="VLSM allocator"
      caption="Allocate the largest subnet first, and start every subnet on a multiple of its own block size."
      description="Enter an address block, default 10.1.0.0/24, and a list of host requirements, default 100, 50, 20, 2 and 2. The diagram sorts the requirements largest first, picks the smallest prefix that fits each one, and places each subnet on a multiple of its own size with no overlap. Defaults give 10.1.0.0/25, 10.1.0.128/26, 10.1.0.192/27, 10.1.0.224/30 and 10.1.0.228/30, leaving 10.1.0.232 to 10.1.0.255 free. A requirement that no longer fits is flagged."
    >
      <label htmlFor={blockId} className="block text-[13px] font-medium text-foreground">
        Address block (CIDR, /8 to /28)
        <input
          id={blockId}
          className="mt-1 w-full rounded-md border border-line bg-background px-2 py-2 font-mono text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-[640px]:max-w-xs"
          autoComplete="off"
          value={blockText}
          onChange={(event) => setBlockText(event.target.value)}
          aria-invalid={!valid}
        />
      </label>
      {!valid ? (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          Enter a block such as 10.1.0.0/24 with a prefix from /8 to /28.
        </p>
      ) : block && formatIp(start) !== formatIp(block.address) ? (
        <p className="mt-2 text-[13px] text-warning-text">
          Using the network address {formatIp(start)}/{block.prefix}.
        </p>
      ) : null}

      <fieldset className="mt-3">
        <legend className="text-[13px] font-medium text-foreground">Hosts needed per subnet</legend>
        <ul className="mt-1 grid gap-2 min-[640px]:grid-cols-2">
          {needs.map((need, index) => (
            <li key={need.id} className="flex items-end gap-2">
              <label className="flex-1 text-[13px] text-muted">
                Subnet {index + 1}
                <input
                  type="number"
                  min={1}
                  max={16777216}
                  step={1}
                  inputMode="numeric"
                  value={need.hosts}
                  onChange={(event) => update(need.id, event.target.value)}
                  className="mt-1 w-full rounded-md border border-line bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </label>
              <button
                type="button"
                className={buttonClass}
                onClick={() => setNeeds((current) => current.filter((n) => n.id !== need.id))}
                aria-label={`Remove subnet ${index + 1}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2">
          <button
            type="button"
            className={buttonClass}
            disabled={needs.length >= maxNeeds}
            onClick={() => {
              setNeeds((current) => [...current, { id: nextId, hosts: 10 }]);
              setNextId((value) => value + 1);
            }}
          >
            Add subnet
          </button>
        </div>
      </fieldset>

      {valid ? (
        <div className="mt-3" aria-live="polite">
          <div className="flex h-6 w-full overflow-hidden rounded border border-line bg-background" aria-hidden="true">
            {plan
              .filter((row) => row.fits)
              .map((row, i) => (
                <div
                  key={row.need.id}
                  className={`h-full border-r border-surface ${i % 2 === 0 ? "bg-selected" : "bg-complete"}`}
                  style={{ width: `${(row.size / total) * 100}%` }}
                />
              ))}
          </div>
          <p className="mt-1 text-[13px] text-muted">
            {used.toLocaleString("en-US")} of {total.toLocaleString("en-US")} addresses allocated (the bar is the whole block, in address order).
          </p>
          <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Allocation plan">
            <table className="w-full min-w-[34rem] border-collapse text-left text-[13px]">
              <caption className="sr-only">Subnets allocated largest first</caption>
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-1 pr-3 font-medium">Needs</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Subnet</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Range</th>
                  <th scope="col" className="py-1 font-medium">Usable hosts</th>
                </tr>
              </thead>
              <tbody className="font-mono text-foreground">
                {plan.map((row) => (
                  <tr key={row.need.id} className="border-b border-line">
                    <td className="py-1 pr-3">{row.need.hosts} hosts</td>
                    {row.fits ? (
                      <>
                        <td className="py-1 pr-3">
                          {formatIp(row.network)}/{row.prefix}
                        </td>
                        <td className="py-1 pr-3">
                          {formatIp(row.network)} – {formatIp(broadcastOf(row.network, row.prefix))}
                        </td>
                        <td className="py-1">{row.size - 2}</td>
                      </>
                    ) : (
                      <td colSpan={3} className="py-1 font-sans text-danger">
                        Does not fit: a /{row.prefix} needs {row.size} addresses and the block has no room left.
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={`mt-2 text-[13px] ${anyFail ? "text-danger" : "text-foreground"}`}>
            {plan.length === 0
              ? "Add at least one requirement."
              : anyFail
                ? "Not everything fits. Use a larger block or reduce a requirement."
                : freeFrom < end
                  ? `Free for growth: ${formatIp(freeFrom)} – ${formatIp(end - 1)}.`
                  : "The block is completely allocated."}
          </p>
        </div>
      ) : null}
    </VisualFrame>
  );
}
