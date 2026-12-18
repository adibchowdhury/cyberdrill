import { defaultAccounts } from "./accounts";
import type { LocalUser, MachineState, SetupPartition, SetupState } from "./types";

export const DISK_MB = 512 * 1024;
export const MIN_WINDOWS_MB = 64 * 1024;
export const RECOVERY_MB = 1000;
export const EFI_MB = 100;
export const MSR_MB = 16;
export const SETUP_HOSTNAME = "DESKTOP-4K7QH2M";

export const BOOT_ENTRIES = [
  { id: "disk", label: "Windows Boot Manager (internal disk)" },
  { id: "usb-uefi", label: "UEFI: USB Storage (Windows 11 Setup)" },
  { id: "usb-legacy", label: "USB Storage (Windows 11 Setup, legacy BIOS)" },
] as const;

export const EDITIONS = ["Windows 11 Home", "Windows 11 Education", "Windows 11 Pro", "Windows 11 Pro Education", "Windows 11 Pro for Workstations"];
export const REGIONS = ["United States", "Canada", "United Kingdom", "Australia"];
export const TIME_ZONES = ["(UTC-08:00) Pacific Time (US & Canada)", "(UTC-07:00) Mountain Time (US & Canada)", "(UTC-06:00) Central Time (US & Canada)", "(UTC-05:00) Eastern Time (US & Canada)", "(UTC+00:00) Dublin, Edinburgh, Lisbon, London"];
export const CENTRAL = "(UTC-06:00) Central Time (US & Canada)";
export const LANGUAGES = ["English (United States)", "English (United Kingdom)", "English (Canada)"];

export function createSetup(): SetupState {
  return {
    stage: "boot",
    bootMode: null,
    notice: "",
    language: "English (United States)",
    edition: null,
    installType: null,
    partitions: [],
    target: null,
    region: null,
    keyboard: null,
    timeZone: null,
    accountName: null,
    password: null,
    done: false,
  };
}

export type SetupResult = { setup: SetupState; error: string | null };

function ok(setup: SetupState): SetupResult {
  return { setup, error: null };
}

function fail(setup: SetupState, error: string): SetupResult {
  return { setup, error };
}

function copy(setup: SetupState): SetupState {
  return { ...setup, partitions: setup.partitions.map((part) => ({ ...part })) };
}

export function usedMb(setup: SetupState) {
  return setup.partitions.reduce((sum, part) => sum + part.sizeMb, 0);
}

export function freeMb(setup: SetupState) {
  return DISK_MB - usedMb(setup);
}

// Restart the PC: back to the boot menu, keeping the disk as it is.
export function restartToBoot(setup: SetupState): SetupResult {
  if (setup.done) return fail(setup, "Windows is already installed.");
  const next = copy(setup);
  next.stage = "boot";
  next.bootMode = null;
  next.notice = "";
  return ok(next);
}

export function bootFrom(setup: SetupState, entry: string): SetupResult {
  const next = copy(setup);
  if (entry === "disk") {
    return fail(next, setup.partitions.some((part) => part.windows) ? "" : "No bootable device was found. The internal disk is blank. Pick the USB installation media from the boot menu.");
  }
  if (entry === "usb-uefi") {
    next.bootMode = "UEFI";
    next.stage = "language";
    return ok(next);
  }
  if (entry === "usb-legacy") {
    next.bootMode = "Legacy";
    next.stage = "blocked";
    next.notice = "This PC can't run Windows 11. The PC must support UEFI and Secure Boot, and Setup was started in legacy BIOS mode. Restart and boot from the UEFI entry for the USB drive.";
    return ok(next);
  }
  return fail(next, "That boot entry does not exist.");
}

export function chooseLanguage(setup: SetupState, language: string, edition: string): SetupResult {
  if (setup.stage !== "language") return fail(setup, "Setup is not on the language page.");
  if (!LANGUAGES.includes(language)) return fail(setup, "Choose a language from the list.");
  if (!EDITIONS.includes(edition)) return fail(setup, "Choose the edition to install from the list.");
  const next = copy(setup);
  next.language = language;
  next.edition = edition;
  next.stage = "install-type";
  return ok(next);
}

export function chooseInstallType(setup: SetupState, type: "upgrade" | "custom"): SetupResult {
  if (setup.stage !== "install-type") return fail(setup, "Setup is not on the install type page.");
  if (type === "upgrade") {
    return fail(setup, "Upgrade is not available. An upgrade has to be started from inside a running copy of Windows, and this disk has no Windows on it. Choose Custom: Install Windows only.");
  }
  const next = copy(setup);
  next.installType = "custom";
  next.stage = "disk";
  return ok(next);
}

// What the Setup partition table calls each partition, and what Setup will let you install to.
export function describe(part: SetupPartition) {
  if (part.type === "recovery") return "Recovery";
  if (part.type === "efi") return "System";
  if (part.type === "msr") return "MSR (Reserved)";
  return "Primary";
}

