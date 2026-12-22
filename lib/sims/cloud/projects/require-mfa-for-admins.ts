import { createContosoCloud } from "../data";
import { dirOf, emptyDirectory, findUser, objectId } from "../entra";
import { lockedOutBy } from "../entra-ca";
import type { AuthMethod, CaPolicy, CloudState, DirSignIn, DirUser, Directory } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "mfa-rollout-plan.txt";
const MESSAGE_FILE = "hannah-note.txt";

const MESSAGE_TEXT = `From: Hannah Brooks, Operations Director
Subject: Last week's phishing email

One of our admins typed her password into a fake Microsoft sign-in page.
We caught it because she reported it, but the password worked from
anywhere. I want MFA for all admins by Friday.

I do not want us locked out of our own tenant on Friday afternoon, though,
and the help desk is two people.

The three admins are Ana Silva (Global Administrator), Kofi Mensah (User
Administrator) and Leila Haddad (Helpdesk Administrator). The nightly
backup runs as svc-backup. Our sign-in domain is contoso.com.

Thanks, Hannah
`;

const ADMINS = ["ana.silva", "kofi.mensah", "leila.haddad"];
const upn = (name: string) => `${name}@contoso.com`;
const SVC = upn("svc-backup");
const BREAKGLASS = [upn("breakglass1"), upn("breakglass2")];

type Seed = { name: string; nick: string; department: string; roles: string[]; methods: AuthMethod[] };
const SEEDS: Seed[] = [
  { name: "Ana Silva", nick: "ana.silva", department: "IT", roles: ["Global Administrator"], methods: ["microsoftAuthenticator", "fido2"] },
  { name: "Kofi Mensah", nick: "kofi.mensah", department: "IT", roles: ["User Administrator"], methods: ["microsoftAuthenticator"] },
  { name: "Leila Haddad", nick: "leila.haddad", department: "IT", roles: ["Helpdesk Administrator"], methods: [] },
  { name: "Backup Service", nick: "svc-backup", department: "IT", roles: ["Exchange Administrator"], methods: [] },
  { name: "Scanner Mailbox", nick: "printer-scan", department: "Operations", roles: [], methods: [] },
  { name: "Hannah Brooks", nick: "hannah.brooks", department: "Operations", roles: [], methods: ["microsoftAuthenticator"] },
];

const SIGN_INS: [string, string, string, boolean, boolean, DirSignIn["proof"]][] = [
  // upn, app, client, legacy, interactive, proof
  ["ana.silva", "Azure portal", "Browser", false, true, "password"],
  ["ana.silva", "Azure portal", "Browser", false, true, "password"],
  ["kofi.mensah", "Exchange Online", "IMAP", true, false, "password"],
  ["printer-scan", "Exchange Online", "SMTP", true, false, "password"],
  ["leila.haddad", "Microsoft 365", "Browser", false, true, "password"],
  ["svc-backup", "Exchange Online", "Script (non-interactive)", false, false, "password"],
  ["hannah.brooks", "Microsoft 365", "Browser", false, true, "mfa"],
];
const TIMES = ["02-12 03:14", "02-12 03:21", "02-12 09:02", "02-13 11:40", "02-13 14:15", "02-14 01:00", "02-14 08:30"];

/** Contoso's tenant before the change: three admins on a password, a backup service account, a scanner, no policies. */
export function createMfaCloud(): CloudState {
  let dir: Directory = {
    ...emptyDirectory(),
    domains: [
      { name: "contoso.onmicrosoft.com", verified: true, isDefault: false },
      { name: "contoso.com", verified: true, isDefault: true },
    ],
    roles: {},
    methods: {},
    caPolicies: [],
    signIns: [],
  };
  const users: DirUser[] = [];
  for (const seed of SEEDS) {
    const address = upn(seed.nick);
    const user: DirUser = { id: objectId(dir.seq), displayName: seed.name, upn: address, mailNickname: seed.nick, mail: address, userType: "Member", department: seed.department, usageLocation: "GB", accountEnabled: true, forceChange: false, created: "2026-01-12T09:00:00Z" };
    dir = { ...dir, seq: dir.seq + 1, users: [...dir.users, user], roles: { ...dir.roles, [user.id]: seed.roles }, methods: { ...dir.methods, [user.id]: seed.methods } };
    users.push(user);
  }
  dir = {
    ...dir,
    signIns: SIGN_INS.map(([nick, app, clientApp, legacy, interactive, proof], index) => ({ id: `si-${index + 1}`, time: TIMES[index], upn: upn(nick), app, clientApp, legacy, interactive, proof })),
  };
  return { ...createContosoCloud(), directory: dir, files: { [MESSAGE_FILE]: MESSAGE_TEXT } };
}

const policies = (state: CloudState) => dirOf(state).caPolicies ?? [];
const idOf = (state: CloudState, address: string) => findUser(dirOf(state), address)?.id;

/** The policy for the administrator roles: roles, not everyone, every client app, and MFA or a stronger grant. */
function adminPolicy(state: CloudState): CaPolicy | undefined {
  const dir = dirOf(state);
  const needed = ADMINS.flatMap((nick) => dir.roles?.[idOf(state, upn(nick)) ?? ""] ?? []);
  return policies(state).find((policy) => !policy.includeAll && policy.clientApps === "all" && policy.grant !== "block" && needed.every((role) => policy.includeRoles.includes(role)));
}

function legacyPolicy(state: CloudState): CaPolicy | undefined {
  return policies(state).find((policy) => policy.clientApps === "legacy" && policy.grant === "block");
}

