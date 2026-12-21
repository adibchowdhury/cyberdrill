import type { CanvasKind } from "./topology-canvas";

/** The fixed topology each existing lab shows on the same canvas. `open` devices have a command line tab. */
type Node = { id: string; label: string; kind: CanvasKind; open?: boolean };
export type FixedTopology = { hub: string; nodes: Node[]; links: [string, string][] };

const T = (hub: string, nodes: Node[], links: [string, string][]): FixedTopology => ({ hub, nodes, links });

export const FIXED_TOPOLOGIES: Record<string, FixedTopology> = {
  "slow-flat": T("sw1", [
    { id: "sw1", label: "SW1", kind: "switch", open: true },
    { id: "pc-a", label: "PC-A", kind: "pc", open: true },
    { id: "pc-b", label: "PC-B", kind: "pc" },
    { id: "file-srv", label: "FILE-SRV", kind: "server" },
    { id: "pc-d", label: "PC-D", kind: "pc" },
    { id: "cam-nvr", label: "CAM-NVR", kind: "server" },
    { id: "gw1", label: "GW1", kind: "router" },
  ], [["sw1", "pc-a"], ["sw1", "pc-b"], ["sw1", "file-srv"], ["sw1", "pc-d"], ["sw1", "cam-nvr"], ["sw1", "gw1"]]),
  layers: T("sw1", [
    { id: "sw1", label: "SW1", kind: "switch", open: true },
    { id: "pc-lena", label: "PC-LENA", kind: "pc", open: true },
    { id: "pc-omar", label: "PC-OMAR", kind: "pc", open: true },
    { id: "pc-priya", label: "PC-PRIYA", kind: "pc", open: true },
    { id: "gw1", label: "GW1", kind: "router" },
    { id: "dns1", label: "DNS1", kind: "server" },
  ], [["sw1", "pc-lena"], ["sw1", "pc-omar"], ["sw1", "pc-priya"], ["sw1", "gw1"], ["sw1", "dns1"]]),
  addressing: T("sw", [
    { id: "sw", label: "Switch", kind: "switch" },
    { id: "pc-a", label: "PC-A", kind: "pc", open: true },
    { id: "pc-b", label: "PC-B", kind: "pc", open: true },
    { id: "srv", label: "Servers", kind: "server" },
    { id: "gw1", label: "Router", kind: "router" },
  ], [["sw", "pc-a"], ["sw", "pc-b"], ["sw", "srv"], ["sw", "gw1"]]),
  dns: T("sw", [
    { id: "sw", label: "Switch", kind: "switch" },
    { id: "pc-a", label: "PC-A", kind: "pc", open: true },
    { id: "dns1", label: "DNS1", kind: "server", open: true },
    { id: "gw1", label: "GW1", kind: "router" },
    { id: "files", label: "FILES01", kind: "server" },
  ], [["sw", "pc-a"], ["sw", "dns1"], ["sw", "gw1"], ["sw", "files"]]),
  dhcp: T("r1", [
    { id: "r1", label: "R1", kind: "router", open: true },
    { id: "dhcp1", label: "DHCP1", kind: "server", open: true },
    { id: "pc-f3", label: "PC-F3", kind: "pc", open: true },
  ], [["r1", "dhcp1"], ["r1", "pc-f3"]]),
  nat: T("gw1", [
    { id: "gw1", label: "GW1", kind: "router", open: true },
    { id: "sw", label: "Switch", kind: "switch" },
    { id: "pc-a", label: "PC-A", kind: "pc", open: true },
    { id: "pc-b", label: "PC-B", kind: "pc", open: true },
    { id: "web1", label: "WEB1", kind: "server" },
    { id: "remote-pc", label: "REMOTE-PC", kind: "pc", open: true },
  ], [["gw1", "sw"], ["sw", "pc-a"], ["sw", "pc-b"], ["sw", "web1"], ["gw1", "remote-pc"]]),
  mgmt: T("rtr1", [
    { id: "rtr1", label: "RTR1", kind: "router", open: true },
    { id: "syslog1", label: "SYSLOG1", kind: "server", open: true },
  ], [["rtr1", "syslog1"]]),
  device: T("r1", [
    { id: "r1", label: "R1", kind: "router", open: true },
    { id: "lan", label: "LAN switch", kind: "switch" },
    { id: "backup", label: "Backup server", kind: "server" },
  ], [["r1", "lan"], ["r1", "backup"]]),
  switch: T("sw2", [
    { id: "sw2", label: "SWITCH", kind: "switch", open: true },
    { id: "admin-pc", label: "ADMIN-PC", kind: "pc", open: true },
  ], [["sw2", "admin-pc"]]),
};

/** Lay the hub in the middle and the rest on an ellipse around it. */
export function layoutFixed(topology: FixedTopology) {
  const others = topology.nodes.filter((node) => node.id !== topology.hub);
  const positions: Record<string, { x: number; y: number }> = { [topology.hub]: { x: 50, y: 50 } };
  others.forEach((node, index) => {
    const angle = (index / others.length) * Math.PI * 2 - Math.PI / 2;
    positions[node.id] = { x: 50 + 38 * Math.cos(angle), y: 50 + 34 * Math.sin(angle) };
  });
  return positions;
}
