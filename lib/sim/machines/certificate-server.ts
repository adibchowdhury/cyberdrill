import { domainDn } from "../adadmin";
import { DEFAULT_GPO_TIME, emptyGpoState, newGpo } from "../grouppolicy";
import { defaultPki } from "../pki";
import type { MachineState } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const CERTIFICATE_SERVER_HOSTNAME = "HQ-CA01";
export const CERTIFICATE_SERVER_MACHINE_ID = "certificate-server";
export const DOMAIN_DN = domainDn("harborline.local");

// HQ-CA01: a harborline.local member server with the Group Policy Management tools, so the GroupPolicy cmdlets work against
// the domain. No certificate services are installed. The Harborline Web template already exists in Active Directory (a
// copy of Web Server) but no CA issues it, because no CA exists yet.
export function createCertificateServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = CERTIFICATE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = CERTIFICATE_SERVER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.ipv4 = "10.20.30.22";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.22", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10"] };
  for (const feature of state.features) if (feature.name === "AD-Domain-Services" || feature.name === "DNS") feature.installed = false;
  state.features.push(
    { name: "ADCS-Certificate", displayName: "Active Directory Certificate Services", installed: false, depth: 0 },
    { name: "ADCS-Cert-Authority", displayName: "Certification Authority", installed: false, depth: 1 },
  );
  state.directory!.clients = [];
  const gpo = emptyGpoState();
  gpo.gpos.push(newGpo("Default Domain Policy", DEFAULT_GPO_TIME, [{ side: "computer", kind: "policy", key: "Security Settings\\Account Policies", name: "MinimumPasswordLength", type: "DWord", value: "8" }]));
  gpo.links.push({ gpo: "Default Domain Policy", target: DOMAIN_DN, enabled: true, enforced: false, order: 1 });
  state.gpo = gpo;
  state.pki = defaultPki();
  return state;
}

export const certificateServer = {
  id: CERTIFICATE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createCertificateServer,
};
