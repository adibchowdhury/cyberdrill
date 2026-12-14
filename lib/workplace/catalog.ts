import type { Device, DeviceKind, InterfaceSpec, PortKind, Rack, RackKind, RackStyle } from "@/lib/workplace/types";

export type CatalogMount = "floor" | "rack" | "ceiling" | "wall" | "desk";

export type CatalogCategory = "Workstations" | "Servers" | "Networking" | "Racks and Power" | "Security";

export type PortTemplate = { kind: PortKind; prefix: string; count: number };

export type CatalogItem = {
  id: string;
  name: string;
  category: CatalogCategory;
  kind: DeviceKind;
  cells: [number, number];
  uHeight?: number;
  rackUnits?: number;
  rackKind?: RackKind;
  rackStyle?: RackStyle;
  mount: CatalogMount;
  ports: PortTemplate[];
  interfaces: InterfaceSpec[];
  os?: string;
  role: string;
};

const WINDOWS: InterfaceSpec[] = ["physical", { kind: "os", simulator: { kind: "windows" } }, "terminal"];
const ENDPOINT: InterfaceSpec[] = ["physical", "os", "terminal"];
const NET: InterfaceSpec[] = ["physical", "management"];
const BOX: InterfaceSpec[] = ["physical"];

export const CATALOG: CatalogItem[] = [
  { id: "desk-desktop", name: "CD-W580 Desk", category: "Workstations", kind: "workstation", cells: [3, 2], mount: "floor", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: WINDOWS, os: "Windows 11 (simulated)", role: "Workstation" },
  { id: "desk-laptop", name: "CD-L14 Docked Laptop", category: "Workstations", kind: "laptop", cells: [3, 2], mount: "floor", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: ENDPOINT, os: "Windows 11 (simulated)", role: "Docked laptop" },
  { id: "ip-phone", name: "CD-Phone IP Phone", category: "Workstations", kind: "phone", cells: [1, 1], mount: "desk", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: BOX, role: "Desk phone" },
  { id: "net-printer", name: "CD-PRN Network Printer", category: "Workstations", kind: "printer", cells: [2, 1], mount: "floor", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: BOX, role: "Network printer" },
  { id: "mfp", name: "CD-MFP Multifunction Printer", category: "Workstations", kind: "printer", cells: [2, 1], mount: "floor", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: BOX, role: "Multifunction printer" },
  { id: "srv-1u", name: "CD-SRV1 1U Server", category: "Servers", kind: "server", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 2 }, { kind: "sfp", prefix: "SFP", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: WINDOWS, os: "Windows Server 2025 (simulated)", role: "Server" },
  { id: "srv-2u", name: "CD-SRV2 2U Server", category: "Servers", kind: "server", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 2 }, { kind: "sfp", prefix: "SFP", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: WINDOWS, os: "Windows Server 2025 (simulated)", role: "Server" },
  { id: "virt-host", name: "CD-HV2 Virtualization Host", category: "Servers", kind: "server", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 4 }, { kind: "sfp", prefix: "SFP", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: WINDOWS, os: "Windows Server 2025 (simulated)", role: "Virtualization host" },
  { id: "nas", name: "CD-NAS4 Network Attached Storage", category: "Servers", kind: "storage", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Storage firmware", role: "NAS" },
  { id: "san", name: "CD-SAN Storage Array", category: "Servers", kind: "drive-shelf", cells: [1, 1], uHeight: 4, mount: "rack", ports: [{ kind: "sfp", prefix: "SFP", count: 4 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Storage firmware", role: "Storage array" },
  { id: "backup", name: "CD-BAK Backup Appliance", category: "Servers", kind: "tape-library", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 2 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Backup firmware", role: "Backup appliance" },
  { id: "sw-24", name: "CD-SW24 24-port Switch", category: "Networking", kind: "switch", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 24 }, { kind: "sfp", prefix: "SFP", count: 4 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Switch firmware", role: "Access switch" },
  { id: "sw-48", name: "CD-SW48 48-port PoE Switch", category: "Networking", kind: "switch", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 48 }, { kind: "sfp", prefix: "SFP", count: 4 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Switch firmware", role: "PoE access switch" },
  { id: "router", name: "CD-RTR Edge Router", category: "Networking", kind: "router", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 4 }, { kind: "sfp", prefix: "SFP", count: 4 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Router firmware", role: "Router" },
  { id: "firewall", name: "CD-FW Edge Firewall", category: "Networking", kind: "firewall", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 8 }, { kind: "sfp", prefix: "SFP", count: 4 }, { kind: "mgmt", prefix: "MGMT", count: 1 }, { kind: "console", prefix: "CON", count: 1 }, { kind: "power", prefix: "PWR", count: 2 }], interfaces: NET, os: "Firewall firmware", role: "Firewall" },
  { id: "ap", name: "CD-AP360 Access Point", category: "Networking", kind: "access-point", cells: [1, 1], mount: "ceiling", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: NET, os: "AP firmware", role: "Wireless access point" },
  { id: "pp-24", name: "CD-PP24 Patch Panel", category: "Networking", kind: "patch-panel", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 24 }], interfaces: BOX, role: "Patch panel" },
  { id: "pp-48", name: "CD-PP48 Patch Panel", category: "Networking", kind: "patch-panel", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 48 }], interfaces: BOX, role: "Patch panel" },
  { id: "console", name: "CD-CON Console Server", category: "Networking", kind: "console-server", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "console", prefix: "CON", count: 8 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: NET, os: "Console firmware", role: "Console server" },
  { id: "rack-42", name: "CD-RK42 Cabinet", category: "Racks and Power", kind: "server", cells: [1, 2], rackUnits: 42, rackKind: "four-post", mount: "floor", ports: [], interfaces: BOX, role: "Cabinet" },
  { id: "rack-open", name: "CD-RK4P Open Four-post Rack", category: "Racks and Power", kind: "server", cells: [1, 2], rackUnits: 42, rackKind: "open", rackStyle: "four-post-open", mount: "floor", ports: [], interfaces: BOX, role: "Open rack" },
  { id: "rack-two", name: "CD-RK2P Two-post Rack", category: "Racks and Power", kind: "server", cells: [1, 1], rackUnits: 42, rackKind: "two-post", rackStyle: "two-post", mount: "floor", ports: [], interfaces: BOX, role: "Two-post rack" },
  { id: "rack-wall", name: "CD-RK12 Wall-mount Rack", category: "Racks and Power", kind: "server", cells: [1, 1], rackUnits: 12, rackKind: "wall", mount: "floor", ports: [], interfaces: BOX, role: "Wall-mount rack" },
  { id: "ups-rack", name: "CD-UPS Rack UPS", category: "Racks and Power", kind: "ups", cells: [1, 1], uHeight: 2, mount: "rack", ports: [{ kind: "power", prefix: "PWR", count: 8 }, { kind: "mgmt", prefix: "MGMT", count: 1 }], interfaces: NET, role: "Rack UPS" },
  { id: "ups-floor", name: "CD-UPS Floor UPS", category: "Racks and Power", kind: "ups", cells: [2, 2], mount: "floor", ports: [{ kind: "power", prefix: "PWR", count: 8 }, { kind: "mgmt", prefix: "MGMT", count: 1 }], interfaces: NET, role: "Floor UPS" },
  { id: "pdu", name: "CD-PDU Rack PDU", category: "Racks and Power", kind: "pdu", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "power", prefix: "PWR", count: 12 }, { kind: "rj45", prefix: "GE", count: 1 }], interfaces: NET, role: "Rack PDU" },
  { id: "crac", name: "CD-PAC Portable Cooling Unit", category: "Racks and Power", kind: "crac", cells: [2, 2], mount: "floor", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: NET, os: "Cooling firmware", role: "Portable cooling unit" },
  { id: "badge", name: "CD-Badge Reader", category: "Security", kind: "badge-reader", cells: [1, 1], mount: "wall", ports: [{ kind: "rj45", prefix: "GE", count: 1 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: BOX, role: "Badge reader" },
  { id: "nvr", name: "CD-NVR Camera Recorder", category: "Security", kind: "server", cells: [1, 1], uHeight: 1, mount: "rack", ports: [{ kind: "rj45", prefix: "GE", count: 2 }, { kind: "power", prefix: "PWR", count: 1 }], interfaces: NET, os: "Recorder firmware", role: "Camera recorder" },
];

export const CATALOG_CATEGORIES: CatalogCategory[] = ["Workstations", "Servers", "Networking", "Racks and Power", "Security"];

export function catalogItem(id: string) {
  return CATALOG.find((item) => item.id === id) ?? null;
}

export function isRackItem(item: CatalogItem) {
  return item.rackUnits !== undefined;
}

const DECOR: ReadonlySet<DeviceKind> = new Set(["employee", "conference-table"]);

export function editableDevice(device: Device) {
  return !DECOR.has(device.kind);
}

export function previewDevice(item: CatalogItem): Device {
  const rack = item.mount === "rack";
  return {
    id: "preview",
    hostname: "preview",
    kind: item.kind,
    model: item.name,
    roomId: "it-operations",
    placement: rack ? { rackId: "preview", uPosition: 1, uHeight: item.uHeight ?? 1 } : { position: [0, 0, 0], rotationY: 0, surface: item.mount === "desk" ? "desk" : "floor" },
    role: item.role,
    os: item.os,
    components: [],
    ports: [],
    interfaces: item.interfaces,
  };
}

export function previewRack(item: CatalogItem): Rack {
  return {
    id: "preview",
    name: item.name,
    kind: item.rackKind ?? "four-post",
    style: item.rackStyle,
    roomId: "datacenter",
    units: item.rackUnits ?? 42,
    position: [0, 0, 0],
    rotationY: 0,
  };
}
