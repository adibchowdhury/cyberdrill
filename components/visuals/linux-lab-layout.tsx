"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A home Linux lab: a hypervisor on your computer runs guest VMs that share a virtual network.
const nodes: MapNode[] = [
  { id: "host", glyph: "laptop", label: "Your computer", detail: "the host", wide: { x: 70, y: 180 }, narrow: { x: 85, y: 60 } },
  { id: "hyp", glyph: "controller", label: "Hypervisor", detail: "VirtualBox or KVM", wide: { x: 230, y: 180 }, narrow: { x: 255, y: 60 } },
  { id: "vm1", glyph: "server", label: "Ubuntu Server", detail: "guest VM", wide: { x: 520, y: 90 }, narrow: { x: 85, y: 250 } },
  { id: "vm2", glyph: "server", label: "Rocky Linux", detail: "guest VM", wide: { x: 520, y: 270 }, narrow: { x: 255, y: 250 } },
  { id: "net", glyph: "switch", label: "Virtual switch", detail: "192.168.56.0/24", mono: true, wide: { x: 650, y: 180 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "host", to: "hyp" },
  { from: "hyp", to: "vm1" },
  { from: "hyp", to: "vm2" },
  { from: "vm1", to: "net" },
  { from: "vm2", to: "net" },
];

const zones: MapZone[] = [
  { label: "Your computer", tone: "lan", wide: { x: 14, y: 14, w: 270, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 150 } },
  { label: "Virtual lab", tone: "lan2", wide: { x: 340, y: 14, w: 386, h: 332 }, narrow: { x: 8, y: 172, w: 324, h: 338 } },
];

const flows: MapFlow[] = [
  { path: ["hyp", "vm1"], color: COLORS.violet, label: "Hypervisor gives each VM virtual hardware", at: 0, speed: 110 },
  { path: ["hyp", "vm2"], color: COLORS.violet, label: "Hypervisor gives each VM virtual hardware", at: 0.6, speed: 110 },
  { path: ["host", "hyp", "vm1"], roundTrip: true, color: COLORS.blue, label: "You log in over SSH", at: 3.2 },
  { path: ["vm1", "net", "vm2"], roundTrip: true, color: COLORS.green, label: "VMs talk to each other", at: 8 },
];

const tags: MapTag[] = [
  { node: "vm1", text: "snapshot saved", place: "right", color: COLORS.amber, from: 6.5, to: 11, shift: { x: -20, y: -30 }, narrowShift: { x: -40, y: 0 }, only: "wide" },
  { node: "vm1", text: "snapshot", place: "above", color: COLORS.amber, from: 6.5, to: 11, only: "narrow" },
];

export function LinuxLabLayout() {
  return (
    <NetworkMap
      title="A Linux lab on one computer"
      description="A hypervisor on your own computer gives two guest virtual machines, Ubuntu Server and Rocky Linux, their virtual hardware. You log in to one over SSH, a snapshot of it is saved, and the two guests talk to each other across a virtual switch."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 530] }}
    />
  );
}
