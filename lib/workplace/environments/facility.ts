import type { Component, Device, DeviceKind, InterfaceKind, Link, Port, PortKind, Rack } from "@/lib/workplace/types";

const BLUE = "#3b82f6";
const YELLOW = "#eab308";
const AQUA = "#2dd4bf";
const WHITE = "#e5e7eb";
const RED = "#ef4444";

const OS = ["physical", "os", "terminal", "management"] as InterfaceKind[];
const NET = ["physical", "terminal", "management"] as InterfaceKind[];
const EDGE = ["physical", "management"] as InterfaceKind[];
const BODY = ["physical"] as InterfaceKind[];

export const DC_ROWS = {
  A: { min: [24.55, 9.8] as [number, number], max: [25.75, 14.3] as [number, number] },
  B: { min: [22.3, 9.8] as [number, number], max: [23.5, 14.3] as [number, number] },
  C: { min: [26.75, 9.8] as [number, number], max: [27.95, 14.3] as [number, number] },
  D: { min: [29.0, 9.8] as [number, number], max: [30.2, 14.3] as [number, number] },
};

const ROW_X = { A: 25.15, B: 22.9, C: 27.35, D: 29.6 } as const;
const ROW_ROT = { A: -Math.PI / 2, B: Math.PI / 2, C: Math.PI / 2, D: -Math.PI / 2 } as const;
const ZS = [10.15, 10.9, 11.65, 12.4, 13.15, 13.9];

function ports(id: string, groups: { kind: PortKind; prefix: string; count: number }[]): Port[] {
  const result: Port[] = [];
  for (const group of groups) {
    for (let index = 0; index < group.count; index += 1) {
      const number = index + 1;
      result.push({ id: `${id}-${group.prefix}${number}`, kind: group.kind, index, label: `${group.prefix}${number}` });
    }
  }
  return result;
}

function parts(id: string, items: { kind: Component["kind"]; slot: string; label: string }[]): Component[] {
  return items.map((item) => ({ id: `${id}-PART-${item.slot}`, kind: item.kind, slot: item.slot, label: item.label }));
}

function device(input: Device): Device {
  return input;
}

function link(id: string, from: string, fromPort: string, to: string, toPort: string, medium: Link["medium"], color: string): Link {
  return { id, from: { deviceId: from, portId: `${from}-${fromPort}` }, to: { deviceId: to, portId: `${to}-${toPort}` }, medium, color };
}

const racks: Rack[] = [];
const devices: Device[] = [];
const links: Link[] = [];
const seq: Record<string, number> = {};
let serverOctet = 11;
let dmzOctet = 11;
let oobOctet = 80;

function nextId(prefix: string) {
  seq[prefix] = (seq[prefix] ?? 0) + 1;
  return `HL-DC-${prefix}${String(seq[prefix]).padStart(2, "0")}`;
}

function rack(id: string, name: string, kind: Rack["kind"], roomId: string, x: number, z: number, rotationY: number, style?: Rack["style"]) {
  racks.push({ id, name, kind, style, roomId, units: 42, position: [x, 0, z], rotationY });
}

function mount(id: string, kind: DeviceKind, model: string, rackId: string, u: number, h: number, role: string, os: string | undefined, ip: string | undefined, portSet: Port[], components: Component[], interfaces: InterfaceKind[], roomId = "datacenter") {
  devices.push(
    device({
      id,
      hostname: id,
      kind,
      model,
      roomId,
      placement: { rackId, uPosition: u, uHeight: h },
      role,
      os,
      ip,
      ports: portSet,
      components,
      interfaces,
    }),
  );
}

function hostPorts(id: string) {
  return ports(id, [
    { kind: "rj45", prefix: "GE", count: 2 },
    { kind: "sfp", prefix: "SFP", count: 2 },
    { kind: "mgmt", prefix: "MGMT", count: 1 },
    { kind: "power", prefix: "PWR", count: 1 },
  ]);
}

