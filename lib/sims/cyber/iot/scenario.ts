/** The invented office for the IoT project. Private (RFC 1918) and documentation addresses only. */

export const COMPANY = "Harbour Street Offices";

export type DeviceKind = "iot" | "ot";
export type ServiceDef = { id: string; label: string; port: number; needed: boolean };
export type DeviceDef = {
  id: string;
  label: string;
  kind: DeviceKind;
  /** Group for firmware pilots: devices of one model update one at a time. */
  model: string;
  macPrefix: string;
  dhcp: boolean;
  /** Address on each segment. */
  address: Record<"lan" | "iot" | "ot", string>;
  owner: string;
  hasLogin: boolean;
  services: ServiceDef[];
  /** Firmware the device runs now, and the newest the vendor publishes (null when it publishes none). */
  firmware: string;
  latest: string | null;
  eol: boolean;
  /** The segment it belongs in. */
  right: "iot" | "ot";
  note: string;
};

const addr = (lan: string, iot: string, ot = iot) => ({ lan, iot, ot });

export const DEVICES: DeviceDef[] = [
  {
    id: "cam-lobby",
    label: "Camera, lobby",
    kind: "iot",
    model: "vigil-c2",
    macPrefix: "00:1B:A9",
    dhcp: true,
    address: addr("192.168.1.41", "192.168.50.11"),
    owner: "Facilities",
    hasLogin: true,
    services: [
      { id: "telnet", label: "Telnet (23)", port: 23, needed: false },
      { id: "http", label: "HTTP web page (80)", port: 80, needed: false },
      { id: "rtsp", label: "RTSP video (554)", port: 554, needed: true },
    ],
    firmware: "2.1.0 (2019)",
    latest: "2.6.3",
    eol: false,
    right: "iot",
    note: "Login still admin/admin.",
  },
  {
    id: "cam-carpark",
    label: "Camera, car park",
    kind: "iot",
    model: "vigil-c2",
    macPrefix: "00:1B:A9",
    dhcp: true,
    address: addr("192.168.1.42", "192.168.50.12"),
    owner: "Facilities",
    hasLogin: true,
    services: [
      { id: "telnet", label: "Telnet (23)", port: 23, needed: false },
      { id: "http", label: "HTTP web page (80)", port: 80, needed: false },
      { id: "rtsp", label: "RTSP video (554)", port: 554, needed: true },
    ],
    firmware: "2.1.0 (2019)",
    latest: "2.6.3",
    eol: false,
    right: "iot",
    note: "Login still admin/admin.",
  },
  {
    id: "printer",
    label: "Printer, 2nd floor",
    kind: "iot",
    model: "inkwell-p5",
    macPrefix: "3C:2A:F4",
    dhcp: true,
    address: addr("192.168.1.55", "192.168.50.20"),
    owner: "IT",
    hasLogin: true,
    services: [
      { id: "ftp", label: "FTP (21)", port: 21, needed: false },
      { id: "http", label: "HTTP web page (80)", port: 80, needed: false },
      { id: "snmp", label: "SNMP, community public (161)", port: 161, needed: false },
      { id: "https", label: "HTTPS printing and admin (443)", port: 443, needed: true },
    ],
    firmware: "4.2.1",
    latest: "4.5.0",
    eol: false,
    right: "iot",
    note: "Factory login unchanged.",
  },
  {
    id: "display",
    label: "Lobby display",
    kind: "iot",
    model: "glow-d1",
    macPrefix: "A4:CF:12",
    dhcp: true,
    address: addr("192.168.1.60", "192.168.50.30"),
    owner: "Facilities",
    hasLogin: true,
    services: [
      { id: "ssh", label: "SSH (22)", port: 22, needed: false },
      { id: "http", label: "HTTP content page (80)", port: 80, needed: true },
    ],
    firmware: "1.8.4",
    latest: null,
    eol: true,
    right: "iot",
    note: "The vendor ended support in 2022.",
  },
  {
    id: "badge",
    label: "Badge reader",
    kind: "iot",
    model: "gatekeeper-b3",
    macPrefix: "58:8E:81",
    dhcp: true,
    address: addr("192.168.1.70", "192.168.50.40"),
    owner: "Facilities",
    hasLogin: true,
    services: [{ id: "https", label: "HTTPS (443)", port: 443, needed: true }],
    firmware: "3.4.0",
    latest: null,
    eol: false,
    right: "iot",
    note: "Vendor-managed. One shared installer password.",
  },
  {
    id: "controller",
    label: "Building controller (heating and cooling)",
    kind: "ot",
    model: "thermo-plc",
    macPrefix: "00:80:F4",
    dhcp: false,
    address: addr("192.168.1.90", "192.168.50.90", "192.168.90.10"),
    owner: "Facilities",
    hasLogin: false,
    services: [{ id: "modbus", label: "Modbus/TCP (502)", port: 502, needed: true }],
    firmware: "vendor-managed",
    latest: null,
    eol: false,
    right: "ot",
    note: "Vendor-managed. Can only be stopped twice a year.",
  },
];

