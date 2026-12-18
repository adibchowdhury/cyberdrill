import { liveSettings } from "../grouppolicy";
import { PRINTER_ADDRESSES, PRINT_SERVER_HOSTNAME, printServer } from "../machines/print-server";
import { objectsOf } from "../adadmin";
import { printTrustees } from "../sharing";
import type { GpoSetting, MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const PCL6 = "Microsoft PCL6 Class Driver";
const PS = "Microsoft PS Class Driver";
const DRIVERS: Record<string, string> = { "OFFICE-PRN01": PCL6, "MKT-PRN01": PS, "SHIP-PRN01": PCL6 };
// Who should get which printer: everyone gets the office printer, each department gets its own.
const WANTS: Array<{ computer: string; printers: string[] }> = [
  { computer: "ACC-PC07", printers: ["OFFICE-PRN01"] },
  { computer: "MKT-PC02", printers: ["OFFICE-PRN01", "MKT-PRN01"] },
  { computer: "SHP-PC03", printers: ["OFFICE-PRN01", "SHIP-PRN01"] },
];

function roleOk(state: MachineState) {
  return state.features.some((feature) => feature.name === "Print-Server" && feature.installed);
}

function printersOk(state: MachineState) {
  return Object.entries(PRINTER_ADDRESSES).every(([name, address]) => {
    const printer = state.sharing?.printers.find((item) => !item.connection && eq(item.name, name));
    const port = state.sharing?.ports.find((item) => eq(item.name, printer?.port ?? ""));
    return Boolean(printer && printer.shared && eq(printer.shareName, name) && eq(printer.driver, DRIVERS[name]) && port?.host === address);
  });
}

// Only the Shipping-Print group (and the administrators) may print to SHIP-PRN01: no Everyone, Authenticated Users, Users or Domain Users entry.
function permissionsOk(state: MachineState) {
  const printer = state.sharing?.printers.find((item) => !item.connection && eq(item.name, "SHIP-PRN01"));
  const group = objectsOf(state).groups.find((item) => eq(item.name, "Shipping-Print"));
  if (!printer || !group) return false;
  const sid = `S-1-5-21-3623811015-3361044348-30300820-${group.rid}`.toUpperCase();
  const who = printTrustees(printer.sddl ?? "G:SYD:(A;;SWRC;;;WD)");
  const harmless = new Set(["BA", "S-1-5-32-544", "CO", "SY", "AC", sid]);
  return who.includes(sid) && who.every((item) => harmless.has(item));
}

function spoolerOk(state: MachineState) {
  const spooler = state.services.find((item) => eq(item.name, "Spooler"));
  const actions = spooler?.recovery?.actions ?? [];
  return Boolean(spooler && spooler.startup === "Automatic" && actions.length >= 3 && actions.slice(0, 3).every((action) => action.kind === "restart"));
}

function connected(settings: GpoSetting[], printer: string) {
  return settings.some((setting) => setting.side === "user" && eq(setting.key, `HKCU\\Printers\\Connections\\,,${PRINT_SERVER_HOSTNAME},${printer}`));
}

function deployedOk(state: MachineState) {
  return WANTS.every((want) => {
    const settings = liveSettings(state, want.computer);
    if (!settings) return false;
    return Object.keys(PRINTER_ADDRESSES).every((printer) => connected(settings.user, printer) === want.printers.includes(printer));
  });
}

export const centralizeTheOfficePrinters: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "print-server-administration",
  slug: "centralize-the-office-printers",
  machine: printServer,
  ticket: {
    id: "REQ-2030",
    priority: "Normal",
    from: "Grace Kim, Office Manager",
    title: "Move the office printers to a print server",
    request: `Printers are installed by hand on every PC and half are wrong. Move them all to a print server. You are signed in to HQ-APP01, a harborline.local member server with the Group Policy Management tools installed, so the GroupPolicy and Active Directory cmdlets work against the domain from here. Install the Print Server role service (Print-Server). Then add three shared printers named OFFICE-PRN01 (${PRINTER_ADDRESSES["OFFICE-PRN01"]}), MKT-PRN01 (${PRINTER_ADDRESSES["MKT-PRN01"]}) and SHIP-PRN01 (${PRINTER_ADDRESSES["SHIP-PRN01"]}): create a TCP/IP port for each, share each printer under its own name, and use the Microsoft PCL6 Class Driver for the office and Shipping laser printers and the Microsoft PS Class Driver for the Marketing color printer. Both class drivers have to be added to the server's driver store first (Add-PrinterDriver). Only members of the domain group Shipping-Print may print to SHIP-PRN01: set its permissions with Set-Printer -PermissionSDDL (the group's SID is in the output of Get-ADGroup Shipping-Print, and the default descriptor is in (Get-Printer -Name SHIP-PRN01 -Full).PermissionSDDL). Set the Print Spooler to restart after each of its first three failures. Last, deploy the printers by department with Group Policy: OFFICE-PRN01 reaches every department's users, MKT-PRN01 only Marketing and SHIP-PRN01 only Shipping. The users live in the OUs OU=Finance, OU=Marketing and OU=Shipping under OU=Harborline; their PCs are ACC-PC07, MKT-PC02 and SHP-PC03. This simulation has no Print Management window, and PowerShell has no cmdlet for Deployed Printers, so create the GPOs, link them, and add each printer connection as a user preference with Set-GPPrefRegistryValue (a per-user connection is a key under HKCU\\Printers\\Connections named ,,HQ-APP01,<printer name>; quote the key and use any value name, such as Server, with the value ${PRINT_SERVER_HOSTNAME}). Refresh the PCs with Invoke-GPUpdate -Computer <name> -Force and check them with gpresult /s <name> /r.`,
    access: { username: "Administrator", password: printServer.administratorPassword },
    requirements: [
      "Install Print Server role on HQ-APP01",
      "Add printers OFFICE-PRN01, MKT-PRN01, SHIP-PRN01 with correct drivers",
      "Only Shipping can print to SHIP-PRN01",
      "Deploy printers by department through Group Policy",
      "Spooler recovery set to restart",
    ],
  },
  tasks: [
    { id: "role", title: "Install the Print Server role service on HQ-APP01", lessonSlug: "lesson-1", check: roleOk },
    { id: "printers", title: "Add and share OFFICE-PRN01, MKT-PRN01 and SHIP-PRN01 with the right port and driver", lessonSlug: "lesson-2", check: printersOk },
    { id: "spooler", title: "Set the Print Spooler to restart after its first three failures", lessonSlug: "lesson-3", check: spoolerOk },
    { id: "permissions", title: "Let only Shipping-Print print to SHIP-PRN01", lessonSlug: "lesson-4", check: permissionsOk },
    { id: "deploy", title: "Deploy the printers by department with Group Policy", lessonSlug: "lesson-5", check: deployedOk },
  ],
};