function switchPorts(id: string, ge: number, sfp: number) {
  return ports(id, [
    { kind: "rj45", prefix: "GE", count: ge },
    { kind: "sfp", prefix: "SFP", count: sfp },
    { kind: "mgmt", prefix: "MGMT", count: 1 },
    { kind: "power", prefix: "PWR", count: 2 },
  ]);
}

function lightServer(id: string, drives = 2) {
  return parts(id, [
    { kind: "nic", slot: "NIC1", label: "NIC 1" },
    { kind: "psu", slot: "PSU1", label: "PSU 1" },
    ...Array.from({ length: drives }, (_, index) => ({ kind: "drive" as const, slot: `BAY${index + 1}`, label: `Drive ${index + 1}` })),
  ]);
}

function addGear(rackId: string, prefix: string, kind: DeviceKind, model: string, role: string, u: number, h: number, segment: "server" | "dmz" | "oob", os?: string) {
  const id = nextId(prefix);
  const ip = segment === "dmz" ? `10.20.210.${dmzOctet++}` : segment === "oob" ? `10.20.250.${oobOctet++}` : `10.20.200.${serverOctet++}`;
  const portSet = kind === "switch" || kind === "firewall" ? switchPorts(id, kind === "firewall" ? 8 : 24, 4) : hostPorts(id);
  mount(id, kind, model, rackId, u, h, role, os ?? (kind === "switch" ? "Network OS" : "Windows Server 2022"), ip, portSet, kind === "switch" ? parts(id, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }, { kind: "sfp", slot: "SFP1", label: "SFP 1" }]) : lightServer(id, kind === "drive-shelf" ? 8 : 2), kind === "switch" || kind === "firewall" ? NET : OS);
  return id;
}

function cabinet(row: keyof typeof ROW_X, index: number, plan: { prefix: string; kind: DeviceKind; model: string; role: string; h: number; count: number; segment?: "server" | "dmz"; os?: string }[], tape = false) {
  const rackId = `HL-DC-R${row}${index}`;
  rack(rackId, `Row ${row} cabinet ${index}`, "four-post", "datacenter", ROW_X[row], ZS[index] ?? 12, ROW_ROT[row]);
  const servers: string[] = [];
  if (tape) {
    const id = nextId("TL");
    mount(id, "tape-library", "CD-T480 Tape Library", rackId, 1, 32, "Tape library", "Storage OS", `10.20.200.${serverOctet++}`, hostPorts(id), lightServer(id, 2), EDGE);
    servers.push(id);
  } else {
    let u = 1;
    for (const item of plan) {
      for (let count = 0; count < item.count; count += 1) {
        if (u + item.h - 1 > 40) break;
        servers.push(addGear(rackId, item.prefix, item.kind, item.model, item.role, u, item.h, item.segment ?? "server", item.os));
        u += item.h;
      }
    }
    while (u <= 26) {
      const height = u + 3 <= 40 ? 4 : 2;
      if (u + height - 1 > 40) break;
      const filler = plan[0];
      servers.push(addGear(rackId, filler?.prefix ?? "APP", "server", "CD-R940 4U Server", filler?.role ?? "Compute server", u, height, filler?.segment ?? "server", filler?.os));
      u += height;
    }
  }
  const torA = nextId("TOR");
  const torB = nextId("TOR");
  mount(torA, "switch", "CD-N5548 ToR Switch", rackId, 41, 1, "Top-of-rack switch", "Network OS", `10.20.250.${oobOctet++}`, switchPorts(torA, 24, 4), parts(torA, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }, { kind: "sfp", slot: "SFP1", label: "SFP 1" }]), NET);
  mount(torB, "switch", "CD-N5548 ToR Switch", rackId, 42, 1, "Top-of-rack switch", "Network OS", `10.20.250.${oobOctet++}`, switchPorts(torB, 24, 4), parts(torB, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }, { kind: "sfp", slot: "SFP1", label: "SFP 1" }]), NET);
  servers.forEach((id, port) => {
    links.push(link(`L-${id}-TA`, id, "GE1", torA, `GE${port + 1}`, "cat6", BLUE));
    links.push(link(`L-${id}-TB`, id, "GE2", torB, `GE${port + 1}`, "cat6", WHITE));
  });
  return { torA, torB };
}

