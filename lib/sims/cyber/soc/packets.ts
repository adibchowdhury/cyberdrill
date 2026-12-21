import type { Packet } from "./types";

export type FilterResult = { ok: true; packets: Packet[] } | { ok: false; error: string };

type Predicate = (packet: Packet) => boolean;

function atom(text: string): Predicate | string {
  const trimmed = text.trim();
  const protocols: Record<string, Predicate> = {
    tcp: (p) => p.proto === "TCP",
    udp: (p) => p.proto === "UDP",
    dns: (p) => p.app === "dns",
    http: (p) => p.app === "http",
    tls: (p) => p.app === "tls",
    ssh: (p) => p.app === "ssh",
  };
  if (trimmed.toLowerCase() in protocols) return protocols[trimmed.toLowerCase()];
  const compare = /^([a-z.]+)\s*(==|!=)\s*(.+)$/i.exec(trimmed);
  if (compare) {
    const [, field, op, raw] = compare;
    const value = raw.replace(/^"(.*)"$/, "$1");
    const test = (packet: Packet): boolean | null => {
      switch (field.toLowerCase()) {
        case "ip.addr": return packet.src === value || packet.dst === value;
        case "ip.src": return packet.src === value;
        case "ip.dst": return packet.dst === value;
        case "tcp.port": return packet.proto === "TCP" && (String(packet.sport) === value || String(packet.dport) === value);
        case "udp.port": return packet.proto === "UDP" && (String(packet.sport) === value || String(packet.dport) === value);
        case "tcp.stream": return String(packet.stream) === value;
        default: return null;
      }
    };
    if (test({ no: 0, time: "", src: "", sport: 0, dst: "", dport: 0, proto: "TCP", app: "none", stream: 0, info: "", payload: "" }) === null) return `Unknown field "${field}". Supported: ip.addr, ip.src, ip.dst, tcp.port, udp.port, tcp.stream.`;
    return (packet) => (op === "==" ? test(packet) === true : test(packet) !== true);
  }
  const contains = /^frame\s+contains\s+"(.*)"$/i.exec(trimmed);
  if (contains) return (packet) => `${packet.info} ${packet.payload}`.toLowerCase().includes(contains[1].toLowerCase());
  return `Cannot read "${trimmed}". Try ip.addr == 10.0.0.1, tcp.port == 22, dns, http or frame contains "text".`;
}

/** A small display filter in the style of packet analyzers: atoms joined with && (or "and"). */
export function filterPackets(packets: Packet[], filter: string): FilterResult {
  const text = filter.trim();
  if (!text) return { ok: true, packets };
  if (/\|\||\bor\b/i.test(text)) return { ok: false, error: "|| and or are not supported in this simulation. Join conditions with && and filter again for the other side." };
  const predicates: Predicate[] = [];
  for (const part of text.split(/&&|\band\b/i)) {
    const result = atom(part);
    if (typeof result === "string") return { ok: false, error: result };
    predicates.push(result);
  }
  return { ok: true, packets: packets.filter((packet) => predicates.every((predicate) => predicate(packet))) };
}

/** Follow stream: every packet of one TCP/UDP conversation, in order, with the text it carried. */
export function followStream(packets: Packet[], stream: number) {
  const inStream = packets.filter((packet) => packet.stream === stream);
  const first = inStream[0];
  return { packets: inStream, lines: inStream.filter((packet) => packet.payload).map((packet) => ({ fromClient: first ? packet.src === first.src : true, text: packet.payload })) };
}
