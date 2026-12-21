import { dcdiagFailures, findDcByName } from "../adtopology";
import { domainUpgradeServer } from "../machines/domain-upgrade-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const ROLES = ["SchemaMaster", "DomainNamingMaster", "PDCEmulator", "RIDMaster", "InfrastructureMaster"] as const;

function newDc(state: MachineState) {
  return state.topology ? findDcByName(state.topology, "DC03") : undefined;
}

function oldDcsRetired(state: MachineState) {
  const topology = state.topology;
  return Boolean(topology && newDc(state) && !findDcByName(topology, "DC01") && !findDcByName(topology, "DC02"));
}

export const upgradeTheDomainToWindowsServer2025: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "windows-server-2025-and-modern-features",
  slug: "upgrade-the-domain-to-windows-server-2025",
  machine: domainUpgradeServer,
  ticket: {
    id: "CHG-2406",
    priority: "High",
    from: "Marcus Webb, Infrastructure Manager",
    title: "Upgrade the Domain to Windows Server 2025",
    request:
      "An audit has flagged that our two domain controllers, DC01 and DC02, run Windows Server 2016, which loses extended support on 12 January 2027. Move the domain onto Windows Server 2025 the way the lessons describe: build a fresh domain controller, then retire the old ones. You are signed in to DC03, a new Windows Server 2025 member server of harborline.local at 10.20.30.30 whose DNS points at DC01 (10.20.30.10). DC01 holds all five FSMO roles. Check the domain and forest functional levels and replication first. Install AD DS and promote DC03 as an additional domain controller and Global Catalog (Directory Services Restore Mode password: at least 8 characters, three character types). Check replication, move the FSMO roles to DC03, then demote DC01 and DC02 (from DC03, run Uninstall-ADDSDomainController on each inside Invoke-Command -ComputerName; give each a local Administrator password). Only after the last 2016 domain controller is gone, raise the domain and forest functional levels to Windows Server 2025. Finish with dcdiag on DC03. Do the work in PowerShell or cmd. This simulation has no Active Directory Domains and Trusts window.",
    access: { username: "Administrator", password: domainUpgradeServer.administratorPassword },
    requirements: [
      "DC03 promoted as a domain controller and Global Catalog",
      "All five FSMO roles moved to DC03",
      "DC01 and DC02 demoted cleanly",
      "Domain and forest functional levels raised to Windows Server 2025",
      "dcdiag passes on DC03",
    ],
  },
  tasks: [
    {
      id: "promote",
      title: "Promote DC03 as an additional domain controller and Global Catalog",
      lessonSlug: "lesson-4",
      check: (state) => newDc(state)?.gc === true,
    },
    {
      id: "fsmo",
      title: "Move all five FSMO roles to DC03",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(state.topology && newDc(state) && ROLES.every((role) => state.topology!.fsmo[role].toLowerCase() === "dc03")),
    },
    {
      id: "retire",
      title: "Demote DC01 and DC02 so no Windows Server 2016 domain controller is left",
      lessonSlug: "lesson-4",
      check: oldDcsRetired,
    },
    {
      id: "domain-level",
      title: "Raise the domain functional level to Windows2025Domain",
      lessonSlug: "lesson-1",
      check: (state) => oldDcsRetired(state) && state.topology?.domainMode === "Windows2025Domain",
    },
    {
      id: "forest-level",
      title: "Raise the forest functional level to Windows2025Forest",
      lessonSlug: "lesson-1",
      check: (state) => oldDcsRetired(state) && state.topology?.forestMode === "Windows2025Forest",
    },
    {
      id: "dcdiag",
      title: "Make dcdiag pass on DC03",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(state.topology && oldDcsRetired(state) && dcdiagFailures(state.topology).length === 0),
    },
  ],
};
