import { createContosoCloud } from "../data";
import { dirOf, emptyDirectory, findUser, objectId } from "../entra";
import { GLOBAL_ADMIN, eligibleRoles, pimOf, settingsFor } from "../entra-pim";
import { methodsOf, rolesOf } from "../entra-ca";
import type { AuthMethod, CloudState, DirUser, Directory } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "pim-change-record.txt";
const MESSAGE_FILE = "marcus-note.txt";

const MESSAGE_TEXT = `From: Marcus Webb, IT Manager
Subject: Auditor finding on admin accounts

The auditors found that five people hold Global Administrator all the
time, and several of them use the same account for email and browsing.
They want admin rights only when needed, a record of why, a second person
approving the most powerful role, and a regular check that nobody keeps
access they no longer need. We have the licences for Privileged Identity
Management and access reviews.

Who holds it today: Marcus Webb, Anita Rao (network lead, mostly resets
passwords), Tom Eze (a contractor whose contract ended in March, account
still enabled), Leah Kim (security) and Sam Ortiz (helpdesk, resets
passwords all day). Marcus and Leah are the two who sometimes need Global
Administrator.

Our one emergency account, bg-admin-01, has only my phone number as its
second factor and has never been tested. Dana Cole (Head of Risk) and
Priya Shah (Finance Director) have no admin roles and could approve.

Marcus
`;

const upn = (nick: string) => `${nick}@contoso.com`;
const BG = ["bg-admin-01@contoso.onmicrosoft.com", "bg-admin-02@contoso.onmicrosoft.com"];
const HUMANS = ["marcus.webb", "anita.rao", "tom.eze", "leah.kim", "sam.ortiz"].map(upn);
const GA_CANDIDATES = [upn("marcus.webb"), upn("leah.kim")];
const PASSWORD_RESETTERS = [upn("anita.rao"), upn("sam.ortiz")];
const HELPDESK = "Helpdesk Administrator";

type Seed = { name: string; address: string; department: string; roles: string[]; methods: AuthMethod[] };
const SEEDS: Seed[] = [
  { name: "Marcus Webb", address: upn("marcus.webb"), department: "IT", roles: [GLOBAL_ADMIN], methods: ["microsoftAuthenticator"] },
  { name: "Anita Rao", address: upn("anita.rao"), department: "Network", roles: [GLOBAL_ADMIN], methods: ["microsoftAuthenticator"] },
  { name: "Tom Eze", address: upn("tom.eze"), department: "Contractor", roles: [GLOBAL_ADMIN], methods: [] },
  { name: "Leah Kim", address: upn("leah.kim"), department: "Security", roles: [GLOBAL_ADMIN], methods: ["fido2"] },
  { name: "Sam Ortiz", address: upn("sam.ortiz"), department: "Helpdesk", roles: [GLOBAL_ADMIN], methods: ["microsoftAuthenticator"] },
  { name: "Dana Cole", address: upn("dana.cole"), department: "Risk", roles: [], methods: ["microsoftAuthenticator"] },
  { name: "Priya Shah", address: upn("priya.shah"), department: "Finance", roles: [], methods: ["microsoftAuthenticator"] },
  { name: "Emergency Admin 01", address: BG[0], department: "IT", roles: [GLOBAL_ADMIN], methods: ["phone"] },
];

/** Contoso's tenant before the change: five permanent Global Administrators, one untested emergency account, draft rules that are too loose. */
export function createPimCloud(): CloudState {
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
    pim: { eligible: {}, settings: { [GLOBAL_ADMIN]: { maxHours: 24, justification: false, ticket: false, mfa: true, approval: false, approvers: [] } }, activations: [], reviews: [] },
  };
  for (const seed of SEEDS) {
    const nick = seed.address.split("@")[0];
    const user: DirUser = { id: objectId(dir.seq), displayName: seed.name, upn: seed.address, mailNickname: nick, mail: seed.address, userType: "Member", department: seed.department, usageLocation: "GB", accountEnabled: true, forceChange: false, created: "2025-03-04T09:00:00Z" };
    dir = { ...dir, seq: dir.seq + 1, users: [...dir.users, user], roles: { ...dir.roles, [user.id]: seed.roles }, methods: { ...dir.methods, [user.id]: seed.methods } };
  }
  return { ...createContosoCloud(), directory: dir, files: { [MESSAGE_FILE]: MESSAGE_TEXT } };
}

const user = (state: CloudState, address: string) => findUser(dirOf(state), address);
const holds = (state: CloudState, address: string, role: string) => {
  const found = user(state, address);
  return Boolean(found && rolesOf(dirOf(state), found).includes(role));
};
const eligibleFor = (state: CloudState, address: string, role: string) => {
  const found = user(state, address);
  return Boolean(found && eligibleRoles(dirOf(state), found).includes(role));
};
/** Everyone who holds or may activate Global Administrator: they cannot approve or review their own use. */
function gaPeople(state: CloudState) {
  const dir = dirOf(state);
  return dir.users.filter((item) => rolesOf(dir, item).includes(GLOBAL_ADMIN) || eligibleRoles(dir, item).includes(GLOBAL_ADMIN)).map((item) => item.id);
}

