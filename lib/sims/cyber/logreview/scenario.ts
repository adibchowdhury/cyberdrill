/** The invented firm for the logging project. Documentation addresses only. */
export const COMPANY = "Northwind Accounts";

export type Source = { id: string; label: string; today: string; note: string; remote: boolean; kind: "network" | "identity" | "host" | "cloud" };

export const SOURCES: Source[] = [
  { id: "identity", label: "Domain controllers and single sign-on", today: "No", note: "Nobody owns it", remote: true, kind: "identity" },
  { id: "firewall", label: "Firewall and VPN", today: "Yes, UDP syslog", note: "Sent in clear text across the shop network", remote: true, kind: "network" },
  { id: "dns", label: "DNS resolvers", today: "No", note: "Not enabled", remote: true, kind: "network" },
  { id: "fileserver", label: "File server (Windows)", today: "Local only", note: "Security log size 20 MB, overwrites in about two days", remote: true, kind: "host" },
  { id: "web", label: "Web server (Linux)", today: "Local only", note: "Clock 7 minutes ahead of the domain controller", remote: true, kind: "host" },
  { id: "cloud", label: "Cloud audit logs", today: "No", note: "Console logins not tracked", remote: true, kind: "cloud" },
];

export const IDENTITY_EVENTS = [
  { id: "ok", label: "Successful sign-ins", wanted: true },
  { id: "fail", label: "Failed sign-ins", wanted: true },
  { id: "mfa", label: "Password and MFA changes", wanted: true },
  { id: "role", label: "Role and group membership changes", wanted: true },
  { id: "every", label: "Every web page staff open on the intranet", wanted: false },
  { id: "failonly", label: "Only failed sign-ins, to keep volume low", wanted: false },
];

export const ALERTS = [
  { id: "e1102", label: "Windows event 1102: the Security log was cleared", wanted: true },
  { id: "e104", label: "Windows event 104: the System log was cleared", wanted: true },
  { id: "quiet", label: "A log source stops sending, or its volume suddenly drops", wanted: true },
  { id: "allok", label: "Every ordinary successful sign-in on every laptop", wanted: false },
];

export const SAMPLE = "<38>1 2026-12-16T09:15:02Z host1 sshd 812 - - Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2";
export const TIMECHECK = "$ timedatectl status\n               Local time: Wed 2026-12-16 09:22:10 GMT\n           Universal time: Wed 2026-12-16 09:22:10 UTC\nSystem clock synchronized: no\n              NTP service: inactive";

export const QUESTIONS = [
  {
    id: "priority",
    prompt: "The sample line starts with <38>. What does that syslog priority value tell you?",
    options: [
      { id: "a", label: "Facility 4 (auth) and severity 6 (informational), because 4 x 8 + 6 = 38" },
      { id: "b", label: "Facility 38 and severity 0 (Emergency)" },
      { id: "c", label: "The 38th message received from this host today" },
    ],
    answer: "a",
  },
  {
    id: "capacity",
    prompt: "5,000 events a second at 500 bytes each: roughly how much storage does one day need, before compression?",
    options: [
      { id: "a", label: "About 2.2 GB" },
      { id: "b", label: "About 216 GB" },
      { id: "c", label: "About 2.2 TB" },
    ],
    answer: "b",
  },
  {
    id: "kerberos",
    prompt: "By default, Kerberos rejects a request when clocks differ by more than:",
    options: [
      { id: "a", label: "5 minutes" },
      { id: "b", label: "1 hour" },
      { id: "c", label: "1 second" },
    ],
    answer: "a",
  },
];
