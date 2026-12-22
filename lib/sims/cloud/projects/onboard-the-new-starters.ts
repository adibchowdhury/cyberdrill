import { createContosoCloud } from "../data";
import { SKU_E3, dirOf, emptyDirectory, findGroup, findUser, licenseReport, objectId } from "../entra";
import type { CloudState, DirGroup, DirUser, Directory } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "onboarding-record.txt";
const MESSAGE_FILE = "grace-message.txt";

const MESSAGE_TEXT = `From: Grace Liu, HR Coordinator
Subject: Monday starters

Five people join Finance on Monday: Ana Silva, Ben Okoye, Chen Wei,
Dara Cole and Eli Park. Everyone is based in the UK.

Sam Reyes (sam.reyes@fabrikam.example) is a contractor from Fabrikam for
one month. Sam only needs the Finance reporting app, nothing else.

Our sign-in domain is contoso.com. Please make sure they can all sign in
and open Microsoft 365 on day one.

I think we are short of Microsoft 365 licenses. Three people left last
quarter and their accounts are blocked but I do not know if they still
count.

Thanks, Grace
`;

const STARTERS = ["Ana Silva", "Ben Okoye", "Chen Wei", "Dara Cole", "Eli Park"];
const STAFF = ["Grace Liu", "Alex Morgan", "Priya Shah", "Jordan Lee", "Sam Okafor", "Leo Brandt", "Mina Haddad", "Tomas Novak", "Ines Duarte", "Kofi Mensah", "Hana Sato", "Luca Rossi", "Rhea Kapoor", "Noah Fischer", "Zoe Bennett"];
const LEAVERS = ["Mia Torres", "Owen Clarke", "Yusuf Demir"];
const SAM_EMAIL = "sam.reyes@fabrikam.example";

const upnOf = (name: string) => `${name.toLowerCase().replace(/\s+/g, ".")}@contoso.com`;

function seedUser(dir: Directory, name: string, enabled: boolean): [Directory, DirUser] {
  const upn = upnOf(name);
  const user: DirUser = { id: objectId(dir.seq), displayName: name, upn, mailNickname: upn.split("@")[0], mail: upn, userType: "Member", department: "Operations", usageLocation: "GB", accountEnabled: enabled, forceChange: false, created: "2026-01-12T09:00:00Z" };
  return [{ ...dir, seq: dir.seq + 1, users: [...dir.users, user] }, user];
}

/** Contoso's tenant: 15 working staff, 3 blocked leavers, 20 Microsoft 365 seats and the Finance groups. */
export function createStartersCloud(): CloudState {
  let dir: Directory = {
    ...emptyDirectory(),
    domains: [
      { name: "contoso.onmicrosoft.com", verified: true, isDefault: false },
      { name: "contoso.com", verified: true, isDefault: true },
      { name: "contoso-finance.com", verified: false, isDefault: false },
    ],
    skus: [{ name: SKU_E3, seats: 20 }],
  };
  const staff: DirUser[] = [];
  for (const [index, name] of [...STAFF, ...LEAVERS].entries()) {
    const [next, user] = seedUser(dir, name, index < STAFF.length);
    dir = next;
    staff.push(user);
  }
  const group = (displayName: string, mailNickname: string, extra: Partial<DirGroup>): DirGroup => {
    const created: DirGroup = { id: objectId(dir.seq), displayName, mailNickname, kind: "Security", membership: "Assigned", owners: [], members: [], licenses: [], ...extra };
    dir = { ...dir, seq: dir.seq + 1 };
    return created;
  };
  const grace = staff[0];
  dir = {
    ...dir,
    groups: [
      group("SG-M365-Staff", "sg-m365-staff", { owners: [grace.id], members: staff.map((user) => user.id), licenses: [SKU_E3] }),
      group("SG-Finance-Users", "sg-finance-users", {}),
      group("SG-Finance-Reporting", "sg-finance-reporting", { owners: [grace.id] }),
    ],
  };
  return { ...createContosoCloud(), directory: dir, files: { [MESSAGE_FILE]: MESSAGE_TEXT } };
}

function starter(state: CloudState, name: string) {
  return findUser(dirOf(state), upnOf(name));
}

function activeStaffLicensed(state: CloudState) {
  const report = licenseReport(dirOf(state));
  return STAFF.every((name) => {
    const user = starter(state, name);
    return Boolean(user && user.accountEnabled && report.licensed[user.id]?.includes(SKU_E3));
  });
}

function leaversFreed(state: CloudState) {
  const report = licenseReport(dirOf(state));
  return LEAVERS.every((name) => {
    const user = starter(state, name);
    return !user || !report.licensed[user.id]?.length;
  });
}

