import { createContosoCloud } from "../data";
import { dirOf, emptyDirectory, findUser, objectId } from "../entra";
import { methodsOf } from "../entra-ca";
import { securityOf } from "../entra-risk";
import type { AuditEvent, AuthMethod, CloudState, DirSignIn, DirUser, Directory } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "incident-note.txt";
const MESSAGE_FILE = "nina-alert.txt";
const DANA = "dana@contoso.com";
const OMAR = "omar.reed@contoso.com";

const MESSAGE_TEXT = `From: Nina Haas, Security Analyst
Subject: Risky sign-in alert for the finance director

Identity Protection flagged Dana Reyes (dana@contoso.com), our Finance
Director, this morning: atypical travel. She normally signs in from our
Chicago office on a Windows laptop.

I messaged Dana through the finance team chat. She says she was in the
Chicago office all morning and did not approve any sign-in on her phone.
I do not want to lock her out of payroll without proof, so please check
the sign-in log and the audit log before you act.

There is a second, low-risk alert for Omar Reed. He just got a new phone.
Leave him alone unless the logs say otherwise.

Please close this with an incident note. Thanks, Nina
`;

type Seed = { name: string; address: string; department: string; methods: AuthMethod[] };
const SEEDS: Seed[] = [
  { name: "Dana Reyes", address: DANA, department: "Finance", methods: ["microsoftAuthenticator", "phone"] },
  { name: "Omar Reed", address: OMAR, department: "Finance", methods: ["microsoftAuthenticator"] },
  { name: "Nina Haas", address: "nina.haas@contoso.com", department: "Security", methods: ["microsoftAuthenticator"] },
];

const OFFICE = { ip: "198.51.100.24", country: "US", device: "Windows 11" };
const THIEF = { ip: "203.0.113.9", country: "RO", device: "Linux" };
// time, upn, app, client, proof, errorCode, where
const LOG: [string, string, string, string, DirSignIn["proof"], number, { ip: string; country: string; device: string }][] = [
  ["12-14 08:52", DANA, "Microsoft Teams", "Desktop client", "mfa", 0, OFFICE],
  ["12-15 09:04", DANA, "Outlook", "Desktop client", "mfa", 0, OFFICE],
  ["12-16 08:58", DANA, "SAP Finance", "Browser", "mfa", 0, OFFICE],
  ["12-17 09:11", DANA, "Outlook", "Desktop client", "mfa", 0, OFFICE],
  ["12-18 08:49", DANA, "Microsoft Teams", "Desktop client", "mfa", 0, OFFICE],
  ["12-21 08:55", DANA, "Outlook", "Desktop client", "mfa", 0, OFFICE],
  ["12-21 09:35", DANA, "Exchange Online", "Browser", "password", 50074, THIEF],
  ["12-21 09:37", DANA, "Exchange Online", "Browser", "password", 50074, THIEF],
  ["12-21 09:40", DANA, "Exchange Online", "Browser", "mfa", 0, THIEF],
  ["12-21 09:12", OMAR, "Outlook", "Mobile app", "mfa", 0, { ip: "198.51.100.31", country: "US", device: "Android 15" }],
];

const AUDIT: Omit<AuditEvent, "id">[] = [
  { time: "12-09 11:30", category: "UserManagement", activity: "Reset password", by: "helpdesk@contoso.com", target: "j.alvarez@contoso.com", result: "success", detail: "Routine helpdesk reset." },
  { time: "12-21 09:45", category: "UserManagement", activity: "User registered security info", by: DANA, target: DANA, result: "success", detail: "Phone method +40 7XX XXX 019 added from 203.0.113.9." },
  { time: "12-21 09:52", category: "ApplicationManagement", activity: "Consent to application", by: DANA, target: "MailSync Pro", result: "success", detail: "Delegated permission Mail.Read granted from 203.0.113.9." },
];

/** Contoso's tenant after the alert: Dana's account was used from Romania, and a stranger's phone is registered on it. */
export function createSignInCloud(): CloudState {
  let dir: Directory = { ...emptyDirectory(), domains: [{ name: "contoso.com", verified: true, isDefault: true }, { name: "contoso.onmicrosoft.com", verified: true, isDefault: false }], roles: {}, methods: {}, caPolicies: [], signIns: [] };
  for (const seed of SEEDS) {
    const user: DirUser = { id: objectId(dir.seq), displayName: seed.name, upn: seed.address, mailNickname: seed.address.split("@")[0], mail: seed.address, userType: "Member", department: seed.department, usageLocation: "US", accountEnabled: true, forceChange: false, created: "2025-02-03T09:00:00Z" };
    dir = { ...dir, seq: dir.seq + 1, users: [...dir.users, user], methods: { ...dir.methods, [user.id]: seed.methods } };
  }
  const id = (address: string) => dir.users.find((user) => user.upn === address)!.id;
  dir = {
    ...dir,
    signIns: LOG.map(([time, upn, app, clientApp, proof, errorCode, where], index): DirSignIn => ({ id: `si-${index + 1}`, time, upn, app, clientApp, legacy: false, interactive: true, proof, errorCode, ...where })),
    security: {
      risk: {
        [id(DANA)]: { level: "medium", state: "atRisk", detection: "atypicalTravel" },
        [id(OMAR)]: { level: "low", state: "atRisk", detection: "unfamiliarFeatures" },
      },
      audit: AUDIT.map((event, index) => ({ ...event, id: `aud-${index + 1}` })),
      revoked: [],
    },
  };
  return { ...createContosoCloud(), directory: dir, files: { [MESSAGE_FILE]: MESSAGE_TEXT } };
}

