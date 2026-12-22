import { parseIp } from "../../addressing";
import { decide } from "../firewall";
import { pingResult, probe } from "../sim";
import type { AclRule, BuilderState, NetMatch } from "../types";
import type { BuilderProject } from "./types";

/**
 * Document What the Firewall Must Allow. A new timesheet application server sits behind the HQ firewall,
 * which already carries two rules copied from the vendor's install sheet. The learner works out which
 * protocols and ports the application needs, rewrites the rule list to allow exactly those with a reason
 * for each, closes the vendor's RDP hole, and proves it with port tests from the servers.
 */

const APP = "app";
const DB = "db";
const MAIL = "mail";
const DC = "dc";
const VENDOR = "vendor";
const FW = "fw";

const IP = { app: "10.0.30.20", db: "10.0.20.10", mail: "10.0.20.25", dc: "10.0.20.5", vendor: "203.0.113.50" };

type Need = { proto: "tcp" | "udp"; port: number; to: "db" | "mail" | "dc" };
const NEEDS: Need[] = [
  { proto: "tcp", port: 5432, to: "db" },
  { proto: "tcp", port: 587, to: "mail" },
  { proto: "udp", port: 53, to: "dc" },
  { proto: "tcp", port: 53, to: "dc" },
  { proto: "udp", port: 123, to: "dc" },
];

const rulesOf = (state: BuilderState): AclRule[] => state.devices.find((device) => device.id === FW)?.rules ?? [];

const isHost = (net: NetMatch, ip: string) => !net.any && net.prefix === 32 && net.ip === ip;

/** A permit rule for exactly this protocol and port from the application server to exactly this host. */
const exactRule = (state: BuilderState, need: Need) =>
  rulesOf(state).some((rule) => rule.action === "permit" && rule.proto === need.proto && rule.port === need.port && isHost(rule.src, IP.app) && isHost(rule.dst, IP[need.to]));

/** The test was run and the network still gives the same answer now. */
const proved = (state: BuilderState, from: string, to: string, proto: "tcp" | "udp", port: number, expected: "open" | "silent") =>
  (state.portTests ?? []).some((item) => item.from === from && item.to === to && item.proto === proto && item.port === port && item.result === expected) &&
  probe(state, from, parseIp(to)!, proto, port).result === expected;

const needProved = (state: BuilderState, need: Need) => exactRule(state, need) && proved(state, APP, IP[need.to], need.proto, need.port, "open");

const permits = (state: BuilderState) => rulesOf(state).filter((rule) => rule.action === "permit");
const icmpAllowed = (state: BuilderState, dst: string) => decide(rulesOf(state), { proto: "icmp", src: parseIp(IP.app)!, dst: parseIp(dst)!, port: undefined }).allowed;

