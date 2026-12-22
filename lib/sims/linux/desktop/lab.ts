/**
 * The Linux lab desktop, used by projects where the learner works across several machines and tools (L-P1 first).
 * Plain, serializable state: two virtual machines (each a full simulated Linux machine), the browser, and the documents on
 * the learner's workstation. Changed only through the functions here.
 */
import { createMachine, runCommand } from "../engine";
import { CLOCK } from "../fs";
import type { MachineState } from "../types";
import { ROCKY_OS_RELEASE } from "./rocky";

export const LAB_VERSION = 1;

export type VmId = "ubuntu" | "rocky";
export const VM_LABELS: Record<VmId, string> = { ubuntu: "ubuntu-lab", rocky: "rocky-lab" };

export type LabState = {
  version: number;
  machines: Record<VmId, MachineState>;
  /** The terminal tab in front. */
  vm: VmId;
  /** Pages the learner opened in the browser, in order of first visit. */
  visited: string[];
  /** The browser's current address. */
  page: string;
  /** Documents on the workstation: file name to text. */
  docs: Record<string, string>;
  /** When the learner last saved a document (a counter, so state changes are visible to tests). */
  saves: number;
};

export const NOTE_FROM_PRIYA = `Hi,

The old appliance that hosts our intranet site and shared files goes away next
quarter. What we need:
  - a Linux web server that runs for at least five years without a rebuild
  - nobody on the team knows Linux yet, so it has to be simple to learn
  - no budget for support contracts or licences

I have set up two test machines for you, ubuntu-lab and rocky-lab. Please try
the web server on both, check each vendor's support dates (and Fedora's, which
a colleague suggested), then save your recommendation in recommendation.txt.

Thanks, Priya
`;

function seedUbuntu(): MachineState {
  const state = createMachine();
  // The base image ships with the web server preinstalled. A test machine starts without it.
  for (const line of ["sudo apt purge -y apache2 apache2-bin apache2-data apache2-utils"]) {
    const result = runCommand(state, line);
    Object.assign(state, result.state);
  }
  state.hostname = "ubuntu-lab";
  for (const path of ["/etc/hostname", "/etc/hosts"]) {
    const node = state.nodes[path];
    if (node?.type === "file") node.content = node.content.replaceAll("lab01", "ubuntu-lab");
  }
  state.history = [];
  state.log = [];
  state.status = 0;
  state.cwd = `/home/${state.user}`;
  return state;
}

function seedRocky(): MachineState {
  const state = createMachine();
  const mtime = CLOCK.toISOString();
  state.distro = "rocky";
  state.hostname = "rocky-lab";
  // Remove everything that belongs to the Debian family.
  for (const path of Object.keys(state.nodes)) {
    if (/^\/(etc\/apt|var\/lib\/apt|var\/lib\/dpkg|var\/cache\/apt|etc\/apache2|var\/log\/apt|var\/log\/dpkg\.log|etc\/lsb-release|etc\/dpkg)(\/|$)/.test(path)) delete state.nodes[path];
  }
  state.nodes["/etc/os-release"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: ROCKY_OS_RELEASE };
  state.nodes["/etc/redhat-release"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: "Rocky Linux release 9.5 (Blue Onyx)\n" };
  state.nodes["/etc/hostname"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: "rocky-lab\n" };
  state.nodes["/etc/hosts"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: "127.0.0.1   localhost localhost.localdomain\n::1         localhost localhost.localdomain\n127.0.1.1   rocky-lab\n" };
  state.nodes["/var/lib/rpm-sim"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime };
  state.nodes["/var/lib/rpm-sim/installed"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime, content: "dnf-4.14.0-17.el9.noarch\nbash-5.1.8-9.el9.x86_64\nsudo-1.9.5p2-10.el9_3.x86_64\nsystemd-252-46.el9_5.2.x86_64\n" };
  state.history = [];
  state.log = [];
  return state;
}

export function createLab(): LabState {
  return {
    version: LAB_VERSION,
    machines: { ubuntu: seedUbuntu(), rocky: seedRocky() },
    vm: "ubuntu",
    visited: [],
    page: "start",
    docs: { "note-from-priya.txt": NOTE_FROM_PRIYA, "recommendation.txt": "" },
    saves: 0,
  };
}

/** Runs one command line on a machine and returns the new lab and what the terminal prints. */
export function runOn(lab: LabState, vm: VmId, line: string) {
  const result = runCommand(lab.machines[vm], line);
  return { lab: { ...lab, machines: { ...lab.machines, [vm]: result.state } }, output: result.output, code: result.code };
}

export function replaceMachine(lab: LabState, vm: VmId, state: MachineState): LabState {
  return { ...lab, machines: { ...lab.machines, [vm]: state } };
}

export function openPage(lab: LabState, page: string): LabState {
  return { ...lab, page, visited: lab.visited.includes(page) || page === "start" ? lab.visited : [...lab.visited, page] };
}

export function saveDoc(lab: LabState, name: string, text: string): LabState {
  return { ...lab, docs: { ...lab.docs, [name]: text }, saves: lab.saves + 1 };
}

export function parseLab(raw: string | null): LabState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as LabState;
    if (!value || value.version !== LAB_VERSION || !value.machines?.ubuntu || !value.machines?.rocky || !Array.isArray(value.visited) || !value.docs) return null;
    return value;
  } catch {
    return null;
  }
}

export const serializeLab = (lab: LabState) => JSON.stringify(lab);

export function labStorageKey(owner: string, project: string) {
  return `cyberdrill:sims:linux-administration:${owner}:${project}:desktop:v${LAB_VERSION}`;
}
