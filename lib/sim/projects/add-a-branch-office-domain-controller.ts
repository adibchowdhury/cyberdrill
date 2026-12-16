import { dcdiagFailures, findDcByName, replicationHealthy, rolesAtHeadquarters, HQ_SITE } from "../adtopology";
import { branchOfficeServer } from "../machines/branch-office-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const SUBNET = "10.40.0.0/24";

function branch(state: MachineState) {
  return state.topology ? findDcByName(state.topology, "BR-DC01") : undefined;
}

export const addABranchOfficeDomainController: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "advanced-active-directory",
  slug: "add-a-branch-office-domain-controller",
  machine: branchOfficeServer,
  ticket: {
    id: "REQ-2025",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Add a domain controller to the new Denver branch",
    request: `We're opening a branch in Denver. Put a domain controller there so logons don't cross the WAN. You are signed in to BR-DC01, a member server in harborline.local at 10.40.0.10 whose DNS points at HQ-DC01 (10.20.30.10). The domain has one site, ${HQ_SITE}, one site link, DEFAULTIPSITELINK, and one domain controller, HQ-DC01, which holds every FSMO role. Create the Denver site and its subnet ${SUBNET}, join it to HQ by a site link, then install the AD DS role and promote BR-DC01 as an additional domain controller and Global Catalog in Denver, using a Directory Services Restore Mode password that meets the complexity rules. Leave the FSMO roles on HQ-DC01. Finish by checking replication and running dcdiag. Do the work in PowerShell or cmd. This simulation has no Active Directory Sites and Services window.`,
    access: { username: "Administrator", password: branchOfficeServer.administratorPassword },
    requirements: [
      `Site Denver with subnet ${SUBNET}`,
      "BR-DC01 promoted as an additional DC and Global Catalog in Denver",
      "Replication working between sites",
      "FSMO roles remain at HQ",
      "dcdiag passes on both DCs",
    ],
  },
  tasks: [
    {
      id: "site-subnet",
      title: `Create the Denver site and assign ${SUBNET} to it`,
      lessonSlug: "lesson-3",
      check: (state) => Boolean(state.topology?.sites.some((site) => site === "Denver") && state.topology.subnets.some((subnet) => subnet.cidr === SUBNET && subnet.site === "Denver")),
    },
    {
      id: "promote",
      title: "Promote BR-DC01 as an additional domain controller in the Denver site",
      lessonSlug: "lesson-2",
      check: (state) => branch(state)?.site === "Denver",
    },
    {
      id: "global-catalog",
      title: "Make BR-DC01 a Global Catalog server",
      lessonSlug: "lesson-4",
      check: (state) => branch(state)?.gc === true,
    },
    {
      id: "replication",
      title: "Join Denver to headquarters with a site link so the two sites replicate",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.topology && branch(state) && replicationHealthy(state.topology)),
    },
    {
      id: "fsmo",
      title: "Leave all five FSMO roles on HQ-DC01",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.topology && branch(state) && rolesAtHeadquarters(state.topology)),
    },
    {
      id: "dcdiag",
      title: "Make dcdiag pass on both domain controllers",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(state.topology && branch(state) && dcdiagFailures(state.topology).length === 0),
    },
  ],
};
