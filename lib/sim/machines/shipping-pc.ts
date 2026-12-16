import { defaultAccounts } from "../accounts";
import { lookup } from "../fs";
import type { DriverDevice, DriverPackage, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const SHIPPING_PC_HOSTNAME = "WH-SHIP01";
export const SHIPPING_PC_MACHINE_ID = "shipping-pc";

const NET_GUID = "{4d36e972-e325-11ce-bfc1-08002be10318}";
const DISPLAY_GUID = "{4d36e968-e325-11ce-bfc1-08002be10318}";
const MEDIA_GUID = "{4d36e96c-e325-11ce-bfc1-08002be10318}";
const SIGNER = "Microsoft Windows Hardware Compatibility Publisher";

export const GOOD_NET_DRIVER = "oem4.inf";
export const BAD_NET_DRIVER = "oem17.inf";

function packages(): DriverPackage[] {
  return [
    { published: "oem4.inf", original: "netrtl64.inf", provider: "Realtek", className: "Network adapters", classGuid: NET_GUID, version: "10.68.1008.2024", date: "2024-10-08", signed: true, signer: SIGNER, faulty: false },
    { published: "oem9.inf", original: "igdlh64.inf", provider: "Intel Corporation", className: "Display adapters", classGuid: DISPLAY_GUID, version: "31.0.101.5334", date: "2024-06-12", signed: true, signer: SIGNER, faulty: false },
    { published: "oem11.inf", original: "hdxrt.inf", provider: "Realtek Semiconductor Corp.", className: "Sound, video and game controllers", classGuid: MEDIA_GUID, version: "6.0.9631.1", date: "2024-08-21", signed: true, signer: SIGNER, faulty: false },
    // Last night's update. It is signed, but it cannot start the card (Code 10).
    { published: "oem17.inf", original: "netrtl64.inf", provider: "Realtek", className: "Network adapters", classGuid: NET_GUID, version: "10.75.1204.2026", date: "2026-12-04", signed: true, signer: SIGNER, faulty: true },
  ];
}

function devices(): DriverDevice[] {
  return [
    { instanceId: "PCI\\VEN_10EC&DEV_8168&SUBSYS_86771043&REV_15\\4&2A1B3C7D&0&00E1", name: "Realtek PCIe GbE Family Controller", className: "Network adapters", manufacturer: "Realtek", driver: BAD_NET_DRIVER },
    { instanceId: "PCI\\VEN_8086&DEV_3E92&SUBSYS_86941043&REV_00\\3&11583659&0&10", name: "Intel(R) UHD Graphics 630", className: "Display adapters", manufacturer: "Intel Corporation", driver: "oem9.inf" },
    { instanceId: "HDAUDIO\\FUNC_01&VEN_10EC&DEV_0887&SUBSYS_10438797&REV_1000\\5&2C4D6E1A&0&0001", name: "Realtek High Definition Audio", className: "Sound, video and game controllers", manufacturer: "Realtek Semiconductor Corp.", driver: "oem11.inf" },
  ];
}

const README = [
  "Warehouse PC WH-SHIP01 - shipping desk",
  "Last night's updates replaced the Realtek network driver.",
  "The previous driver package is still in the driver store.",
  "",
].join("\r\n");

// The shipping PC in the warehouse. Overnight updates installed a new network card driver that cannot
// start the card, so the PC has no network. The older driver is still in the driver store.
export function createShippingPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = SHIPPING_PC_HOSTNAME;
  state.env.COMPUTERNAME = SHIPPING_PC_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "sortiz", rid: 1001, fullName: "Sam Ortiz", description: "Warehouse Supervisor", enabled: true, passwordLength: 12 }]);
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const notes = child(state, root, "C:\\IT", "directory");
    child(state, notes, "C:\\IT\\warehouse-notes.txt", "file", { content: README });
  }
  // The Windows Update policy key is created empty so Set-ItemProperty can add a value to it (this
  // simulator's New-Item does not create registry keys). SearchOrderConfig 1 is the Windows default.
  state.registry["HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate"] = {};
  state.registry["HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DriverSearching"] = { SearchOrderConfig: 1 };
  state.drivers = {
    packages: packages(),
    devices: devices(),
    looked: { devices: false, versions: false, store: false },
    signingChecked: false,
  };
  return state;
}

export const shippingPc = {
  id: SHIPPING_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createShippingPc,
};
