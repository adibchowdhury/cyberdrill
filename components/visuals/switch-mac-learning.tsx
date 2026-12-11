"use client";

import { useState } from "react";
import { buttonClass, Detail, fieldClass, VisualFrame } from "@/components/visuals/frame";

const hosts = [
  { id: "A", port: 1, mac: "00:15:5d:0a:14:2c" },
  { id: "B", port: 2, mac: "00:15:5d:0a:14:3d" },
  { id: "C", port: 3, mac: "00:15:5d:0a:14:4e" },
  { id: "D", port: 4, mac: "00:15:5d:0a:14:5f" },
];

type Row = { mac: string; port: number };

export function SwitchMacLearning() {
  const [sender, setSender] = useState("A");
  const [receiver, setReceiver] = useState("B");
  const [table, setTable] = useState<Row[]>([]);
  const [ports, setPorts] = useState<number[]>([]);
  const [message, setMessage] = useState("Pick a sender and a receiver, then press Send.");

  function send() {
    if (sender === receiver) return;
    const source = hosts.find((host) => host.id === sender);
    const dest = hosts.find((host) => host.id === receiver);
    if (!source || !dest) return;
    const known = table.find((row) => row.mac === dest.mac);
    setTable([...table.filter((row) => row.mac !== source.mac), { mac: source.mac, port: source.port }]);
    if (known) {
      setPorts([known.port]);
      setMessage(`Learned ${source.mac} on port ${source.port}. The destination is known, so the frame goes only to port ${known.port}.`);
      return;
    }
    setPorts(hosts.filter((host) => host.port !== source.port).map((host) => host.port));
    setMessage(`Learned ${source.mac} on port ${source.port}. The destination is unknown, so the switch floods the frame out of every other port.`);
  }

  function clearTable() {
    setTable([]);
    setPorts([]);
    setMessage("MAC address table cleared. The next frame will be flooded until the switch learns again.");
  }

  return (
    <VisualFrame
      title="How a switch learns"
      caption="The switch records the source MAC and the port it arrived on, then forwards or floods."
      description="A switch with four ports and hosts A through D. Send a frame to learn the source MAC. An unknown destination is flooded out of every other port. A known destination goes to one port. Clear table resets learning."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-2">
        <label className="text-[13px] font-medium text-foreground">
          Sender
          <select className={fieldClass} value={sender} onChange={(event) => setSender(event.target.value)}>
            {hosts.map((host) => (
              <option key={host.id} value={host.id}>
                Host {host.id} · port {host.port}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[13px] font-medium text-foreground">
          Receiver
          <select className={fieldClass} value={receiver} onChange={(event) => setReceiver(event.target.value)}>
            {hosts.map((host) => (
              <option key={host.id} value={host.id}>
                Host {host.id} · port {host.port}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={send} disabled={sender === receiver}>
          Send
        </button>
        <button type="button" className={buttonClass} onClick={clearTable}>
          Clear table
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 min-[720px]:grid-cols-4">
        {hosts.map((host) => {
          const hears = ports.includes(host.port);
          return (
            <div key={host.id} className={`rounded-lg border px-2 py-2 ${hears ? "border-accent bg-selected" : "border-line bg-background"}`}>
              <p className="text-sm font-semibold text-foreground">
                Host {host.id}
                <span className="ml-1 font-normal text-muted">port {host.port}</span>
              </p>
              <p className="mt-1 font-mono text-[13px] text-accent">{host.mac}</p>
              <p className="mt-1 text-[13px] text-muted">{hears ? "Frame copy" : "Quiet"}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-0 text-left text-[13px]">
          <caption className="mb-1 text-left font-semibold text-foreground">MAC address table</caption>
          <thead>
            <tr className="text-muted">
              <th className="py-1 pr-3 font-medium">MAC address</th>
              <th className="py-1 font-medium">Port</th>
            </tr>
          </thead>
          <tbody>
            {table.length === 0 ? (
              <tr>
                <td className="py-1 text-muted" colSpan={2}>
                  Empty. The switch has not learned any addresses.
                </td>
              </tr>
            ) : (
              table.map((row) => (
                <tr key={row.mac} className="border-t border-line">
                  <td className="py-1 pr-3 font-mono text-accent">{row.mac}</td>
                  <td className="py-1">{row.port}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail>{sender === receiver ? "Choose two different hosts." : message}</Detail>
      </div>
    </VisualFrame>
  );
}