export const onboardTheNewStarters: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "microsoft-entra-id-tenants-users-and-groups",
  slug: "onboard-the-new-starters",
  notesFile: NOTES_FILE,
  notesHint: "A short record of the access granted: each new account and its group, the contractor's guest access and the date it ends, and how you found the Microsoft 365 licenses.",
  create: createStartersCloud,
  ticket: {
    id: "REQ-3010",
    priority: "Normal",
    from: "Grace Liu, HR Coordinator",
    title: "Onboard the New Starters",
    request:
      "Five people start in Finance on Monday and a contractor joins for a month. Grace's message is in grace-message.txt. Create their accounts in the Contoso tenant, give them the Finance access and Microsoft 365, bring the contractor in as a guest with only what the job needs, and record what you granted.",
    requirements: [
      "Check which tenant you are working in before you create anything",
      "Create the five starters with the verified contoso.com domain, department Finance, usage location United Kingdom and a forced password change",
      "Add exactly those five to SG-Finance-Users and give the group an owner",
      "Invite the contractor as a guest and add the guest to SG-Finance-Reporting only",
      "Make sure every starter really gets a Microsoft 365 license, without taking seats from people who still work here",
      "Record the access you granted, including when the contractor's access ends",
    ],
  },
  tasks: [
    {
      id: "tenant",
      title: "Confirm the tenant you are signed in to",
      lessonSlug: "lesson-1",
      check: (state) => state.history.some((entry) => entry.ok && /^az\s+account\s+show\b/i.test(entry.input.trim())),
    },
    {
      id: "users",
      title: "Create the five starters as members of contoso.com, in Finance, with a usage location",
      lessonSlug: "lesson-2",
      check: (state) =>
        STARTERS.every((name) => {
          const user = starter(state, name);
          return Boolean(user && user.userType === "Member" && user.displayName === name && user.department === "Finance" && user.usageLocation === "GB" && user.forceChange && user.accountEnabled);
        }),
    },
    {
      id: "group",
      title: "Put exactly the five starters in SG-Finance-Users and give it an owner",
      lessonSlug: "lesson-3",
      check: (state) => {
        const dir = dirOf(state);
        const group = findGroup(dir, "SG-Finance-Users");
        if (!group) return false;
        const members = new Set(group.members);
        const ids = STARTERS.map((name) => starter(state, name)?.id);
        const everyone = ids.every((id) => id && members.has(id)) && group.members.length === STARTERS.length;
        const owner = group.owners.some((id) => dir.users.find((user) => user.id === id)?.userType === "Member");
        return everyone && owner;
      },
    },
    {
      id: "guest",
      title: "Invite Sam Reyes as a guest with access to the reporting app only",
      lessonSlug: "lesson-4",
      check: (state) => {
        const dir = dirOf(state);
        const sam = dir.users.find((user) => user.userType === "Guest" && user.mail.toLowerCase() === SAM_EMAIL);
        if (!sam) return false;
        const inGroups = dir.groups.filter((group) => group.members.includes(sam.id)).map((group) => group.displayName);
        return inGroups.length === 1 && inGroups[0] === "SG-Finance-Reporting" && !dir.groups.some((group) => group.members.includes(sam.id) && group.licenses.length > 0);
      },
    },
    {
      id: "seats",
      title: "Free the seats held by people who have left, and keep everyone still working licensed",
      lessonSlug: "lesson-5",
      check: (state) => leaversFreed(state) && activeStaffLicensed(state),
    },
    {
      id: "licenses",
      title: "Make sure all five starters have a Microsoft 365 license with no license errors",
      lessonSlug: "lesson-5",
      check: (state) => {
        const dir = dirOf(state);
        const report = licenseReport(dir);
        return STARTERS.every((name) => {
          const user = starter(state, name);
          return Boolean(user && report.licensed[user.id]?.includes(SKU_E3) && !report.errors[user.id]?.length);
        });
      },
    },
    {
      id: "record",
      title: "Write the record of the access you granted",
      lessonSlug: "lesson-4",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const group = /SG-Finance-Users/i.test(text) && /SG-Finance-Reporting/i.test(text);
        const guest = lines.some((line) => /(sam|guest|contractor|fabrikam)/i.test(line) && /(end|expir|review|until|30 days|one month|\d{1,2} (jan|feb)|\d{4}-\d{2}-\d{2})/i.test(line));
        const license = lines.some((line) => /licen[cs]e/i.test(line) && /(seat|leaver|left|free|group)/i.test(line));
        return group && guest && license;
      },
    },
  ],
};
