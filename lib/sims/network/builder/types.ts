/**
 * The network builder: devices the learner places, cables they run between named ports, and the
 * configuration they type. Plain and serializable; changed only through `engine.ts`.
 */
export const BUILDER_VERSION = 1;

export type DeviceKind = "pc" | "server" | "switch" | "router" | "firewall";
export type CableType = "straight" | "crossover" | "serial" | "fibre";
/** `auto` and `desirable` are the dynamic modes: Dynamic Trunking Protocol can turn the port into a trunk. */
export type PortMode = "access" | "trunk" | "auto" | "desirable";

export type Iface = {
  /** Layer 3 address, for hosts, routers and firewalls. */
  ip: string;
  mask: string;
  /** Routers and firewalls start with every interface shut down, as real ones do. */
  shutdown: boolean;
  /** Switch ports only. */
  mode: PortMode;
  vlan: number;
  /** Routers and firewalls: global IPv6 addresses with their prefix length, such as `2001:db8:4a10::1/64`. */
  ip6?: string[];
  /** Routers and firewalls: Router Advertisements are not sent on this interface. */
  raSuppress?: boolean;
  /** Switch trunk ports: the native VLAN, carried untagged. Missing means VLAN 1. */
  native?: number;
  /** Switch trunk ports: the allowed VLAN list as the switch prints it, such as `10,20,99`. Missing means all VLANs. */
  allowed?: string;
  /** Switch ports: `switchport nonegotiate`, so the port sends and listens to no trunk negotiation. */
  nonegotiate?: boolean;
  /** Switch access ports: the voice VLAN an attached IP phone tags its traffic with. */
  voiceVlan?: number;
  /** Switch ports, spanning tree: `spanning-tree portfast` (explicit setting; unset follows the global default). */
  portfast?: boolean;
  /** Switch ports: `spanning-tree bpduguard enable` (explicit setting; unset follows the global default). */
  bpduguard?: boolean;
  /** Switch ports: `spanning-tree guard root`. */
  guardRoot?: boolean;
  /** Switch ports: spanning tree path cost set by hand, by VLAN id; the key `*` applies to every VLAN. */
  stpCost?: Record<string, number>;
};

/** Spanning tree settings of a managed switch. Anything unset is the Cisco default. */
export type StpConfig = {
  mode?: "pvst" | "rapid-pvst";
  /** Bridge priority by VLAN id, in steps of 4096. Default 32768. */
  priority?: Record<string, number>;
  /** VLANs on which spanning tree is switched off (`no spanning-tree vlan N`). */
  off?: number[];
  /** `spanning-tree portfast default`: every access port is an edge port. */
  portfastDefault?: boolean;
  /** `spanning-tree portfast bpduguard default`: every edge port has BPDU Guard. */
  bpduguardDefault?: boolean;
};

export type Route = { network: string; mask: string; next: string };

export type ServiceState = { display: string; state: "running" | "stopped"; start: "auto" | "manual" | "disabled" };

/** What runs on a Windows host: its services, the ports they listen on, and the web server's certificate. */
export type HostApp = {
  /** The name other hosts use to reach it, for example portal.corp.example. */
  fqdn?: string;
  /** Windows services by service name, lower case. */
  services: Record<string, ServiceState>;
  /** Server ports, each owned by a service; a port answers only while its service is running. */
  listens: { port: number; service: string }[];
  /** The web server's certificate. The chain is sent to clients only after the web service restarts. */
  cert?: { subject: string; issuer: string; san: string[]; notBefore: string; notAfter: string; intermediateStored: boolean; chainSent: boolean };
  /** Clients: true when this machine already trusts the intermediate certificate. */
  trustsIntermediate?: boolean;
};

export type CliMode = "user" | "privileged" | "config" | "config-if" | "config-vlan";
// A session on an `interface range` keeps its ports in `session.iface`, joined with commas.

export type BDevice = {
  id: string;
  kind: DeviceKind;
  name: string;
  /** Canvas position, 0 to 100 in both directions. */
  x: number;
  y: number;
  ifaces: Record<string, Iface>;
  /** Hosts: the default gateway. */
  gateway: string;
  /** Routers and firewalls: static routes. */
  routes: Route[];
  /** Switches: the VLAN database, VLAN id to name. */
  vlans: Record<string, string>;
  /** Routers, firewalls and switches: the command-line session. */
  session: { mode: CliMode; iface: string | null };
  /** Routers and firewalls: `ipv6 unicast-routing` is on, so they forward IPv6 and send Router Advertisements. */
  ipv6Routing?: boolean;
  /** Services and certificates on a Windows host (projects that test application protocols). */
  app?: HostApp;
  /** Switches: the bridge MAC address used in the spanning tree election, such as `00a0.c900.0105`. */
  mac?: string;
  /** Switches: spanning tree settings. */
  stp?: StpConfig;
  /** An unmanaged switch: no command line, no VLANs, and it passes spanning tree messages along. */
  unmanaged?: boolean;
  /** True for devices the scenario places that the learner cannot remove. */
  fixed: boolean;
};

export type Cable = { id: string; type: CableType; a: { device: string; port: string }; b: { device: string; port: string } };

export type PingRecord = { from: string; to: string; ok: boolean };

export type BuilderState = {
  version: number;
  project: string;
  devices: BDevice[];
  cables: Cable[];
  nextId: number;
  /** Every ping or traceroute the learner ran, with whether the destination answered. */
  tests: PingRecord[];
  /** What the learner's application tests showed, oldest first (curl, Test-NetConnection, openssl). */
  probes?: string[];
  /** Lines entered per device, newest last, for the up-arrow key. */
  history: Record<string, string[]>;
  ticket: { collapsed: boolean };
};

export type CommandResult = { state: BuilderState; output: string; code: number };
