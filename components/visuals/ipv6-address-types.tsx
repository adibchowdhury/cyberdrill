"use client";

import { useState } from "react";
import { ChoiceButton, Detail, fieldClass, VisualFrame } from "@/components/visuals/frame";
import { parseIpv6 } from "@/components/visuals/ipv6-utils";

type Kind = { name: string; prefix: string; scope: string; text: string; tone?: "neutral" | "success" | "warning" };

function classify(g: number[]): Kind {
  const allZeroButLast = g.slice(0, 7).every((x) => x === 0);
  if (allZeroButLast && g[7] === 1)
    return { name: "Loopback", prefix: "::1/128", scope: "This host only", text: "Traffic to ::1 never leaves the machine. ping ::1 tests the local IPv6 stack." };
  if (allZeroButLast && g[7] === 0)
    return { name: "Unspecified", prefix: "::/128", scope: "No address yet", text: "A host uses :: as its source while it has no address, and :: / ::/0 can also mean \"any\" or the default route in configs." };
  const first = g[0];
  if ((first & 0xff00) === 0xff00)
    return { name: "Multicast", prefix: "ff00::/8", scope: "Group of listeners", text: "One packet to many hosts. ff02::1 is all nodes on the link and ff02::2 is all routers." };
  if ((first & 0xffc0) === 0xfe80)
    return { name: "Link-local", prefix: "fe80::/10", scope: "One link only", text: "Created automatically on every IPv6 interface and never routed. Neighbor discovery and routing protocols use it, and commands often need a zone index such as fe80::1%12 or fe80::1%eth0.", tone: "warning" };
  if ((first & 0xfe00) === 0xfc00)
    return { name: "Unique local", prefix: "fc00::/7 (in practice fd00::/8)", scope: "Inside your organization", text: "Private addresses, like RFC 1918 in IPv4. Routable inside your sites but not on the internet.", tone: "neutral" };
  if ((first & 0xe000) === 0x2000) {
    const doc = g[0] === 0x2001 && g[1] === 0x0db8;
    return {
      name: "Global unicast",
      prefix: "2000::/3 (starts with 2 or 3)",
      scope: "Internet-routable",
      text: doc
        ? "This one is inside 2001:db8::/32, which is reserved for documentation. It looks global, but real networks never use it."
        : "Publicly routable, like a public IPv4 address. This is what gives a host end-to-end IPv6 connectivity.",
      tone: "success",
    };
  }
  return { name: "Other or reserved", prefix: "Not one of the common types", scope: "Unusual", text: "This does not fall in the global, link-local, unique local or multicast ranges covered here." };
}

const samples = [
  { label: "2001:db8:acad:10::25", value: "2001:db8:acad:10::25" },
  { label: "fe80::1%…", value: "fe80::a00:27ff:fe4e:66a1" },
  { label: "fd12:3456:789a::10", value: "fd12:3456:789a::10" },
  { label: "ff02::1", value: "ff02::1" },
  { label: "::1", value: "::1" },
];

const rows = [
  ["Global unicast", "2000::/3", "Starts with 2 or 3"],
  ["Link-local", "fe80::/10", "Starts with fe8, fe9, fea or feb"],
  ["Unique local", "fc00::/7", "Starts with fc or fd"],
  ["Multicast", "ff00::/8", "Starts with ff"],
];

export function Ipv6AddressTypes() {
  const [value, setValue] = useState(samples[0].value);
  // Ignore a zone index such as %12 or %eth0 when classifying.
  const groups = parseIpv6(value.split("%")[0]);
  const kind = groups ? classify(groups) : null;

  return (
    <VisualFrame
      title="Which kind of IPv6 address is this?"
      caption="Read the first hextet. The leading digits give the type, and the type tells you the scope."
      description="Type or choose an IPv6 address and the diagram classifies it as global unicast, link-local, unique local, multicast, loopback or unspecified, shows the prefix and scope, and explains what that type is for. A table lists the prefix of each main type."
    >
      <div className="flex flex-wrap gap-2">
        {samples.map((item) => (
          <ChoiceButton key={item.value} pressed={value === item.value} onClick={() => setValue(item.value)}>
            <span className="font-mono">{item.label}</span>
          </ChoiceButton>
        ))}
      </div>
      <label className="mt-3 block text-[13px] font-medium text-foreground">
        IPv6 address
        <input
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={kind ? undefined : true}
          className={`${fieldClass} font-mono`}
        />
      </label>
      <div className="mt-3" aria-live="polite">
        {kind ? (
          <Detail tone={kind.tone}>
            <p className="font-semibold">
              {kind.name} <span className="font-mono font-normal">{kind.prefix}</span>
            </p>
            <p className="mt-1">Scope: {kind.scope}.</p>
            <p className="mt-1">{kind.text}</p>
          </Detail>
        ) : (
          <Detail tone="danger">Not a valid IPv6 address. Try a full address or a shortened one with a single ::.</Detail>
        )}
      </div>
      <table className="mt-3 w-full text-left text-[13px]">
        <caption className="mb-1 text-left font-semibold text-foreground">Quick reference</caption>
        <thead>
          <tr className="text-muted">
            <th className="py-1 pr-3 font-medium">Type</th>
            <th className="py-1 pr-3 font-medium">Prefix</th>
            <th className="py-1 font-medium">Looks like</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, prefix, looks]) => (
            <tr key={name} className={`border-t border-line ${kind?.name === name ? "bg-selected" : ""}`}>
              <td className="py-1 pr-3 text-foreground">{name}</td>
              <td className="py-1 pr-3 font-mono text-foreground">{prefix}</td>
              <td className="py-1 text-muted">{looks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </VisualFrame>
  );
}
