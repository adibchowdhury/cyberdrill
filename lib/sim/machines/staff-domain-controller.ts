import { defaultObjects, domainDn, newGroup, newUser } from "../adadmin";
import { defaultDirectory } from "../directory";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const STAFF_DOMAIN = "harborline.local";

// HQ-DC01 after the domain was built: AD DS and DNS are installed, harborline.local exists and the two
// members have joined. OU=Harborline holds OU=Staff (with the current employees) and OU=Groups; the
// department groups and the help desk group already exist. OU=Disabled does not exist yet.
export function createStaffDomainController(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-DC01";
  state.env.COMPUTERNAME = "HQ-DC01";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.10";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.10", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  for (const name of ["AD-Domain-Services", "DNS"]) {
    const feature = state.features.find((item) => item.name === name);
    if (feature) feature.installed = true;
  }
  state.domain = STAFF_DOMAIN;
  state.lan = { peers: ["10.20.30.1", "10.20.30.20", "10.20.30.57"] };
  const directory = defaultDirectory("10.20.30.10", windowsServer2025.administratorPassword, [
    { name: "HQ-FS01", address: "10.20.30.20", dns: ["10.20.30.10"] },
    { name: "ACC-PC07", address: "10.20.30.57", dns: ["10.20.30.10"] },
  ]);
  directory.forest = { name: STAFF_DOMAIN, netbios: "HARBORLINE", mode: "Windows2025Forest" };
  directory.zones = [STAFF_DOMAIN, `_msdcs.${STAFF_DOMAIN}`];
  directory.clients.forEach((client) => (client.joined = true));
  const base = domainDn(STAFF_DOMAIN);
  const company = `OU=Harborline,${base}`;
  const staff = `OU=Staff,${company}`;
  const groups = `OU=Groups,${company}`;
  const objects = defaultObjects(STAFF_DOMAIN);
  objects.ous.push(company, staff, groups);
  for (const name of ["Finance", "Marketing", "Shipping", "VPN-Users", "HelpDesk"]) objects.groups.push(newGroup(objects, name, groups));
  const person = (given: string, surname: string, sam: string, department: string, memberOf: string[], title = "") =>
    objects.users.push(newUser(objects, STAFF_DOMAIN, { sam, name: `${given} ${surname}`, given, surname, parent: staff, department, memberOf, title }));
  person("Tom", "Brooks", "tbrooks", "Shipping", ["Shipping", "VPN-Users"], "Dock Supervisor");
  person("Jana", "Lee", "jlee", "Finance", ["Finance"], "Accountant");
  person("Marcus", "Patel", "mpatel", "IT", ["HelpDesk"], "Help Desk Technician");
  directory.objects = objects;
  state.directory = directory;
  return state;
}

export const staffDomainController = {
  id: "staff-domain-controller",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createStaffDomainController,
};
