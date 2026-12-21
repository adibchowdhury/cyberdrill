import type { FwRule, Probe } from "./types";

export function parseIp(value: string) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

/** "any", an address, or a CIDR block. Returns an error message or null. */
export function validateAddress(value: string) {
  if (value === "any") return null;
  const [address, bits, extra] = value.split("/");
  if (extra !== undefined || parseIp(address) === null) return `"${value}" is not an address, a CIDR block or "any".`;
  if (bits !== undefined && !(/^\d+$/.test(bits) && Number(bits) >= 0 && Number(bits) <= 32)) return `"${value}" has an invalid prefix length.`;
  return null;
}

export function addressMatches(rule: string, ip: string) {
  if (rule === "any") return true;
  const [base, bits] = rule.split("/");
  const target = parseIp(ip);
  const network = parseIp(base);
  if (target === null || network === null) return false;
  const length = bits === undefined ? 32 : Number(bits);
  if (length === 0) return true;
  const mask = (0xffffffff << (32 - length)) >>> 0;
  return ((target & mask) >>> 0) === ((network & mask) >>> 0);
}

export function validatePort(value: string) {
  if (value === "any") return null;
  const match = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(value);
  if (!match) return `"${value}" is not a port, a port range or "any".`;
  const low = Number(match[1]);
  const high = match[2] === undefined ? low : Number(match[2]);
  if (low < 1 || high > 65535 || low > high) return `"${value}" is out of range.`;
  return null;
}

function portMatches(rule: string, port: number) {
  if (rule === "any") return true;
  const [low, high] = rule.split("-").map(Number);
  return port >= low && port <= (high ?? low);
}

/** First matching rule wins, top to bottom. With no match the packet is dropped (implicit deny). */
export function evaluate(rules: FwRule[], probe: Pick<Probe, "proto" | "src" | "dst" | "port">) {
  for (const [index, rule] of rules.entries()) {
    if (rule.proto !== "any" && rule.proto !== probe.proto) continue;
    if (!addressMatches(rule.src, probe.src) || !addressMatches(rule.dst, probe.dst) || !portMatches(rule.port, probe.port)) continue;
    return { action: rule.action, rule: index + 1 };
  }
  return { action: "deny" as const, rule: null };
}
