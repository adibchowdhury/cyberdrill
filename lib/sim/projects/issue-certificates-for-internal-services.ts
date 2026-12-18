import { settingValue } from "../grouppolicy";
import { CERTIFICATE_SERVER_HOSTNAME, DOMAIN_DN, certificateServer } from "../machines/certificate-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const CA_NAME = "Harborline Root CA";
const SITE = "intranet.harborline.local";
const AUTOENROLL_KEY = "HKLM\\SOFTWARE\\Policies\\Microsoft\\Cryptography\\AutoEnrollment";

function caOk(state: MachineState) {
  const ca = state.pki?.ca;
  const installed = state.features.some((feature) => feature.name === "ADCS-Cert-Authority" && feature.installed);
  return Boolean(installed && ca && ca.type === "EnterpriseRootCa" && ca.name === CA_NAME);
}

function templateOk(state: MachineState) {
  return Boolean(state.pki?.ca && state.pki.published.some((name) => eq(name, "HarborlineWeb")));
}

function certificateOk(state: MachineState) {
  const issuer = state.pki?.ca?.name;
  return Boolean(issuer && state.pki!.issued.some((item) => item.template === "HarborlineWeb" && item.dns.some((name) => eq(name, SITE)) && item.issuer.includes(issuer)));
}

// Auto-enrollment is on when a GPO linked to the domain sets AEPolicy with the enable bit (1) and the renew and update
// bit (2), and without the disable bit (0x8000). 7 also updates certificates that use templates.
function autoEnrollOk(state: MachineState) {
  const gpo = state.gpo;
  if (!gpo) return false;
  return gpo.gpos.some((item) => {
    if (!gpo.links.some((link) => link.gpo === item.name && link.enabled && eq(link.target, DOMAIN_DN))) return false;
    const raw = settingValue(item.settings, AUTOENROLL_KEY, "AEPolicy");
    const value = raw === undefined ? NaN : Number(raw);
    return Number.isInteger(value) && (value & 7) === 7 && (value & 0x8000) === 0;
  });
}

export const issueCertificatesForInternalServices: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "certificate-services",
  slug: "issue-certificates-for-internal-services",
  machine: certificateServer,
  ticket: {
    id: "REQ-2031",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Internal sites show certificate warnings",
    request: `Our internal sites show certificate warnings. Set up an internal certificate authority and issue trusted certificates. You are signed in to ${CERTIFICATE_SERVER_HOSTNAME}, a harborline.local member server with the Group Policy Management tools installed. Install the Certification Authority role service (ADCS-Cert-Authority) and configure it as an Enterprise Root CA named "${CA_NAME}" (Install-AdcsCertificationAuthority). The Harborline Web template, a copy of Web Server, already exists in Active Directory; the Certificate Templates console is not part of this simulation, so you do not duplicate it. Make the CA issue it (Add-CATemplate, using the template name HarborlineWeb, not its display name). Then request a certificate for ${SITE} from the Harborline Web template with Get-Certificate and check it in Cert:\\LocalMachine\\My. Turn on auto-enrollment for domain computers: create a GPO, set the registry policy value AEPolicy under ${AUTOENROLL_KEY} to 7 (a DWord that enables auto-enrollment and its renew and update options) with Set-GPRegistryValue, and link the GPO to the domain ${DOMAIN_DN}. Last, publish a new CRL with certutil -CRL and check the CA with certutil -ping. There is no Certification Authority console, no certreq and no client computer that takes the policy, and the simulation does not check that the CRL is reachable over HTTP.`,
    access: { username: "Administrator", password: certificateServer.administratorPassword },
    requirements: [
      `Enterprise Root CA "${CA_NAME}" on ${CERTIFICATE_SERVER_HOSTNAME}`,
      "Harborline Web template issued by the CA",
      `Certificate for ${SITE} issued from it`,
      "Auto-enrollment for domain computers through Group Policy",
      "CRL published",
    ],
  },
  tasks: [
    { id: "ca", title: `Install the Certification Authority role service and configure an Enterprise Root CA named "${CA_NAME}"`, lessonSlug: "lesson-2", check: caOk },
    { id: "template", title: "Make the CA issue the Harborline Web template (HarborlineWeb)", lessonSlug: "lesson-3", check: templateOk },
    { id: "certificate", title: `Request a Harborline Web certificate for ${SITE}`, lessonSlug: "lesson-4", check: certificateOk },
    { id: "autoenroll", title: "Turn on auto-enrollment with a Group Policy linked to the domain", lessonSlug: "lesson-4", check: autoEnrollOk },
    { id: "crl", title: "Publish a CRL from the CA", lessonSlug: "lesson-5", check: (state) => Boolean(state.pki?.ca && state.pki.crlPublished) },
  ],
};
