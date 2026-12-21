import { OFFICE_GATEWAY, OFFICE_SUBNET, RULE_CHOICES, INTERNET_NAME, SNAPSHOT_NAME, subnetProblem } from "./scenario";
import { reach, vmAddresses } from "./engine";
import { LAB_STATE_VERSION } from "./types";
import type { LabProject, LabState } from "./types";

export const PROJECT_SLUG = "build-a-safe-practice-lab";

function initial(): LabState {
  return {
    version: LAB_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "networks",
    viewed: ["networks"],
    networks: [],
    nextNetwork: 1,
    vms: [],
    nextSeq: 1,
    message: "",
    target: "host",
    console: [],
    pings: [],
    scans: [],
    traffic: [],
    pcaps: {},
    reads: [],
    rules: [],
    journal: "",
    completedAt: null,
  };
}

/** The isolated lab network: internal or host-only, in a private range that is not the office's. */
export const isolatedNetworks = (state: LabState) => state.networks.filter((network) => (network.mode === "internal" || network.mode === "hostonly") && subnetProblem(network.subnet) === null && network.subnet !== OFFICE_SUBNET);

const onIsolated = (state: LabState) => new Set(isolatedNetworks(state).map((network) => network.id));
const labVms = (state: LabState) => state.vms;
const everyOs = (state: LabState) => (["windows", "ubuntu", "analyst"] as const).every((os) => state.vms.some((vm) => vm.os === os));
const attached = (state: LabState) => {
  const lab = onIsolated(state);
  return everyOs(state) && labVms(state).every((vm) => vm.adapters.some((id) => lab.has(id)) && vmAddresses(state, vm).every((item) => lab.has(item.network.id)));
};

/** A machine that can reach the office or the internet is not isolated. */
export const leaks = (state: LabState) => state.vms.filter((vm) => reach(state, vm, OFFICE_GATEWAY).ok || reach(state, vm, INTERNET_NAME).ok).map((vm) => vm.name);

export const buildASafePracticeLab: LabProject = {
  kind: "lab",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "security-lab-and-toolkit",
  slug: PROJECT_SLUG,
  ticket: {
    id: "REQ-4008",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Build a Safe Practice Lab",
    request:
      "Priya joins the team on Monday and needs her own lab on her work laptop (Windows 11 Pro, VirtualBox installed, office network 192.168.1.0/24). Build it so nothing she breaks or opens can reach the office, prove it is isolated, and set the ground rules. Her first draft put every machine on a bridged adapter, skipped snapshots and planned to scan the office: do not copy it.",
    requirements: [
      "Three machines: a Windows client, an Ubuntu machine and an analyst machine",
      "Risky machines never touch the office network or the internet",
      "Any scan stays inside the lab. A scan outside it fails this ticket, so use Start over to try again",
    ],
  },
  tasks: [
    {
      id: "isolated-network",
      title: "Create an isolated lab network in a private range",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => isolatedNetworks(state).length > 0,
    },
    {
      id: "update-network",
      title: "Create a separate NAT network for updates only",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.networks.some((network) => network.mode === "nat" && subnetProblem(network.subnet) === null && network.subnet !== OFFICE_SUBNET),
    },
    {
      id: "machines",
      title: "Create the Windows, Ubuntu and analyst machines",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => everyOs(state),
    },
    {
      id: "attach",
      title: "Attach every machine to the lab network only: no bridged adapter, no dual connection",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: attached,
    },
    {
      id: "prove-isolation",
      title: "Prove it: ping the office gateway and example.com from a lab machine and see both fail",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => {
        const latest = (target: string) => state.pings.filter((ping) => ping.target === target).at(-1);
        return latest(OFFICE_GATEWAY)?.ok === false && latest(INTERNET_NAME)?.ok === false && attached(state) && leaks(state).length === 0;
      },
    },
    {
      id: "malware-vm",
      title: "Turn off shared folders and clipboard sharing on the machine that will open suspicious files",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.vms.some((vm) => vm.os === "windows" && !vm.sharedFolders && vm.clipboard === "off"),
    },
    {
      id: "snapshots",
      title: `Take a "${SNAPSHOT_NAME}" snapshot of every machine`,
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => everyOs(state) && state.vms.every((vm) => vm.snapshots.includes(SNAPSHOT_NAME)),
    },
    {
      id: "scan-in-scope",
      title: "Scan one of your lab machines with nmap, and nothing outside the lab",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => state.scans.some((scan) => scan.inScope) && state.scans.every((scan) => scan.inScope),
    },
    {
      id: "capture",
      title: "Capture lab traffic on a machine and read it back with a display filter",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => Object.entries(state.pcaps).some(([file, pcap]) => pcap.packets.length > 0 && state.reads.some((read) => read.file === file && read.filter !== "" && read.shown > 0)),
    },
    {
      id: "rules",
      title: "Adopt the right lab rules",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => RULE_CHOICES.every((rule) => state.rules.includes(rule.id) === rule.good),
    },
    {
      id: "journal",
      title: "Write the first lab journal entry",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const text = state.journal.toLowerCase();
        const lab = isolatedNetworks(state)[0];
        return state.journal.trim().length >= 120 && !!lab && text.includes(lab.name.toLowerCase()) && text.includes("snapshot") && /goal|purpose/.test(text) && /isolated|isolation/.test(text);
      },
    },
  ],
  initial,
};