const cmdOk = (state: CloudState, pattern: RegExp) => state.history.some((entry) => entry.ok && pattern.test(entry.input.trim()));
const idOf = (state: CloudState, address: string) => findUser(dirOf(state), address)!.id;

export const investigateASuspiciousSignIn: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "identity-governance-and-monitoring",
  slug: "investigate-a-suspicious-sign-in",
  notesFile: NOTES_FILE,
  notesHint: "The incident note: what was flagged, the evidence from the sign-in and audit logs, your decision and why, and each action you took.",
  create: createSignInCloud,
  ticket: {
    id: "INC-3017",
    priority: "High",
    from: "Nina Haas, Security Analyst",
    title: "Investigate a Suspicious Sign-In",
    request:
      "Identity Protection flagged the finance director's account. Nina's message is in nina-alert.txt. Read the risky users list and the sign-in log, compare the flagged sign-in with Dana's usual pattern, read the audit log for what the account did afterwards, decide whether it was her, then contain it and write the incident note.",
    requirements: [
      "List the risky users and read Dana's sign-ins",
      "Read the audit log to see what the account did after the flagged sign-in",
      "Record your decision on Dana's risk and leave Omar's low-risk alert alone",
      "Reset Dana's password",
      "Revoke Dana's sign-in sessions",
      "Remove the phone method that was added during the incident, and keep her own Authenticator",
      "Write the incident note",
    ],
  },
  tasks: [
    {
      id: "look",
      title: "List the risky users and read Dana's sign-ins",
      lessonSlug: "lesson-2",
      check: (state) => cmdOk(state, /^Get-MgRiskyUser\b/i) && cmdOk(state, /^Get-MgAuditLogSignIn\b/i),
    },
    {
      id: "audit",
      title: "Read the audit log for what the account did afterwards",
      lessonSlug: "lesson-1",
      check: (state) => cmdOk(state, /^Get-MgAuditLogDirectoryAudit\b/i),
    },
    {
      id: "decide",
      title: "Confirm Dana's account as compromised and leave Omar's alert alone",
      lessonSlug: "lesson-2",
      check: (state) => {
        const security = securityOf(dirOf(state));
        const omar = idOf(state, OMAR);
        const omarUser = findUser(dirOf(state), OMAR)!;
        return security.risk[idOf(state, DANA)]?.state === "confirmedCompromised" && security.risk[omar]?.state === "atRisk" && !security.revoked.includes(omar) && !omarUser.passwordReset;
      },
    },
    {
      id: "reset",
      title: "Reset Dana's password",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(findUser(dirOf(state), DANA)?.passwordReset),
    },
    {
      id: "revoke",
      title: "Revoke Dana's sign-in sessions so a stolen token stops working",
      lessonSlug: "lesson-5",
      check: (state) => securityOf(dirOf(state)).revoked.includes(idOf(state, DANA)),
    },
    {
      id: "method",
      title: "Remove the attacker's phone method and keep Dana's own Authenticator",
      lessonSlug: "lesson-5",
      check: (state) => {
        const methods = methodsOf(dirOf(state), findUser(dirOf(state), DANA)!);
        return !methods.includes("phone") && methods.includes("microsoftAuthenticator");
      },
    },
    {
      id: "note",
      title: "Write the incident note with the evidence, decision and actions",
      lessonSlug: "lesson-5",
      check: (state) => {
        const lines = (state.files[NOTES_FILE] ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
        const evidence = lines.some((line) => /(romania|\bRO\b|203\.0\.113\.9|linux|new country|new device)/i.test(line) && /(50074|mfa|sign-in|flagged|new|unusual)/i.test(line));
        const found = lines.some((line) => /(phone|consent|mailsync|mail\.read|audit)/i.test(line));
        const decision = lines.some((line) => /(compromis)/i.test(line));
        const actions = lines.some((line) => /(password)/i.test(line) && /(revok|session)/i.test(line));
        return evidence && found && decision && actions;
      },
    },
  ],
};
