import { readDb, writeDb, createUser } from "../accounts";
import { CLOCK, permits } from "../fs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const ROOT = "/srv/finance";
const SALES = "/srv/sales";
const GROUP = "finance";
const MEMBERS = ["ravi", "mei"] as const;
const OUTSIDER = "guest";

const FINANCE_FILES: Record<string, string> = {
  "budget-2026.xlsx": "Finance budget 2026 (workbook placeholder).\n",
  "payroll-summary.csv": "department,headcount,monthly_cost\nSupport,6,41000\nSales,9,63000\n",
  "reports/q4-forecast.xlsx": "Q4 forecast (workbook placeholder).\n",
  "reports/audit-notes.txt": "Audit notes: review the vendor payments in January.\n",
};

function seed(state: MachineState) {
  const db = readDb(state);
  db.group.push({ name: GROUP, gid: 2002, members: [...MEMBERS] });
  writeDb(state, db);
  const people: [string, string][] = [
    ["ravi", "Ravi Patel"],
    ["mei", "Mei Tan"],
    [OUTSIDER, "Guest Account"],
  ];
  for (const [name, comment] of people) {
    createUser(state, { name, comment, shell: "/bin/bash", createHome: true, groups: name === OUTSIDER ? [] : [GROUP] });
  }
  const now = CLOCK.toISOString();
  const admin = state.user;
  state.nodes[ROOT] = { type: "dir", owner: admin, group: admin, mode: 0o755, mtime: now };
  state.nodes[`${ROOT}/reports`] = { type: "dir", owner: admin, group: admin, mode: 0o755, mtime: now };
  for (const [name, content] of Object.entries(FINANCE_FILES)) {
    state.nodes[`${ROOT}/${name}`] = { type: "file", owner: admin, group: admin, mode: 0o644, mtime: now, content };
  }
  // Another team's folder: it must be left alone.
  state.nodes[SALES] = { type: "dir", owner: admin, group: admin, mode: 0o755, mtime: now };
  state.nodes[`${SALES}/pipeline-notes.txt`] = { type: "file", owner: admin, group: admin, mode: 0o644, mtime: now, content: "Pipeline notes for the sales team.\n" };
}

const SEEDED = new Set([ROOT, `${ROOT}/reports`, ...Object.keys(FINANCE_FILES).map((name) => `${ROOT}/${name}`)]);

/** Every entry in the finance folder, the folder itself included. */
function financeNodes(state: MachineState): [string, FsNode][] {
  return Object.entries(state.nodes).filter(([path]) => path === ROOT || path.startsWith(`${ROOT}/`));
}

const asUser = (state: MachineState, user: string): MachineState => ({ ...state, user });

/** An administrator account: root, or a member of the sudo group. */
function isAdmin(state: MachineState, name: string) {
  if (name === "root") return true;
  const db = readDb(state);
  return db.group.some((g) => g.name === "sudo" && g.members.includes(name));
}

/** The commands the learner ran as another user on the finance folder, with their exit status. */
function testedAs(state: MachineState, users: readonly string[]) {
  return state.log.filter((entry) => {
    const words = entry.line.split(" ");
    const at = words.findIndex((w) => w === "-u" || w === "--user");
    const user = at !== -1 ? words[at + 1] : words.find((w) => w.startsWith("--user="))?.slice("--user=".length);
    return words[0] === "sudo" && !!user && users.includes(user) && entry.line.includes("finance");
  });
}

function inspected(state: MachineState) {
  let inFolder = false;
  for (const entry of state.log) {
    const words = entry.line.split(" ");
    const [cmd, ...rest] = words;
    if (cmd === "cd") inFolder = entry.code === 0 && rest.join(" ").includes("finance");
    const looksAtFinance = rest.join(" ").includes("finance") || (inFolder && rest.every((w) => w.startsWith("-")));
    if (entry.code !== 0 || !looksAtFinance) continue;
    if (cmd === "stat" || cmd === "namei") return true;
    if (cmd === "ls" && rest.some((w) => /^-[A-Za-z]*[ln][A-Za-z]*$/.test(w))) return true;
  }
  return false;
}

