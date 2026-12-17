import { computerNameError } from "./admin";
import type { InstallAction, InstallPartition, InstallState, MachineState } from "./types";

export const DISK_SIZE_MB = 512 * 1024;
export const EDITIONS = ["Windows 11 Home", "Windows 11 Pro", "Windows 11 Pro for Workstations", "Windows 11 Education"];
export const REGIONS = ["English (United States)", "English (United Kingdom)", "English (Canada)", "Spanish (Mexico)"];
export const TIME_ZONES = ["(UTC-06:00) Central Time (US & Canada)", "(UTC-05:00) Eastern Time (US & Canada)", "(UTC-07:00) Mountain Time (US & Canada)", "(UTC-08:00) Pacific Time (US & Canada)", "(UTC+00:00) Dublin, Edinburgh, Lisbon, London"];
export const SETUP_HOSTNAME = "MINWINPC";

export const BOOT_CHOICES: Array<{ device: Extract<InstallAction, { op: "boot" }>["device"]; label: string }> = [
  { device: "disk", label: "Windows Boot Manager (internal drive)" },
  { device: "network", label: "UEFI: Network (PXE)" },
  { device: "legacy-usb", label: "USB Storage (legacy BIOS mode)" },
  { device: "uefi-usb", label: "UEFI: USB Storage (Windows 11 installation media)" },
];

export function createInstallState(): InstallState {
  return { step: "boot", bootMode: null, edition: null, installType: null, diskSizeMb: DISK_SIZE_MB, diskStyle: "none", partitions: [], installed: false, installedEdition: null, region: null, timeZone: null, adminName: null, passwordSet: false, installs: 0 };
}

export function unallocatedMb(install: InstallState) {
  return install.diskSizeMb - install.partitions.reduce((total, part) => total + part.sizeMb, 0);
}

export function hasAllPartitions(install: InstallState) {
  const kinds = new Set(install.partitions.map((part) => part.kind));
  return install.diskStyle === "GPT" && (["system", "msr", "primary", "recovery"] as const).every((kind) => kinds.has(kind));
}

// What Setup says when the boot mode and the disk's partition style do not agree.
export function diskProblem(install: InstallState) {
  if (install.diskStyle === "MBR" && install.bootMode === "UEFI") return "Windows cannot be installed to this disk. The selected disk has an MBR partition table. On EFI systems, Windows can only be installed to GPT disks.";
  if (install.diskStyle === "GPT" && install.bootMode === "Legacy") return "Windows cannot be installed to this disk. The selected disk is of the GPT partition style.";
  return null;
}

function partition(kind: InstallPartition["kind"], sizeMb: number): InstallPartition {
  const labels = { system: "System", msr: "MSR (Reserved)", primary: "Primary", recovery: "Recovery" };
  return { kind, label: labels[kind], sizeMb };
}

export function applyInstall(state: MachineState, action: InstallAction): MachineState {
  const install = state.install;
  if (!install) return state;
  const next: InstallState = { ...install, partitions: install.partitions.map((part) => ({ ...part })) };
  const out: MachineState = { ...state, install: next };
  switch (action.op) {
    case "boot": {
      if (install.step !== "boot") return state;
      // Only the installation media starts Setup; the blank drive and the network have nothing to boot.
      if (action.device !== "uefi-usb" && action.device !== "legacy-usb") return state;
      next.bootMode = action.device === "uefi-usb" ? "UEFI" : "Legacy";
      next.step = "edition";
      return out;
    }
    case "edition":
      if (install.step !== "edition" || !EDITIONS.includes(action.edition)) return state;
      next.edition = action.edition;
      next.step = "type";
      return out;
    case "type":
      if (install.step !== "type") return state;
      next.installType = "clean";
      next.step = "disk";
      return out;
    case "new": {
      if (install.step !== "disk" || action.sizeMb < 1024) return state;
      const free = unallocatedMb(install);
      const mode = install.bootMode;
      if (!mode) return state;
      // Setup writes the partition table of the style the boot mode needs, unless the disk already has one.
      const style = install.diskStyle === "none" ? (mode === "UEFI" ? "GPT" : "MBR") : install.diskStyle;
      const extra = style === "GPT" && !install.partitions.some((part) => part.kind === "system") ? 116 : style === "MBR" && !install.partitions.some((part) => part.kind === "system") ? 500 : 0;
      const sizeMb = Math.min(action.sizeMb, free - extra);
      if (sizeMb < 1024) return state;
      next.diskStyle = style;
      if (extra) {
        const first = style === "GPT" ? [partition("system", 100), partition("msr", 16)] : [{ kind: "system" as const, label: "System Reserved", sizeMb: 500 }];
        next.partitions = [...first, ...next.partitions];
      }
      next.partitions = [...next.partitions, partition("primary", sizeMb)];
      return out;
    }
    case "delete": {
      if (install.step !== "disk") return state;
      next.partitions = next.partitions.filter((_, index) => index !== action.index);
      if (next.partitions.length === 0) next.diskStyle = "none";
      return out;
    }
    case "install": {
      if (install.step !== "disk" || diskProblem(install)) return state;
      const primary = install.partitions.find((part) => part.kind === "primary");
      if (!primary) return state;
      // Setup adds the boot partitions it needs and a recovery partition at the end of the Windows partition.
      const parts = next.partitions;
      if (next.diskStyle === "GPT" && !parts.some((part) => part.kind === "system")) parts.unshift(partition("system", 100), partition("msr", 16));
      if (next.diskStyle === "GPT" && !parts.some((part) => part.kind === "msr")) parts.splice(1, 0, partition("msr", 16));
      if (next.diskStyle === "GPT" && !parts.some((part) => part.kind === "recovery")) {
        const target = parts.find((part) => part.kind === "primary")!;
        target.sizeMb -= 1000;
        parts.splice(parts.indexOf(target) + 1, 0, partition("recovery", 1000));
      }
      next.installed = true;
      next.installedEdition = install.edition;
      next.installs += 1;
      next.step = "oobe";
      return out;
    }
    case "oobe": {
      if (install.step !== "oobe") return state;
      const name = action.deviceName.trim();
      if (!action.adminName.trim() || !action.password) return state;
      if (name && computerNameError(name)) return state;
      next.region = action.region;
      next.timeZone = action.timeZone;
      next.adminName = action.adminName.trim();
      next.passwordSet = true;
      next.step = "done";
      const hostname = name || "DESKTOP-4K7QJ2P";
      return { ...out, hostname, pendingHostname: null, env: { ...state.env, COMPUTERNAME: hostname } };
    }
    case "restart": {
      // Back to the boot menu. The drive keeps whatever is on it, so a wrong install has to be wiped by hand.
      const fresh = createInstallState();
      return { ...state, install: { ...fresh, diskStyle: install.diskStyle, partitions: install.partitions.map((part) => ({ ...part })), installs: install.installs }, hostname: SETUP_HOSTNAME, pendingHostname: null, env: { ...state.env, COMPUTERNAME: SETUP_HOSTNAME } };
    }
  }
}
