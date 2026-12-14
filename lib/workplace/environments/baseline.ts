import { building } from "@/lib/workplace/building";
import type { Component, Device, DeviceKind, InterfaceKind, InterfaceSpec, Link, Port, PortKind, Rack } from "@/lib/workplace/types";
import { validateEnvironment } from "@/lib/workplace/validate";
import { facilityDevices, facilityLinks, facilityRacks } from "@/lib/workplace/environments/facility";

const BLUE = "#3b82f6";

const EDGE = ["physical", "management"] as InterfaceKind[];
const BODY = ["physical"] as InterfaceKind[];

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

function device(input: {
  id: string;
  hostname?: string;
  kind: DeviceKind;
  model: string;
  roomId: string;
  placement: Device["placement"];
  role: string;
  os?: string;
  ip?: string;
  components?: Component[];
  ports?: Port[];
  interfaces: InterfaceSpec[];
  isPlayerDesk?: boolean;
}): Device {
  return {
    id: input.id,
    hostname: input.hostname ?? input.id,
    kind: input.kind,
    model: input.model,
    roomId: input.roomId,
    placement: input.placement,
    role: input.role,
    os: input.os,
    ip: input.ip,
    components: input.components ?? [],
    ports: input.ports ?? [],
    interfaces: input.interfaces,
    isPlayerDesk: input.isPlayerDesk,
  };
}

function link(id: string, from: string, fromPort: string, to: string, toPort: string, medium: Link["medium"], color: string): Link {
  return {
    id,
    from: { deviceId: from, portId: `${from}-${fromPort}` },
    to: { deviceId: to, portId: `${to}-${toPort}` },
    medium,
    color,
  };
}

const racks: Rack[] = [...facilityRacks];
const devices: Device[] = [...facilityDevices];
const links: Link[] = [...facilityLinks];

const patchSlots = ["HL-NET-PP01", "HL-NET-PP02"].flatMap((id) => Array.from({ length: 24 }, (_, index) => ({ id, port: `GE${index + 1}` })));
let patchIndex = 0;
function homeRun(id: string) {
  const slot = patchSlots[patchIndex];
  patchIndex += 1;
  if (!slot) throw new Error(`No patch port left for ${id}`);
  links.push(link(`L-${id}-PP`, id, "GE1", slot.id, slot.port, "cat6", BLUE));
}

function seated(id: string, name: string, role: string, roomId: string, x: number, z: number, facing: number) {
  devices.push(
    device({
      id,
      hostname: name,
      kind: "employee",
      model: "Seated employee",
      roomId,
      placement: {
        position: [x - Math.sin(facing) * 0.55, 0.625, z - Math.cos(facing) * 0.55],
        rotationY: facing,
        surface: "floor",
      },
      role,
      interfaces: BODY,
    }),
  );
}

function desk(input: {
  id: string;
  kind: "workstation" | "laptop";
  roomId: string;
  x: number;
  z: number;
  facing: number;
  role: string;
  ip: string;
  name: string;
  personRole: string;
  personId: string;
  player?: boolean;
  windows?: boolean;
}) {
  devices.push(
    device({
      id: input.id,
      kind: input.kind,
      model: input.kind === "laptop" ? "CD-L14 Laptop" : "CD-W580 Desktop",
      roomId: input.roomId,
      placement: { position: [input.x, 0.625, input.z], rotationY: input.facing, surface: "desk" },
      role: input.player ? input.personRole : input.role,
      os: input.kind === "laptop" ? "Windows 11 (simulated)" : "Windows 11 (simulated)",
      ip: input.ip,
      interfaces: input.windows ? ["physical", { kind: "os", simulator: { kind: "windows" } }, "terminal"] : ["physical", "os", "terminal"],
      ports: ports(input.id, [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }]),
      components: parts(input.id, [
        { kind: "nic", slot: "NIC1", label: "NIC 1" },
        { kind: "psu", slot: "PSU1", label: "PSU 1" },
      ]),
      isPlayerDesk: input.player,
    }),
  );
  seated(input.personId, input.name, input.personRole, input.roomId, input.x, input.z, input.facing);
  homeRun(input.id);
}

function endpoint(input: { id: string; kind: DeviceKind; model: string; roomId: string; position: [number, number, number]; rotationY?: number; role: string; os?: string; ip?: string; wire?: boolean }) {
  devices.push(
    device({
      id: input.id,
      kind: input.kind,
      model: input.model,
      roomId: input.roomId,
      placement: { position: input.position, rotationY: input.rotationY ?? 0, surface: input.kind === "access-point" ? "floor" : "floor" },
      role: input.role,
      os: input.os,
      ip: input.ip,
      interfaces: input.kind === "kiosk" ? ["physical", "os", "terminal"] : EDGE,
      ports: ports(input.id, [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }]),
      components: parts(input.id, [
        { kind: "nic", slot: "NIC1", label: "NIC 1" },
        { kind: "psu", slot: "PSU1", label: "PSU 1" },
      ]),
    }),
  );
  if (input.wire !== false) homeRun(input.id);
}

