import { hasAllPartitions, EDITIONS } from "../install";
import { newPc } from "../machines/new-pc";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const TARGET_NAME = "ACC-PC07";
export const TARGET_EDITION = EDITIONS[1];

export function installedPro(state: MachineState) {
  const install = state.install;
  return Boolean(install?.installed) && install?.installedEdition === TARGET_EDITION;
}

export const installWindowsOnANewWorkstation: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-installation",
  slug: "install-windows-on-a-new-workstation",
  machine: newPc,
  ticket: {
    id: "REQ-2003",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Install Windows on Lena's new PC",
    request: "A new PC arrived with a blank drive for Lena in Accounting. Install Windows 11 Pro and get it to the desktop with her account. The PC is already started from the installation media: open Windows Setup from the Start menu to begin.",
    access: { username: "Administrator", password: newPc.administratorPassword },
    requirements: [
      "Windows 11 Pro installed in UEFI mode on a GPT disk",
      "Default Windows partitions (EFI, MSR, Windows, Recovery)",
      "Region English (United States), time zone Central",
      "Computer name ACC-PC07",
      "Local admin account created and password recorded",
      "Choose a clean install: the drive is blank, so there is nothing to upgrade",
    ],
  },
  tasks: [
    {
      id: "boot",
      title: "Boot from the installation media in UEFI mode",
      lessonSlug: "lesson-1",
      check: (state) => state.install?.bootMode === "UEFI",
    },
    {
      id: "partition",
      title: "Partition the disk correctly (GPT with EFI, MSR, Windows and Recovery)",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.install?.installed) && hasAllPartitions(state.install!),
    },
    {
      id: "clean",
      title: "Choose a clean install of Windows 11 Pro",
      lessonSlug: "lesson-3",
      check: (state) => installedPro(state) && state.install?.installType === "clean",
    },
    {
      id: "oobe",
      title: "Complete out-of-box setup (English (United States), Central time, local admin account)",
      lessonSlug: "lesson-4",
      check: (state) => {
        const install = state.install;
        return Boolean(install) && install!.step === "done" && install!.region === "English (United States)" && Boolean(install!.timeZone?.includes("Central")) && Boolean(install!.adminName) && install!.passwordSet;
      },
    },
    {
      id: "name",
      title: `Rename the PC to ${TARGET_NAME}`,
      lessonSlug: "lesson-4",
      check: (state) => state.install?.step === "done" && (state.hostname.toUpperCase() === TARGET_NAME || state.pendingHostname?.toUpperCase() === TARGET_NAME),
    },
  ],
};
