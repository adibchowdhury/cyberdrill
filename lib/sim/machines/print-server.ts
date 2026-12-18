import { domainDn, newGroup, newUser } from "../adadmin";
import { DEFAULT_GPO_TIME, emptyGpoState, newGpo, refresh } from "../grouppolicy";
import { defaultSharing } from "../sharing";
import type { MachineState } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const PRINT_SERVER_HOSTNAME = "HQ-APP01";
export const PRINT_SERVER_MACHINE_ID = "print-server";
const BASE = domainDn("harborline.local");
export const COMPANY_OU = `OU=Harborline,${BASE}`;
export const DEPARTMENT_OUS = { Finance: `OU=Finance,${COMPANY_OU}`, Marketing: `OU=Marketing,${COMPANY_OU}`, Shipping: `OU=Shipping,${COMPANY_OU}` } as const;
export const PRINTER_ADDRESSES = { "OFFICE-PRN01": "10.20.30.31", "MKT-PRN01": "10.20.30.32", "SHIP-PRN01": "10.20.30.33" } as const;

// HQ-APP01: a domain member server that has the Group Policy Management tools, so the GroupPolicy cmdlets work against harborline.local. The
// Print Server role is not installed. Each department has its own OU with one user and one workstation; the group Shipping-Print holds the
// Shipping staff. No printer is on the server yet, and no policy deploys printers.
export function createPrintServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = PRINT_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = PRINT_SERVER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.ipv4 = "10.20.30.21";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.21", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10", ...Object.values(PRINTER_ADDRESSES)] };
  for (const feature of state.features) if (feature.name === "AD-Domain-Services" || feature.name === "DNS") feature.installed = false;
  state.features.push(
    { name: "Print-Services", displayName: "Print and Document Services", installed: false, depth: 0 },
    { name: "Print-Server", displayName: "Print Server", installed: false, depth: 1 },
  );
  const directory = state.directory!;
  directory.clients = [];
  const objects = directory.objects!;
  objects.ous.push(...Object.values(DEPARTMENT_OUS));
  objects.groups.push(newGroup(objects, "Shipping-Print", `OU=Groups,${COMPANY_OU}`));
  const staff = (sam: string) => objects.users.find((user) => user.sam === sam)!;
  staff("tbrooks").parent = DEPARTMENT_OUS.Shipping;
  staff("tbrooks").memberOf.push("Shipping-Print");
  staff("jlee").parent = DEPARTMENT_OUS.Finance;
  objects.users.push(newUser(objects, "harborline.local", { sam: "dana", name: "Dana Reyes", given: "Dana", surname: "Reyes", parent: DEPARTMENT_OUS.Marketing, department: "Marketing", memberOf: ["Marketing"], title: "Marketing Manager" }));
  const gpo = emptyGpoState();
  gpo.gpos.push(newGpo("Default Domain Policy", DEFAULT_GPO_TIME, [{ side: "computer", kind: "policy", key: "Security Settings\\Account Policies", name: "MinimumPasswordLength", type: "DWord", value: "8" }]));
  gpo.links.push({ gpo: "Default Domain Policy", target: BASE, enabled: true, enforced: false, order: 1 });
  gpo.computers.push(
    { name: "ACC-PC07", dn: `CN=ACC-PC07,${DEPARTMENT_OUS.Finance}`, user: "jlee", snapshot: null },
    { name: "MKT-PC02", dn: `CN=MKT-PC02,${DEPARTMENT_OUS.Marketing}`, user: "dana", snapshot: null },
    { name: "SHP-PC03", dn: `CN=SHP-PC03,${DEPARTMENT_OUS.Shipping}`, user: "tbrooks", snapshot: null },
  );
  state.gpo = gpo;
  for (const computer of gpo.computers) state.gpo = refresh(state, computer.name, DEFAULT_GPO_TIME).gpo;
  state.sharing = defaultSharing();
  state.sharing.drivers = state.sharing.drivers.filter((name) => !/Class Driver/.test(name));
  return state;
}

export const printServer = {
  id: PRINT_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createPrintServer,
};
