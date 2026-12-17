import type { DeviceId, MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, device: DeviceId, pattern: RegExp, code = 0) =>
  state.log.some((entry) => entry.device === device && entry.code === code && pattern.test(entry.line));

const lenaEvidence = (s: MachineState) => ran(s, "pc-lena", /^ipconfig( \/all)?$/) && ran(s, "sw1", /^show interfaces status$/);
const omarEvidence = (s: MachineState) =>
  ran(s, "pc-omar", /^ipconfig( \/all)?$/) && ran(s, "pc-omar", /^ping 10\.0\.10\.1$/) && ran(s, "pc-omar", /^ping 8\.8\.8\.8$/, 1);
const priyaEvidence = (s: MachineState) =>
  ran(s, "pc-priya", /^ping 8\.8\.8\.8$/) && ran(s, "pc-priya", /^nslookup portal\.example\.com$/, 1) && ran(s, "pc-priya", /^ipconfig \/all$/);

export const troubleshootLayerByLayer: NetworkProject = {
  path: "network-engineering",
  module: "the-osi-and-tcp-ip-models",
  slug: "troubleshoot-layer-by-layer",
  lab: "layers",
  ticket: {
    id: "NET-2002",
    title: "Troubleshoot Layer by Layer",
    priority: "Normal",
    from: "Sam Okafor, Help Desk Lead",
    request:
      "Three users called in with three different problems. For each one, find which layer the fault lives at and keep the evidence that proves it, so the next engineer can fix it fast. Record each finding in the Findings box once you can prove it.",
    requirements: [
      "Work from each user's PC and the switch SW1. The switch has no password; use enable if you want privileged mode.",
      "Use the layers: check the cable and link first, then the address and gateway, then name resolution",
      "A finding only counts when the commands that prove it have been run",
    ],
  },
  tasks: [
    { id: "lena-evidence", title: "Lena: show on her PC and on the switch what the link is doing", lesson: 5, check: lenaEvidence },
    { id: "lena-layer", title: "Lena: record the layer her problem lives at", lesson: 2, check: (s) => s.findings["pc-lena"] === 1 && lenaEvidence(s) },
    { id: "omar-evidence", title: "Omar: check his address and gateway, ping the gateway, then ping a remote address", lesson: 5, check: omarEvidence },
    { id: "omar-layer", title: "Omar: record the layer his problem lives at", lesson: 2, check: (s) => s.findings["pc-omar"] === 3 && omarEvidence(s) },
    { id: "priya-evidence", title: "Priya: show she can reach a remote address by IP but cannot resolve a name", lesson: 5, check: priyaEvidence },
    { id: "priya-layer", title: "Priya: record the layer her problem lives at", lesson: 2, check: (s) => s.findings["pc-priya"] === 7 && priyaEvidence(s) },
  ],
};
