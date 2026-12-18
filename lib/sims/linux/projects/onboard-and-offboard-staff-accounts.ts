import { readDb, writeDb, createUser } from "../accounts";
import { CLOCK, lookup } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const JOINERS = ["sam", "nina"] as const;
const LEAVER = "omar";
const BYSTANDER = "lena";
const GROUP = "support";

/** A fake hash, long enough to look like yescrypt output. */
const HASH = "$y$j9T$mP4xQ1vZ7kLw0RtN6aBc3.$Yd8Hs2UoWfE5gJrK9nVxT1iAqCz4MbL7pXeOy0uG3vS";

function seed(state: MachineState) {
  const db = readDb(state);
  db.group.push({ name: GROUP, gid: 2001, members: [LEAVER, BYSTANDER] });
  writeDb(state, db);
  const staff: [string, string][] = [
    [LEAVER, "Omar Haddad"],
    [BYSTANDER, "Lena Fischer"],
  ];
  for (const [name, comment] of staff) {
    createUser(state, { name, comment, shell: "/bin/bash", createHome: true, groups: [GROUP] });
  }
  const after = readDb(state);
  for (const entry of after.shadow) if (entry.name === LEAVER || entry.name === BYSTANDER) entry.hash = HASH;
  writeDb(state, after);
  const now = CLOCK.toISOString();
  state.nodes[`/home/${LEAVER}/handover-notes.txt`] = { type: "file", owner: LEAVER, group: LEAVER, mode: 0o644, mtime: now, content: "Open tickets: none. Printer queue notes are in the wiki.\n" };
}

const isDir = (state: MachineState, path: string) => lookup(state, path)?.node.type === "dir";

function exists(state: MachineState, name: string) {
  const db = readDb(state);
  return db.passwd.find((u) => u.name === name);
}

export const onboardAndOffboardStaffAccounts: LinuxProject = {
  path: "linux-administration",
  module: "users-and-groups",
  slug: "onboard-and-offboard-staff-accounts",
  seed,
  ticket: {
    id: "REQ-3009",
    title: "Onboard and Offboard Staff Accounts",
    priority: "Normal",
    from: "Hana Cho, HR Coordinator",
    request: `Two people start Monday: Sam Lee (login sam) and Nina Alvarez (login nina). Create their accounts in the ${GROUP} group. Omar Haddad (login ${LEAVER}) left on Friday: disable his account, but do not delete it. The helpdesk issues temporary passwords separately.`,
    requirements: [
      "New users belong to the support group",
      "Home directories are created",
      "The leaver's account is locked, not deleted",
      "Set a forced password change at first login",
    ],
  },
  tasks: [
    {
      id: "accounts",
      title: "Create the two accounts with home directories",
      lesson: 3,
      check: (state) =>
        JOINERS.every((name) => {
          const user = exists(state, name);
          return !!user && isDir(state, user.home) && state.nodes[user.home]?.owner === name;
        }),
    },
    {
      id: "group",
      title: "Put both new users in the support group",
      lesson: 4,
      check: (state) => {
        const db = readDb(state);
        const group = db.group.find((g) => g.name === GROUP);
        return !!group && JOINERS.every((name) => group.members.includes(name) || db.passwd.find((u) => u.name === name)?.gid === group.gid);
      },
    },
    {
      id: "expire",
      title: "Force a password change at first login",
      lesson: 3,
      check: (state) => {
        const db = readDb(state);
        return JOINERS.every((name) => db.shadow.find((s) => s.name === name)?.lastchg === "0");
      },
    },
    {
      id: "lock",
      title: "Lock the leaver's account without deleting it",
      lesson: 5,
      check: (state) => {
        const db = readDb(state);
        const leaver = db.passwd.find((u) => u.name === LEAVER);
        const bystander = db.shadow.find((s) => s.name === BYSTANDER);
        return (
          !!leaver &&
          db.shadow.find((s) => s.name === LEAVER)?.hash.startsWith("!") === true &&
          isDir(state, leaver.home) &&
          !!bystander &&
          !bystander.hash.startsWith("!")
        );
      },
    },
  ],
};
