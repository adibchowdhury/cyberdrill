import type { Os } from "./types";

export const OFFICE_SUBNET = "192.168.1.0/24";
export const OFFICE_GATEWAY = "192.168.1.1";
export const INTERNET_NAME = "example.com";
export const INTERNET_IP = "192.0.2.10";
export const SNAPSHOT_NAME = "clean-install";

export const OS_LABEL: Record<Os, string> = { windows: "Windows client", ubuntu: "Ubuntu", analyst: "Analyst machine" };

/** What each machine's open ports look like to `nmap -sV`. */
export const SERVICES: Record<Os, { port: number; service: string; version: string }[]> = {
  windows: [
    { port: 135, service: "msrpc", version: "Microsoft Windows RPC" },
    { port: 445, service: "microsoft-ds?", version: "" },
  ],
  ubuntu: [{ port: 22, service: "ssh", version: "OpenSSH 8.9p1 Ubuntu 3ubuntu0.10 (Ubuntu Linux; protocol 2.0)" }],
  analyst: [{ port: 22, service: "ssh", version: "OpenSSH 8.9p1 Ubuntu 3ubuntu0.10 (Ubuntu Linux; protocol 2.0)" }],
};

export const RULE_CHOICES: { id: string; text: string; good: boolean }[] = [
  { id: "isolated", text: "The lab network is isolated: no bridged adapters and no route to the office network.", good: true },
  { id: "own-targets", text: "Only my own lab machines are ever scanned or tested. Anything else needs written permission first.", good: true },
  { id: "snapshot-first", text: "Take a snapshot before every risky exercise.", good: true },
  { id: "malware-isolated", text: "Suspicious files are opened only in an isolated VM with no shared folders and no shared clipboard.", good: true },
  { id: "no-real-data", text: "No real credentials, personal data or work files in the lab, and a unique lab password.", good: true },
  { id: "usual-password", text: "Use my usual password on every lab machine so I do not forget it.", good: false },
  { id: "verbal-yes", text: "A friend's verbal yes is enough to test their network.", good: false },
  { id: "bridge-briefly", text: "Bridged networking is fine for a quick test if I switch it off afterwards.", good: false },
];

const PRIVATE = [/^10\.\d{1,3}\.\d{1,3}\.0\/24$/, /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.0\/24$/, /^192\.168\.\d{1,3}\.0\/24$/];

/** Returns the problem with a subnet, or null when it is a private /24 such as 192.168.56.0/24. */
export function subnetProblem(subnet: string): string | null {
  if (!/^\d{1,3}(\.\d{1,3}){3}\/24$/.test(subnet)) return "Write the subnet as a /24, for example 192.168.56.0/24.";
  const octets = subnet.slice(0, subnet.indexOf("/")).split(".").map(Number);
  if (octets.some((octet) => octet > 255)) return "Each part of an address is 0 to 255.";
  if (!PRIVATE.some((pattern) => pattern.test(subnet))) return "Use a private range (10.x.x.0/24, 172.16-31.x.0/24 or 192.168.x.0/24) so lab traffic can never be routed to the internet.";
  return null;
}
