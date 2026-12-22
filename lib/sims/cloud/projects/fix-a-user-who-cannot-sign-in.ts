import { createContosoCloud } from "../data";
import { OUS, createHybridState } from "../hybrid";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTE_FILE = "resolution-note.txt";
const MESSAGE = `From: Grace Liu, HR Coordinator
Subject: Chris cannot open the Finance apps

Hi,
Chris Okoye moved from Sales to Finance yesterday. He can sign in to the
portal with his usual password, but the Finance apps say he does not have
access, and his profile in the cloud still shows Sales. HR changed his job
in the staff system. Please do not make him a new account, he has a year
of mailbox and files.

Thanks, Grace
`;
const FINANCE_OU = OUS[1];

/** Contoso with an on-premises directory where Chris Okoye still sits in Sales. */
export function createHybridCloud(): CloudState {
  return { ...createContosoCloud(), hybrid: createHybridState(), files: { "grace-note.txt": MESSAGE, [NOTE_FILE]: "" } };
}

function chris(state: CloudState) {
  return state.hybrid?.adUsers.find((user) => user.sam === "chris");
}
function chrisCloud(state: CloudState) {
  return state.hybrid?.cloud.find((copy) => copy.upn === "chris@contoso.com");
}
function ran(state: CloudState, pattern: RegExp) {
  return state.history.some((entry) => entry.shell === "powershell" && entry.ok && pattern.test(entry.input.replace(/\s+/g, " ").trim()));
}
function fixed(state: CloudState) {
  const user = chris(state);
  return Boolean(user && user.department === "Finance" && user.dn.toLowerCase().endsWith(`,${FINANCE_OU.toLowerCase()}`) && user.groups.includes("Finance-Apps") && !user.groups.includes("Sales-Apps"));
}

export const fixAUserWhoCannotSignIn: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "hybrid-identity-and-directory-sync",
  slug: "fix-a-user-who-cannot-sign-in",
  notesFile: NOTE_FILE,
  notesHint: "Write the resolution note for Grace here: the cause, what you changed, when it took effect and what Chris should do. Save it when you are done.",
  create: createHybridCloud,
  ticket: {
    id: "INC-3016",
    priority: "Normal",
    from: "Grace Liu, HR Coordinator",
    title: "Fix a User Who Cannot Sign In to the Cloud",
    request:
      "Chris moved to Finance yesterday but still cannot reach the Finance apps in the cloud. Grace's note is in grace-note.txt. Work from the source outwards in the PowerShell terminal: check Active Directory, check the sync server, fix the cause without making Chris a new account, force a delta sync, check the cloud, and write the resolution note.",
    requirements: [
      "Check Chris's on-premises account and groups before you change anything",
      "Check the sync server's scheduler",
      "Fix the cause at its source, in Active Directory: department, OU and group",
      "Start a delta sync instead of waiting, and do not run a full sync",
      "Never let a sync delete Chris's cloud account",
      "Confirm in the cloud that his department and groups are updated, then write the resolution note",
    ],
  },
  tasks: [
    {
      id: "onprem",
      title: "Check Chris's Active Directory account (department and groups) before changing anything",
      lessonSlug: "lesson-5",
      check: (state) => {
        const lookedAtUser = state.history.some((entry) => entry.ok && /^Get-ADUser\b.*\bchris\b/i.test(entry.input.trim()) && /Sales/.test(entry.output));
        return lookedAtUser && ran(state, /^Get-ADPrincipalGroupMembership\b.*\bchris\b/i);
      },
    },
    {
      id: "scheduler",
      title: "Check the sync server's scheduler: is it enabled, and when does it run next?",
      lessonSlug: "lesson-2",
      check: (state) => ran(state, /^Get-ADSyncScheduler\b/i),
    },
    {
      id: "fix",
      title: "Fix it in Active Directory: department Finance, moved to the Finance OU, in Finance-Apps, out of Sales-Apps",
      lessonSlug: "lesson-5",
      check: fixed,
    },
    {
      id: "delta",
      title: "Run a delta sync, not a full sync, so the fix reaches the cloud",
      lessonSlug: "lesson-2",
      check: (state) => {
        const hybrid = state.hybrid;
        if (!hybrid || !fixed(state)) return false;
        const copy = chrisCloud(state);
        return Boolean(copy && !copy.deleted && copy.department === "Finance" && hybrid.runs.some((run) => run.policy === "Delta" && run.exported) && !hybrid.runs.some((run) => run.policy === "Initial"));
      },
    },
    {
      id: "account",
      title: "Chris's own cloud account has the fix, with the same anchor: no delete, no new account",
      lessonSlug: "lesson-5",
      check: (state) => {
        const copy = chrisCloud(state);
        return Boolean(state.hybrid && copy && !copy.deleted && copy.department === "Finance" && !state.hybrid.everDeleted && copy.immutableId === "k9QpX2mR7ehDfA1ZtC0o3w==");
      },
    },
    {
      id: "confirm",
      title: "Confirm in the cloud: Chris's department is Finance and he is in Finance-Apps",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.hybrid?.confirmed.department && state.hybrid.confirmed.groups && chrisCloud(state)?.groups.includes("Finance-Apps")),
    },
    {
      id: "note",
      title: "Write the resolution note: the cause, the fix, the delta sync, and what Chris should do",
      lessonSlug: "lesson-5",
      check: (state) => {
        const text = state.files[NOTE_FILE] ?? "";
        return /active directory|on-prem/i.test(text) && /delta/i.test(text) && /finance/i.test(text) && /sign (out|back)|wait|minutes/i.test(text) && !/recreat|new account created|deleted (his|the) account/i.test(text);
      },
    },
  ],
};