export const documentWhatTheFirewallMustAllow: BuilderProject = {
  path: "network-engineering",
  module: "essential-protocols-and-ports",
  slug: "document-what-the-firewall-must-allow",
  ticket: {
    id: "NET-1008",
    title: "Document What the Firewall Must Allow",
    priority: "Normal",
    from: "Tomas Reyes, network engineer (firewall owner)",
    request:
      "Finance is rolling out a new timesheet application on APP-HQ01. It stores data in PostgreSQL on DB-HQ01, sends confirmation email by authenticated submission through MAIL-HQ01, and uses the domain controller DC-HQ01 for name lookups and to keep its clock right. The vendor's install sheet says \"allow all traffic between these servers to be safe\" and \"allow RDP from our support address 203.0.113.50 directly to APP-HQ01\". Someone already put both on the firewall. I will not open \"any\" for it. Rewrite the rule list so it allows exactly what the application needs, with a reason on every rule, close the vendor's RDP hole, and prove it with tests.",
    requirements: [
      "Take the vendor's RDP rule off and prove 203.0.113.50 cannot reach APP-HQ01 on TCP 3389.",
      "Replace \"allow everything\" with one rule per real need: the database, mail submission, DNS (UDP and TCP) and time.",
      "Keep ping working from APP-HQ01 to the three servers, but not from the vendor's side.",
      "Every permit rule carries a remark saying why it exists.",
      "Prove each rule from APP-HQ01 with a port test.",
    ],
  },
  facts: [
    "Open the firewall FW-HQ to edit its rules. Commands: enable, configure terminal, show access-list, no access-list POLICY line <number>.",
    "A rule: access-list POLICY permit tcp host 10.0.30.20 host 10.0.20.10 eq 5432 remark Timesheet database. Use tcp, udp, icmp or ip; a source or destination is any, host <ip> or <network>/<length>.",
    "Rules are checked top to bottom and the first match decides. Anything no rule matches is dropped. Replies to allowed connections are allowed back automatically.",
    "Test a TCP port from a server prompt: Test-NetConnection 10.0.20.10 -Port 5432. Test a UDP port: portqry -n 10.0.20.5 -p udp -e 123.",
    "Servers: APP-HQ01 10.0.30.20, DB-HQ01 10.0.20.10 (PostgreSQL), MAIL-HQ01 10.0.20.25 (SMTP and submission), DC-HQ01 10.0.20.5 (DNS and time). The vendor's support address is 203.0.113.50 on the outside interface.",
  ],
  devices: [
    {
      id: FW,
      kind: "firewall",
      name: "FW-HQ",
      x: 50,
      y: 22,
      ifaces: {
        "GigabitEthernet0/0": { ip: "10.0.30.1", mask: "255.255.255.0", shutdown: false },
        "GigabitEthernet0/1": { ip: "10.0.20.1", mask: "255.255.255.0", shutdown: false },
        "GigabitEthernet0/2": { ip: "203.0.113.1", mask: "255.255.255.0", shutdown: false },
      },
      rules: [
        { action: "permit", proto: "tcp", src: { any: true }, dst: { any: false, ip: IP.app, prefix: 32 }, port: 3389, remark: "Vendor support RDP, from the install sheet" },
        { action: "permit", proto: "ip", src: { any: false, ip: IP.app, prefix: 32 }, dst: { any: false, ip: "10.0.20.0", prefix: 24 }, remark: "Allow all between the servers to be safe" },
      ],
    },
    { id: APP, kind: "server", name: "APP-HQ01", x: 14, y: 30, ifaces: { Ethernet0: { ip: IP.app, mask: "255.255.255.0" } }, gateway: "10.0.30.1", services: [{ proto: "tcp", port: 443 }, { proto: "tcp", port: 3389 }] },
    { id: VENDOR, kind: "server", name: "VENDOR-SUPPORT", x: 86, y: 30, ifaces: { Ethernet0: { ip: IP.vendor, mask: "255.255.255.0" } }, gateway: "203.0.113.1" },
    { id: "sw", kind: "switch", name: "SW-SRV", x: 50, y: 56 },
    { id: DB, kind: "server", name: "DB-HQ01", x: 16, y: 86, ifaces: { Ethernet0: { ip: IP.db, mask: "255.255.255.0" } }, gateway: "10.0.20.1", services: [{ proto: "tcp", port: 5432 }] },
    { id: MAIL, kind: "server", name: "MAIL-HQ01", x: 40, y: 86, ifaces: { Ethernet0: { ip: IP.mail, mask: "255.255.255.0" } }, gateway: "10.0.20.1", services: [{ proto: "tcp", port: 25 }, { proto: "tcp", port: 587 }] },
    {
      id: DC,
      kind: "server",
      name: "DC-HQ01",
      x: 66,
      y: 86,
      ifaces: { Ethernet0: { ip: IP.dc, mask: "255.255.255.0" } },
      gateway: "10.0.20.1",
      services: [{ proto: "udp", port: 53 }, { proto: "tcp", port: 53 }, { proto: "udp", port: 123 }, { proto: "tcp", port: 389 }, { proto: "tcp", port: 445 }],
    },
  ],
  cables: [
    { type: "crossover", a: [APP, "Ethernet0"], b: [FW, "GigabitEthernet0/0"] },
    { type: "crossover", a: [VENDOR, "Ethernet0"], b: [FW, "GigabitEthernet0/2"] },
    { type: "straight", a: ["sw", "FastEthernet0/1"], b: [FW, "GigabitEthernet0/1"] },
    { type: "straight", a: ["sw", "FastEthernet0/2"], b: [DB, "Ethernet0"] },
    { type: "straight", a: ["sw", "FastEthernet0/3"], b: [MAIL, "Ethernet0"] },
    { type: "straight", a: ["sw", "FastEthernet0/4"], b: [DC, "Ethernet0"] },
  ],
  tasks: [
    {
      id: "rdp",
      title: "Take the vendor's RDP rule off FW-HQ, then prove from VENDOR-SUPPORT that TCP 3389 to 10.0.30.20 gets no answer",
      lesson: 5,
      check: (state) => !permits(state).some((rule) => rule.port === 3389) && proved(state, VENDOR, IP.app, "tcp", 3389, "silent"),
    },
    { id: "db", title: "Allow APP-HQ01 to reach the database: TCP 5432 to DB-HQ01 only, and prove it from APP-HQ01", lesson: 2, check: (state) => needProved(state, NEEDS[0]) },
    { id: "mail", title: "Allow authenticated mail submission: TCP 587 to MAIL-HQ01 only, and prove it", lesson: 5, check: (state) => needProved(state, NEEDS[1]) },
    {
      id: "dns",
      title: "Allow name lookups to DC-HQ01 over both UDP 53 and TCP 53, and prove both",
      lesson: 1,
      check: (state) => needProved(state, NEEDS[2]) && needProved(state, NEEDS[3]),
    },
    { id: "time", title: "Allow clock synchronisation with DC-HQ01: UDP 123, and prove it with portqry", lesson: 5, check: (state) => needProved(state, NEEDS[4]) },
    {
      id: "ping",
      title: "Allow ping from APP-HQ01 to DB-HQ01, MAIL-HQ01 and DC-HQ01 (ICMP), keep it off the vendor's side, and run a ping to prove it",
      lesson: 4,
      check: (state) =>
        [IP.db, IP.mail, IP.dc].every((ip) => icmpAllowed(state, ip)) &&
        !decide(rulesOf(state), { proto: "icmp", src: parseIp(IP.vendor)!, dst: parseIp(IP.app)! }).allowed &&
        state.tests.some((item) => item.from === APP && item.to === IP.db && item.ok) &&
        pingResult(state, APP, parseIp(IP.db)!).ok,
    },
    {
      id: "tight",
      title: "Leave nothing else open: remove \"allow everything\" so the only TCP and UDP rules are the five ports above",
      lesson: 5,
      check: (state) => {
        const wanted = new Set(NEEDS.map((need) => `${need.proto}|${need.port}|${IP[need.to]}`));
        return permits(state).every((rule) => rule.proto === "icmp" || (rule.proto !== "ip" && rule.port !== undefined && !rule.dst.any && wanted.has(`${rule.proto}|${rule.port}|${rule.dst.ip}`)));
      },
    },
    {
      id: "documented",
      title: "Give every permit rule a remark saying why it is there (access-list ... remark <reason>)",
      lesson: 5,
      check: (state) => permits(state).length >= 6 && permits(state).every((rule) => !!rule.remark?.trim()),
    },
  ],
};
