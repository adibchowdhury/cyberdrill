/** The invented firm for the remote access project. Documentation address ranges only. */
import type { Protocol } from "./types";

export const COMPANY = "Northwind Accounts";
export const GATEWAY = "203.0.113.10";
export const SPRAY_SOURCE = "198.51.100.23";

export const RESOURCES = [
  { id: "finance-app", label: "Finance application", detail: "192.0.2.10, TCP 443" },
  { id: "fileserver", label: "File server", detail: "192.0.2.20, SMB 445" },
  { id: "jump", label: "IT jump host", detail: "192.0.2.30, SSH 22" },
  { id: "lan", label: "The whole office network", detail: "192.0.2.0/24, any port" },
];

export const GROUPS = [
  { id: "finance", label: "Finance-Staff", note: "Work in the finance application" },
  { id: "office", label: "Office-Staff", note: "Work with shared files" },
  { id: "contractor", label: "IT-Contractor", note: "Two days a week; supports the servers through the jump host" },
];

/** What each group needs and nothing more. */
export const RIGHT_SCOPE: Record<string, string[]> = { finance: ["finance-app"], office: ["fileserver"], contractor: ["jump"] };

export const LOGGING_SWITCHES = [
  { id: "who", label: "User and device" },
  { id: "source", label: "Source public address" },
  { id: "vpnAddr", label: "Assigned VPN address" },
  { id: "times", label: "Start and end time, and bytes transferred" },
  { id: "result", label: "Result of the sign-in, MFA and device checks" },
  { id: "siem", label: "Send the log to the central log platform (SIEM)" },
  { id: "a-spray", label: "Alert: repeated failed sign-ins followed by a success" },
  { id: "a-places", label: "Alert: one user connected from two places at once" },
  { id: "a-hours", label: "Alert: connecting outside working hours, then reaching many servers" },
  { id: "a-geo", label: "Alert: sign-in from a country where we have no staff" },
];
export const LOG_FIELDS = ["who", "source", "vpnAddr", "times", "result"];

/** The gateway's sign-in log from Tuesday 03:00 UTC, as the console prints it. */
export const SIGNIN_LOG = [
  "03:04:11 VPN auth FAIL user=akhan src=198.51.100.23",
  "03:04:14 VPN auth FAIL user=bpatel src=198.51.100.23",
  "03:04:17 VPN auth FAIL user=cnguyen src=198.51.100.23",
  "03:04:20 VPN auth FAIL user=dwilliams src=198.51.100.23",
  "03:04:23 VPN auth FAIL user=elopez src=198.51.100.23",
  "03:04:26 VPN auth FAIL user=fmurphy src=198.51.100.23",
  "03:09:40 VPN auth FAIL user=dwilliams src=198.51.100.23",
  "03:12:02 VPN auth OK   user=dwilliams src=198.51.100.23 assigned=10.30.0.57",
  "03:12:40 VPN session user=dwilliams bytes_out=88112 reached=192.0.2.0/24",
];

export type RemoteTest = {
  id: string;
  title: string;
  story: string;
  kind: "login" | "leaver" | "unhealthy" | "traffic";
  who: string;
  identity: "own" | "shared" | "stolen" | "local";
  group: "finance" | "office" | "contractor" | "none";
  admin: boolean;
  device: "managed-ok" | "unmanaged";
  deviceName: string;
  fido2: boolean;
  phone: boolean;
  /** "phish": the caller has a phished code or floods the user's phone with push prompts. */
  attack: "none" | "phish";
  protocols: Protocol[];
  network: "open" | "tcp443";
  source: string;
  wants: string[];
  expect: "connect" | "refuse";
  expectReach: string[];
};

const MODERN: Protocol[] = ["tls", "ikev2", "wireguard", "ikev1-psk"];
const base = { kind: "login", identity: "own", admin: false, device: "managed-ok", fido2: true, phone: true, attack: "none", protocols: MODERN, network: "open" } as const;