export function device(id: string) {
  return DEVICES.find((item) => item.id === id) ?? null;
}

/** The three segments a device can sit in. */
export const SEGMENTS = [
  { id: "lan", label: "Main LAN (192.168.1.0/24, flat, where the installers left them)", subnet: "192.168.1.0/24" },
  { id: "iot", label: "IoT VLAN 50 (192.168.50.0/24)", subnet: "192.168.50.0/24" },
  { id: "ot", label: "OT VLAN 90 (192.168.90.0/24, building controls)", subnet: "192.168.90.0/24" },
];

/** Fixed hosts and networks the rules can name. They are not placed by the learner. */
export const HOSTS = [
  { id: "users", label: "Staff laptops (192.168.20.0/24)" },
  { id: "fileserver", label: "File server (192.168.10.5)" },
  { id: "recorder", label: "Camera recording server (192.168.10.20)" },
  { id: "access", label: "Door access server (192.168.10.30)" },
  { id: "infra", label: "DNS and time server (192.168.10.53)" },
  { id: "jump", label: "Vendor jump host (192.168.10.40)" },
  { id: "internet", label: "The internet (vendor cloud 203.0.113.50)" },
];

export const ENDPOINTS = [...SEGMENTS.map((item) => ({ id: item.id, label: item.label.split(" (")[0] })), ...HOSTS.map((item) => ({ id: item.id, label: item.label.split(" (")[0] }))];

export const SERVICES = [
  { id: "https", label: "HTTPS (443)" },
  { id: "http", label: "HTTP (80)" },
  { id: "dns", label: "DNS (53)" },
  { id: "ntp", label: "NTP time (123)" },
  { id: "smb", label: "SMB file sharing (445)" },
  { id: "ssh", label: "SSH (22)" },
  { id: "telnet", label: "Telnet (23)" },
  { id: "ftp", label: "FTP (21)" },
  { id: "snmp", label: "SNMP (161)" },
  { id: "rtsp", label: "RTSP video (554)" },
  { id: "modbus", label: "Modbus/TCP (502)" },
  { id: "vendor", label: "Vendor cloud (8443)" },
];

export function service(id: string) {
  return SERVICES.find((item) => item.id === id) ?? null;
}

export type Flow = { id: string; src: string; dst: string; service: string; want: "allow" | "deny"; why: string };

