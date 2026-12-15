import { createFleet, verdictFor } from "../fleet";
import { lookup } from "../fs";
import { itLaptop } from "../machines/it-laptop";
import type { FleetPc, MachineState } from "../types";
import type { SimProject } from "./types";

export const REPORT = "C:\\IT\\windows-11-report.txt";

const original = createFleet();
const eligible = original.filter((pc) => verdictFor(pc).eligible);
const replace = original.filter((pc) => !verdictFor(pc).eligible);

function pcOf(state: MachineState, id: string): FleetPc | undefined {
  return state.fleet?.find((pc) => pc.id === id);
}

function unchanged(state: MachineState, start: FleetPc) {
  const now = pcOf(state, start.id);
  return Boolean(now) && now!.firmwareMode === start.firmwareMode && now!.tpmEnabled === start.tpmEnabled && now!.secureBoot === start.secureBoot && now!.bootOrder.join() === start.bootOrder.join();
}

// Words that name each reason a PC fails, as a learner would write them.
const REASON_WORDS: Record<string, RegExp> = {
  "FD-02": /cpu|processor|7th|generation|unsupported/i,
  "HR-02": /tpm/i,
  "SA-01": /storage|disk|drive|32\s?gb|64\s?gb/i,
};

export function reportOk(state: MachineState) {
  const node = lookup(state.fs, REPORT).node;
  if (!node || node.type !== "file") return false;
  const lines = (node.content ?? "").split(/\r?\n/);
  const mentions = (id: string) => lines.filter((line) => line.toUpperCase().includes(id));
  const named = replace.every((pc) => mentions(pc.id).some((line) => REASON_WORDS[pc.id].test(line)));
  const wrong = eligible.some((pc) => mentions(pc.id).some((line) => /\b(replace|replacement|ineligible|not eligible|fails?)/i.test(line) && !/\b(no|not|n't|without)\b[^.]{0,20}\breplac/i.test(line)));
  return named && !wrong;
}

export const prepareAPcForWindows11: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "hardware-and-firmware",
  slug: "prepare-a-pc-for-windows-11",
  machine: itLaptop,
  ticket: {
    id: "REQ-2002",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Which office PCs can move to Windows 11?",
    request: "We have six office PCs (FD-01, FD-02, AC-01, HR-01, HR-02 and SA-01) and want to know which can move to Windows 11. Check them and get the eligible ones ready. Open Firmware Setup from the Start menu to reach each PC's firmware screens.",
    access: { username: "Administrator", password: itLaptop.administratorPassword },
    requirements: [
      "Check TPM 2.0, Secure Boot, CPU and RAM on all six PCs",
      "Enable TPM and Secure Boot where supported",
      "Firmware must boot in UEFI mode, with Windows Boot Manager first in the boot order",
      "List PCs that must be replaced, with the reason, in C:\\IT\\windows-11-report.txt",
      "Leave the firmware of PCs that must be replaced as it is",
      "Windows 11 minimums: supported CPU (8th generation Intel or Ryzen 2000 and newer) with 2 or more cores, 4 GB RAM, 64 GB storage, TPM 2.0",
      "The disks on the eligible PCs are already GPT, so switching to UEFI will not stop them booting",
    ],
  },
  tasks: [
    {
      id: "inspect",
      title: "Open all six PCs and read their CPU, RAM and storage",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.fleet) && state.fleet!.every((pc) => pc.inspected),
    },
    {
      id: "uefi",
      title: "Switch the eligible PCs to UEFI mode",
      lessonSlug: "lesson-2",
      check: (state) => eligible.every((pc) => pcOf(state, pc.id)?.firmwareMode === "UEFI") && replace.every((pc) => unchanged(state, pc)),
    },
    {
      id: "security",
      title: "Enable TPM and Secure Boot on the eligible PCs",
      lessonSlug: "lesson-3",
      check: (state) => eligible.every((pc) => pcOf(state, pc.id)?.tpmEnabled && pcOf(state, pc.id)?.secureBoot) && replace.every((pc) => unchanged(state, pc)),
    },
    {
      id: "boot",
      title: "Put Windows Boot Manager first on the eligible PCs",
      lessonSlug: "lesson-4",
      check: (state) => eligible.every((pc) => pcOf(state, pc.id)?.bootOrder[0] === "disk") && replace.every((pc) => unchanged(state, pc)),
    },
    {
      id: "report",
      title: "Report which PCs must be replaced, and why",
      lessonSlug: "lesson-1",
      check: reportOk,
    },
  ],
};
