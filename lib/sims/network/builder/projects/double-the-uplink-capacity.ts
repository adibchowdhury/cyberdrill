import { parseIp } from "../../addressing";
import { groupsOf, methodOf, selectMember, usesIp } from "../lag";
import { pingResult } from "../sim";
import { parseVlanList } from "../vlanlist";
import type { BDevice, BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Double the Uplink Capacity. ACC-2, the floor 2 access switch, has three cables to CORE-1 and a half-built bundle.
 * The two ends disagree on the bundle mode (active against on), the third cable is a Fast Ethernet port that cannot
 * join two gigabit members, CORE-1's Port-channel1 was never made a trunk, and the hash looks only at the
 * destination MAC address. The learner builds a working LACP bundle, proves the traffic flows, shows which member
 * each flow takes, and shows that the bundle survives losing a cable.
 */

const ACC = "acc2";
const CORE = "core1";
const GI1 = "GigabitEthernet0/1";
const GI2 = "GigabitEthernet0/2";
const FA8 = "FastEthernet0/8";
const PO = "Port-channel1";

const sw = (state: BuilderState, id: string): BDevice => state.devices.find((device) => device.id === id)!;
const cfg = (state: BuilderState, id: string, port: string) => sw(state, id).ifaces[port];
const group = (state: BuilderState, id: string) => groupsOf(state, sw(state, id)).find((item) => item.group === 1);
const bundled = (state: BuilderState, id: string) => (group(state, id)?.members ?? []).filter((member) => member.flag === "P").map((member) => member.port);

const BACKUP = "10.20.0.50";
const NAS = "10.20.0.60";

const proves = (state: BuilderState, from: string, target: string) => {
  const dst = parseIp(target)!;
  return state.tests.some((item) => item.from === from && item.to === target && item.ok) && pingResult(state, from, dst).ok;
};

/** True when both pings still work with the cable at `port` of ACC-2 unplugged. */
const survivesLoss = (state: BuilderState, port: string) => {
  const without: BuilderState = { ...state, cables: state.cables.filter((cable) => !((cable.a.device === ACC && cable.a.port === port) || (cable.b.device === ACC && cable.b.port === port))) };
  return pingResult(without, "backup", parseIp(NAS)!).ok && pingResult(without, "admin2", parseIp("10.30.0.31")!).ok;
};

const host = (id: string, kind: "pc" | "server", name: string, x: number, y: number, ip: string, gateway = "") => ({ id, kind, name, x, y, gateway, ifaces: { Ethernet0: { ip, mask: "255.255.255.0" } } });

const member = (mode: "active" | "passive" | "on") => ({ mode: "trunk" as const, allowed: "20,30", channel: { group: 1, mode } });

export const doubleTheUplinkCapacity: BuilderProject = {
  path: "network-engineering",
  module: "link-aggregation",
  slug: "double-the-uplink-capacity",
  ticket: {
    id: "NET-2001",
    title: "Double the Uplink Capacity",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "The link from the floor 2 access switch (ACC-2) to the core (CORE-1) is full every morning and the nightly backup crawls. Tomas ran two more cables on Thursday and typed a bundle onto ACC-2, but the uplink is still slow and the core switch has been complaining. Please build the bundle properly with LACP, check how traffic is spread across the links, and tell me honestly what the backup team can expect.",
    requirements: [
      "Make ACC-2 and CORE-1 agree so the two gigabit cables form one LACP bundle, Port-channel1, on both switches. Take out the port that cannot join it.",
      "Make Port-channel1 a trunk on both switches carrying VLANs 20 and 30, with settings configured on the Port-channel interface.",
      "Make both switches hash on source and destination IP address, then test which member the backup flow and another flow would use.",
      "Prove with pings that the floor 2 VLANs work across the bundle, and that they still work with either cable unplugged.",
    ],
  },
  facts: [
    "VLAN 20 STAFF uses 10.20.0.0/24 and VLAN 30 ADMIN uses 10.30.0.0/24. There is no routing between VLANs in this lab, so every ping stays inside one VLAN.",
    "ACC-2 (floor 2): BACKUP 10.20.0.50 on Fa0/1, PC-F2 10.20.0.21 on Fa0/2, ADMIN-F2 10.30.0.21 on Fa0/3. CORE-1: NAS 10.20.0.60 on Fa0/1, ADMIN-SRV 10.30.0.31 on Fa0/2.",
    "Three cables join ACC-2 and CORE-1: Gi0/1 to Gi0/1 and Gi0/2 to Gi0/2 (fibre, 1 Gb/s each) and Fa0/8 to Fa0/8 (crossover copper, 100 Mb/s). Tomas put all three into channel group 1.",
    "Commands from the lessons: show etherchannel summary, show etherchannel 1 port-channel, show lacp neighbor, show logging, channel-group 1 mode active, no channel-group, interface port-channel 1, show etherchannel load-balance, port-channel load-balance src-dst-ip, test etherchannel load-balance interface port-channel 1 ip <source> <destination>.",
    "A bundle forms only when both ends agree: modes that can negotiate (active with active or passive, never passive with passive, never on with active), the same partner switch, and the same speed on every member.",
    "The test command is simplified in this lab: it hashes the low-order bits of the addresses and divides by the number of bundled members. Real switches differ in the arithmetic, not in the idea.",
  ],
  devices: [
    {
      id: ACC,
      kind: "switch",
      name: "ACC-2",
      x: 24,
      y: 50,
      vlans: { "20": "STAFF", "30": "ADMIN" },
      lag: { loadBalance: "dst-mac" },
      ifaces: {
        [GI1]: member("active"),
        [GI2]: member("active"),
        [FA8]: member("active"),
        [PO]: { mode: "trunk", allowed: "20,30" },
        "FastEthernet0/1": { mode: "access", vlan: 20 },
        "FastEthernet0/2": { mode: "access", vlan: 20 },
        "FastEthernet0/3": { mode: "access", vlan: 30 },
      },
    },
    {
      id: CORE,
      kind: "switch",
      name: "CORE-1",
      x: 74,
      y: 50,
      vlans: { "20": "STAFF", "30": "ADMIN" },
      ifaces: {
        [GI1]: member("on"),
        [GI2]: member("on"),
        [FA8]: member("on"),
        "FastEthernet0/1": { mode: "access", vlan: 20 },
        "FastEthernet0/2": { mode: "access", vlan: 30 },
      },
    },
    host("backup", "server", "BACKUP", 8, 16, BACKUP),
    host("pcf2", "pc", "PC-F2", 24, 86, "10.20.0.21"),
    host("admin2", "pc", "ADMIN-F2", 8, 86, "10.30.0.21"),
    host("nas", "server", "NAS", 90, 16, NAS),
    host("adminsrv", "server", "ADMIN-SRV", 90, 86, "10.30.0.31"),
  ],
  cables: [
    { type: "fibre", a: [ACC, GI1], b: [CORE, GI1] },
    { type: "fibre", a: [ACC, GI2], b: [CORE, GI2] },
    { type: "crossover", a: [ACC, FA8], b: [CORE, FA8] },
    { type: "straight", a: [ACC, "FastEthernet0/1"], b: ["backup", "Ethernet0"] },
    { type: "straight", a: [ACC, "FastEthernet0/2"], b: ["pcf2", "Ethernet0"] },
    { type: "straight", a: [ACC, "FastEthernet0/3"], b: ["admin2", "Ethernet0"] },
    { type: "straight", a: [CORE, "FastEthernet0/1"], b: ["nas", "Ethernet0"] },
    { type: "straight", a: [CORE, "FastEthernet0/2"], b: ["adminsrv", "Ethernet0"] },
  ],
  tasks: [
    {
      id: "lacp",
      title: "Make Gi0/1 and Gi0/2 bundle (flag P) in Port-channel1 on both ACC-2 and CORE-1, negotiated with LACP",
      lesson: 2,
      check: (state) => {
        const a = group(state, ACC);
        const c = group(state, CORE);
        const both = (ports: string[]) => [GI1, GI2].every((port) => ports.includes(port));
        return !!a && !!c && a.protocol === "LACP" && c.protocol === "LACP" && both(bundled(state, ACC)) && both(bundled(state, CORE));
      },
    },
    {
      id: "slow-port",
      title: "Take the 100 Mb/s port, Fa0/8, out of the channel group on both switches: it cannot join gigabit members",
      lesson: 5,
      check: (state) => !cfg(state, ACC, FA8).channel && !cfg(state, CORE, FA8).channel,
    },
    {
      id: "trunk",
      title: "Make Port-channel1 a trunk on both switches that allows VLANs 20 and 30 and the same list at both ends",
      lesson: 3,
      check: (state) => {
        const a = cfg(state, ACC, PO);
        const c = cfg(state, CORE, PO);
        if (!a || !c || a.mode !== "trunk" || c.mode !== "trunk") return false;
        const lists = [a, c].map((item) => (item.allowed === undefined ? null : parseVlanList(item.allowed)));
        const good = (list: number[] | null) => list === null || [20, 30].every((vlan) => list.includes(vlan));
        return lists.every(good) && JSON.stringify(lists[0]) === JSON.stringify(lists[1]);
      },
    },
    {
      id: "hash",
      title: "Set the load-balance method to src-dst-ip on both switches, because the hash is decided by each switch for its own direction",
      lesson: 4,
      check: (state) => methodOf(sw(state, ACC)) === "src-dst-ip" && methodOf(sw(state, CORE)) === "src-dst-ip",
    },
    {
      id: "flows",
      title: "Run test etherchannel load-balance on ACC-2 for the backup flow (10.20.0.50 to 10.20.0.60) and for one other flow that takes the other member",
      lesson: 4,
      check: (state) => {
        const acc = sw(state, ACC);
        const method = methodOf(acc);
        const g = group(state, ACC);
        if (!g || !usesIp(method)) return false;
        const runs = (state.probes ?? [])
          .map((item) => item.split("|"))
          .filter((parts) => parts[0] === "lb" && parts[1] === ACC && parts[2] === "1" && parts[3] === method)
          .filter((parts) => selectMember(acc, g, "ip", parts[4], parts[5]) === parts[6]);
        const backup = runs.find((parts) => parts[4] === BACKUP && parts[5] === NAS);
        return !!backup && runs.some((parts) => parts[6] !== backup[6]);
      },
    },
    {
      id: "prove",
      title: "With the bundle working, verify with pings: BACKUP and PC-F2 reach NAS at 10.20.0.60, and ADMIN-F2 reaches ADMIN-SRV at 10.30.0.31",
      lesson: 3,
      check: (state) => bundled(state, ACC).length >= 2 && bundled(state, CORE).length >= 2 && proves(state, "backup", NAS) && proves(state, "pcf2", NAS) && proves(state, "admin2", "10.30.0.31"),
    },
    {
      id: "failover",
      title: "Show the bundle survives a cable failure: with either gigabit cable unplugged, BACKUP still reaches NAS and ADMIN-F2 still reaches ADMIN-SRV (this check unplugs each in turn)",
      lesson: 5,
      check: (state) => bundled(state, ACC).length >= 2 && bundled(state, ACC).every((port) => survivesLoss(state, port)),
    },
  ],
};
