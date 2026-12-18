import { rdsServer } from "../machines/rds-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const EXTERNAL = "rds.harborline.com";

function rolesOf(state: MachineState, name: string) {
  return state.rds?.deployment?.servers.find((server) => eq(server.name, name))?.roles ?? [];
}

// The broker, web access and session host are all HQ-RDS01.
function deployOk(state: MachineState) {
  const rds = state.rds;
  if (!rds?.deployment) return false;
  const roles = rolesOf(state, "HQ-RDS01");
  return eq(rds.deployment.broker, "HQ-RDS01") && ["RDS-CONNECTION-BROKER", "RDS-WEB-ACCESS", "RDS-RD-SERVER"].every((role) => roles.includes(role));
}

// A collection on HQ-RDS01 that only RemoteStaff can open (not the default Domain Users).
function collectionOk(state: MachineState) {
  const collection = state.rds?.collections.find((item) => item.sessionHosts.some((host) => eq(host, "HQ-RDS01")));
  return Boolean(collection) && collection!.userGroups.length === 1 && eq(collection!.userGroups[0], "HARBORLINE\\RemoteStaff");
}

// The gateway on HQ-GW01 uses the public name and the external certificate, which matches that name.
function gatewayOk(state: MachineState) {
  const rds = state.rds;
  const gateway = rds?.gateway;
  if (!rds || !gateway || !eq(gateway.server, "HQ-GW01") || gateway.mode !== "Custom" || !eq(gateway.externalFqdn, EXTERNAL)) return false;
  const bound = rds.bound.find((item) => eq(item.role, "RDGateway"));
  const cert = bound && rds.certificates.find((item) => item.thumbprint === bound.thumbprint);
  return Boolean(cert?.external) && eq(cert!.subject, EXTERNAL);
}

function licensingOk(state: MachineState) {
  const licensing = state.rds?.licensing;
  return Boolean(licensing) && licensing!.mode === "PerUser" && rolesOf(state, licensing!.server).includes("RDS-LICENSING");
}

function testedOk(state: MachineState) {
  return state.rds?.gatewayTested === true;
}

export const giveRemoteStaffADesktop: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "remote-desktop-services",
  slug: "give-remote-staff-a-desktop",
  machine: rdsServer,
  ticket: {
    id: "REQ-2033",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Staff need a work desktop from home",
    request: `Staff need to reach a work desktop from home. You are signed in to HQ-RDS01, a harborline.local member server with no Remote Desktop deployment yet. HQ-GW01 (the future gateway) is on the network. Deploy Remote Desktop Services with the RemoteDesktop PowerShell module, using full server names such as HQ-RDS01.harborline.local: create the deployment with New-RDSessionDeployment so that HQ-RDS01 is the connection broker, the web access server and the session host; create a session collection on HQ-RDS01 with New-RDSessionCollection and use Set-RDSessionCollectionConfiguration -UserGroup so that only HARBORLINE\\RemoteStaff can connect; add HQ-GW01 as the gateway with Add-RDServer -Role RDS-GATEWAY -GatewayExternalFqdn ${EXTERNAL}, set the gateway to Custom mode with Set-RDDeploymentGatewayConfiguration, and bind the external certificate for ${EXTERNAL} (it is C:\\Certs\\rds.harborline.com.pfx, or find its thumbprint with Get-RDCertificate and the certificate store) to the RDGateway role with Set-RDCertificate. Add the RDS-LICENSING role to HQ-RDS01 and use Set-RDLicenseConfiguration to license per user. Finish by testing the gateway with Test-NetConnection ${EXTERNAL} -Port 443. (The simulator has no RDS Manager console and makes no real remote desktop connection; Test-NetConnection is the test.)`,
    access: { username: "Administrator", password: rdsServer.administratorPassword },
    requirements: [
      "Session host HQ-RDS01, connection broker and web access on HQ-RDS01",
      "RD Gateway on HQ-GW01 with an external certificate",
      "Only the RemoteStaff group may connect",
      "Licensing configured per user",
      "Test connection through the gateway",
    ],
  },
  tasks: [
    { id: "deploy", title: "Deploy RDS: HQ-RDS01 as connection broker, web access server and session host", lessonSlug: "lesson-1", check: deployOk },
    { id: "collection", title: "Create a session collection on HQ-RDS01 that only HARBORLINE\\RemoteStaff can open", lessonSlug: "lesson-2", check: collectionOk },
    { id: "gateway", title: "Add RD Gateway on HQ-GW01 with the external name and the external certificate", lessonSlug: "lesson-4", check: gatewayOk },
    { id: "licensing", title: "Configure per-user licensing on a license server in the deployment", lessonSlug: "lesson-5", check: licensingOk },
    { id: "test", title: "Test the connection to the gateway on port 443", lessonSlug: "lesson-4", check: testedOk },
  ],
};
