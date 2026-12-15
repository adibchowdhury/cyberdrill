"use client";

import { useState } from "react";
import { ChoiceButton, Detail, buttonClass, VisualFrame } from "@/components/visuals/frame";

type Conn = { id: string; client: string; port: number; note: string };

const server = "203.0.113.10";
const serverPort = 443;

const base: Conn[] = [
  { id: "a1", client: "198.51.100.7", port: 50312, note: "Laptop A, browser tab 1" },
  { id: "a2", client: "198.51.100.7", port: 50313, note: "Laptop A, browser tab 2" },
  { id: "b1", client: "192.0.2.44", port: 51877, note: "Laptop B, browser" },
];

export function SocketsConnections() {
  const [extra, setExtra] = useState(0);
  const [selected, setSelected] = useState("a1");
  const conns: Conn[] = [
    ...base,
    ...Array.from({ length: extra }, (_, i) => ({
      id: `x${i}`,
      client: "198.51.100.7",
      port: 50314 + i,
      note: "Laptop A, another new connection",
    })),
  ];
  const current = conns.find((conn) => conn.id === selected) ?? conns[0];
  const sameClient = conns.filter((conn) => conn.client === current.client && conn.id !== current.id);

  return (
    <VisualFrame
      title="One server port, many connections"
      caption="The server's address and port never change. The client's address and port tell the connections apart."
      description="A server listens on 203.0.113.10 port 443. Several TCP connections from two client addresses are listed, each with its own client port. Each connection is identified by five values: protocol, source IP, source port, destination IP and destination port. Selecting a connection shows its five values, and a button opens another connection that differs only by client port."
    >
      <div className="rounded-lg border border-line bg-background px-3 py-2 text-[13px]">
        <p className="font-semibold text-foreground">Server listening</p>
        <p className="font-mono text-foreground">
          TCP {server}:{serverPort}
        </p>
      </div>
      <p className="mt-3 text-[13px] font-semibold text-foreground">Connections to that one port (choose one)</p>
      <div className="mt-2 grid gap-2 min-[720px]:grid-cols-2">
        {conns.map((conn) => (
          <ChoiceButton key={conn.id} pressed={selected === conn.id} onClick={() => setSelected(conn.id)} className="w-full">
            <span className="block font-mono text-[13px]">
              {conn.client}:{conn.port}
            </span>
            <span className="block text-[12px] font-normal text-muted">{conn.note}</span>
          </ChoiceButton>
        ))}
      </div>
      <table className="mt-3 w-full text-left text-[13px]">
        <caption className="mb-1 text-left font-semibold text-foreground">The five values that identify the selected connection</caption>
        <tbody>
          {[
            ["Protocol", "TCP"],
            ["Source IP", current.client],
            ["Source port", String(current.port)],
            ["Destination IP", server],
            ["Destination port", String(serverPort)],
          ].map(([name, value]) => (
            <tr key={name} className="border-t border-line">
              <th scope="row" className="py-1 pr-3 font-medium text-muted">
                {name}
              </th>
              <td className="py-1 font-mono text-foreground">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3" aria-live="polite">
        <Detail>
          {sameClient.length > 0
            ? `${current.client} has ${sameClient.length + 1} connections to the same server port. Only the source port differs, and that is enough to keep each conversation separate.`
            : `${current.client} has just this one connection. A second one from the same address would get a different ephemeral source port.`}{" "}
          The server answers each one on port {serverPort}, so one listening port serves many clients.
        </Detail>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={extra >= 4} onClick={() => setExtra(extra + 1)}>
          Open another connection from 198.51.100.7
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={extra === 0}
          onClick={() => {
            setExtra(0);
            if (selected.startsWith("x")) setSelected("a1");
          }}
        >
          Reset
        </button>
      </div>
    </VisualFrame>
  );
}
