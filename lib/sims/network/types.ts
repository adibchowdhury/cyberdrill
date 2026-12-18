import type { AddressConfig } from "./addressing";
import type { DnsState } from "./dns";
import type { DhcpState } from "./dhcp";
import type { NatState } from "./nat";
import type { MgmtState } from "./mgmt";
import type { DeviceState } from "./device";
import type { SwitchState } from "./switchcfg";

/** Plain, serializable state of the simulated office network. Changed only through `engine.ts`. */
export const NETWORK_STATE_VERSION = 1;

export type DeviceId = "pc-a" | "sw1" | "pc-b" | "pc-lena" | "pc-omar" | "pc-priya" | "dns1" | "pc-f3" | "dhcp1" | "r1" | "gw1" | "remote-pc" | "rtr1" | "syslog1" | "sw2" | "admin-pc";

/** Which lab a saved machine belongs to: module 3's flat office, module 2's three-users lab, module 5's unaddressed small office, module 9's DNS lab, module 10's DHCP lab or module 11's office behind one public address. */
export type LabId = "slow-flat" | "layers" | "addressing" | "dns" | "dhcp" | "nat" | "mgmt" | "device" | "switch";

export type DuplexSetting = "auto" | "full" | "half";
export type SpeedSetting = "auto" | "10" | "100";

/** What the learner can change on one switch port. Everything else about the lab is fixed. */
export type PortConfig = { duplex: DuplexSetting; speed: SpeedSetting };

export type CliMode = "user" | "privileged" | "config" | "config-if";

export type SwitchSession = { mode: CliMode; iface: string | null };

export type CommandRecord = { device: DeviceId; line: string; code: number };

export type Ticket = { collapsed: boolean; completedAt?: string };

export type MachineState = {
  version: number;
  lab: LabId;
  /** The switch's command-line mode. */
  switchSession: SwitchSession;
  /** Port name (for example `FastEthernet0/5`) to its configured duplex and speed. */
  ports: Record<string, PortConfig>;
  /** Hosts whose address PC-A has resolved (its ARP cache), by lab host id. */
  arpCache: string[];
  /** Every command the learner ran, as the simulator recognised it (abbreviations expanded). */
  log: CommandRecord[];
  /** Lines entered per device, newest last, for the up-arrow key. */
  history: Record<string, string[]>;
  /** Layers lab only: layer (1 to 7) the learner has recorded for each user's problem. */
  findings: Record<string, number>;
  /** Layers lab only: ARP entries each PC has learned, as `<device>:<ip>`. */
  layersArp: string[];
  /** Addressing lab only: the address plan the learner has entered, by device id. */
  addresses: Record<string, AddressConfig>;
  /** DNS lab only: the forwarders, records and caches of the office name service. */
  dns?: DnsState;
  /** DHCP lab only: the server, the relay on the router and the client's lease. */
  dhcp?: DhcpState;
  /** NAT lab only: interface roles, access lists, translation rules and the translation table on GW1. */
  nat?: NatState;
  /** Management lab only: RTR1's clock, NTP and logging settings, and what SYSLOG1 has received. */
  mgmt?: MgmtState;
  /** Device lab only: R1's running and startup configuration, backups and evidence. */
  device?: DeviceState;
  /** Switch lab only: the new access switch's running and startup configuration, ports and evidence. */
  sw?: SwitchState;
  ticket: Ticket;
};
