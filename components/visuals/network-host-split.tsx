"use client";

import { useId, useState } from "react";
import { fieldClass, VisualFrame } from "@/components/visuals/frame";
import {
  broadcastOf,
  formatIPv4,
  maskFromPrefix,
  networkOf,
  octetBits,
  parseIPv4,
} from "@/components/visuals/ipv4-addressing-utils";

export function NetworkHostSplit() {
  const addressId = useId();
  const prefixId = useId();
  const [text, setText] = useState("192.168.1.25");
  const [prefix, setPrefix] = useState(24);
  const parsed = parseIPv4(text);
  const [last, setLast] = useState(parseIPv4("192.168.1.25") as number);
  if (parsed !== null && parsed !== last) setLast(parsed);
  const address = parsed ?? last;

  const mask = maskFromPrefix(prefix);
  const network = networkOf(address, prefix);
  const broadcast = broadcastOf(address, prefix);
  const hostBits = 32 - prefix;
  const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : 2 ** hostBits - 2;
  const first = prefix >= 31 ? network : network + 1;
  const lastHost = prefix >= 31 ? broadcast : broadcast - 1;
  const octets = [24, 16, 8, 0].map((shift) => (address >>> shift) & 255);

  let note = "";
  if (prefix === 32) note = "A /32 is a single host address, used for things like a router loopback.";
  else if (prefix === 31) note = "A /31 has two addresses and no separate network or broadcast address. Routers use it on point-to-point links (RFC 3021).";
  else if (prefix === 0) note = "A /0 has no network bits. It matches every address, which is why 0.0.0.0/0 is the default route.";

  return (
    <VisualFrame
      title="Where the mask splits an address"
      caption="Network bits are the 1s in the mask and host bits are the 0s. Every host on a subnet shares the same network bits."
      description="Enter an IPv4 address and choose a prefix length from 0 to 32. The 32 address bits are shown in four octets, each labelled N for a network bit or H for a host bit. Below, the diagram shows the subnet mask, network address with all host bits 0, broadcast address with all host bits 1, the first and last usable address and the number of usable hosts."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-2">
        <div>
          <label htmlFor={addressId} className="text-[13px] font-medium text-foreground">
            IPv4 address
          </label>
          <input
            id={addressId}
            className={fieldClass}
            value={text}
            autoComplete="off"
            inputMode="decimal"
            aria-invalid={parsed === null}
            onChange={(event) => setText(event.target.value)}
          />
          {parsed === null ? (
            <p role="alert" className="mt-1 text-[13px] text-danger">
              Enter four numbers from 0 to 255 separated by dots. Showing {formatIPv4(address)}.
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={prefixId} className="text-[13px] font-medium text-foreground">
            Prefix length: /{prefix}
          </label>
          <input
            id={prefixId}
            type="range"
            min={0}
            max={32}
            step={1}
            value={prefix}
            aria-valuetext={`/${prefix}, mask ${formatIPv4(mask)}`}
            onChange={(event) => setPrefix(Number(event.target.value))}
            className="mt-3 h-6 w-full cursor-pointer accent-accent"
          />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
        {octets.map((octet, index) => {
          const bits = octetBits(octet);
          return (
            <div key={index} className="rounded-lg border border-line bg-background p-1.5">
              <p className="mb-1 text-center font-mono text-[13px] text-foreground">{octet}</p>
              <div className="grid grid-cols-8 gap-px">
                {bits.split("").map((bit, i) => {
                  const position = index * 8 + i;
                  const isNetwork = position < prefix;
                  return (
                    <span
                      key={i}
                      className={`flex flex-col items-center rounded-sm border py-0.5 font-mono text-[13px] ${
                        isNetwork ? "border-accent bg-selected text-foreground" : "border-dashed border-line text-muted"
                      }`}
                    >
                      {bit}
                      <span className="text-[10px] leading-3">{isNetwork ? "N" : "H"}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-muted">
        N = network bit (solid border). H = host bit (dashed border). {prefix} network bits, {hostBits} host bits.
      </p>
      <dl aria-live="polite" className="mt-3 grid gap-2 text-[13px] min-[640px]:grid-cols-2">
        {[
          ["Subnet mask", `${formatIPv4(mask)}  (/${prefix})`],
          ["Network address (host bits all 0)", formatIPv4(network)],
          ["Broadcast address (host bits all 1)", prefix >= 31 ? `${formatIPv4(broadcast)} (see note)` : formatIPv4(broadcast)],
          ["Usable range", `${formatIPv4(first)} to ${formatIPv4(lastHost)}`],
          ["Usable hosts", `${usable.toLocaleString("en-US")}${prefix < 31 ? `  (2^${hostBits} − 2)` : ""}`],
        ].map(([term, value]) => (
          <div key={term} className="rounded-lg border border-line bg-background px-3 py-2">
            <dt className="text-muted">{term}</dt>
            <dd className="font-mono text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {note ? <p className="mt-2 text-[13px] text-foreground">{note}</p> : null}
    </VisualFrame>
  );
}
