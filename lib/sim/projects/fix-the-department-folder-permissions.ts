import { childrenOf, lookup } from "../fs";
import { fileServer } from "../machines/file-server";
import { allows, grants, P } from "../security";
import type { FileSystem, FsNode, MachineState, Right } from "../types";
import type { SimProject } from "./types";

const FINANCE = "D:\\Finance";
const PAYROLL = "D:\\Payroll";
const finance = { writers: ["omar", "priya", "dan"], readers: ["sam"] };
const payroll = { writers: ["omar", "lee"], blocked: ["priya", "dan", "sam", "intern"] };
const systemAccounts = new Set<string>([P.system, P.trustedInstaller, P.administrator]);

function treeOf(fs: FileSystem, path: string): FsNode[] {
  const root = lookup(fs, path).node;
  if (!root) return [];
  const walk = (node: FsNode): FsNode[] => [node, ...(node.type === "directory" ? childrenOf(fs, node).flatMap(walk) : [])];
  return walk(root);
}

function everyNode(state: MachineState, path: string, user: string, right: Right, expected: boolean) {
  const nodes = treeOf(state.fs, path);
  return nodes.length > 0 && nodes.every((node) => allows(state.fs, node, user, right) === expected);
}

function individualEntries(state: MachineState) {
  const people = new Set(state.fs.principals.filter((item) => item.kind === "user" && !systemAccounts.has(item.name)).map((item) => item.name.toLowerCase()));
  return [...treeOf(state.fs, FINANCE), ...treeOf(state.fs, PAYROLL)].some((node) => node.acl.some((ace) => people.has(ace.principal.toLowerCase())));
}

function groupEntry(node: FsNode | null, group: string, needed: Right) {
  return Boolean(node?.acl.some((ace) => ace.access === "Allow" && ace.principal.toLowerCase() === group.toLowerCase() && ace.subfolders && ace.files && ace.thisFolder && grants(ace.rights, needed)));
}

export const fixTheDepartmentFolderPermissions: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "access-control",
  slug: "fix-the-department-folder-permissions",
  machine: fileServer,
  ticket: {
    id: "INC-2013",
    priority: "Normal",
    from: "Omar Haddad, Finance Lead",
    title: "Finance folder permissions are wrong",
    request: "Some of my team get 'access denied' on the Finance folder, and an intern can see the Payroll folder. Please fix it properly.",
    access: { username: "Administrator", password: fileServer.administratorPassword },
    requirements: [
      "Finance-RW group: Modify on D:\\Finance",
      "Finance-RO group: Read on D:\\Finance",
      "Payroll restricted to Payroll-RW only",
      "Remove individual user entries",
      "Prove effective access for two users",
    ],
  },
  tasks: [
    {
      id: "finance-groups",
      title: "Give Finance-RW Modify and Finance-RO Read on D:\\Finance",
      lessonSlug: "lesson-2",
      check: (state) => {
        const node = lookup(state.fs, FINANCE).node;
        const readOnly = node?.acl.some((ace) => ace.access === "Allow" && ace.principal.toLowerCase() === "finance-ro" && grants(ace.rights, "Write")) ?? true;
        return groupEntry(node, "Finance-RW", "Modify") && groupEntry(node, "Finance-RO", "Read") && !readOnly;
      },
    },
    {
      id: "individuals",
      title: "Remove the individual user entries",
      lessonSlug: "lesson-2",
      check: (state) => !individualEntries(state),
    },
    {
      id: "finance-access",
      title: "Make every Finance subfolder follow the same rules",
      lessonSlug: "lesson-3",
      check: (state) =>
        finance.writers.every((user) => everyNode(state, FINANCE, user, "Write", true)) &&
        finance.readers.every((user) => everyNode(state, FINANCE, user, "Read", true) && everyNode(state, FINANCE, user, "Write", false)),
    },
    {
      id: "payroll",
      title: "Restrict Payroll to Payroll-RW",
      lessonSlug: "lesson-3",
      check: (state) => payroll.writers.every((user) => everyNode(state, PAYROLL, user, "Write", true)) && payroll.blocked.every((user) => everyNode(state, PAYROLL, user, "Read", false)),
    },
  ],
};
