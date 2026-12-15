"use client";

import { useState } from "react";
import { ChoiceButton, Detail, StepControls, VisualFrame } from "@/components/visuals/frame";

type Step = { label: string; host: string; router: string; text: string; tone?: "neutral" | "success" | "warning" };

const prefix = "2001:db8:acad:10";
const ll = "fe80::a00:27ff:fe4e:66a1";
const global = `${prefix}:7c1e:42d9:b3a0:19f5`;

const start: Step[] = [
  { label: "Link up", host: "No IPv6 address yet", router: "fe80::1", text: "The host's interface comes up. It has no IPv6 address and does not know the network prefix." },
  { label: "Link-local", host: `Link-local ${ll} (tentative)`, router: "fe80::1", text: "The host makes its own fe80::/10 address with no help from anyone. Before using it, it checks that no neighbor already has it (duplicate address detection)." },
  { label: "Router Solicitation", host: `${ll}`, router: "fe80::1", text: "The host sends a Router Solicitation (ICMPv6 type 133) to ff02::2, all routers on the link: any router out there, please announce yourself." },
  { label: "Router Advertisement", host: `${ll}`, router: "fe80::1", text: `The router replies with a Router Advertisement (ICMPv6 type 134) from its link-local address. It carries the prefix ${prefix}::/64, the lifetime, and the M and O flags. Routers also send these unprompted at regular intervals.` },
];

const scenarios: Record<string, { label: string; steps: Step[] }> = {
  slaac: {
    label: "SLAAC only",
    steps: [
      ...start.slice(0, 3),
      { ...start[3], text: `${start[3].text} Here A=1 (hosts may self-configure) and M=0, O=0.` },
      { label: "Global address", host: `Global ${global}`, router: "fe80::1", text: `The host appends a 64-bit interface identifier to the advertised /64 prefix. Modern systems use a random identifier for privacy rather than one derived from the MAC address. Duplicate address detection runs again before the address is used.` },
      { label: "Gateway set", host: `Global ${global}`, router: "fe80::1", text: "The router's link-local address, taken from the RA, becomes the default gateway. No DHCP server was involved. DNS servers would need another source (an RA option or DHCPv6).", tone: "success" },
    ],
  },
  stateless: {
    label: "SLAAC + stateless DHCPv6",
    steps: [
      ...start.slice(0, 3),
      { ...start[3], text: `${start[3].text} Here A=1 and O=1: self-configure the address, but ask DHCPv6 for other settings.` },
      { label: "Global address", host: `Global ${global}`, router: "fe80::1", text: "The address is still built with SLAAC, exactly as before. The gateway is the router's link-local address from the RA." },
      { label: "DHCPv6 Information-Request", host: `Global ${global}`, router: "DHCPv6 server", text: "The host sends an Information-Request (UDP port 547, to ff02::1:2) and gets back extras such as DNS servers and the domain name. The server hands out no address and keeps no lease.", tone: "success" },
    ],
  },
  stateful: {
    label: "Stateful DHCPv6",
    steps: [
      ...start.slice(0, 3),
      { ...start[3], text: `${start[3].text} Here M=1: addresses come from DHCPv6. The RA still supplies the gateway, and A=0 on the prefix tells hosts not to use SLAAC for it.` },
      { label: "Solicit / Advertise", host: `${ll}`, router: "DHCPv6 server", text: "The host multicasts a Solicit to ff02::1:2. A DHCPv6 server answers with an Advertise offering an address." },
      { label: "Request / Reply", host: "Address from DHCPv6", router: "DHCPv6 server", text: "The host sends a Request and the server confirms with a Reply that holds the lease, similar to IPv4 DHCP. The default gateway still comes from the RA, never from DHCPv6.", tone: "success" },
    ],
  },
};

export function SlaacSequence() {
  const [scenario, setScenario] = useState<keyof typeof scenarios>("slaac");
  const [step, setStep] = useState(0);
  const story = scenarios[scenario];
  const current = story.steps[step];

  return (
    <VisualFrame
      title="How a host configures IPv6 on its own"
      caption="The Router Advertisement tells the host which method to use through its flags. The default gateway always comes from the RA."
      description="A host brings up an interface, creates a link-local address, sends a Router Solicitation, and receives a Router Advertisement. Three scenarios then show SLAAC building a global address, SLAAC plus stateless DHCPv6 for DNS settings, and stateful DHCPv6 assigning the address."
    >
      <div className="flex flex-wrap gap-2">
        {Object.entries(scenarios).map(([id, item]) => (
          <ChoiceButton
            key={id}
            pressed={scenario === id}
            onClick={() => {
              setScenario(id);
              setStep(0);
            }}
          >
            {item.label}
          </ChoiceButton>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px]">
        <div className="min-w-0 rounded-lg border border-line bg-background px-2 py-2">
          <p className="font-semibold text-foreground">Host</p>
          <p className="break-all font-mono text-muted">{current.host}</p>
        </div>
        <p className="max-w-28 text-center font-mono text-foreground">{current.label}</p>
        <div className="min-w-0 rounded-lg border border-line bg-background px-2 py-2">
          <p className="font-semibold text-foreground">{current.router === "DHCPv6 server" ? "Server" : "Router"}</p>
          <p className="break-all font-mono text-muted">{current.router}</p>
        </div>
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail tone={current.tone}>{current.text}</Detail>
      </div>
      <div className="mt-3">
        <StepControls step={step} total={story.steps.length} onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} />
      </div>
    </VisualFrame>
  );
}
