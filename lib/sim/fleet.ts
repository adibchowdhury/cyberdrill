import type { BootDevice, FleetPc, FleetSettings } from "./types";

export const BOOT_DEVICES: BootDevice[] = ["disk", "usb", "network"];

// What the firmware menu calls each boot device in each mode.
export function bootName(device: BootDevice, mode: FleetPc["firmwareMode"]) {
  if (device === "disk") return mode === "UEFI" ? "Windows Boot Manager" : "Hard Drive";
  if (device === "usb") return mode === "UEFI" ? "UEFI: USB Storage" : "USB Storage";
  return mode === "UEFI" ? "UEFI: Network (PXE)" : "Network (PXE)";
}

// Secure Boot only works in UEFI mode, and the TPM has to exist before it can be switched on.
// Changing the mode to Legacy turns Secure Boot off, as real firmware does.
export function applyFirmware(pc: FleetPc, settings: FleetSettings): Partial<FleetPc> {
  const firmwareMode = settings.firmwareMode;
  const tpmEnabled = pc.tpm === "none" ? false : settings.tpmEnabled;
  const secureBoot = firmwareMode === "UEFI" && pc.secureBootCapable ? settings.secureBoot : false;
  const bootOrder = settings.bootOrder.length === BOOT_DEVICES.length && BOOT_DEVICES.every((device) => settings.bootOrder.includes(device)) ? [...settings.bootOrder] : pc.bootOrder;
  return { firmwareMode, tpmEnabled, secureBoot, bootOrder };
}

export type Verdict = { eligible: boolean; reasons: string[] };

// The Windows 11 minimums the lesson teaches: a supported CPU with 2 or more cores, 4 GB of RAM,
// 64 GB of storage, and TPM 2.0 present. UEFI mode and Secure Boot are firmware settings the
// technician turns on, so they only matter when the hardware cannot do them.
export function verdictFor(pc: FleetPc): Verdict {
  const reasons: string[] = [];
  if (!pc.cpuSupported) reasons.push("CPU is not on the Windows 11 supported list");
  if (pc.cores < 2) reasons.push("fewer than 2 cores");
  if (pc.ramGb < 4) reasons.push("less than 4 GB of RAM");
  if (pc.storageGb < 64) reasons.push("less than 64 GB of storage");
  if (pc.tpm !== "2.0") reasons.push(pc.tpm === "none" ? "no TPM" : "TPM is version 1.2, not 2.0");
  if (!pc.secureBootCapable) reasons.push("firmware cannot do Secure Boot");
  return { eligible: reasons.length === 0, reasons };
}

export function createFleet(): FleetPc[] {
  const order: BootDevice[] = ["usb", "disk", "network"];
  const base = { secureBootCapable: true, secureBoot: false, tpmEnabled: false, inspected: false, firmwareMode: "UEFI" as const };
  return [
    { ...base, id: "FD-01", user: "Front desk", cpu: "Intel Core i5-8500", cpuSupported: true, cores: 6, ramGb: 8, storageGb: 256, tpm: "2.0", bootOrder: [...order] },
    { ...base, id: "FD-02", user: "Front desk", cpu: "Intel Core i3-7100", cpuSupported: false, cores: 2, ramGb: 8, storageGb: 256, tpm: "2.0", bootOrder: ["disk", "usb", "network"] },
    { ...base, id: "AC-01", user: "Accounting", cpu: "AMD Ryzen 5 3500", cpuSupported: true, cores: 6, ramGb: 16, storageGb: 512, tpm: "2.0", firmwareMode: "Legacy", bootOrder: ["network", "disk", "usb"] },
    { ...base, id: "HR-01", user: "Human resources", cpu: "Intel Core i5-10400", cpuSupported: true, cores: 6, ramGb: 4, storageGb: 128, tpm: "2.0", tpmEnabled: true, bootOrder: ["disk", "usb", "network"] },
    { ...base, id: "HR-02", user: "Human resources", cpu: "Intel Core i5-8400", cpuSupported: true, cores: 6, ramGb: 8, storageGb: 256, tpm: "1.2", bootOrder: ["disk", "usb", "network"] },
    { ...base, id: "SA-01", user: "Sales", cpu: "Intel Core i5-8265U", cpuSupported: true, cores: 4, ramGb: 8, storageGb: 32, tpm: "2.0", bootOrder: ["disk", "usb", "network"] },
  ];
}
