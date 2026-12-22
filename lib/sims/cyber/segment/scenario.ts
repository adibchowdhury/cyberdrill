/** The invented office for the segmentation project. Documentation address ranges only. */

export const COMPANY = "Northwind Accounts";

export type Device = { id: string; label: string; address: string; listens: number[]; right: string };

export const DEVICES: Device[] = [
  { id: "laptops", label: "Staff laptops and desktops (LT-ACC-12 is the one you test from)", address: "192.0.2.57", listens: [], right: "users" },
  { id: "fileserver", label: "File server and domain controller", address: "198.51.100.10", listens: [53, 135, 445, 3389], right: "servers" },
  { id: "webdb", label: "Database server behind the public website", address: "198.51.100.20", listens: [22, 3389, 5432], right: "data" },
  { id: "consoles", label: "Switch, firewall and hypervisor management consoles", address: "203.0.113.200", listens: [22, 443], right: "management" },
  { id: "phones", label: "Visitors' phones on the guest Wi-Fi", address: "192.0.2.150", listens: [], right: "guest" },
  { id: "cameras", label: "Door controllers and CCTV cameras", address: "192.0.2.220", listens: [80, 554], right: "iot" },
  { id: "webfront", label: "Public website: reverse proxy and app server", address: "198.51.100.80", listens: [22, 443, 8443], right: "dmz" },
];

/** The internet is not something the learner places. */
export const INTERNET = { id: "internet", label: "The internet", address: "203.0.113.99" };

export const ZONES = [
  { id: "users", label: "Users" },
  { id: "servers", label: "Servers" },
  { id: "data", label: "Inner data zone (databases)" },
  { id: "dmz", label: "DMZ (public services)" },
  { id: "management", label: "Management (restricted)" },
  { id: "guest", label: "Guest (internet only)" },
  { id: "iot", label: "IoT and operational devices" },
];

export const SERVICES = [
  { id: "dns", label: "DNS (53)", port: 53 },
  { id: "ssh", label: "SSH (22)", port: 22 },
  { id: "https", label: "HTTPS (443)", port: 443 },
  { id: "rpc", label: "RPC endpoint mapper (135)", port: 135 },
  { id: "smb", label: "SMB file sharing (445)", port: 445 },
  { id: "rdp", label: "Remote Desktop (3389)", port: 3389 },
  { id: "pg", label: "PostgreSQL (5432)", port: 5432 },
  { id: "app", label: "App server (8443)", port: 8443 },
];

export const REMOTE_APPS = DEVICES.filter((device) => ["fileserver", "webdb", "consoles"].includes(device.id));

export type Flow = { id: string; group: "users" | "dmz" | "other"; src: string; dst: string; service: string; want: "allow" | "block"; why: string };

/** Every flow the policy is judged on. "allow" flows are the business needs; "block" flows are the attacker's routes. */
export const FLOWS: Flow[] = [
  { id: "u1", group: "users", src: "laptops", dst: "fileserver", service: "smb", want: "allow", why: "Staff open shared files." },
  { id: "u2", group: "users", src: "laptops", dst: "fileserver", service: "dns", want: "allow", why: "Every laptop needs name resolution from the domain controller." },
  { id: "u3", group: "users", src: "laptops", dst: "internet", service: "https", want: "allow", why: "Staff browse the web and use cloud tools." },
  { id: "u4", group: "users", src: "laptops", dst: "fileserver", service: "rdp", want: "block", why: "Laptops have no reason to open Remote Desktop on a server." },
  { id: "u5", group: "users", src: "laptops", dst: "fileserver", service: "rpc", want: "block", why: "RPC from a laptop to the domain controller is a lateral movement route." },
  { id: "u6", group: "users", src: "laptops", dst: "webdb", service: "pg", want: "block", why: "Only the website's app server needs the database." },
  { id: "u7", group: "users", src: "laptops", dst: "consoles", service: "ssh", want: "block", why: "Management consoles are reachable from the management zone only." },
  { id: "d1", group: "dmz", src: "internet", dst: "webfront", service: "https", want: "allow", why: "The public website must be reachable." },
  { id: "d2", group: "dmz", src: "internet", dst: "webfront", service: "ssh", want: "block", why: "Nobody on the internet should reach SSH on the website." },
  { id: "d3", group: "dmz", src: "internet", dst: "fileserver", service: "smb", want: "block", why: "The internet reaches the DMZ only." },
  { id: "d4", group: "dmz", src: "internet", dst: "webdb", service: "pg", want: "block", why: "The database is never exposed to the internet." },
  { id: "d5", group: "dmz", src: "webfront", dst: "webdb", service: "pg", want: "allow", why: "The app server needs its database on one port." },
  { id: "d6", group: "dmz", src: "webfront", dst: "fileserver", service: "smb", want: "block", why: "A compromised website must not reach internal file shares." },
  { id: "d7", group: "dmz", src: "webfront", dst: "laptops", service: "rdp", want: "block", why: "The DMZ must not start connections into the user network." },
  { id: "d8", group: "dmz", src: "webfront", dst: "consoles", service: "ssh", want: "block", why: "The DMZ must not reach management." },
  { id: "o1", group: "other", src: "phones", dst: "internet", service: "https", want: "allow", why: "Guests get internet access." },
  { id: "o2", group: "other", src: "phones", dst: "fileserver", service: "smb", want: "block", why: "Guests never reach internal servers." },
  { id: "o3", group: "other", src: "phones", dst: "laptops", service: "smb", want: "block", why: "Guests never reach staff devices." },
  { id: "o4", group: "other", src: "cameras", dst: "laptops", service: "smb", want: "block", why: "Cameras cannot run security agents, so they must not reach anything useful." },
  { id: "o5", group: "other", src: "cameras", dst: "fileserver", service: "smb", want: "block", why: "A compromised camera must not reach servers." },
  { id: "o6", group: "other", src: "consoles", dst: "fileserver", service: "rdp", want: "allow", why: "Administrators manage servers from the management zone." },
  { id: "o7", group: "other", src: "consoles", dst: "webdb", service: "ssh", want: "allow", why: "Administrators manage the database over SSH." },
  { id: "o8", group: "other", src: "consoles", dst: "webfront", service: "ssh", want: "allow", why: "Administrators manage the DMZ over SSH." },
];

export function device(id: string) {
  return id === INTERNET.id ? { ...INTERNET, listens: [], right: "internet" } : DEVICES.find((item) => item.id === id) ?? null;
}
export function service(id: string) {
  return SERVICES.find((item) => item.id === id) ?? null;
}