function cmdOk(state: CloudState, pattern: RegExp) {
  return state.history.some((entry) => entry.ok && pattern.test(entry.input.trim()));
}

const HUMANS = ADMINS.map(upn);

export const requireMfaForAdmins: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "multi-factor-authentication-and-conditional-access",
  slug: "require-mfa-for-admins",
  notesFile: NOTES_FILE,
  notesHint: "The rollout plan for the change ticket: the scope, the emergency accounts and how they are protected, what you found in the report-only results, how svc-backup and the scanner are handled, the date, and the rollback.",
  create: createMfaCloud,
  ticket: {
    id: "CHG-3013",
    priority: "High",
    from: "Hannah Brooks, Operations Director",
    title: "Require MFA for Administrators",
    request:
      "After the phishing attempt last week, every admin must use MFA by Friday without locking us out of our own tenant. Hannah's note is in hannah-note.txt. Create the emergency access accounts, check what the admins have registered and what the sign-in log shows, build the Conditional Access policy in report-only mode, fix what the results show, then enforce it and write the rollout plan.",
    requirements: [
      "Create two emergency access accounts, breakglass1 and breakglass2, on the contoso.com domain",
      "Look at the admins' registered methods and the sign-in log before you build anything",
      "Target the administrator roles only, with a policy that requires multifactor authentication",
      "Exclude both emergency accounts, and no human administrator",
      "Block legacy authentication in report-only mode only; the scanner may still depend on it",
      "No administrator may be left without a method that meets the policy",
      "Run the policy in report-only mode, then turn it on, with the backup service account handled first",
      "Write the rollout plan, including the rollback",
    ],
  },
  tasks: [
    {
      id: "emergency",
      title: "Create the two emergency access accounts",
      lessonSlug: "lesson-5",
      check: (state) => {
        const dir = dirOf(state);
        return BREAKGLASS.every((address) => {
          const user = findUser(dir, address);
          return Boolean(user && user.userType === "Member" && user.accountEnabled);
        });
      },
    },
    {
      id: "inspect",
      title: "Check what each admin has registered and read the sign-in log",
      lessonSlug: "lesson-2",
      check: (state) => HUMANS.every((address) => cmdOk(state, new RegExp(`^Get-MgUserAuthenticationMethod\\b.*${address.replace(/[.]/g, "\\.")}`, "i"))) && cmdOk(state, /^Get-MgAuditLogSignIn\b/i),
    },
    {
      id: "policy",
      title: "Create a policy that requires MFA for the administrator roles only",
      lessonSlug: "lesson-3",
      check: (state) => Boolean(adminPolicy(state)) && policies(state).every((policy) => !policy.includeAll || policy.grant === "block" || policy.state === "disabled" || policy.excludeUsers.length > 0),
    },
    {
      id: "exclude",
      title: "Exclude both emergency accounts and nobody else but the backup service",
      lessonSlug: "lesson-5",
      check: (state) => {
        const policy = adminPolicy(state);
        if (!policy) return false;
        const excluded = policy.excludeUsers.map((id) => dirOf(state).users.find((user) => user.id === id)?.upn);
        const ids = BREAKGLASS.map((address) => idOf(state, address));
        const both = ids.every((id) => id && policy.excludeUsers.includes(id));
        const onlyAllowed = excluded.every((address) => address && (BREAKGLASS.includes(address) || address === SVC));
        return both && onlyAllowed;
      },
    },
    {
      id: "legacy",
      title: "Create a policy that blocks legacy authentication, in report-only mode",
      lessonSlug: "lesson-3",
      check: (state) => {
        const policy = legacyPolicy(state);
        return Boolean(policy && policy.state === "enabledForReportingButNotEnforced" && policy.includeAll && BREAKGLASS.every((address) => { const id = idOf(state, address); return id && policy.excludeUsers.includes(id); }));
      },
    },
    {
      id: "register",
      title: "Make sure every administrator can meet the policy, using a Temporary Access Pass where needed",
      lessonSlug: "lesson-4",
      check: (state) => {
        const policy = adminPolicy(state);
        if (!policy) return false;
        const stranded = lockedOutBy(dirOf(state), policy).filter((user) => HUMANS.includes(user.upn));
        return stranded.length === 0;
      },
    },
    {
      id: "enforce",
      title: "Handle the backup service account, then turn the administrator policy on after report-only",
      lessonSlug: "lesson-5",
      check: (state) => {
        const policy = adminPolicy(state);
        if (!policy || policy.state !== "enabled" || !policy.wasReportOnly) return false;
        if (lockedOutBy(dirOf(state), policy).length > 0) return false;
        return BREAKGLASS.every((address) => { const id = idOf(state, address); return Boolean(id && policy.excludeUsers.includes(id)); });
      },
    },
    {
      id: "plan",
      title: "Write the rollout plan with the rollback",
      lessonSlug: "lesson-5",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const emergency = lines.some((line) => /(emergency|break-?glass)/i.test(line) && /(exclude|excluded|outside|monitor|alert|offline)/i.test(line));
        const service = lines.some((line) => /(svc-backup|service account|backup)/i.test(line) && /(exclud|managed identity|workload|certificate|cannot|can't|automation|prompt)/i.test(line));
        const legacy = lines.some((line) => /(legacy|scanner|smtp|imap)/i.test(line) && /(report-only|report only|block|dependen|check|move)/i.test(line));
        const rollback = lines.some((line) => /(rollback|roll back|turn (it )?off|switch (it )?off|disable)/i.test(line));
        return emergency && service && legacy && rollback;
      },
    },
  ],
};