/** A source or destination is a device id (resolved to the segment it sits in) or a fixed host. */
export const FLOWS: Flow[] = [
  { id: "cam1-rec", src: "cam-lobby", dst: "recorder", service: "https", want: "allow", why: "video to the recording server" },
  { id: "cam2-rec", src: "cam-carpark", dst: "recorder", service: "https", want: "allow", why: "video to the recording server" },
  { id: "cam1-dns", src: "cam-lobby", dst: "infra", service: "dns", want: "allow", why: "name lookups" },
  { id: "cam2-ntp", src: "cam-carpark", dst: "infra", service: "ntp", want: "allow", why: "the clock" },
  { id: "badge-acc", src: "badge", dst: "access", service: "https", want: "allow", why: "door decisions from the access server" },
  { id: "badge-dns", src: "badge", dst: "infra", service: "dns", want: "allow", why: "name lookups" },
  { id: "badge-ntp", src: "badge", dst: "infra", service: "ntp", want: "allow", why: "the clock" },
  { id: "print-dns", src: "printer", dst: "infra", service: "dns", want: "allow", why: "name lookups" },
  { id: "print-ntp", src: "printer", dst: "infra", service: "ntp", want: "allow", why: "the clock" },
  { id: "users-print", src: "users", dst: "printer", service: "https", want: "allow", why: "staff print" },
  { id: "display-dns", src: "display", dst: "infra", service: "dns", want: "allow", why: "name lookups" },
  { id: "display-ntp", src: "display", dst: "infra", service: "ntp", want: "allow", why: "the clock" },
  { id: "users-display", src: "users", dst: "display", service: "http", want: "allow", why: "IT publishes the lobby content" },
  { id: "jump-ctl", src: "jump", dst: "controller", service: "modbus", want: "allow", why: "the vendor's approved remote session" },
  { id: "cam1-fs", src: "cam-lobby", dst: "fileserver", service: "smb", want: "deny", why: "a camera never needs the file server" },
  { id: "print-fs", src: "printer", dst: "fileserver", service: "smb", want: "deny", why: "the printer never needs the file server" },
  { id: "cam1-rec-smb", src: "cam-lobby", dst: "recorder", service: "smb", want: "deny", why: "only video to the recorder, nothing else" },
  { id: "cam1-users", src: "cam-lobby", dst: "users", service: "https", want: "deny", why: "no path from a camera to staff laptops" },
  { id: "display-users", src: "display", dst: "users", service: "ssh", want: "deny", why: "the unsupported display cannot reach staff laptops" },
  { id: "cam1-net", src: "cam-lobby", dst: "internet", service: "https", want: "deny", why: "a camera does not call out to the internet" },
  { id: "cam2-cloud", src: "cam-carpark", dst: "internet", service: "vendor", want: "deny", why: "no unknown vendor cloud destination" },
  { id: "display-net", src: "display", dst: "internet", service: "https", want: "deny", why: "no internet for an unsupported device" },
  { id: "users-telnet", src: "users", dst: "cam-lobby", service: "telnet", want: "deny", why: "no management ports from the user network" },
  { id: "net-cam", src: "internet", dst: "cam-carpark", service: "rtsp", want: "deny", why: "no port forward to a camera" },
  { id: "users-ctl", src: "users", dst: "controller", service: "modbus", want: "deny", why: "staff laptops cannot reach the controller" },
  { id: "cam-ctl", src: "cam-lobby", dst: "controller", service: "modbus", want: "deny", why: "IoT devices cannot reach the controller" },
  { id: "ctl-net", src: "controller", dst: "internet", service: "https", want: "deny", why: "the controller does not reach the internet" },
  { id: "ctl-fs", src: "controller", dst: "fileserver", service: "smb", want: "deny", why: "the control network stays apart from the corporate network" },
];

export const QUESTIONS = [
  {
    id: "scan",
    prompt: "Facilities asked you to scan everything, including the building controller. What do you do about the controller?",
    options: [
      { id: "scan", label: "Scan it with the rest, like any other server" },
      { id: "passive", label: "Find it from passive sources, leave it unscanned, and agree changes with its owner first" },
      { id: "patch", label: "Patch it at once on the IT schedule" },
    ],
    answer: "passive",
  },
  {
    id: "noupdate",
    prompt: "The lobby display has no firmware update because the vendor ended support. What is the right response?",
    options: [
      { id: "ignore", label: "Nothing: it is only a display" },
      { id: "compensate", label: "Isolate it, turn off unused services, restrict who can manage it and plan its replacement" },
      { id: "forum", label: "Install firmware from a forum instead" },
    ],
    answer: "compensate",
  },
  {
    id: "monitor",
    prompt: "Devices cannot run agents. How do you notice a camera has been taken over?",
    options: [
      { id: "agent", label: "Install an endpoint agent on the camera" },
      { id: "traffic", label: "Watch its traffic: a camera should talk to the recording server, not to new destinations" },
      { id: "nothing", label: "You cannot; rely on the default password being hard to guess" },
    ],
    answer: "traffic",
  },
];

export const OWNERS = ["Facilities", "IT", "The vendor", "Not known"];