export function newPartition(setup: SetupState, sizeMb: number): SetupResult {
  if (setup.stage !== "disk") return fail(setup, "Setup is not on the disk page.");
  if (!Number.isFinite(sizeMb) || sizeMb <= 0) return fail(setup, "Enter a size in MB.");
  const free = freeMb(setup);
  if (free <= 0) return fail(setup, "There is no unallocated space left on Drive 0.");
  const next = copy(setup);
  const first = next.partitions.length === 0;
  // On a blank GPT disk Setup adds the Recovery, System (EFI) and MSR partitions itself when the first
  // partition is created, so the size asked for is the Windows partition.
  const needed = sizeMb + (first ? RECOVERY_MB + EFI_MB + MSR_MB : 0);
  if (needed > free) return fail(setup, `There is not enough unallocated space. The most you can enter is ${first ? free - RECOVERY_MB - EFI_MB - MSR_MB : free} MB.`);
  if (first) {
    next.partitions.push({ type: "recovery", sizeMb: RECOVERY_MB, formatted: true, windows: false });
    next.partitions.push({ type: "efi", sizeMb: EFI_MB, formatted: true, windows: false });
    next.partitions.push({ type: "msr", sizeMb: MSR_MB, formatted: false, windows: false });
  }
  next.partitions.push({ type: "primary", sizeMb, formatted: false, windows: false });
  return ok(next);
}

export function deletePartition(setup: SetupState, index: number): SetupResult {
  if (setup.stage !== "disk") return fail(setup, "Setup is not on the disk page.");
  if (!setup.partitions[index]) return fail(setup, "Pick a partition to delete.");
  const next = copy(setup);
  next.partitions.splice(index, 1);
  return ok(next);
}

export function formatPartition(setup: SetupState, index: number): SetupResult {
  if (setup.stage !== "disk") return fail(setup, "Setup is not on the disk page.");
  const part = setup.partitions[index];
  if (!part) return fail(setup, "Pick a partition to format.");
  if (part.type === "msr") return fail(setup, "The MSR (Reserved) partition cannot be formatted.");
  const next = copy(setup);
  next.partitions[index].formatted = true;
  return ok(next);
}

// Clicking Next on the disk page: Setup checks the chosen partition, then copies and installs Windows.
export function installTo(setup: SetupState, index: number): SetupResult {
  if (setup.stage !== "disk") return fail(setup, "Setup is not on the disk page.");
  const part = setup.partitions[index];
  if (!part) return fail(setup, "Where do you want to install Windows? Pick a partition first.");
  if (part.type !== "primary") return fail(setup, `Windows can't be installed on Drive 0 Partition ${index + 1}. This is the ${describe(part)} partition. Pick the large primary partition.`);
  if (part.sizeMb < MIN_WINDOWS_MB) return fail(setup, `Windows can't be installed on Drive 0 Partition ${index + 1}. The partition is too small: Windows 11 needs at least 64 GB.`);
  const next = copy(setup);
  next.partitions.forEach((item) => {
    item.windows = false;
  });
  next.partitions[index].formatted = true;
  next.partitions[index].windows = true;
  next.target = index;
  next.stage = "oobe";
  return ok(next);
}

export function finishOobe(setup: SetupState, input: { region: string; keyboard: string; timeZone: string; accountName: string; password: string }): SetupResult {
  if (setup.stage !== "oobe") return fail(setup, "Windows is not ready for first-run setup.");
  if (!REGIONS.includes(input.region)) return fail(setup, "Choose a country or region from the list.");
  if (!TIME_ZONES.includes(input.timeZone)) return fail(setup, "Choose a time zone from the list.");
  if (!input.keyboard) return fail(setup, "Choose a keyboard layout.");
  const name = input.accountName.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,19}$/.test(name)) return fail(setup, "Enter a user name of up to 20 letters, digits, dots, dashes or underscores.");
  if (!input.password) return fail(setup, "The ticket asks for a password on the local administrator account. Enter one.");
  if (setup.edition === "Windows 11 Home") return fail(setup, "Windows 11 Home needs a Microsoft account and an internet connection to finish setup, so it cannot create the local account the ticket asks for. Windows 11 Pro offers Sign-in options > Domain join instead.");
  const next = copy(setup);
  next.region = input.region;
  next.keyboard = input.keyboard;
  next.timeZone = input.timeZone;
  next.accountName = name;
  next.password = input.password;
  next.stage = "done";
  next.done = true;
  return ok(next);
}

// Once Setup is done, the PC is a running Windows install with the account the learner created.
export function applyInstall(state: MachineState): void {
  const setup = state.setup;
  if (!setup?.done || !setup.accountName) return;
  state.hostname = SETUP_HOSTNAME;
  state.env.COMPUTERNAME = SETUP_HOSTNAME;
  state.osEdition = setup.edition ?? state.osEdition;
  const accounts = state.accounts ?? defaultAccounts();
  if (!accounts.users.some((user) => user.name.toLowerCase() === setup.accountName!.toLowerCase())) {
    const user: LocalUser = { name: setup.accountName, rid: 1001, fullName: "", description: "", enabled: true, passwordLength: setup.password?.length ?? 0 };
    accounts.users.push(user);
    accounts.groups.find((group) => group.name === "Administrators")?.members.push(user.name);
  }
  state.accounts = accounts;
  state.localAccounts = { ...(state.localAccounts ?? {}), [setup.accountName]: setup.password ?? "" };
}
