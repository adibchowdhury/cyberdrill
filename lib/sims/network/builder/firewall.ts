import { formatIp, networkOf, parseIp } from "../addressing";
import type { AclRule, NetMatch, Proto } from "./types";

/** A packet as a firewall sees it: protocol, addresses and, for TCP and UDP, the server's port. */
export type Packet = { proto: Proto; src: number; dst: number; port?: number };

const matchesNet = (net: NetMatch, ip: number) => net.any || networkOf(ip, net.prefix) === networkOf(parseIp(net.ip)!, net.prefix);

export function ruleMatches(rule: AclRule, packet: Packet): boolean {
  if (rule.proto !== "ip" && rule.proto !== packet.proto) return false;
  if (!matchesNet(rule.src, packet.src) || !matchesNet(rule.dst, packet.dst)) return false;
  return rule.port === undefined || rule.port === packet.port;
}

/** The first matching rule decides; a packet no rule matches is dropped (the implicit deny at the end of the list). */
export function decide(rules: AclRule[], packet: Packet): { allowed: boolean; line: number | null } {
  const index = rules.findIndex((rule) => ruleMatches(rule, packet));
  if (index < 0) return { allowed: false, line: null };
  return { allowed: rules[index].action === "permit", line: index + 1 };
}

export const WELL_KNOWN: Record<string, string> = {
  "tcp/22": "ssh",
  "tcp/25": "smtp",
  "tcp/53": "domain",
  "udp/53": "domain",
  "tcp/80": "http",
  "tcp/110": "pop3",
  "udp/123": "ntp",
  "tcp/143": "imap",
  "tcp/389": "ldap",
  "tcp/443": "https",
  "tcp/445": "microsoft-ds",
  "tcp/587": "submission",
  "tcp/1433": "ms-sql-s",
  "tcp/3306": "mysql",
  "tcp/3389": "ms-wbt-server",
  "tcp/5432": "postgresql",
};

const hostMatch = (ip: string): NetMatch => ({ any: false, ip, prefix: 32 });

function maskLength(text: string): number | null {
  if (!/^\d{1,2}$/.test(text)) return null;
  const length = Number(text);
  return length >= 0 && length <= 32 ? length : null;
}

/** `any`, `host 10.0.0.5` or `10.0.0.0/24` starting at `tokens[at]`, with the index after it. */
function parseNet(tokens: string[], at: number): { net: NetMatch; next: number } | null {
  const word = tokens[at]?.toLowerCase();
  if (!word) return null;
  if (word === "any") return { net: { any: true }, next: at + 1 };
  if (word === "host") {
    const ip = tokens[at + 1];
    return ip && parseIp(ip) !== null ? { net: hostMatch(ip), next: at + 2 } : null;
  }
  const [address, length] = word.split("/");
  const prefix = length === undefined ? null : maskLength(length);
  if (parseIp(address) === null || prefix === null) return null;
  return { net: { any: false, ip: formatIp(networkOf(parseIp(address)!, prefix)), prefix }, next: at + 1 };
}

export type ParsedRule = { rule: AclRule } | { error: string };

/**
 * The words after `access-list <name>`: `permit|deny tcp|udp|icmp|ip <source> <destination> [eq <port>] [remark <text>]`,
 * where a source or destination is `any`, `host <ip>` or `<network>/<length>`.
 */
export function parseRule(tokens: string[]): ParsedRule {
  const action = tokens[0]?.toLowerCase();
  if (action !== "permit" && action !== "deny") return { error: "% Invalid input detected at '^' marker.\n" };
  const proto = tokens[1]?.toLowerCase();
  if (proto !== "tcp" && proto !== "udp" && proto !== "icmp" && proto !== "ip") return { error: "% Invalid input detected at '^' marker.\n" };
  const src = parseNet(tokens, 2);
  const dst = src ? parseNet(tokens, src.next) : null;
  if (!src || !dst) return { error: "% Invalid input detected at '^' marker.\n" };
  let at = dst.next;
  let port: number | undefined;
  if (tokens[at]?.toLowerCase() === "eq") {
    const value = tokens[at + 1];
    if (proto !== "tcp" && proto !== "udp") return { error: "% A port can be set only for tcp or udp.\n" };
    if (!value || !/^\d{1,5}$/.test(value) || Number(value) < 1 || Number(value) > 65535) return { error: "% Invalid input detected at '^' marker.\n" };
    port = Number(value);
    at += 2;
  }
  let remark: string | undefined;
  if (tokens[at]?.toLowerCase() === "remark") {
    remark = tokens.slice(at + 1).join(" ").trim();
    if (!remark) return { error: "% Incomplete command.\n" };
    at = tokens.length;
  }
  if (at < tokens.length) return { error: "% Invalid input detected at '^' marker.\n" };
  return { rule: { action, proto, src: src.net, dst: dst.net, ...(port === undefined ? {} : { port }), ...(remark === undefined ? {} : { remark: remark.slice(0, 80) }) } };
}

const showNet = (net: NetMatch) => (net.any ? "any" : net.prefix === 32 ? `host ${net.ip}` : `${net.ip}/${net.prefix}`);

export function formatRule(rule: AclRule): string {
  const port = rule.port === undefined ? "" : ` eq ${rule.port}`;
  const remark = rule.remark ? ` remark ${rule.remark}` : "";
  return `${rule.action} ${rule.proto} ${showNet(rule.src)} ${showNet(rule.dst)}${port}${remark}`;
}
