import { lookup, readContent } from "../fs";
import { officeServer } from "../machines/office-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const PLAN = "C:\\IT\\address-plan.txt";
const NET = "10.20.30";

function adapterOf(state: MachineState) {
  return state.adapters[0];
}

// True when the plan names the range from `start` to `end`, written as 10.20.30.10-10.20.30.29 or 10.20.30.10-29.
function namesRange(text: string, start: number, end: number) {
  const pattern = new RegExp(`${NET.replace(/\./g, "\\.")}\\.${start}\\b\\s*(?:-|\u2013|to|through)\\s*(?:${NET.replace(/\./g, "\\.")}\\.)?${end}\\b`, "i");
  return pattern.test(text);
}

export const configureNetworkingForANewOffice: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "windows-networking",
  slug: "configure-networking-for-a-new-office",
  machine: officeServer,
  ticket: {
    id: "REQ-2016",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Move the office to the new 10.20.30.0/24 network",
    request: "We're moving the office to the new 10.20.30.0/24 network this weekend. Plan the addresses and configure the server. You are signed in to HQ-FS01, which still has its old static address on 10.0.10.0/24. The printer's address is set at its own control panel, which this simulation does not include.",
    access: { username: "Administrator", password: officeServer.administratorPassword },
    requirements: [
      "Save the address plan in C:\\IT\\address-plan.txt: servers .10-.29, printers .30-.49, DHCP pool .100-.199",
      "Gateway 10.20.30.1, DNS 10.20.30.10 and 10.20.30.11",
      "HQ-FS01 set to 10.20.30.20/24",
      "IPv6 left enabled",
    ],
  },
  tasks: [
    {
      id: "plan",
      title: "Write the address plan",
      lessonSlug: "lesson-2",
      check: (state) => {
        const node = lookup(state.fs, PLAN).node;
        if (!node || node.type !== "file") return false;
        const text = (readContent(node) ?? []).join("\n");
        return namesRange(text, 10, 29) && namesRange(text, 30, 49) && namesRange(text, 100, 199);
      },
    },
    {
      id: "ipv6",
      title: "Move the server and leave IPv6 enabled",
      lessonSlug: "lesson-3",
      check: (state) => adapterOf(state).ipv4 === `${NET}.20` && adapterOf(state).ipv6 !== false,
    },
    {
      id: "gateway",
      title: "Set the default gateway",
      lessonSlug: "lesson-4",
      check: (state) => adapterOf(state).gateway === `${NET}.1`,
    },
    {
      id: "adapter",
      title: "Set the server's address to 10.20.30.20/24",
      lessonSlug: "lesson-5",
      check: (state) => adapterOf(state).ipv4 === `${NET}.20` && adapterOf(state).prefix === 24 && !adapterOf(state).dhcp,
    },
    {
      id: "dns",
      title: "Set the DNS servers",
      lessonSlug: "lesson-6",
      check: (state) => {
        const adapter = adapterOf(state);
        return !adapter.dnsFromDhcp && adapter.dns.length === 2 && adapter.dns[0] === `${NET}.10` && adapter.dns[1] === `${NET}.11`;
      },
    },
  ],
};