export const replaceStandingAdminRights: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "privileged-access-and-just-in-time-access",
  slug: "replace-standing-admin-rights",
  notesFile: NOTES_FILE,
  notesHint: "The change record: the old and new activation rules for Global Administrator and who approved them, how each person now holds their role, how the emergency accounts are protected, monitored and tested, and the access review you set up.",
  create: createPimCloud,
  ticket: {
    id: "CHG-3015",
    priority: "Normal",
    from: "Marcus Webb, IT Manager",
    title: "Replace Standing Admin Rights",
    request:
      "Our auditors dislike permanent admin accounts. Marcus's note is in marcus-note.txt. Make sure we can still get in if sign-in fails, then move the five administrators to just-in-time access, set the activation rules for Global Administrator, test them, clean up old access with a recurring review, and write the change record.",
    requirements: [
      "Create the second emergency access account, bg-admin-02, and give both emergency accounts a permanent Global Administrator role and a security key, with no one's phone as their only factor",
      "Make Marcus and Leah eligible for Global Administrator, and Anita and Sam eligible for Helpdesk Administrator",
      "Remove every permanent assignment from the five administrators (Global Administrator for all; nobody should hold Helpdesk permanently either)",
      "Remove the contractor's access and block his sign-in",
      "Global Administrator: a short activation time (no more than 4 hours), justification, ticket and MFA required, and approval by two people who do not hold the role themselves; Helpdesk Administrator does not need approval",
      "Test the rules: activate Global Administrator as Marcus and have an approver accept it",
      "Create a quarterly access review of Global Administrator by someone who does not hold it, with results applied automatically and no response meaning removal",
      "Write the change record",
    ],
  },
  tasks: [
    {
      id: "second",
      title: "Create the second emergency account and give it permanent Global Administrator",
      lessonSlug: "lesson-5",
      check: (state) => {
        const found = user(state, BG[1]);
        return Boolean(found && found.userType === "Member" && found.accountEnabled && holds(state, BG[1], GLOBAL_ADMIN));
      },
    },
    {
      id: "protect",
      title: "Give both emergency accounts a security key and stop relying on a personal phone",
      lessonSlug: "lesson-5",
      check: (state) =>
        BG.every((address) => {
          const found = user(state, address);
          if (!found) return false;
          const methods = methodsOf(dirOf(state), found);
          return methods.includes("fido2") && !methods.includes("phone") && rolesOf(dirOf(state), found).includes(GLOBAL_ADMIN);
        }),
    },
    {
      id: "eligible",
      title: "Make Marcus and Leah eligible for Global Administrator, Anita and Sam eligible for Helpdesk Administrator",
      lessonSlug: "lesson-2",
      check: (state) => GA_CANDIDATES.every((address) => eligibleFor(state, address, GLOBAL_ADMIN)) && PASSWORD_RESETTERS.every((address) => eligibleFor(state, address, HELPDESK)),
    },
    {
      id: "standing",
      title: "Remove the permanent assignments so nobody holds the roles all day",
      lessonSlug: "lesson-2",
      check: (state) => {
        const dir = dirOf(state);
        const noStanding = HUMANS.every((address) => {
          const found = user(state, address);
          return Boolean(found && rolesOf(dir, found).length === 0);
        });
        const emergencyKept = BG.every((address) => holds(state, address, GLOBAL_ADMIN));
        return noStanding && emergencyKept;
      },
    },
    {
      id: "contractor",
      title: "Remove Tom Eze's access and block his sign-in",
      lessonSlug: "lesson-1",
      check: (state) => {
        const found = user(state, upn("tom.eze"));
        if (!found) return true;
        return !found.accountEnabled && rolesOf(dirOf(state), found).length === 0 && eligibleRoles(dirOf(state), found).length === 0;
      },
    },
    {
      id: "rules",
      title: "Set the Global Administrator rules: short, justified, ticketed, MFA and approved by two other people",
      lessonSlug: "lesson-3",
      check: (state) => {
        const dir = dirOf(state);
        const rules = settingsFor(dir, GLOBAL_ADMIN);
        const holders = gaPeople(state);
        const helpdesk = settingsFor(dir, HELPDESK);
        return rules.maxHours <= 4 && rules.justification && rules.ticket && rules.mfa && rules.approval && rules.approvers.length >= 2 && rules.approvers.every((id) => !holders.includes(id)) && !helpdesk.approval;
      },
    },
    {
      id: "test",
      title: "Test the rules: activate Global Administrator as Marcus and have an approver accept it",
      lessonSlug: "lesson-3",
      check: (state) =>
        pimOf(dirOf(state)).activations.some((item) => {
          const who = dirOf(state).users.find((candidate) => candidate.id === item.userId);
          return item.role === GLOBAL_ADMIN && who?.upn === upn("marcus.webb") && item.status === "active" && Boolean(item.justification) && Boolean(item.ticket) && Boolean(item.approvedBy) && item.approvedBy !== item.userId && item.hours <= 4;
        }),
    },
    {
      id: "review",
      title: "Create a quarterly review of Global Administrator by someone who does not hold it",
      lessonSlug: "lesson-4",
      check: (state) => {
        const holders = gaPeople(state);
        return pimOf(dirOf(state)).reviews.some((item) => item.role === GLOBAL_ADMIN && item.recurrence === "quarterly" && item.autoApply && item.noResponse === "remove" && item.reviewers.length > 0 && item.reviewers.every((id) => !holders.includes(id)));
      },
    },
    {
      id: "record",
      title: "Write the change record",
      lessonSlug: "lesson-3",
      check: (state) => {
        const lines = (state.files[NOTES_FILE] ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
        const rules = lines.some((line) => /(approv|approver)/i.test(line) && /(hour|duration|justif|ticket|before|after|old|new)/i.test(line));
        const emergency = lines.some((line) => /(emergency|break-?glass|bg-admin)/i.test(line) && /(monitor|alert|test|sealed|safe|security key|fido)/i.test(line));
        const review = lines.some((line) => /(access review|review)/i.test(line) && /(quarter|every 3|auto|reviewer)/i.test(line));
        const eligible = lines.some((line) => /(eligible|activate|just-in-time|jit)/i.test(line));
        return rules && emergency && review && eligible;
      },
    },
  ],
};
