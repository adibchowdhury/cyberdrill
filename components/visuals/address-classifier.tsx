"use client";

import { useId, useState } from "react";
import { buttonClass, fieldClass, VisualFrame } from "@/components/visuals/frame";
import { formatIPv4, inRange, parseIPv4 } from "@/components/visuals/ipv4-addressing-utils";

type Kind = "private" | "special";

type Range = {
  cidr: string;
  base: string;
  prefix: number;
  kind: Kind;
  name: string;
  detail: string;
};

// Most specific ranges first so the first match wins.
const ranges: Range[] = [
  { cidr: "255.255.255.255/32", base: "255.255.255.255", prefix: 32, kind: "special", name: "Limited broadcast", detail: "Sent to every host on the local network. Routers do not forward it." },
  { cidr: "0.0.0.0/8", base: "0.0.0.0", prefix: 8, kind: "special", name: "“This network”", detail: "0.0.0.0 means “this host” or “any address”. It is never a normal host address." },
  { cidr: "10.0.0.0/8", base: "10.0.0.0", prefix: 8, kind: "private", name: "Private (RFC 1918)", detail: "For internal networks. Not routed on the internet; NAT translates it to a public address." },
  { cidr: "100.64.0.0/10", base: "100.64.0.0", prefix: 10, kind: "special", name: "Shared address space (carrier-grade NAT)", detail: "Used by providers between their customers and their NAT. Not RFC 1918 private and not public." },
  { cidr: "127.0.0.0/8", base: "127.0.0.0", prefix: 8, kind: "special", name: "Loopback", detail: "The device itself, usually 127.0.0.1. Traffic never leaves the machine." },
  { cidr: "169.254.0.0/16", base: "169.254.0.0", prefix: 16, kind: "special", name: "Link-local (APIPA)", detail: "Self-assigned when DHCP fails. Only works on the local link, so look at DHCP and layer 2." },
  { cidr: "172.16.0.0/12", base: "172.16.0.0", prefix: 12, kind: "private", name: "Private (RFC 1918)", detail: "172.16.0.0 to 172.31.255.255. Not routed on the internet." },
  { cidr: "192.0.2.0/24", base: "192.0.2.0", prefix: 24, kind: "special", name: "Documentation (TEST-NET-1)", detail: "Reserved for examples in documentation. Never assigned for real use." },
  { cidr: "192.168.0.0/16", base: "192.168.0.0", prefix: 16, kind: "private", name: "Private (RFC 1918)", detail: "Common on home and small office networks. Not routed on the internet." },
  { cidr: "198.51.100.0/24", base: "198.51.100.0", prefix: 24, kind: "special", name: "Documentation (TEST-NET-2)", detail: "Reserved for examples in documentation." },
  { cidr: "203.0.113.0/24", base: "203.0.113.0", prefix: 24, kind: "special", name: "Documentation (TEST-NET-3)", detail: "Reserved for examples in documentation." },
  { cidr: "224.0.0.0/4", base: "224.0.0.0", prefix: 4, kind: "special", name: "Multicast", detail: "One sender to a group of receivers. Never the address of a single host." },
  { cidr: "240.0.0.0/4", base: "240.0.0.0", prefix: 4, kind: "special", name: "Reserved (formerly Class E)", detail: "Reserved for future use. Not usable as a host address." },
];

const examples = ["10.0.10.20", "172.16.5.9", "172.32.0.1", "192.168.1.25", "8.8.8.8", "127.0.0.1", "169.254.12.7", "100.64.1.1", "224.0.0.5"];

export function AddressClassifier() {
  const inputId = useId();
  const [text, setText] = useState("172.16.5.9");
  const address = parseIPv4(text);
  const match = address === null ? null : (ranges.find((range) => inRange(address, parseIPv4(range.base) as number, range.prefix)) ?? null);

  let verdict: { label: string; detail: string; tone: string } | null = null;
  if (address !== null) {
    if (match) {
      verdict = {
        label: match.name,
        detail: match.detail,
        tone: match.kind === "private" ? "border-success text-success-text" : "border-warning text-warning-text",
      };
    } else {
      verdict = {
        label: "Public",
        detail:
          "Not in a private or special range, so it is a public address: unique worldwide and routable on the internet. Someone owns it, so never use it internally.",
        tone: "border-accent text-foreground",
      };
    }
  }

  return (
    <VisualFrame
      title="Private, public or special?"
      caption="Check the address against the private ranges first, then the special ranges. Anything left over is public."
      description="Type an IPv4 address or pick an example. The diagram classifies it as private under RFC 1918, public, loopback, link-local APIPA, shared carrier-grade NAT space, documentation, multicast, reserved or broadcast, and highlights the matching range in a table of the ranges it checks."
    >
      <label htmlFor={inputId} className="text-[13px] font-medium text-foreground">
        IPv4 address
      </label>
      <input
        id={inputId}
        className={fieldClass}
        value={text}
        autoComplete="off"
        inputMode="decimal"
        aria-invalid={address === null}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Example addresses">
        {examples.map((example) => (
          <button key={example} type="button" className={`${buttonClass} font-mono`} onClick={() => setText(example)}>
            {example}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-3">
        {verdict ? (
          <div className={`rounded-lg border bg-background px-3 py-2 text-[13px] leading-5 ${verdict.tone}`}>
            <p className="font-semibold">
              {formatIPv4(address as number)}: {verdict.label}
            </p>
            <p className="mt-1 text-foreground">{verdict.detail}</p>
            {match ? <p className="mt-1 text-muted">Matches {match.cidr}</p> : null}
          </div>
        ) : (
          <p role="alert" className="text-[13px] text-danger">
            Enter four numbers from 0 to 255 separated by dots, for example 192.168.1.25.
          </p>
        )}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-[13px]">
          <caption className="mb-1 text-left font-semibold text-foreground">Ranges checked</caption>
          <thead>
            <tr className="text-muted">
              <th scope="col" className="py-1 pr-3 font-medium">Range</th>
              <th scope="col" className="py-1 pr-3 font-medium">Type</th>
              <th scope="col" className="py-1 font-medium">Match</th>
            </tr>
          </thead>
          <tbody>
            {ranges.map((range) => {
              const hit = match?.cidr === range.cidr;
              return (
                <tr key={range.cidr} className={`border-t border-line ${hit ? "bg-selected" : ""}`}>
                  <td className="py-1 pr-3 font-mono text-foreground">{range.cidr}</td>
                  <td className="py-1 pr-3 text-foreground">{range.name}</td>
                  <td className="py-1 text-foreground">{hit ? "Yes" : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </VisualFrame>
  );
}
