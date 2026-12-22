import { defaultAdcs } from "../adcs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { lookup } from "../fs";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

const REVIEW = `SECURITY REVIEW (Amir Qureshi, Security Lead)
The scanner flagged a template called WebServer-Old. The IIS team still use it for the intranet server and type the
DNS name by hand, so the template has to keep working for them. Their group is IIS-Admins.
Fix order I want: the templates first, then the CA settings, then web enrollment. Keep the before and after scans.
Nobody uses CA web enrollment: auto-enrollment replaced it in 2024.
The CA is on this spare domain controller. Moving it is a separate change; note it, do not do it today.
Write the final scan to C:\\Reports\\locksmith-after.txt.
`;

const KDC_EVENTS = `KERBEROS KEY DISTRIBUTION CENTER EVENTS (System log, last 7 days)
Event 39: certificate for jsmith (template User, issued 2023) has no strong mapping. Allowed in compatibility mode only.
Event 41: certificate for svc-wifi (template Legacy-Project, issued 2021) has no SID extension. Allowed in compatibility mode only.
StrongCertificateBindingEnforcement: not set.
Both certificates still have to be reissued or explicitly mapped before the domain controllers can move to full enforcement (2).
`;

// HQ-DC02: a spare domain controller that also runs the Enterprise CA. Four templates are published, one of which
// (WebServer-Old) lets Domain Users get a certificate that signs them in as someone else, the CA still allows a
// request to name any subject (ESC6) and web enrollment is installed.
export function createCaServer(): MachineState {
  const state = createStaffDomainController();
  state.hostname = "HQ-DC02";
  state.env.COMPUTERNAME = "HQ-DC02";
  state.features.push(
    { name: "ADCS-Certificate", displayName: "Active Directory Certificate Services", installed: true, depth: 0 },
    { name: "ADCS-Cert-Authority", displayName: "Certification Authority", installed: true, depth: 1 },
    { name: "ADCS-Web-Enrollment", displayName: "Certification Authority Web Enrollment", installed: true, depth: 1 },
  );
  state.services.push({ name: "CertSvc", displayName: "Active Directory Certificate Services", status: "Running", startup: "Automatic" });
  state.registry["HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Kdc"] = {};
  state.adcs = defaultAdcs();
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Reports", "directory");
    child(state, folder, "C:\\Reports\\security-review.txt", "file", { content: REVIEW });
    child(state, folder, "C:\\Reports\\kdc-events.txt", "file", { content: KDC_EVENTS });
  }
  return state;
}

export const caServer = {
  id: "ca-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createCaServer,
};