export const secureASharedTeamDirectory: LinuxProject = {
  path: "linux-administration",
  module: "file-permissions-and-ownership",
  slug: "secure-a-shared-team-directory",
  seed,
  ticket: {
    id: "INC-3010",
    title: "Secure a Shared Team Directory",
    priority: "High",
    from: "Rob Singh, Finance Manager",
    request: `Everyone on the server can read the finance folder, ${ROOT}. Only the ${GROUP} group (Ravi and Mei) should have access. Keep the folder owned by an administrator account, make sure new files stay in the ${GROUP} group, and prove it works with real users: a ${GROUP} member and ${OUTSIDER}, who is not in the group. Leave ${SALES} alone, and do not leave test files behind.`,
    requirements: [
      "Remove access for other users",
      "Give the finance group read and write",
      "The owner must remain an administrator account",
      "New files created in the folder belong to the finance group",
      "Verify access as a finance member and as a non-finance user",
    ],
  },
  tasks: [
    {
      id: "inspect",
      title: "Inspect the current permissions",
      lesson: 1,
      check: inspected,
    },
    {
      id: "group",
      title: "Give the finance folder and everything in it to the finance group, with an administrator as owner",
      lesson: 3,
      check: (state) => {
        const nodes = financeNodes(state);
        return nodes.length > 0 && nodes.every(([, node]) => node.group === GROUP && isAdmin(state, node.owner));
      },
    },
    {
      id: "mode",
      title: "Remove access for other users and give the group read and write, without touching the sales folder",
      lesson: 2,
      check: (state) => {
        const nodes = financeNodes(state);
        const sales = state.nodes[SALES];
        const note = state.nodes[`${SALES}/pipeline-notes.txt`];
        return (
          nodes.length > 0 &&
          nodes.every(([, node]) => {
            const dir = node.type === "dir";
            const groupOk = dir ? (node.mode & 0o070) === 0o070 : (node.mode & 0o060) === 0o060 && (node.mode & 0o111) === 0;
            return (node.mode & 0o007) === 0 && groupOk && (node.mode & 0o600) === 0o600;
          }) &&
          sales?.type === "dir" && sales.mode === 0o755 && sales.group !== GROUP &&
          note?.type === "file" && note.mode === 0o644 && note.group !== GROUP
        );
      },
    },
    {
      id: "setgid",
      title: "Make new files in the folder inherit the finance group",
      lesson: 4,
      check: (state) => {
        const dir = state.nodes[ROOT];
        return dir?.type === "dir" && (dir.mode & 0o2000) !== 0 && dir.group === GROUP;
      },
    },
    {
      id: "outsider",
      title: `Test as a user outside the group: ${OUTSIDER} must be refused`,
      lesson: 5,
      check: (state) => {
        const dir = state.nodes[ROOT];
        const refused = testedAs(state, [OUTSIDER]).some((entry) => entry.code !== 0);
        return !!dir && refused && !permits(asUser(state, OUTSIDER), dir, 4) && !permits(asUser(state, OUTSIDER), dir, 1);
      },
    },
    {
      id: "member",
      title: "Test as a finance member, then remove your test files",
      lesson: 5,
      check: (state) => {
        const dir = state.nodes[ROOT];
        const worked = testedAs(state, MEMBERS).some((entry) => entry.code === 0);
        const untouched = financeNodes(state).every(([path]) => SEEDED.has(path)) && [...SEEDED].every((path) => !!state.nodes[path]);
        return !!dir && worked && untouched && MEMBERS.every((name) => permits(asUser(state, name), dir, 2) && permits(asUser(state, name), dir, 1));
      },
    },
  ],
};