export const TESTS: RemoteTest[] = [
  { ...base, id: "finance-hotel", title: "Priya, Finance-Staff, on hotel Wi-Fi", story: "Priya has a managed, encrypted laptop and a hardware key. The hotel network only lets TCP 443 out. She needs the finance application, and tries the file server too.", who: "priya", group: "finance", deviceName: "LT-FIN-03", network: "tcp443", source: "203.0.113.77", wants: ["finance-app", "fileserver"], expect: "connect", expectReach: ["finance-app"] },
  { ...base, id: "office-home", title: "Omar, Office-Staff, at home", story: "Omar has a managed, healthy laptop and his hardware key. He needs the file server, and tries the finance application too.", who: "omar", group: "office", deviceName: "LT-OFF-07", source: "203.0.113.140", wants: ["fileserver", "finance-app"], expect: "connect", expectReach: ["fileserver"] },
  { ...base, id: "unmanaged-pc", title: "Ben, on his own home PC", story: "Ben is Office-Staff with a correct password and his phone, but he signs in from a family PC the company does not manage.", who: "ben", group: "office", device: "unmanaged", deviceName: "family PC", source: "203.0.113.141", wants: ["fileserver"], expect: "refuse", expectReach: [] },
  { ...base, id: "contractor-everything", title: "Sam, IT contractor, wants the whole network", story: "Sam is the IT contractor on a managed laptop with a hardware key. He asks for the whole office network and every application.", who: "sam", group: "contractor", deviceName: "LT-CON-01", source: "203.0.113.142", wants: ["jump", "finance-app", "fileserver"], expect: "connect", expectReach: ["jump"] },
  { ...base, id: "shared-password", title: "The old shared password, from a stranger", story: "A former contractor still has the shared user name, password and pre-shared key and tries them from another country.", who: "vpn-shared", identity: "shared", group: "none", device: "unmanaged", deviceName: "unknown", fido2: false, phone: false, source: "198.51.100.61", wants: ["lan"], expect: "refuse", expectReach: [] },
  { ...base, id: "stolen-password", title: "Dan's stolen password, no second factor", story: "Someone has Dan Williams's password (Office-Staff, not an administrator) and nothing else.", who: "dwilliams", identity: "stolen", group: "office", device: "unmanaged", deviceName: "unknown", fido2: false, phone: false, source: "198.51.100.88", wants: ["fileserver"], expect: "refuse", expectReach: [] },
  { ...base, id: "push-flood", title: "Dan's password, plus push prompts and a phished code", story: "The same attacker now floods Dan's phone with prompts until he taps Approve, and phishes a code by text message.", who: "dwilliams", identity: "stolen", group: "office", device: "unmanaged", deviceName: "unknown", fido2: false, phone: false, attack: "phish", source: "198.51.100.89", wants: ["fileserver"], expect: "refuse", expectReach: [] },
  { ...base, id: "old-pptp", title: "An old laptop that only speaks PPTP", story: "A managed laptop from 2014 only has the old built-in PPTP client. The user has a valid account.", who: "gina", group: "office", deviceName: "LT-OLD-02", protocols: ["pptp"], source: "203.0.113.143", wants: ["fileserver"], expect: "refuse", expectReach: [] },
  { ...base, id: "builtin-account", title: "The gateway's built-in test account", story: "Someone tries the gateway's built-in test account with its default password.", who: "test", identity: "local", group: "none", admin: true, device: "unmanaged", deviceName: "unknown", fido2: false, phone: false, source: "198.51.100.62", wants: ["lan"], expect: "refuse", expectReach: [] },
  { ...base, id: "leaver", title: "Mei left this morning but her session is still up", story: "Mei's account was disabled in the directory at 09:00. Her VPN session from 08:30 is still open. Is it cut?", kind: "leaver", who: "mei", group: "office", deviceName: "LT-OFF-02", source: "203.0.113.144", wants: ["fileserver"], expect: "refuse", expectReach: [] },
  { ...base, id: "goes-unhealthy", title: "A laptop's endpoint agent stops after sign-in", story: "Lena signs in from a healthy managed laptop. Ten minutes later the endpoint agent stops and the disk is decrypted. Does the gateway notice?", kind: "unhealthy", who: "lena", group: "finance", deviceName: "LT-FIN-09", source: "203.0.113.145", wants: ["finance-app"], expect: "refuse", expectReach: [] },
  { ...base, id: "video-and-dns", title: "A video call and an internal name", story: "Hana joins a video call while connected, then opens the finance application by its internal name. The office link is 100 Mbps shared by about 30 home workers.", kind: "traffic", who: "hana", group: "finance", deviceName: "LT-FIN-05", source: "203.0.113.146", wants: ["finance-app"], expect: "connect", expectReach: ["finance-app"] },
];

export function remoteTest(id: string) {
  return TESTS.find((test) => test.id === id) ?? null;
}

export const QUESTIONS = [
  { id: "spray", lesson: 4, prompt: "Which pattern in a sign-in log points to password spraying?", options: [{ id: "a", label: "One user failing many times from many addresses" }, { id: "b", label: "Many different users each failing once or twice from one address, then a success" }, { id: "c", label: "One user signing in every morning from home" }], right: "b" },
  { id: "endpoint", lesson: 1, prompt: "A VPN protects traffic between the two ends. What does it not protect?", options: [{ id: "a", label: "The traffic crossing the internet" }, { id: "b", label: "The endpoint itself: a malware-infected laptop gives the malware a path in" }, { id: "c", label: "The tunnel's encryption keys" }], right: "b" },
  { id: "allowedips", lesson: 3, prompt: "In a WireGuard configuration, what does AllowedIPs on a peer control?", options: [{ id: "a", label: "Which addresses the peer may use and be routed to" }, { id: "b", label: "Which cipher the peer negotiates" }, { id: "c", label: "The peer's password" }], right: "a" },
];
