import { accountsOf, ADMIN_RID, findUser, isMember, LAPS_KEY } from "../accounts";
import { frontDeskPc } from "../machines/front-desk-pc";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const staff = ["jlopez", "mwhite", "tnguyen"];
const MIN_LENGTH = 12;

function lapsValue(state: MachineState) {
  const key = Object.keys(state.registry).find((item) => item.toLowerCase() === LAPS_KEY.toLowerCase());
  return key ? state.registry[key].BackupDirectory : undefined;
}

export const setUpAccountsOnASharedWorkstation: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "local-users-and-groups",
  slug: "set-up-accounts-on-a-shared-workstation",
  machine: frontDeskPc,
  ticket: {
    id: "REQ-2012",
    priority: "Normal",
    from: "Grace Kim, Office Manager",
    title: "Accounts for the front-desk PC",
    request: "Three receptionists share the front-desk PC. Each needs their own login, only I should be an admin, and the built-in admin password needs to be managed properly.",
    access: { username: "Administrator", password: frontDeskPc.administratorPassword },
    requirements: [
      "Standard accounts: jlopez, mwhite, tnguyen",
      "Grace (gkim) in Administrators",
      "Built-in Administrator renamed and disabled",
      `Password policy: minimum ${MIN_LENGTH} characters`,
      "Local admin password managed by LAPS (policy BackupDirectory set to 1 or 2)",
    ],
  },
  tasks: [
    {
      id: "builtin",
      title: "Rename and disable the built-in Administrator",
      lessonSlug: "lesson-1",
      check: (state) => {
        const builtin = accountsOf(state).users.find((user) => user.rid === ADMIN_RID);
        return Boolean(builtin && builtin.name.toLowerCase() !== "administrator" && !builtin.enabled);
      },
    },
    {
      id: "admin-group",
      title: "Make gkim the only other administrator",
      lessonSlug: "lesson-2",
      check: (state) => {
        const accounts = accountsOf(state);
        const admins = accounts.groups.find((group) => group.name === "Administrators")?.members ?? [];
        const builtin = accounts.users.find((user) => user.rid === ADMIN_RID);
        const others = admins.filter((member) => member.toLowerCase() !== builtin?.name.toLowerCase());
        return others.length === 1 && others[0].toLowerCase() === "gkim";
      },
    },
    {
      id: "users",
      title: "Create the receptionist accounts",
      lessonSlug: "lesson-3",
      check: (state) => {
        const accounts = accountsOf(state);
        return staff.every((name) => {
          const user = findUser(accounts, name);
          return Boolean(user && user.enabled && !isMember(accounts, "Administrators", user.name));
        });
      },
    },
    {
      id: "policy",
      title: `Require passwords of at least ${MIN_LENGTH} characters`,
      lessonSlug: "lesson-4",
      check: (state) => accountsOf(state).minPasswordLength >= MIN_LENGTH,
    },
    {
      id: "laps",
      title: "Configure LAPS",
      lessonSlug: "lesson-5",
      check: (state) => lapsValue(state) === 1 || lapsValue(state) === 2,
    },
  ],
};