function endOfRow(row: keyof typeof ROW_X) {
  const rackId = `HL-DC-R${row}0`;
  rack(rackId, `Row ${row} end-of-row`, "four-post", "datacenter", ROW_X[row], ZS[0] ?? 10.15, ROW_ROT[row]);
  const eorA = nextId("EOR");
  const eorB = nextId("EOR");
  mount(eorA, "switch", "CD-A48 End-of-row Switch", rackId, 40, 1, "End-of-row switch", "Network OS", `10.20.250.${oobOctet++}`, switchPorts(eorA, 48, 8), parts(eorA, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
  mount(eorB, "switch", "CD-A48 End-of-row Switch", rackId, 42, 1, "End-of-row switch", "Network OS", `10.20.250.${oobOctet++}`, switchPorts(eorB, 48, 8), parts(eorB, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
  for (let unit = 1; unit <= 20; unit += 1) {
    const id = nextId("CM");
    mount(id, "cable-manager", "1U cable manager", rackId, unit, 1, "Cable manager", undefined, undefined, [], [], BODY);
  }
  for (let index = 0; index < 6; index += 1) {
    const id = nextId("PP");
    mount(id, "patch-panel", "CD-P48 Patch Panel", rackId, 26 + index * 2, 1, "Row patch panel", undefined, undefined, ports(id, [{ kind: "rj45", prefix: "GE", count: 48 }]), [], BODY);
  }
  return { rackId, eorA, eorB };
}

const eor: Record<string, { eorA: string; eorB: string }> = {};
for (const row of ["A", "B", "C", "D"] as const) eor[row] = endOfRow(row);

function wireRow(row: keyof typeof ROW_X, pairs: { torA: string; torB: string }[]) {
  const target = eor[row];
  if (!target) return;
  pairs.forEach((pair, index) => {
    links.push(link(`L-${pair.torA}-EOR`, pair.torA, "SFP1", target.eorA, `SFP${index + 1}`, "fiber", YELLOW));
    links.push(link(`L-${pair.torB}-EOR`, pair.torB, "SFP1", target.eorB, `SFP${index + 1}`, "fiber", AQUA));
  });
}

const vh = { prefix: "VH", kind: "server" as const, model: "CD-R740 2U Server", role: "Virtualization host", h: 2, os: "Harborline Hypervisor" };
const rowA = [
  cabinet("A", 1, [{ ...vh, count: 8 }]),
  cabinet("A", 2, [{ ...vh, count: 6 }]),
  cabinet("A", 3, [{ prefix: "CT", kind: "server", model: "CD-R740 2U Server", role: "Container platform node", h: 2, count: 6, os: "Harborline Kubernetes" }]),
  cabinet("A", 4, [{ prefix: "MG", kind: "server", model: "CD-R640 1U Server", role: "Management cluster node", h: 1, count: 8, os: "Harborline Hypervisor" }]),
  cabinet("A", 5, [{ ...vh, count: 4 }]),
];
wireRow("A", rowA);

const rowB = [
  cabinet("B", 1, [
    { prefix: "SAN", kind: "storage", model: "CD-S320 4U Storage", role: "SAN storage array", h: 4, count: 1, os: "Storage OS" },
    { prefix: "SH", kind: "drive-shelf", model: "CD-D240 2U Drive Shelf", role: "Drive shelf", h: 2, count: 4 },
  ]),
  cabinet("B", 2, [
    { prefix: "SAN", kind: "storage", model: "CD-S320 4U Storage", role: "SAN storage array", h: 4, count: 1, os: "Storage OS" },
    { prefix: "SH", kind: "drive-shelf", model: "CD-D240 2U Drive Shelf", role: "Drive shelf", h: 2, count: 4 },
  ]),
  cabinet("B", 3, [
    { prefix: "NAS", kind: "storage", model: "CD-N220 2U NAS", role: "NAS filer", h: 2, count: 1, os: "Storage OS" },
    { prefix: "BK", kind: "server", model: "CD-R740 2U Server", role: "Backup server", h: 2, count: 2 },
    { prefix: "DD", kind: "storage", model: "CD-Dedupe 2U", role: "Dedupe appliance", h: 2, count: 2, os: "Storage OS" },
  ]),
  cabinet("B", 4, [], true),
  cabinet("B", 5, [{ prefix: "SH", kind: "drive-shelf", model: "CD-D240 2U Drive Shelf", role: "Drive shelf", h: 2, count: 6 }]),
];
wireRow("B", rowB);

const rowC = [
  cabinet("C", 1, [{ prefix: "DB", kind: "server", model: "CD-R840 2U Server", role: "Core banking database", h: 2, count: 6, os: "Database OS" }]),
  cabinet("C", 2, [
    { prefix: "DB", kind: "server", model: "CD-R840 2U Server", role: "Transaction database", h: 2, count: 4, os: "Database OS" },
    { prefix: "DB", kind: "server", model: "CD-R640 2U Server", role: "Reporting database", h: 2, count: 2, os: "Database OS" },
  ]),
  cabinet("C", 3, [{ prefix: "APP", kind: "server", model: "CD-R640 2U Server", role: "Application server", h: 2, count: 6 }]),
  cabinet("C", 4, [{ prefix: "MQ", kind: "server", model: "CD-R640 2U Server", role: "Message queue node", h: 2, count: 4 }]),
  cabinet("C", 5, [{ prefix: "BATCH", kind: "server", model: "CD-R740 2U Server", role: "Batch processing server", h: 2, count: 4 }]),
];
wireRow("C", rowC);

const rowD = [
  cabinet("D", 1, [
    { prefix: "AD", kind: "server", model: "CD-R640 2U Server", role: "Domain controller", h: 2, count: 2 },
    { prefix: "DNS", kind: "server", model: "CD-R640 1U Server", role: "DNS server", h: 1, count: 2 },
    { prefix: "DHCP", kind: "server", model: "CD-R640 1U Server", role: "DHCP server", h: 1, count: 2 },
    { prefix: "PKI", kind: "server", model: "CD-R640 2U Server", role: "PKI server", h: 2, count: 2 },
  ]),
  cabinet("D", 2, [
    { prefix: "HSM", kind: "server", model: "CD-HSM 2U Appliance", role: "Hardware security module", h: 2, count: 2, os: "HSM firmware" },
    { prefix: "SIEM", kind: "server", model: "CD-R740 2U Server", role: "SIEM collector", h: 2, count: 2 },
    { prefix: "LOG", kind: "server", model: "CD-R640 2U Server", role: "Log collector", h: 2, count: 2 },
  ]),
  cabinet("D", 3, [
    { prefix: "PAM", kind: "server", model: "CD-R640 2U Server", role: "Privileged access jump host", h: 2, count: 2 },
    { prefix: "ESG", kind: "server", model: "CD-ESG 2U Gateway", role: "Email security gateway", h: 2, count: 2, os: "Gateway OS" },
  ]),
  cabinet("D", 4, [
    { prefix: "DMZWEB", kind: "server", model: "CD-R640 2U Server", role: "DMZ web server", h: 2, count: 4, segment: "dmz" },
    { prefix: "DMZRP", kind: "server", model: "CD-R640 1U Server", role: "Reverse proxy", h: 1, count: 2, segment: "dmz" },
    { prefix: "DMZFW", kind: "firewall", model: "CD-F220 Firewall", role: "DMZ firewall", h: 1, count: 2, segment: "dmz", os: "Firewall OS" },
  ]),
  cabinet("D", 5, [{ prefix: "LOG", kind: "server", model: "CD-R640 2U Server", role: "Log collector", h: 2, count: 4 }]),
];
wireRow("D", rowD);

(["A", "B", "C", "D"] as const).forEach((row, index) => {
  const target = eor[row];
  if (!target) return;
  links.push(link(`L-${target.eorA}-CORE`, target.eorA, "SFP8", "HL-NET-CORE01", `SFP${index + 1}`, "fiber", YELLOW));
  links.push(link(`L-${target.eorB}-CORE`, target.eorB, "SFP8", "HL-NET-CORE02", `SFP${index + 1}`, "fiber", AQUA));
});

function wallDevice(id: string, kind: DeviceKind, model: string, position: [number, number, number], rotationY: number, role: string, ip?: string) {
  devices.push(
    device({
      id,
      hostname: id,
      kind,
      model,
      roomId: "datacenter",
      placement: { position, rotationY, surface: "floor" },
      role,
      ip,
      os: kind === "crac" ? "Cooling firmware" : undefined,
      interfaces: EDGE,
      ports: ports(id, [{ kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }]),
      components: parts(id, [{ kind: "psu", slot: "PSU1", label: "Feed" }]),
    }),
  );
}

[10.4, 12.1, 13.8, 15.6].forEach((z, index) => {
  wallDevice(`HL-DC-CRAH${String(index + 1).padStart(2, "0")}`, "crac", "CD-CRAH In-row Cooling", [32.3, 1, z], -Math.PI / 2, "CRAH cooling unit", `10.20.200.${serverOctet++}`);
});
wallDevice("HL-DC-UPS01", "ups", "CD-UPS Cabinet", [32.2, 1, 18.2], -Math.PI / 2, "UPS cabinet", "10.20.250.31");
wallDevice("HL-DC-UPS02", "ups", "CD-UPS Cabinet", [32.2, 1, 19.3], -Math.PI / 2, "UPS cabinet", "10.20.250.32");
wallDevice("HL-DC-BAT01", "ups", "CD-Battery Cabinet", [33.1, 1, 18.2], -Math.PI / 2, "Battery cabinet", "10.20.250.33");
wallDevice("HL-DC-BAT02", "ups", "CD-Battery Cabinet", [33.1, 1, 19.3], -Math.PI / 2, "Battery cabinet", "10.20.250.34");
wallDevice("HL-DC-PDP01", "pdu", "CD-PDP Power Panel", [32.4, 1.1, 20.8], -Math.PI / 2, "Power distribution panel", "10.20.250.35");
wallDevice("HL-DC-FIRE01", "sensor", "CD-Fire Panel", [31.6, 1.2, 21.2], Math.PI, "Fire suppression control panel", "10.20.250.36");
(["A", "B", "C", "D"] as const).forEach((row, index) => {
  const front = row === "A" || row === "D" ? ROW_X[row] - 0.62 : ROW_X[row] + 0.62;
  wallDevice(`HL-DC-ENV${String(index + 1).padStart(2, "0")}`, "sensor", "CD-ENV Sensor", [front, 1.45, 10.15], ROW_ROT[row], "Cabinet temperature and humidity sensor", `10.20.250.${37 + index}`);
});

const NET_DOOR = Math.PI;
const NET_TWO_Z = 14.73;
const NET_FOUR_Z = 15.265;
rack("HL-NET-R01", "Relay rack 01", "two-post", "network", 17.5535, NET_TWO_Z, NET_DOOR, "two-post");
rack("HL-NET-R03", "Relay rack 02", "two-post", "network", 18.3465, NET_TWO_Z, NET_DOOR, "two-post");
rack("HL-NET-R02", "Open frame 01", "open", "network", 19.118, NET_FOUR_Z, NET_DOOR, "four-post-open");
rack("HL-NET-R04", "Open frame 02", "open", "network", 19.868, NET_FOUR_Z, NET_DOOR, "four-post-open");

function netMount(id: string, kind: DeviceKind, model: string, rackId: string, u: number, h: number, role: string, ip: string | undefined, portSet: Port[], components: Component[], interfaces: InterfaceKind[]) {
  mount(id, kind, model, rackId, u, h, role, kind === "patch-panel" || kind === "cable-manager" ? undefined : "Network OS", ip, portSet, components, interfaces, "network");
}

function verticalManager(id: string, x: number) {
  devices.push(
    device({
      id,
      hostname: id,
      kind: "cable-manager",
      model: "Vertical cable manager",
      roomId: "network",
      placement: { position: [x, 1.05, 14.83], rotationY: Math.PI, surface: "floor" },
      role: "Vertical cable manager",
      interfaces: BODY,
      ports: [],
      components: [],
    }),
  );
}
[17.157, 17.95, 18.743, 19.493, 20.243].forEach((x, index) => verticalManager(`HL-NET-VCM${String(index + 1).padStart(2, "0")}`, x));

netMount("HL-NET-PP01", "patch-panel", "CD-P48 Copper Patch Panel", "HL-NET-R01", 41, 1, "Copper patch panel", undefined, ports("HL-NET-PP01", [{ kind: "rj45", prefix: "GE", count: 48 }, { kind: "sfp", prefix: "SFP", count: 2 }]), [], BODY);
netMount("HL-NET-CM01", "cable-manager", "1U cable manager", "HL-NET-R01", 40, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-PP02", "patch-panel", "CD-P48 Copper Patch Panel", "HL-NET-R01", 39, 1, "Copper patch panel", undefined, ports("HL-NET-PP02", [{ kind: "rj45", prefix: "GE", count: 48 }, { kind: "sfp", prefix: "SFP", count: 2 }]), [], BODY);
netMount("HL-NET-CM02", "cable-manager", "1U cable manager", "HL-NET-R01", 38, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-PP03", "patch-panel", "CD-P48 Copper Patch Panel", "HL-NET-R01", 37, 1, "Copper patch panel", undefined, ports("HL-NET-PP03", [{ kind: "rj45", prefix: "GE", count: 48 }]), [], BODY);
netMount("HL-NET-CM06", "cable-manager", "1U cable manager", "HL-NET-R01", 36, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-ACC01", "switch", "CD-A48 Access Switch", "HL-NET-R01", 34, 1, "Access switch", "10.20.250.11", switchPorts("HL-NET-ACC01", 48, 4), parts("HL-NET-ACC01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);

netMount("HL-NET-FPP01", "patch-panel", "CD-F48 Fiber Patch Panel", "HL-NET-R03", 41, 1, "Fiber patch panel", undefined, ports("HL-NET-FPP01", [{ kind: "sfp", prefix: "SFP", count: 24 }]), [], BODY);
netMount("HL-NET-CM03", "cable-manager", "1U cable manager", "HL-NET-R03", 40, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-FPP02", "patch-panel", "CD-F48 Fiber Patch Panel", "HL-NET-R03", 39, 1, "Fiber patch panel", undefined, ports("HL-NET-FPP02", [{ kind: "sfp", prefix: "SFP", count: 24 }]), [], BODY);
netMount("HL-NET-CM07", "cable-manager", "1U cable manager", "HL-NET-R03", 38, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-ACC02", "switch", "CD-A48 Access Switch", "HL-NET-R03", 36, 1, "Access switch", "10.20.250.12", switchPorts("HL-NET-ACC02", 48, 4), parts("HL-NET-ACC02", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-POE01", "switch", "CD-P48 PoE Switch", "HL-NET-R03", 34, 1, "PoE access switch", "10.20.250.13", switchPorts("HL-NET-POE01", 48, 4), parts("HL-NET-POE01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);

netMount("HL-NET-CORE01", "switch", "CD-C9300 Core Switch", "HL-NET-R02", 40, 1, "Core switch", "10.20.250.1", switchPorts("HL-NET-CORE01", 24, 8), parts("HL-NET-CORE01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }, { kind: "sfp", slot: "SFP1", label: "SFP 1" }]), NET);
netMount("HL-NET-CORE02", "switch", "CD-C9300 Core Switch", "HL-NET-R02", 38, 1, "Core switch", "10.20.250.2", switchPorts("HL-NET-CORE02", 24, 8), parts("HL-NET-CORE02", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }, { kind: "sfp", slot: "SFP1", label: "SFP 1" }]), NET);
netMount("HL-NET-AGG01", "switch", "CD-A48 Aggregation Switch", "HL-NET-R02", 36, 1, "Aggregation switch", "10.20.250.3", switchPorts("HL-NET-AGG01", 48, 4), parts("HL-NET-AGG01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-RTR01", "router", "CD-R440 Edge Router", "HL-NET-R02", 34, 1, "Edge router", "10.20.250.4", switchPorts("HL-NET-RTR01", 8, 4), parts("HL-NET-RTR01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-RTR02", "router", "CD-R440 Edge Router", "HL-NET-R02", 32, 1, "Edge router", "10.20.250.5", switchPorts("HL-NET-RTR02", 8, 4), parts("HL-NET-RTR02", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-UPS01", "ups", "CD-UPS 2U", "HL-NET-R02", 1, 2, "Rack UPS", "10.20.250.30", ports("HL-NET-UPS01", [{ kind: "power", prefix: "PWR", count: 8 }, { kind: "mgmt", prefix: "MGMT", count: 1 }]), parts("HL-NET-UPS01", [{ kind: "psu", slot: "PSU1", label: "Battery" }]), NET);

netMount("HL-NET-FW01", "firewall", "CD-F220 Firewall", "HL-NET-R04", 40, 1, "Perimeter firewall", "10.20.250.6", switchPorts("HL-NET-FW01", 8, 4), parts("HL-NET-FW01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-FW02", "firewall", "CD-F220 Firewall", "HL-NET-R04", 38, 1, "Perimeter firewall", "10.20.250.7", switchPorts("HL-NET-FW02", 8, 4), parts("HL-NET-FW02", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-CON01", "console-server", "CD-CS08 Console Server", "HL-NET-R04", 36, 1, "Console server", "10.20.250.20", ports("HL-NET-CON01", [{ kind: "console", prefix: "CON", count: 8 }, { kind: "rj45", prefix: "GE", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }]), parts("HL-NET-CON01", [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]), NET);
netMount("HL-NET-CM04", "cable-manager", "1U cable manager", "HL-NET-R04", 34, 1, "Horizontal cable manager", undefined, [], [], BODY);
netMount("HL-NET-CM05", "cable-manager", "1U cable manager", "HL-NET-R04", 32, 1, "Horizontal cable manager", undefined, [], [], BODY);

function demarc(id: string, kind: DeviceKind, model: string, position: [number, number, number], role: string, ip: string) {
  devices.push(
    device({
      id,
      hostname: id,
      kind,
      model,
      roomId: "network",
      placement: { position, rotationY: -Math.PI / 2, surface: "floor" },
      role,
      ip,
      os: "Carrier demarc",
      interfaces: EDGE,
      ports: ports(id, [{ kind: "sfp", prefix: "SFP", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }]),
      components: [],
    }),
  );
}
demarc("HL-NET-ISPA01", "fiber-enclosure", "ISP A demarc", [21.035, 1.15, 13.4], "ISP A demarc", "10.20.250.21");
demarc("HL-NET-ISPB01", "fiber-enclosure", "ISP B demarc", [21.035, 1.15, 13.95], "ISP B demarc", "10.20.250.22");
demarc("HL-NET-FIB01", "fiber-enclosure", "CD-FE12 Fiber Enclosure", [21.035, 1.15, 14.5], "Fiber distribution enclosure", "10.20.250.23");
devices.push(
  device({
    id: "HL-NET-WPP01",
    hostname: "HL-NET-WPP01",
    kind: "patch-panel",
    model: "Wall copper patch panel",
    roomId: "network",
    placement: { position: [21.075, 1.15, 15.05], rotationY: -Math.PI / 2, surface: "floor" },
    role: "Wall-mounted patch panel",
    interfaces: BODY,
    ports: ports("HL-NET-WPP01", [{ kind: "rj45", prefix: "GE", count: 24 }]),
    components: [],
  }),
);

links.push(link("L-NET-AGG-CORE", "HL-NET-AGG01", "SFP1", "HL-NET-CORE01", "SFP5", "fiber", YELLOW));
links.push(link("L-NET-ACC1-AGG", "HL-NET-ACC01", "SFP1", "HL-NET-AGG01", "SFP1", "fiber", YELLOW));
links.push(link("L-NET-ACC2-AGG", "HL-NET-ACC02", "SFP1", "HL-NET-AGG01", "SFP2", "fiber", YELLOW));
links.push(link("L-NET-POE-AGG", "HL-NET-POE01", "SFP1", "HL-NET-AGG01", "SFP3", "fiber", YELLOW));
links.push(link("L-NET-RTR1-CORE", "HL-NET-RTR01", "SFP1", "HL-NET-CORE02", "SFP5", "fiber", YELLOW));
links.push(link("L-NET-RTR2-CORE", "HL-NET-RTR02", "SFP1", "HL-NET-CORE02", "SFP6", "fiber", AQUA));
links.push(link("L-NET-FW1-CORE", "HL-NET-FW01", "SFP1", "HL-NET-CORE02", "SFP7", "fiber", YELLOW));
links.push(link("L-NET-FW2-CORE", "HL-NET-FW02", "SFP1", "HL-NET-CORE01", "SFP6", "fiber", YELLOW));
links.push(link("L-NET-FW-HA", "HL-NET-FW01", "GE1", "HL-NET-FW02", "GE1", "cat6", YELLOW));
links.push(link("L-NET-CORE-PEER", "HL-NET-CORE01", "SFP8", "HL-NET-CORE02", "SFP8", "fiber", YELLOW));
links.push(link("L-NET-PP1-ACC", "HL-NET-PP01", "SFP1", "HL-NET-ACC01", "SFP2", "fiber", YELLOW));
links.push(link("L-NET-PP2-ACC", "HL-NET-PP02", "SFP1", "HL-NET-ACC02", "SFP2", "fiber", YELLOW));
links.push(link("L-NET-FPP-CORE", "HL-NET-FPP01", "SFP1", "HL-NET-CORE01", "SFP7", "fiber", AQUA));
links.push(link("L-NET-CON-ACC", "HL-NET-CON01", "GE1", "HL-NET-ACC01", "GE40", "cat6", RED));
links.push(link("L-NET-UPS-ACC", "HL-NET-UPS01", "MGMT1", "HL-NET-ACC02", "GE40", "cat6", RED));
links.push(link("L-NET-ISPA-RTR", "HL-NET-ISPA01", "SFP1", "HL-NET-RTR01", "SFP2", "fiber", AQUA));
links.push(link("L-NET-ISPB-RTR", "HL-NET-ISPB01", "SFP1", "HL-NET-RTR02", "SFP2", "fiber", AQUA));
links.push(link("L-NET-FIB-FPP", "HL-NET-FIB01", "SFP1", "HL-NET-FPP01", "SFP2", "fiber", AQUA));

["HL-NET-CORE01", "HL-NET-CORE02", "HL-NET-AGG01", "HL-NET-RTR01", "HL-NET-RTR02", "HL-NET-FW01", "HL-NET-FW02", "HL-NET-CON01"].forEach((id, index) => {
  links.push(link(`L-${id}-PWR`, id, "PWR1", "HL-NET-UPS01", `PWR${index + 1}`, "power", RED));
});

export const facilityRacks = racks;
export const facilityDevices = devices;
export const facilityLinks = links;
