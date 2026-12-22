import { clientsFixed, enforcedSafely, loggingOn, logsRead, rc4Fixed, registerSaved } from "../platsec";
import { platformSecurityDc } from "../machines/platform-security-dc";
import type { SimProject } from "./types";

export const enforceLdapSigningWithoutAnOutage: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "windows-platform-security-lifecycle",
  slug: "enforce-ldap-signing-without-an-outage",
  machine: platformSecurityDc,
  ticket: {
    id: "CHG-2057",
    priority: "High",
    from: "Marcus Webb, Infrastructure Manager",
    title: "Enforce LDAP Signing Without an Outage",
    request: `Before Microsoft's enforcement date we must require LDAP signing on our domain controllers, and nothing may stop working when we do. Marcus's note is in C:\\Reports\\change-request.txt. Turn on the logging on both controllers, find who still makes unsigned binds, fix each client, deal with the Kerberos RC4 tickets, and only then require signing on both controllers. Finish with the enforcement register the team keeps.`,
    access: { username: "Administrator", password: platformSecurityDc.administratorPassword },
    requirements: [
      "LDAP interface event logging on HQ-DC01 and HQ-DC02 (level 2)",
      "The Directory Service log read on both controllers (event 2889)",
      "Every client that binds without signing fixed or replaced",
      "No Kerberos service account still getting RC4 tickets (event 4769, type 0x17)",
      "LDAPServerIntegrity set to 2 on both controllers, with no client failing",
      "A register in C:\\Reports\\enforcement-register.txt covering LDAP signing, Kerberos RC4, SMB 1 and Secure Boot, each with an owner and its detection event",
    ],
  },
  tasks: [
    { id: "logging", title: "Turn on LDAP interface event logging on both domain controllers", lessonSlug: "lesson-3", check: (state) => loggingOn(state) },
    { id: "read", title: "Read the Directory Service log on both controllers", lessonSlug: "lesson-3", check: (state) => logsRead(state) },
    { id: "clients", title: "Fix or replace every client that binds without signing", lessonSlug: "lesson-3", check: (state) => clientsFixed(state) },
    { id: "rc4", title: "Move every RC4 service account to AES", lessonSlug: "lesson-2", check: (state) => rc4Fixed(state) },
    { id: "enforce", title: "Require signing on both controllers without breaking a client", lessonSlug: "lesson-3", check: (state) => enforcedSafely(state) },
    { id: "register", title: "Save the enforcement register in C:\\Reports", lessonSlug: "lesson-5", check: (state) => registerSaved(state) },
  ],
};