function pod(roomId: string, prefix: string, kind: "workstation" | "laptop", xs: [number, number], zs: [number, number], subnet: string, people: [string, string, string][], windows = false) {
  const seats: [number, number, number][] = [
    [xs[0], zs[0], 0],
    [xs[1], zs[0], 0],
    [xs[0], zs[1], Math.PI],
    [xs[1], zs[1], Math.PI],
  ];
  seats.forEach(([x, z, facing], index) => {
    const person = people[index];
    if (!person) return;
    const number = String(index + 1).padStart(2, "0");
    desk({
      id: `${prefix}-${kind === "laptop" ? "LT" : "WS"}${number}`,
      kind,
      roomId,
      x,
      z,
      facing,
      role: kind === "laptop" ? "Docked laptop" : "Workstation",
      ip: `10.20.${subnet}.${11 + index}`,
      name: person[0],
      personRole: person[1],
      personId: `${prefix}-EMP${number}`,
      player: person[2] === "player",
      windows,
    });
  });
}

pod("finance", "HL-FIN", "workstation", [2.3, 4.7], [2.7, 4.5], "20", [
  ["Owen Briggs", "Accountant", ""],
  ["Nadia Petrov", "Payroll specialist", ""],
  ["Ben Carter", "Accounts payable clerk", ""],
  ["Theo March", "Financial analyst", ""],
]);
pod("sales", "HL-SAL", "laptop", [9.2, 11.6], [2.7, 4.5], "30", [
  ["Marcus Hale", "Account executive", ""],
  ["Elena Brooks", "Account executive", ""],
  ["Riley Chen", "Account executive", ""],
  ["Jonah Reid", "Account executive", ""],
]);
pod("operations", "HL-OPS", "workstation", [16.1, 18.5], [2.7, 4.5], "35", [
  ["Camille Ortiz", "Operations coordinator", ""],
  ["Andre Walsh", "Logistics specialist", ""],
  ["Meera Shah", "Operations analyst", ""],
  ["Evan Cho", "Operations supervisor", ""],
]);
pod("hr", "HL-HR", "workstation", [22.4, 24.7], [2.85, 4.4], "10", [
  ["Noah Grant", "HR generalist", ""],
  ["Lila Shah", "Recruiter", ""],
  ["Luis Ortega", "HR coordinator", ""],
  ["Sophie Nguyen", "Benefits specialist", ""],
]);

