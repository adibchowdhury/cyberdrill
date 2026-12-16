import { DOMAIN_CONTROLLER_ADDRESS, domainController } from "../machines/domain-controller";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const DOMAIN = "harborline.local";

function clients(state: MachineState) {
  return state.directory?.clients ?? [];
}

export const buildTheCompanysFirstDomain: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "active-directory-fundamentals",
  slug: "build-the-company-s-first-domain",
  machine: domainController,
  ticket: {
    id: "REQ-2023",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Build our first domain, harborline.local",
    request: `We've outgrown workgroups. Build our first domain, ${DOMAIN}, and join the file server and a workstation. You are signed in to the new server HQ-DC01 (${DOMAIN_CONTROLLER_ADDRESS}). HQ-FS01 and ACC-PC07 are on the same network in a workgroup and still use the router (10.20.30.1) for DNS. In this simulation you manage them from HQ-DC01 with PowerShell: Add-Computer -ComputerName, Restart-Computer -ComputerName and Set-DnsClientServerAddress -CimSession. The DSRM password goes in the company vault, which is outside the simulation: record it there yourself.`,
    access: { username: "Administrator", password: domainController.administratorPassword },
    requirements: [
      "Domain harborline.local, NetBIOS HARBORLINE",
      "HQ-DC01 (10.20.30.10) promoted as the first domain controller with DNS",
      "HQ-FS01 and ACC-PC07 joined to the domain",
      "Clients use HQ-DC01 for DNS",
    ],
  },
  tasks: [
    {
      id: "role",
      title: "Install the AD DS role on HQ-DC01",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.features.find((feature) => feature.name === "AD-Domain-Services")?.installed),
    },
    {
      id: "dns",
      title: "Point HQ-FS01 and ACC-PC07 at HQ-DC01 (10.20.30.10) for DNS",
      lessonSlug: "lesson-4",
      check: (state) => clients(state).length === 2 && clients(state).every((client) => client.dns[0] === DOMAIN_CONTROLLER_ADDRESS),
    },
    {
      id: "promote",
      title: "Promote HQ-DC01 to the first domain controller of harborline.local with DNS",
      lessonSlug: "lesson-5",
      check: (state) => {
        const forest = state.directory?.forest;
        const dns = state.features.find((feature) => feature.name === "DNS")?.installed;
        return Boolean(forest && forest.name === DOMAIN && forest.netbios === "HARBORLINE" && dns && state.directory?.zones.includes(DOMAIN) && state.domain === DOMAIN);
      },
    },
    {
      id: "join",
      title: "Join HQ-FS01 and ACC-PC07 to the domain and restart them",
      lessonSlug: "lesson-6",
      check: (state) => clients(state).length === 2 && clients(state).every((client) => client.joined && !client.restartPending),
    },
  ],
};
