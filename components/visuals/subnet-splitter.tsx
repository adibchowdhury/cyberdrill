"use client";

import { useId, useState } from "react";
import { VisualFrame } from "@/components/visuals/frame";
import { broadcastOf, formatIp, networkOf, parseIp, sizeOf, usableHosts } from "@/components/visuals/ipv4-math";

const basePrefixes = [8, 16, 20, 22, 24, 25, 26];
const maxShown = 16;

export function SubnetSplitter() {
  const addressId = useId();
  const prefixId = useId();
  const borrowId = useId();
  const [addressText, setAddressText] = useState("192.168.10.0");
  const [basePrefix, setBasePrefix] = useState(24);
  const [borrowed, setBorrowed] = useState(2);

  const parsed = parseIp(addressText);
  const maxBorrow = 30 - basePrefix;
  const borrow = Math.min(borrowed, maxBorrow);
  const newPrefix = basePrefix + borrow;
  const count = 2 ** borrow;
  const step = sizeOf(newPrefix);
  const base = parsed === null ? null : networkOf(parsed, basePrefix);
  const shown = Math.min(count, maxShown);
  const subnets =
    base === null
      ? []
      : Array.from({ length: shown }, (_, i) => {
          const network = base + i * step;
          const broadcast = broadcastOf(network, newPrefix);
          return { network, broadcast, first: network + 1, last: broadcast - 1 };
        });

  return (
    <VisualFrame
      title="Subnet splitter"
      caption="Borrowing bits doubles the number of subnets and halves the hosts in each one."
      description="Enter a network address, choose its prefix length, then choose how many host bits to borrow. The diagram shows the borrowed bits, the new prefix length, the number of equal subnets, the usable hosts in each, and the first subnets with their network address, usable range and broadcast address. For example 192.168.10.0/24 with 2 borrowed bits gives four /26 subnets of 62 usable hosts: .0, .64, .128 and .192."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-3">
        <label htmlFor={addressId} className="text-[13px] font-medium text-foreground">
          Network address
          <input
            id={addressId}
            className="mt-1 w-full rounded-md border border-line bg-background px-2 py-2 font-mono text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            inputMode="decimal"
            autoComplete="off"
            value={addressText}
            onChange={(event) => setAddressText(event.target.value)}
            aria-invalid={parsed === null}
          />
        </label>
        <label htmlFor={prefixId} className="text-[13px] font-medium text-foreground">
          Starting prefix
          <select
            id={prefixId}
            className="mt-1 w-full rounded-md border border-line bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            value={basePrefix}
            onChange={(event) => setBasePrefix(Number(event.target.value))}
          >
            {basePrefixes.map((p) => (
              <option key={p} value={p}>
                /{p}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={borrowId} className="text-[13px] font-medium text-foreground">
          Bits to borrow: {borrow}
          <input
            id={borrowId}
            type="range"
            min={0}
            max={maxBorrow}
            step={1}
            value={borrow}
            onChange={(event) => setBorrowed(Number(event.target.value))}
            className="mt-1 block min-h-11 w-full"
          />
        </label>
      </div>
      {parsed === null ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          Enter a valid IPv4 address such as 192.168.10.0.
        </p>
      ) : (
        <>
          {formatIp(parsed) !== formatIp(base ?? 0) ? (
            <p className="mt-3 text-[13px] text-warning-text">
              {formatIp(parsed)} has host bits set, so the network it belongs to, {formatIp(base ?? 0)}/{basePrefix}, is used.
            </p>
          ) : null}
          <div className="mt-3 overflow-x-auto">
            <div className="flex min-w-max gap-3 font-mono text-[13px]" aria-hidden="true">
              {[0, 1, 2, 3].map((g) => (
                <div key={g} className="flex gap-0.5">
                  {Array.from({ length: 8 }, (_, b) => {
                    const index = g * 8 + b;
                    const tone =
                      index < basePrefix
                        ? "border-accent bg-selected text-foreground"
                        : index < newPrefix
                          ? "border-warning bg-background text-warning-text"
                          : "border-line bg-background text-muted";
                    const label = index < basePrefix ? "N" : index < newPrefix ? "S" : "H";
                    return (
                      <span key={index} className={`flex h-7 w-5 items-center justify-center rounded border ${tone}`}>
                        {label}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[13px] text-muted">
            N = original network bits ({basePrefix}), S = borrowed subnet bits ({borrow}), H = host bits ({32 - newPrefix}).
          </p>
          <dl className="mt-3 grid gap-2 text-[13px] min-[640px]:grid-cols-3">
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">Subnets (2^{borrow})</dt>
              <dd className="font-mono text-foreground">{count.toLocaleString("en-US")}</dd>
            </div>
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">New prefix</dt>
              <dd className="font-mono text-foreground">/{newPrefix}</dd>
            </div>
            <div className="rounded-lg border border-line bg-background px-3 py-2">
              <dt className="text-muted">Usable hosts per subnet (2^{32 - newPrefix} − 2)</dt>
              <dd className="font-mono text-foreground">{usableHosts(newPrefix).toLocaleString("en-US")}</dd>
            </div>
          </dl>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Subnet list">
            <table className="w-full min-w-[34rem] border-collapse text-left text-[13px]">
              <caption className="sr-only">
                {shown < count ? `First ${shown} of ${count} subnets` : `All ${count} subnets`}
              </caption>
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-1 pr-3 font-medium">#</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Network</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Usable range</th>
                  <th scope="col" className="py-1 font-medium">Broadcast</th>
                </tr>
              </thead>
              <tbody className="font-mono text-foreground">
                {subnets.map((s, i) => (
                  <tr key={s.network} className="border-b border-line">
                    <td className="py-1 pr-3">{i + 1}</td>
                    <td className="py-1 pr-3">
                      {formatIp(s.network)}/{newPrefix}
                    </td>
                    <td className="py-1 pr-3">
                      {formatIp(s.first)} – {formatIp(s.last)}
                    </td>
                    <td className="py-1">{formatIp(s.broadcast)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown < count ? (
            <p className="mt-2 text-[13px] text-muted">Showing the first {shown} of {count.toLocaleString("en-US")} subnets.</p>
          ) : null}
        </>
      )}
    </VisualFrame>
  );
}
