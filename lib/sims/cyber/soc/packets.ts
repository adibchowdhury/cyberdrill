import type { Packet } from "./types";

export type FilterResult = { ok: true; packets: Packet[] } | { ok: false; error: string };

type Predicate = (packet: Packet) => boolean;

const ipv4 = (text: string) => {
  const parts = text.split(".").map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3] : null;
};

/** An address matches a plain address or an a.b.c.d/n network. */
function addressMatches(address: string, value: string) {
  const slash = value.indexOf("/");
  if (slash < 0) return address === value;
  const bits = Number(value.slice(slash + 1));
  const base = ipv4(value.slice(0, slash));
  const candidate = ipv4(address);
  if (base === null || candidate === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return ((base & mask) >>> 0) === ((candidate & mask) >>> 0);
}

function atom(text: string): Predicate | string {
  let trimmed = text.trim();
  const negated = /^!\s*\((.*)\)$/.exec(trimmed);
  if (negated) {
    const inner = atom(negated[1]);
    return typeof inner === "string" ? inner : (packet) => !inner(packet);
  }
  trimmed = trimmed.replace(/^\((.*)\)$/, "$1");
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
        case "ip.addr": return addressMatches(packet.src, value) || addressMatches(packet.dst, value);
        case "ip.src": return addressMatches(packet.src, value);
        case "ip.dst": return addressMatches(packet.dst, value);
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
  return `Cannot read "${trimmed}". Try ip.addr == 10.0.0.1, !(ip.dst == 10.0.0.0/8), tcp.port == 22, dns, http or frame contains "text".`;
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
