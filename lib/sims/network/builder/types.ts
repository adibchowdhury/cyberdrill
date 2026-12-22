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
  /** Switch access ports: port security. */
  psec?: PortSecurity;
  /** Switch ports: the port is err-disabled by a port security violation (cleared by `shutdown`). */
  psecErr?: boolean;
  /** Routers and firewalls: the VRF this interface belongs to (`vrf forwarding`). Missing means the global routing table. */
  vrf?: string;
  /** Switch ports: `ip dhcp snooping trust`. */
  dhcpTrust?: boolean;
  /** Switch ports: `ip dhcp snooping limit rate`, packets per second. */
  dhcpRate?: number;
  /** Switch ports: `ip arp inspection trust`. */
  arpTrust?: boolean;
  /** Switch ports: `storm-control` levels in percent of the port's bandwidth, and the action. */
  storm?: { broadcast?: number; multicast?: number; action?: "shutdown" | "trap" };
  /** Switch ports, spanning tree: `spanning-tree portfast` (explicit setting; unset follows the global default). */
  portfast?: boolean;
  /** Switch ports: `spanning-tree bpduguard enable` (explicit setting; unset follows the global default). */
  bpduguard?: boolean;
  /** Switch ports: `spanning-tree guard root`. */
  guardRoot?: boolean;
  /** Switch ports: spanning tree path cost set by hand, by VLAN id; the key `*` applies to every VLAN. */
  stpCost?: Record<string, number>;
  /** Switch ports: `channel-group N mode ...`, the link aggregation group the port is a member of and how it negotiates. */
  channel?: { group: number; mode: "active" | "passive" | "on" };
  /** Switch ports: `speed` in Mb/s. Missing means the port's own speed (100 on Fast Ethernet, 1000 on Gigabit). */
  speed?: number;
  /** Routers: `ip ospf hello-interval` and `ip ospf dead-interval` in seconds, and `ip ospf cost`. Unset means the OSPF default. */
  ospfHello?: number;
  ospfDead?: number;
  ospfCost?: number;
  /** Routers: the interface MTU in bytes (`mtu` or `ip mtu`; unset means 1500), and `ip ospf mtu-ignore`. */
  mtu?: number;
  ospfMtuIgnore?: boolean;
  /** Routers: OSPF authentication on this interface (`ip ospf authentication [message-digest|null]`), the simple password and the MD5 keys. */
  ospfAuth?: "none" | "simple" | "md5";
  ospfPassword?: string;
  ospfMd5?: { id: number; key: string }[];
};

/** Per-area OSPF settings: the area type (`area N stub|nssa [no-summary]`), summaries (`area N range`) and area-wide authentication. */
export type OspfArea = {
  type?: "stub" | "nssa";
  noSummary?: boolean;
  defaultOriginate?: boolean;
  ranges?: { network: string; mask: string }[];
  auth?: "simple" | "md5";
};

/**
 * `redistribute <source> <id> ...` under `router ospf` or `router eigrp`. `metric` is the seed: the OSPF cost, or the EIGRP
 * composite worked out from the five `metric` values (bandwidth, delay, reliability, load, MTU). `type1` is `metric-type 1`.
 */
export type Redistribute = { source: "ospf" | "eigrp" | "static"; id: number; subnets?: boolean; metric?: number; metricText?: string; type1?: boolean; routeMap?: string; tag?: number };

/** Dynamic routing configured on a router: OSPF and RIP. */
export type DynConfig = {
  /** `passiveDefault` is `passive-interface default`: every interface is passive except those in `active` (`no passive-interface`). */
  ospf?: { pid: number; networks: { network: string; wildcard: string; area: string }[]; passive: string[]; passiveDefault?: boolean; active?: string[]; routerId?: string; refBw?: number; distance?: number; redistribute?: Redistribute[]; areas?: Record<string, OspfArea> };
  /** EIGRP: autonomous system number, `network` statements, passive interfaces and `eigrp stub` (connected, summary or both). */
  eigrp?: { asn: number; networks: { network: string; wildcard: string }[]; passive: string[]; passiveDefault?: boolean; active?: string[]; stub?: string; redistribute?: Redistribute[]; defaultMetric?: { value: number; text: string } };
  rip?: { version: 1 | 2; networks: string[]; passive: string[] };
  /** BGP: the local AS, `network` statements and the configured neighbours (eBGP only in this lab). */
  bgp?: BgpConfig;
};

export type BgpNeighbour = { ip: string; remoteAs: number; routeMapIn?: string; routeMapOut?: string };
export type BgpConfig = { asn: number; routerId?: string; neighbours: BgpNeighbour[]; networks: { network: string; mask: string }[] };

/** One line of a prefix list: `ip prefix-list NAME seq 5 permit 198.51.100.0/24 [ge n] [le n]`. */
export type PrefixEntry = { seq: number; action: "permit" | "deny"; network: string; len: number; ge?: number; le?: number };
/** One sequence of a route map: what it matches and which attributes it sets. */
export type RouteMapEntry = { seq: number; action: "permit" | "deny"; matchPrefixList?: string; matchTag?: number; setTag?: number; localPref?: number; prepend?: number[] };
/** Routing policy: prefix lists and route maps by name. */
export type Policy = { prefixLists: Record<string, PrefixEntry[]>; routeMaps: Record<string, RouteMapEntry[]> };

