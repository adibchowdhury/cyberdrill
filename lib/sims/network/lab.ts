import type { PortConfig } from "./types";

/** The fixed facts of the lab: who is plugged in where, and what the error counters already say. */

export type LabHost = {
  id: string;
  name: string;
  role: string;
  ip: string;
  /** Hardware address in Windows style, upper case, for example `00-15-5D-0A-14-2C`. */
  mac: string;
  /** Switch port the host is cabled to. */
  port: string;
};

export const SUBNET_PREFIX = "10.0.10.";
export const MASK = "255.255.255.0";
export const GATEWAY_IP = "10.0.10.1";

export const HOSTS: LabHost[] = [
  { id: "gw1", name: "GW1", role: "Router and default gateway", ip: GATEWAY_IP, mac: "00-1B-54-AA-01-01", port: "FastEthernet0/8" },
  { id: "pc-a", name: "PC-A", role: "Reception PC", ip: "10.0.10.57", mac: "00-15-5D-0A-14-2C", port: "FastEthernet0/1" },
  { id: "pc-b", name: "PC-B", role: "Sales PC", ip: "10.0.10.58", mac: "00-15-5D-0A-14-2D", port: "FastEthernet0/2" },
  { id: "file-srv", name: "FILE-SRV", role: "File server", ip: "10.0.10.20", mac: "00-15-5D-0A-14-20", port: "FastEthernet0/3" },
  { id: "pc-d", name: "PC-D", role: "Accounting PC", ip: "10.0.10.64", mac: "00-15-5D-0A-14-40", port: "FastEthernet0/5" },
  { id: "cam-nvr", name: "CAM-NVR", role: "Camera recorder (new)", ip: "10.0.10.99", mac: "00-90-2B-11-7E-07", port: "FastEthernet0/7" },
];

export const PORTS = [1, 2, 3, 4, 5, 6, 7, 8].map((number) => `FastEthernet0/${number}`);

export function shortPort(port: string) {
  return port.replace("FastEthernet", "Fa");
}

/** Cisco-style MAC: `0015.5d0a.142c`. */
export function ciscoMac(windowsMac: string) {
  const hex = windowsMac.replace(/-/g, "").toLowerCase();
  return `${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8, 12)}`;
}

export function hostOnPort(port: string) {
  return HOSTS.find((host) => host.port === port) ?? null;
}

export function defaultPorts(): Record<string, PortConfig> {
  const ports: Record<string, PortConfig> = {};
  for (const port of PORTS) ports[port] = { duplex: "auto", speed: "auto" };
  // The cause of the accounting complaint: someone hard-set this port and left the PC on auto.
  ports["FastEthernet0/5"] = { duplex: "full", speed: "100" };
  return ports;
}

/** Counters on the switch that were already counting when the ticket was opened. */
export type Counters = { packetsIn: number; bytesIn: number; broadcasts: number; runts: number; crc: number; packetsOut: number; bytesOut: number };

export const BASE_COUNTERS: Record<string, Counters> = {
  "FastEthernet0/1": { packetsIn: 412880, bytesIn: 51834210, broadcasts: 1204, runts: 0, crc: 0, packetsOut: 398112, bytesOut: 47120981 },
  "FastEthernet0/2": { packetsIn: 233401, bytesIn: 30110557, broadcasts: 1180, runts: 0, crc: 0, packetsOut: 241876, bytesOut: 29018440 },
  "FastEthernet0/3": { packetsIn: 1920443, bytesIn: 988120441, broadcasts: 902, runts: 0, crc: 0, packetsOut: 2210875, bytesOut: 1420881002 },
  "FastEthernet0/4": { packetsIn: 0, bytesIn: 0, broadcasts: 0, runts: 0, crc: 0, packetsOut: 0, bytesOut: 0 },
  "FastEthernet0/5": { packetsIn: 8734921, bytesIn: 1190473822, broadcasts: 3120, runts: 312, crc: 18734, packetsOut: 6120843, bytesOut: 842105991 },
  "FastEthernet0/6": { packetsIn: 0, bytesIn: 0, broadcasts: 0, runts: 0, crc: 0, packetsOut: 0, bytesOut: 0 },
  "FastEthernet0/7": { packetsIn: 9614230, bytesIn: 615311220, broadcasts: 9412860, runts: 0, crc: 0, packetsOut: 18022, bytesOut: 2310440 },
  "FastEthernet0/8": { packetsIn: 3320118, bytesIn: 1002214001, broadcasts: 4410, runts: 0, crc: 0, packetsOut: 12544090, bytesOut: 9124110223 },
};
