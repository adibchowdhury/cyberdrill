export const U = 0.04445;

export type RoomKind =
  | "finance"
  | "sales"
  | "operations"
  | "hr"
  | "conference"
  | "reception"
  | "it-operations"
  | "network"
  | "datacenter"
  | "break"
  | "manager"
  | "service-yard"

export type Room = {
  id: string;
  kind: RoomKind;
  name: string;
  bounds: { min: [number, number]; max: [number, number] };
  segment: string;
  guestSegment?: string;
};

export type RackKind = "four-post" | "two-post" | "open" | "wall";

export type RackStyle = "cabinet" | "four-post-open" | "two-post";

export type Rack = {
  id: string;
  name: string;
  kind: RackKind;
  style?: RackStyle;
  roomId: string;
  units: number;
  position: [number, number, number];
  rotationY: number;
};

export type DeviceKind =
  | "server"
  | "storage"
  | "drive-shelf"
  | "tape-library"
  | "switch"
  | "router"
  | "firewall"
  | "patch-panel"
  | "cable-manager"
  | "kvm"
  | "pdu"
  | "crac"
  | "fiber-enclosure"
  | "console-server"
  | "workstation"
  | "laptop"
  | "printer"
  | "access-point"
  | "video-wall"
  | "employee"
  | "laptop-cart"
  | "kiosk"
  | "badge-reader"
  | "secure-storage"
  | "ups"
  | "phone"
  | "display"
  | "conference-bar"
  | "presentation"
  | "conference-table"
  | "spare-equipment"
  | "sensor"
  | "generator"
  | "transfer-switch"
  | "condenser"
  | "transformer";

export type ComponentKind = "cpu" | "dimm" | "drive" | "psu" | "nic" | "fan" | "raid-controller" | "tape-drive" | "sfp";

export type Component = {
  id: string;
  kind: ComponentKind;
  slot: string;
  label: string;
};

export type PortKind = "rj45" | "sfp" | "console" | "mgmt" | "power";

export type Port = {
  id: string;
  kind: PortKind;
  index: number;
  label: string;
};

export type InterfaceKind = "physical" | "os" | "terminal" | "management";

export type InterfaceSpec = InterfaceKind | { kind: InterfaceKind; simulator?: { kind: "windows" } };

export function interfaceKind(item: InterfaceSpec): InterfaceKind {
  return typeof item === "string" ? item : item.kind;
}

export function windowsDesk(device: { interfaces: InterfaceSpec[] }) {
  return device.interfaces.some((item) => typeof item !== "string" && item.kind === "os" && item.simulator?.kind === "windows");
}

export type RackPlacement = {
  rackId: string;
  uPosition: number;
  uHeight: number;
};

export type FreePlacement = {
  position: [number, number, number];
  rotationY: number;
  surface: "floor" | "desk";
};

export type Placement = RackPlacement | FreePlacement;

export type Device = {
  id: string;
  hostname: string;
  kind: DeviceKind;
  model: string;
  roomId: string;
  placement: Placement;
  role: string;
  os?: string;
  ip?: string;
  components: Component[];
  ports: Port[];
  interfaces: InterfaceSpec[];
  isPlayerDesk?: boolean;
  notes?: string;
};

export type LinkMedium = "cat6" | "fiber" | "power";

export type Link = {
  id: string;
  from: { deviceId: string; portId: string };
  to: { deviceId: string; portId: string };
  medium: LinkMedium;
  color: string;
};

export type Bounds2 = { min: [number, number]; max: [number, number] };

export type BuildingConfig = {
  site: Bounds2;
  apron: number;
  wallHeight: number;
  wallThick: number;
  cutHeight: number;
  mullionSpacing: number;
};

export type EnvironmentConfig = {
  id: string;
  name: string;
  rooms: Room[];
  racks: Rack[];
  devices: Device[];
  links: Link[];
  building: BuildingConfig;
};

export function isRackPlacement(placement: Placement): placement is RackPlacement {
  return "rackId" in placement;
}