export type PortSecurity = {
  max: number;
  violation: "protect" | "restrict" | "shutdown";
  /** `switchport port-security mac-address sticky`: learned addresses are kept in the configuration. */
  sticky: boolean;
  /** Secured addresses, static (typed in) or sticky (learned). */
  macs: { mac: string; sticky: boolean }[];
};

/** Layer 2 security settings of a managed switch: DHCP snooping and Dynamic ARP Inspection. */
export type SwitchSecurity = {
  snooping: boolean;
  snoopVlans: number[];
  daiVlans: number[];
  /** ARP access lists by name: the IP and MAC pairs of hosts with static addresses. */
  arpAcls: Record<string, { ip: string; mac: string }[]>;
  /** `ip arp inspection filter <acl> vlan <id>`: the ARP ACL checked first for a VLAN. */
  arpFilters: Record<string, string>;
  validate?: string[];
};

/** A DHCP server a host or router offers leases from. `rogue` is a device nobody authorised. */
export type DhcpServer = { gateway: string; mask: string; pool: string[]; rogue?: boolean };

/** A host's DHCP lease: who gave it, and whether the switch's snooping table recorded it. */
export type DhcpLease = { server: string; bound: boolean };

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

/** A static route. `distance` is the administrative distance (`ip route ... 250`); missing means 1. */
export type Route = {
  network: string;
  mask: string;
  next: string;
  distance?: number;
  /** The route names an exit interface: `ip route <network> <mask> <interface> <next hop>`. */
  port?: string;
  /** VRF routes only: the VRF whose table holds the route. */
  vrf?: string;
  /** VRF routes only: the `global` keyword, the next hop is looked up in the global table. */
  global?: boolean;
};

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

export type CliMode = "user" | "privileged" | "config" | "config-if" | "config-vlan" | "config-arp-nac" | "config-router" | "config-route-map" | "config-vrf";
// A session on an `interface range` keeps its ports in `session.iface`, joined with commas.
export type Proto = "tcp" | "udp" | "icmp";

/** A port a server answers on. */
export type Service = { proto: "tcp" | "udp"; port: number };

/** An address match in a firewall rule: any address, or a network (a host is a /32). */
export type NetMatch = { any: true } | { any: false; ip: string; prefix: number };

/** One line of a firewall's rule list. A rule with no port matches every port; proto `ip` matches every protocol. */
export type AclRule = { action: "permit" | "deny"; proto: Proto | "ip"; src: NetMatch; dst: NetMatch; port?: number; remark?: string };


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
  /** Routers and firewalls: the VRFs defined with `vrf definition`, and the static routes that live inside them. */
  vrfs?: string[];
  vrfRoutes?: Route[];
  /** Switches: the VLAN database, VLAN id to name. */
  vlans: Record<string, string>;
  /** Routers, firewalls and switches: the command-line session. */
  session: { mode: CliMode; iface: string | null };
  /** Routers and firewalls: `ipv6 unicast-routing` is on, so they forward IPv6 and send Router Advertisements. */
  ipv6Routing?: boolean;
  /** Routers: OSPF, EIGRP, RIP and BGP configuration. */
  dyn?: DynConfig;
  /** Routers: prefix lists and route maps. */
  policy?: Policy;
  /** Services and certificates on a Windows host (projects that test application protocols). */
  app?: HostApp;
  /** Switches: the bridge MAC address used in the spanning tree election, such as `00a0.c900.0105`. */
  mac?: string;
  /** Switches: spanning tree settings. */
  stp?: StpConfig;
  /** Switches: DHCP snooping and Dynamic ARP Inspection. */
  sec?: SwitchSecurity;
  /** Hosts that ask for an address with DHCP (`ipconfig /renew`). */
  dhcpClient?: boolean;
  /** Hosts: the lease this host holds. */
  lease?: DhcpLease;
  /** Routers and servers that hand out leases. */
  dhcpServer?: DhcpServer;
  /** A host that answers ARP requests for an address that is not its own (an ARP spoofer), as `10.20.0.1`. */
  spoofs?: string;
  /** Switches: link aggregation settings (`port-channel load-balance`). */
  lag?: { loadBalance?: string };
  /** An unmanaged switch: no command line, no VLANs, and it passes spanning tree messages along. */
  unmanaged?: boolean;
  /** Layer 3 switches: `ip routing` is on, so the switch routes between its VLAN interfaces. */
  ipRouting?: boolean;
  /** True for devices the scenario places that the learner cannot remove. */
  fixed: boolean;
  /** Servers: the ports that answer. A host with no list answers on nothing. */
  services?: Service[];
  /** Firewalls: the rule list for traffic passing through, checked top to bottom, with an implicit deny at the end. No list means the firewall passes everything. */
  rules?: AclRule[];
};

export type Cable = { id: string; type: CableType; a: { device: string; port: string }; b: { device: string; port: string } };

export type PingRecord = { from: string; to: string; ok: boolean };

/** What a port test from one host to another found: the port answered (`open`), the host answered but nothing listens (`closed`), or nothing came back (`silent`). */
export type ProbeResult = "open" | "closed" | "silent";
export type ProbeRecord = { from: string; to: string; proto: "tcp" | "udp"; port: number; result: ProbeResult };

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
  /** Every port test the learner ran with Test-NetConnection or portqry, the latest per host pair and port. */
  portTests?: ProbeRecord[];
  /** Lines entered per device, newest last, for the up-arrow key. */
  history: Record<string, string[]>;
  ticket: { collapsed: boolean };
};

export type CommandResult = { state: BuilderState; output: string; code: number };
