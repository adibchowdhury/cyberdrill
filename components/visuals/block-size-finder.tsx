"use client";

import { useId, useState } from "react";
import { VisualFrame } from "@/components/visuals/frame";
import { broadcastOf, formatIp, networkOf, parseIp } from "@/components/visuals/ipv4-math";

const field =
  "mt-1 w-full rounded-md border border-line bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function BlockSizeFinder() {
  const addressId = useId();
  const prefixId = useId();
  const [addressText, setAddressText] = useState("192.168.10.77");
  const [prefix, setPrefix] = useState(26);

  const address = parseIp(addressText);
  const network = address === null ? 0 : networkOf(address, prefix);
  const broadcast = address === null ? 0 : broadcastOf(address, prefix);

  // The "interesting" octet is the first one whose mask is not 255. For /8, /16 and /24
  // that octet has mask 0 (block size 256); for /32 there is none.
  const octetIndex = Math.floor(prefix / 8);
  const maskValue = prefix >= 32 ? 255 : 256 - 2 ** (8 - (prefix % 8));
  const block = 256 - maskValue;
  const hostOctet = address === null || prefix >= 32 ? 0 : Math.floor(address / 2 ** (8 * (3 - octetIndex))) % 256;
  const lower = Math.floor(hostOctet / block) * block;
  const upper = lower + block;
  const nearby = [lower - block, lower, upper].filter((value) => value >= 0 && value < 256);
  const octetName = ["first", "second", "third", "fourth"][octetIndex] ?? "";
  const prefixes = Array.from({ length: 32 }, (_, i) => i + 1);

  return (
    <VisualFrame
      title="Block size finder"
      caption="Block size = 256 − the mask value in the interesting octet. Subnets start at multiples of the block size."
      description="Enter an IPv4 address and a prefix length. The diagram finds the interesting octet, where the mask is not 255, works out the block size as 256 minus the mask value, shows the multiples of the block size around the host value, then gives the network address, broadcast address and usable range. For example 192.168.10.77/26 has block size 64, network 192.168.10.64, broadcast 192.168.10.127 and usable range .65 to .126. 10.20.37.5/22 has block size 4 in the third octet, network 10.20.36.0 and broadcast 10.20.39.255."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-2">
        <label htmlFor={addressId} className="text-[13px] font-medium text-foreground">
          IPv4 address
          <input
            id={addressId}
            className={`${field} font-mono`}
            inputMode="decimal"
            autoComplete="off"
            value={addressText}
            onChange={(event) => setAddressText(event.target.value)}
            aria-invalid={address === null}
          />
        </label>
        <label htmlFor={prefixId} className="text-[13px] font-medium text-foreground">
          Prefix length
          <select id={prefixId} className={field} value={prefix} onChange={(event) => setPrefix(Number(event.target.value))}>
            {prefixes.map((p) => (
              <option key={p} value={p}>
                /{p}
              </option>
            ))}
          </select>
        </label>
      </div>

      {address === null ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          Enter a valid IPv4 address such as 192.168.10.77.
        </p>
      ) : (
        <div className="mt-3 grid gap-2" aria-live="polite">
          {prefix >= 32 ? (
            <div className="rounded-lg border border-line bg-background px-3 py-2 text-[13px] leading-5 text-foreground">
              A /32 is a single address, so there is no block to find: the network, the host and the broadcast are all{" "}
              <span className="font-mono">{formatIp(address)}</span>.
            </div>
          ) : (
            <>
              <ol className="grid gap-2 text-[13px] leading-5 text-foreground">
                <li className="rounded-lg border border-line bg-background px-3 py-2">
                  <span className="font-medium">1. Interesting octet:</span> the {octetName} octet.{" "}
                  {prefix % 8 === 0
                    ? `The mask there is 0 (the previous octets are all 255), so the block size is 256.`
                    : `The mask there is ${maskValue}, neither 255 nor 0.`}
                </li>
                <li className="rounded-lg border border-line bg-background px-3 py-2">
                  <span className="font-medium">2. Block size:</span> 256 − {maskValue} = <span className="font-mono">{block}</span>.
                </li>
                <li className="rounded-lg border border-line bg-background px-3 py-2">
                  <span className="font-medium">3. Find the block:</span> the {octetName} octet of the address is{" "}
                  <span className="font-mono">{hostOctet}</span>. Multiples of {block} near it:{" "}
                  <span className="font-mono">{nearby.join(", ")}</span>
                  {upper < 256 ? "" : " (the next one would be 256, the end of the octet)"}. {hostOctet} sits between{" "}
                  <span className="font-mono">{lower}</span> and <span className="font-mono">{upper}</span>.
                </li>
              </ol>
              <div className="flex gap-1 overflow-x-auto pb-1" aria-hidden="true">
                {nearby.map((value) => (
                  <span
                    key={value}
                    className={`min-w-14 rounded border px-2 py-1 text-center font-mono text-[13px] ${
                      value === lower ? "border-accent bg-selected text-foreground" : "border-line bg-background text-muted"
                    }`}
                  >
                    {value}
                  </span>
                ))}
                {upper >= 256 ? <span className="min-w-14 rounded border border-line bg-background px-2 py-1 text-center font-mono text-[13px] text-muted">256</span> : null}
              </div>
              <dl className="grid gap-2 text-[13px] min-[640px]:grid-cols-3">
                <div className="rounded-lg border border-line bg-background px-3 py-2">
                  <dt className="text-muted">Network address</dt>
                  <dd className="font-mono text-foreground">
                    {formatIp(network)}/{prefix}
                  </dd>
                </div>
                <div className="rounded-lg border border-line bg-background px-3 py-2">
                  <dt className="text-muted">Broadcast address</dt>
                  <dd className="font-mono text-foreground">{formatIp(broadcast)}</dd>
                </div>
                <div className="rounded-lg border border-success bg-background px-3 py-2">
                  <dt className="text-muted">Usable range</dt>
                  <dd className="font-mono text-success-text">
                    {prefix === 31 ? `${formatIp(network)} – ${formatIp(broadcast)}` : `${formatIp(network + 1)} – ${formatIp(broadcast - 1)}`}
                  </dd>
                </div>
              </dl>
              {prefix === 31 ? (
                <p className="text-[13px] text-muted">A /31 has no network or broadcast address: both addresses are usable on a point-to-point link (RFC 3021).</p>
              ) : null}
            </>
          )}
        </div>
      )}
    </VisualFrame>
  );
}
