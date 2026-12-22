import { ALL_SYSTEMS, computeMembers, hitsServer, isWorkstationOs } from "../cm";
import { configManager } from "../machines/config-manager";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const VPN = "Contoso VPN Client";
const WORKSTATIONS = ["HQ-PC014", "HQ-PC022", "HQ-PC031", "HQ-PC040"];

export function clientsInstalled(state: MachineState) {
  return Boolean(state.cm && state.cm.devices.every((device) => device.client));
}

// A collection that picks workstations by a rule, limited to All Systems, whose membership has been refreshed.
export function workstationCollection(state: MachineState) {
  const cm = state.cm;
  if (!cm) return undefined;
  return cm.collections.find((collection) => {
    if (collection.limiting.toLowerCase() !== ALL_SYSTEMS.toLowerCase()) return false;
    if (!collection.rules.some((rule) => rule.kind === "query")) return false;
    const members = [...collection.members].sort();
    return JSON.stringify(members) === JSON.stringify(WORKSTATIONS) && JSON.stringify(computeMembers(cm, collection).sort()) === JSON.stringify(members);
  });
}

export function applicationReady(state: MachineState) {
  const app = state.cm?.apps.find((item) => item.name.toLowerCase() === VPN.toLowerCase());
  return Boolean(app && app.deploymentTypes.length > 0 && app.deploymentTypes.every((type) => /^\\\\.+\.msi$/i.test(type.content)) && app.distributedTo.length > 0);
}

// The VPN client is Required for every workstation, after a smaller pilot, with content already on the distribution
// point, and nothing deployed to a collection that includes a server.
export function rolloutSafe(state: MachineState) {
  const cm = state.cm;
  const final = workstationCollection(state);
  if (!cm || !final) return false;
  const deployments = cm.deployments.filter((item) => item.app.toLowerCase() === VPN.toLowerCase());
  if (deployments.length === 0 || deployments.some((item) => hitsServer(cm, item.collection) || !item.contentReady)) return false;
  const wide = deployments.find((item) => item.collection === final.name && item.purpose === "Required");
  if (!wide) return false;
  const pilot = deployments.find((item) => {
    const size = cm.collections.find((collection) => collection.name === item.collection)?.members ?? [];
    return item.purpose === "Required" && item.collection !== final.name && size.length > 0 && size.length < WORKSTATIONS.length && size.every((name) => isWorkstationOs(cm.devices.find((device) => device.name === name)?.os ?? ""));
  });
  return Boolean(pilot && pilot.sequence < wide.sequence);
}

export function bitlockerBaseline(state: MachineState) {
  const cm = state.cm;
  const final = workstationCollection(state);
  if (!cm || !final) return false;
  return cm.baselines.some((baseline) => {
    const items = baseline.items.map((name) => cm.items.find((item) => item.name === name)).filter(Boolean);
    const checksBitLocker = items.some((item) => /protectionstatus/i.test(item!.script) && /^(true|\$true)$/i.test(item!.expected));
    const toWorkstations = baseline.deployments.some((deployment) => deployment.collection === final.name && !deployment.remediate);
    return checksBitLocker && toWorkstations && baseline.deployments.every((deployment) => !hitsServer(cm, deployment.collection));
  });
}

export const inventoryAndUpdateEveryEndpoint: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "endpoint-management",
  slug: "inventory-and-update-every-endpoint",
  machine: configManager,
  ticket: {
    id: "REQ-2045",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Inventory and Update Every Endpoint",
    request: `The board asked how many PCs we have, what software runs on them and whether the laptops are encrypted. I also need the new Contoso VPN client on every PC before the end of the month, but not on the servers. The last time we pushed software to everything, it landed on the site server too. You are signed in to HQ-CM01, the Configuration Manager site server for site HQ1. C:\\Reports has the first inventory report and a rollout plan draft that I do not trust. Get every discovered PC managed by a client, build a collection of all workstations that keeps itself up to date, create the Contoso VPN Client application (the MSI is at \\\\HQ-CM01\\Source\\VPN\\vpnclient.msi), put its content on the distribution point HQ-CM01.corp.contoso.com, and roll it out as Required to a small pilot first and then to every workstation. Then set up a BitLocker compliance baseline for the workstations that only reports, with no remediation yet. Use PowerShell and the Configuration Manager cmdlets (Get-CMDevice, Install-CMClient and the New-CM, Add-CM and Start-CM cmdlets from the lessons).`,
    access: { username: "Administrator", password: configManager.administratorPassword },
    requirements: [
      "Every discovered device has a working Configuration Manager client",
      "An All Workstations collection with a query rule, limited to All Systems, with the right members",
      "The Contoso VPN Client application with an MSI deployment type and its content on the distribution point",
      "Required deployment to a pilot collection first, then to All Workstations, never to a collection with a server",
      "A BitLocker baseline deployed to All Workstations without remediation",
    ],
  },
  tasks: [
    {
      id: "clients",
      title: "Install the client on the discovered PC that has none",
      lessonSlug: "lesson-3",
      check: (state) => clientsInstalled(state),
    },
    {
      id: "collection",
      title: "Create All Workstations with a query rule, limited to All Systems, and refresh its members",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(workstationCollection(state)),
    },
    {
      id: "application",
      title: "Create the VPN application with an MSI deployment type and distribute its content",
      lessonSlug: "lesson-2",
      check: (state) => applicationReady(state),
    },
    {
      id: "rollout",
      title: "Deploy the VPN client as Required to a pilot, then to All Workstations",
      lessonSlug: "lesson-2",
      check: (state) => rolloutSafe(state),
    },
    {
      id: "baseline",
      title: "Deploy a BitLocker compliance baseline to All Workstations without remediation",
      lessonSlug: "lesson-5",
      check: (state) => bitlockerBaseline(state),
    },
  ],
};