endpoint({ id: "HL-FIN-PRN01", kind: "printer", model: "CD-CHK Secure Check Printer", roomId: "finance", position: [6.15, 0.51, 5.7], rotationY: Math.PI, role: "Secure check printer", ip: "10.20.20.21" });
endpoint({ id: "HL-FIN-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "finance", position: [3.5, 2.55, 3.5], role: "Wireless access point", os: "AP firmware", ip: "10.20.20.31" });
endpoint({ id: "HL-SAL-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "sales", position: [10.4, 2.55, 3.5], role: "Wireless access point", os: "AP firmware", ip: "10.20.30.31" });
endpoint({ id: "HL-OPS-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "operations", position: [17.3, 2.55, 3.5], role: "Wireless access point", os: "AP firmware", ip: "10.20.35.31" });
endpoint({ id: "HL-HR-PRN01", kind: "printer", model: "CD-SP Secure Printer", roomId: "hr", position: [25.55, 0.51, 5.65], rotationY: Math.PI, role: "Secure-print printer", ip: "10.20.10.21" });
endpoint({ id: "HL-HR-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "hr", position: [23.6, 2.55, 3.5], role: "Wireless access point", os: "AP firmware", ip: "10.20.10.31" });

endpoint({ id: "HL-CNF-TBL01", kind: "conference-table", model: "Conference table", roomId: "conference", position: [30.2, 0.38, 3.7], role: "Conference table", wire: false });
endpoint({ id: "HL-CNF-DSP01", kind: "display", model: "CD-Display Wall Display", roomId: "conference", position: [30.2, 1.35, 0.28], role: "Wall display", ip: "10.20.60.11" });
endpoint({ id: "HL-CNF-BAR01", kind: "conference-bar", model: "CD-Meet Camera Bar", roomId: "conference", position: [30.2, 0.82, 3.55], role: "Conferencing camera and speakerphone", ip: "10.20.60.12" });
endpoint({ id: "HL-CNF-WPD01", kind: "presentation", model: "CD-Cast Wireless Presentation", roomId: "conference", position: [30.7, 0.82, 3.9], role: "Wireless presentation device", ip: "10.20.60.13" });
endpoint({ id: "HL-CNF-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "conference", position: [30.2, 2.55, 3.5], role: "Wireless access point", os: "AP firmware", ip: "10.20.60.31" });

desk({
  id: "HL-REC-WS01",
  kind: "workstation",
  roomId: "reception",
  x: 2.7,
  z: 11.2,
  facing: -Math.PI / 2,
  role: "Front desk workstation",
  ip: "10.20.50.11",
  name: "Erin Walsh",
  personRole: "Receptionist",
  personId: "HL-REC-EMP01",
});
endpoint({ id: "HL-REC-KSK01", kind: "kiosk", model: "CD-Kiosk Visitor Sign-in", roomId: "reception", position: [1.35, 0.7, 13.4], role: "Visitor sign-in kiosk", os: "Kiosk OS", ip: "10.20.50.12" });
endpoint({ id: "HL-REC-GAP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "reception", position: [3.2, 2.55, 15.5], role: "Guest Wi-Fi access point", os: "AP firmware", ip: "10.20.55.1" });
endpoint({ id: "HL-REC-BDG01", kind: "badge-reader", model: "CD-Badge Reader", roomId: "reception", position: [0.32, 0.85, 12.15], rotationY: Math.PI / 2, role: "Main entrance badge reader", ip: "10.20.50.14" });

pod("it-operations", "HL-IT", "workstation", [9.4, 12.2], [11.5, 14.2], "100", [
  ["Alex Morgan", "Systems Administrator", "player"],
  ["Jordan Ellis", "Help Desk Technician", ""],
  ["Samir Patel", "Network Administrator", ""],
  ["Quinn Alvarez", "Security Analyst", ""],
], true);
endpoint({ id: "HL-IT-DSP01", kind: "video-wall", model: "Harborline Operations Display", roomId: "it-operations", position: [6.55, 1.2, 12.8], rotationY: Math.PI / 2, role: "Monitoring display", ip: "10.20.100.21" });
endpoint({ id: "HL-IT-PRN01", kind: "printer", model: "CD-MFP Multifunction Printer", roomId: "it-operations", position: [14.9, 0.51, 15.6], rotationY: Math.PI, role: "Shared multifunction printer", ip: "10.20.100.22" });
endpoint({ id: "HL-IT-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "it-operations", position: [11.2, 2.55, 12.8], role: "Wireless access point", os: "AP firmware", ip: "10.20.100.31" });

endpoint({ id: "HL-NET-BDG01", kind: "badge-reader", model: "CD-Badge Reader", roomId: "network", position: [18.9, 1.1, 9.115], role: "Door badge reader", ip: "10.20.250.41" });
endpoint({ id: "HL-DC-BDG01", kind: "badge-reader", model: "CD-Badge Reader", roomId: "datacenter", position: [21.55, 1.05, 17.15], rotationY: Math.PI / 2, role: "Mantrap badge reader", ip: "10.20.200.70" });
endpoint({ id: "HL-DC-BENCH01", kind: "workstation", model: "CD-Bench Build Bench", roomId: "datacenter", position: [25.4, 0.625, 19.4], rotationY: Math.PI, role: "Build bench", ip: "10.20.200.71" });
endpoint({ id: "HL-DC-CART01", kind: "laptop-cart", model: "CD-Cart Crash Cart", roomId: "datacenter", position: [26.6, 0.55, 19.6], rotationY: Math.PI, role: "Crash cart", ip: "10.20.200.72" });

desk({
  id: "HL-MGR-LT01",
  kind: "laptop",
  roomId: "manager",
  x: 10,
  z: 20.05,
  facing: Math.PI,
  role: "Docked laptop",
  ip: "10.20.45.11",
  name: "Margaret Hale",
  personRole: "General manager",
  personId: "HL-MGR-EMP01",
});
endpoint({ id: "HL-MGR-PH01", kind: "phone", model: "CD-Phone Desk Phone", roomId: "manager", position: [10.5, 0.78, 20.2], rotationY: Math.PI, role: "Desk phone", ip: "10.20.45.21" });
endpoint({ id: "HL-MGR-AP01", kind: "access-point", model: "CD-AP360 Access Point", roomId: "manager", position: [10, 2.55, 20.1], role: "Wireless access point", os: "AP firmware", ip: "10.20.45.31" });

function spare(id: string, model: string, position: [number, number, number], role: string, wire: boolean) {
  endpoint({ id, kind: "spare-equipment", model, roomId: "it-operations", position, role, ip: wire ? "10.20.100.51" : undefined, wire });
}
spare("HL-ITS-SW01", "Spare access switch", [6.95, 1.2, 14.7], "Spare access switch", true);
spare("HL-ITS-DRV01", "Spare drives", [6.95, 0.78, 15.2], "Spare drives", false);
spare("HL-ITS-LT01", "Spare laptops", [6.95, 1.2, 15.7], "Spare laptops", false);
spare("HL-ITS-MON01", "Boxed monitors", [6.95, 0.78, 16.2], "Boxed monitors", false);

function yardGear(id: string, kind: DeviceKind, model: string, position: [number, number, number], role: string, ip: string) {
  devices.push(
    device({
      id,
      kind,
      model,
      roomId: "service-yard",
      placement: { position, rotationY: 0, surface: "floor" },
      role,
      ip,
      interfaces: ["physical"],
      ports: ports(id, [{ kind: "power", prefix: "PWR", count: 1 }]),
      components: parts(id, [{ kind: "psu", slot: "PSU1", label: "PSU 1" }]),
    }),
  );
}
yardGear("HL-FAC-GEN01", "generator", "CD-Gen 150 Backup Generator", [38.8, 1.05, 16.8], "Backup diesel generator", "10.20.210.11");
yardGear("HL-FAC-ATS01", "transfer-switch", "CD-ATS Transfer Switch", [42.8, 0.85, 12.6], "Automatic transfer switch", "10.20.210.12");
yardGear("HL-FAC-CDU01", "condenser", "CD-CDU Condenser", [45.2, 0.58, 15.6], "Data center condenser", "10.20.210.21");
yardGear("HL-FAC-CDU02", "condenser", "CD-CDU Condenser", [45.2, 0.58, 18.2], "Data center condenser", "10.20.210.22");
yardGear("HL-FAC-XFMR01", "transformer", "CD-XFMR Pad Transformer", [39.2, 0.8, 12.8], "Utility transformer", "10.20.210.31");

export const baseline = {
  id: "baseline",
  name: "Harborline Financial",
  rooms: [
    { id: "finance", kind: "finance" as const, name: "Finance", segment: "10.20.20.0/24", bounds: { min: [0, 0] as [number, number], max: [7, 7] as [number, number] } },
    { id: "sales", kind: "sales" as const, name: "Sales", segment: "10.20.30.0/24", bounds: { min: [7, 0] as [number, number], max: [13.8, 7] as [number, number] } },
    { id: "operations", kind: "operations" as const, name: "Operations", segment: "10.20.35.0/24", bounds: { min: [13.8, 0] as [number, number], max: [20.8, 7] as [number, number] } },
    { id: "hr", kind: "hr" as const, name: "Human Resources", segment: "10.20.10.0/24", bounds: { min: [20.8, 0] as [number, number], max: [26.5, 7] as [number, number] } },
    { id: "conference", kind: "conference" as const, name: "Conference Room", segment: "10.20.60.0/24", bounds: { min: [26.5, 0] as [number, number], max: [34, 7] as [number, number] } },
    { id: "reception", kind: "reception" as const, name: "Reception", segment: "10.20.50.0/24", guestSegment: "10.20.55.0/24", bounds: { min: [0, 7] as [number, number], max: [6.3, 22] as [number, number] } },
    { id: "it-operations", kind: "it-operations" as const, name: "IT Operations", segment: "10.20.100.0/24", bounds: { min: [6.3, 9] as [number, number], max: [16.2, 16.7] as [number, number] } },
    { id: "network", kind: "network" as const, name: "Network Room", segment: "10.20.250.0/24", bounds: { min: [16.2, 9] as [number, number], max: [21.2, 16.7] as [number, number] } },
    { id: "datacenter", kind: "datacenter" as const, name: "Data Center", segment: "10.20.200.0/24", bounds: { min: [21.2, 9] as [number, number], max: [34, 22] as [number, number] } },
    { id: "break", kind: "break" as const, name: "Break Room", segment: "10.20.0.0/16", bounds: { min: [13.8, 18.2] as [number, number], max: [21.2, 22] as [number, number] } },
    { id: "manager", kind: "manager" as const, name: "Manager Office", segment: "10.20.45.0/24", bounds: { min: [6.3, 18.2] as [number, number], max: [13.8, 22] as [number, number] } },
    { id: "service-yard", kind: "service-yard" as const, name: "Service Yard", segment: "10.20.210.0/24", bounds: { min: [36.6, 11.4] as [number, number], max: [47.4, 20.6] as [number, number] } },
  ],
  racks,
  devices,
  links,
  building,
};

validateEnvironment(baseline);
