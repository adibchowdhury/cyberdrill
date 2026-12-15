"use client";

import { useId, useState } from "react";
import { ChoiceButton, fieldClass, VisualFrame } from "@/components/visuals/frame";
import { formatIPv4, inRange, maskFromPrefix, parseIPv4, toBits } from "@/components/visuals/ipv4-addressing-utils";

const scenarios = [
  { id: "local", label: "Same subnet", host: "10.0.10.57", prefix: 24, destination: "10.0.10.20", gateway: "10.0.10.1" },
  { id: "remote", label: "Another network", host: "10.0.10.57", prefix: 24, destination: "172.16.5.9", gateway: "10.0.10.1" },
  { id: "mask", label: "Mask too short", host: "10.0.10.57", prefix: 8, destination: "10.0.20.5", gateway: "10.0.10.1" },
  { id: "gateway", label: "Gateway off-subnet", host: "10.0.10.57", prefix: 24, destination: "172.16.5.9", gateway: "10.0.20.1" },
] as const;

function BitRow({ label, bits, prefix, other }: { label: string; bits: string; prefix: number; other: string }) {
  return (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-mono text-[13px]" aria-hidden="true">
        {[0, 8, 16, 24].map((start) => (
          <span key={start} className="flex">
            {bits
              .slice(start, start + 8)
              .split("")
              .map((bit, i) => {
                const position = start + i;
                const isNetwork = position < prefix;
                const differs = isNetwork && bit !== other[position];
                return (
                  <span
                    key={position}
                    className={`w-[1.1ch] border-b-2 text-center sm:w-[1.3ch] ${
                      differs ? "border-danger font-bold text-danger" : isNetwork ? "border-accent bg-selected text-foreground" : "border-transparent text-muted"
                    }`}
                  >
                    {bit}
                  </span>
                );
              })}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LocalOrGateway() {
  const hostId = useId();
  const prefixId = useId();
  const destId = useId();
  const gatewayId = useId();
  const [hostText, setHostText] = useState<string>(scenarios[0].host);
  const [prefix, setPrefix] = useState<number>(scenarios[0].prefix);
  const [destText, setDestText] = useState<string>(scenarios[0].destination);
  const [gatewayText, setGatewayText] = useState<string>(scenarios[0].gateway);
  const [scenario, setScenario] = useState<string>("local");

  const host = parseIPv4(hostText);
  const destination = parseIPv4(destText);
  const gateway = parseIPv4(gatewayText);
  const ready = host !== null && destination !== null && gateway !== null;
  const mask = maskFromPrefix(prefix);

  function pick(item: (typeof scenarios)[number]) {
    setScenario(item.id);
    setHostText(item.host);
    setPrefix(item.prefix);
    setDestText(item.destination);
    setGatewayText(item.gateway);
  }

  const bad = (value: number | null) => value === null;
  const local = ready ? inRange(host, destination, prefix) : false;
  const gatewayOk = ready ? inRange(host, gateway, prefix) : false;

  return (
    <VisualFrame
      title="Local delivery or default gateway?"
      caption="The host ANDs the mask with its own address and the destination. If the network portions match, it delivers directly. If not, it sends the packet to the gateway."
      description="Enter a host address, a prefix length, a destination and a default gateway, or pick a scenario. The diagram compares the first prefix-length bits of the host and the destination. If they match, the host ARPs for the destination and delivers locally. If they differ, the host ARPs for the default gateway. It also warns when the gateway is not on the host's subnet."
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Scenarios">
        {scenarios.map((item) => (
          <ChoiceButton key={item.id} pressed={scenario === item.id} onClick={() => pick(item)}>
            {item.label}
          </ChoiceButton>
        ))}
      </div>
      <div className="mt-3 grid gap-3 min-[640px]:grid-cols-2">
        <div>
          <label htmlFor={hostId} className="text-[13px] font-medium text-foreground">
            Host address
          </label>
          <input id={hostId} className={fieldClass} value={hostText} inputMode="decimal" autoComplete="off" aria-invalid={bad(host)} onChange={(e) => setHostText(e.target.value)} />
        </div>
        <div>
          <label htmlFor={prefixId} className="text-[13px] font-medium text-foreground">
            Prefix length: /{prefix} ({formatIPv4(mask)})
          </label>
          <input
            id={prefixId}
            type="range"
            min={0}
            max={32}
            value={prefix}
            aria-valuetext={`/${prefix}, mask ${formatIPv4(mask)}`}
            onChange={(e) => setPrefix(Number(e.target.value))}
            className="mt-3 h-6 w-full cursor-pointer accent-accent"
          />
        </div>
        <div>
          <label htmlFor={destId} className="text-[13px] font-medium text-foreground">
            Destination address
          </label>
          <input id={destId} className={fieldClass} value={destText} inputMode="decimal" autoComplete="off" aria-invalid={bad(destination)} onChange={(e) => setDestText(e.target.value)} />
        </div>
        <div>
          <label htmlFor={gatewayId} className="text-[13px] font-medium text-foreground">
            Default gateway
          </label>
          <input id={gatewayId} className={fieldClass} value={gatewayText} inputMode="decimal" autoComplete="off" aria-invalid={bad(gateway)} onChange={(e) => setGatewayText(e.target.value)} />
        </div>
      </div>
      {ready ? (
        <div className="mt-3 grid gap-3">
          <div className="grid gap-2 rounded-lg border border-line bg-background p-3 overflow-x-auto">
            <BitRow label={`Host ${formatIPv4(host)}`} bits={toBits(host)} prefix={prefix} other={toBits(destination)} />
            <BitRow label={`Destination ${formatIPv4(destination)}`} bits={toBits(destination)} prefix={prefix} other={toBits(host)} />
            <p className="text-[13px] text-muted">
              Underlined bits are the first {prefix} (network) bits. A bold red bit is a network bit that differs.
            </p>
          </div>
          <div aria-live="polite" className="grid gap-2">
            <div className={`rounded-lg border bg-background px-3 py-2 text-[13px] leading-5 ${local ? "border-success text-success-text" : "border-warning text-warning-text"}`}>
              <p className="font-semibold">
                {local
                  ? `Same network (${formatIPv4(host & mask)}/${prefix}): deliver directly.`
                  : `Different networks (${formatIPv4(host & mask)}/${prefix} vs ${formatIPv4(destination & mask)}/${prefix}): send to the default gateway.`}
              </p>
              <p className="mt-1 text-foreground">
                {local
                  ? `The host ARPs for ${formatIPv4(destination)} and puts the packet in a frame addressed to that host.`
                  : gatewayOk
                    ? `The host ARPs for the gateway ${formatIPv4(gateway)}. The packet keeps destination IP ${formatIPv4(destination)}, but the frame goes to the gateway's MAC address.`
                    : `The host cannot ARP for ${formatIPv4(gateway)} because it is not on its subnet, so off-subnet traffic fails.`}
              </p>
            </div>
            {!gatewayOk ? (
              <div className="rounded-lg border border-danger bg-background px-3 py-2 text-[13px] leading-5 text-danger">
                The default gateway {formatIPv4(gateway)} is not on the host&apos;s subnet {formatIPv4(host & mask)}/{prefix}. The gateway must be on the same subnet as the host.
              </div>
            ) : null}
            {scenario === "mask" && local ? (
              <div className="rounded-lg border border-warning bg-background px-3 py-2 text-[13px] leading-5 text-warning-text">
                With a /8 mask the host believes 10.0.20.5 is local. If the real subnet is a /24, that packet is never sent to the gateway and the host reaches nothing on 10.0.20.0.
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          Each address must be four numbers from 0 to 255 separated by dots.
        </p>
      )}
    </VisualFrame>
  );
}
