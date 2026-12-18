import { blankPc } from "../machines/blank-pc";
import { CENTRAL, EFI_MB, MIN_WINDOWS_MB, MSR_MB } from "../setup";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const PC_NAME = "ACC-PC07";

function setupOf(state: MachineState) {
  return state.setup ?? null;
}

export function partitionsOk(state: MachineState) {
  const setup = setupOf(state);
  if (!setup || setup.bootMode !== "UEFI" || setup.partitions.length !== 4) return false;
  const types = setup.partitions.map((part) => part.type).sort().join();
  const windows = setup.partitions.filter((part) => part.windows);
  const primary = setup.partitions.find((part) => part.type === "primary");
  const efi = setup.partitions.find((part) => part.type === "efi");
  const msr = setup.partitions.find((part) => part.type === "msr");
  return types === "efi,msr,primary,recovery" && windows.length === 1 && windows[0] === primary && (primary?.sizeMb ?? 0) >= MIN_WINDOWS_MB && efi?.sizeMb === EFI_MB && msr?.sizeMb === MSR_MB;
}

export const installWindowsOnANewWorkstation: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-installation",
  slug: "install-windows-on-a-new-workstation",
  machine: blankPc,
  ticket: {
    id: "REQ-2003",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Install Windows on a new workstation",
    request: "A new PC arrived with a blank drive for Lena in Accounting. Install Windows 11 Pro and get it to the desktop with her account. The PC is powered on at its boot menu: the Windows 11 USB installation media is plugged in.",
    access: { username: "the account you create", password: "choose one during setup" },
    requirements: [
      "Windows 11 Pro installed in UEFI mode on a GPT disk",
      "Default Windows partitions (EFI, MSR, Windows, Recovery): let Setup create them on the blank disk, using all the space for Windows",
      "Region United States, time zone Central Time (US & Canada)",
      "Computer name ACC-PC07: Setup picks a random name, so rename the PC after installing (Rename-Computer in PowerShell) and restart",
      "Local admin account created and its password noted for the ticket",
      "Windows 11 needs UEFI with Secure Boot support, so a legacy BIOS boot cannot install it, and an upgrade is not offered on a blank disk",
    ],
  },
  tasks: [
    {
      id: "media",
      title: "Boot from the installation media in UEFI mode",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(setupOf(state)?.bootMode === "UEFI" && setupOf(state)?.edition),
    },
    {
      id: "partition",
      title: "Partition the disk with the default GPT layout",
      lessonSlug: "lesson-2",
      check: partitionsOk,
    },
    {
      id: "clean",
      title: "Choose a clean (custom) install of Windows 11 Pro",
      lessonSlug: "lesson-3",
      check: (state) => {
        const setup = setupOf(state);
        return Boolean(setup?.installType === "custom" && setup.edition === "Windows 11 Pro" && setup.partitions.some((part) => part.windows));
      },
    },
    {
      id: "oobe",
      title: "Complete out-of-box setup: region, time zone and a local admin account",
      lessonSlug: "lesson-4",
      check: (state) => {
        const setup = setupOf(state);
        return Boolean(setup?.done && setup.region === "United States" && setup.timeZone === CENTRAL && setup.accountName && setup.password);
      },
    },
    {
      id: "rename",
      title: "Rename the PC to the naming standard",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(setupOf(state)?.done) && state.hostname.toUpperCase() === PC_NAME,
    },
  ],
};
