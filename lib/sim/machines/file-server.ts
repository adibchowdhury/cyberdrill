import { defaultAccounts } from "../accounts";
import { byteLength } from "../format";
import { aclTemplate, inheritAces, P } from "../security";
import type { Ace, FsNode, MachineState, NodeType, Right } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const FILE_SERVER_HOSTNAME = "FS01";
export const FILE_SERVER_MACHINE_ID = "file-server";

const CREATED = "2026-03-15T14:22:00.000Z";
const GIB = 1024 ** 3;

function ace(principal: string, rights: Right[], flags: { inherited?: boolean; thisFolder?: boolean; subfolders?: boolean; files?: boolean } = {}): Ace {
  return { principal, access: "Allow", rights, thisFolder: flags.thisFolder ?? true, subfolders: flags.subfolders ?? true, files: flags.files ?? true, inheritOnly: false, inherited: flags.inherited ?? false };
}

export function createFileServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = FILE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = FILE_SERVER_HOSTNAME;
  const person = (name: string, rid: number, fullName: string, description: string) => ({ name, rid, fullName, description, enabled: true, passwordLength: 14 });
  state.accounts = defaultAccounts([
    person("omar", 1001, "Omar Haddad", "Finance Lead"),
    person("priya", 1002, "Priya Raman", "Finance Analyst"),
    person("dan", 1003, "Dan Okafor", "Finance Analyst"),
    person("sam", 1004, "Sam Ellis", "Auditor"),
    person("lee", 1005, "Lee Park", "Payroll Clerk"),
    person("intern", 1006, "Ivy Brooks", "Summer intern"),
  ]);
  state.accounts.groups.push(
    { name: "Finance-RW", description: "Can change files in the Finance share", members: ["omar", "priya", "dan"] },
    { name: "Finance-RO", description: "Can read the Finance share", members: ["sam"] },
    { name: "Payroll-RW", description: "Can change files in Payroll", members: ["omar", "lee"] },
  );
  const fs = state.fs;
  fs.principals.push(
    ...state.accounts.users.filter((user) => user.rid >= 1000).map((user) => ({ name: user.name, kind: "user" as const, members: [] })),
    ...state.accounts.groups.filter((group) => group.name.includes("-")).map((group) => ({ name: group.name, kind: "group" as const, members: [...group.members] })),
  );
  const users = fs.principals.find((item) => item.name === P.users);
  if (users) users.members = state.accounts.users.filter((user) => user.rid >= 1000).map((user) => user.name);

  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 0, rootId: root.id });

  const finance = child(state, root, "D:\\Finance", "directory", { explicit: [ace("priya", ["Modify"]), ace("dan", ["Read"]), ace("omar", ["FullControl"])] });
  const budgets = child(state, finance, "D:\\Finance\\Budgets", "directory", {
    inherit: false,
    explicit: [ace(P.system, ["FullControl"]), ace(P.administrators, ["FullControl"]), ace("omar", ["FullControl"])],
  });
  const reports = child(state, finance, "D:\\Finance\\Reports", "directory");
  child(state, budgets, "D:\\Finance\\Budgets\\FY2026-budget.xlsx", "file", { content: "FY2026 budget draft" });
  child(state, reports, "D:\\Finance\\Reports\\Q3-summary.docx", "file", { content: "Q3 summary" });
  child(state, finance, "D:\\Finance\\Invoice-log.xlsx", "file", { content: "Invoice log" });

  const payroll = child(state, root, "D:\\Payroll", "directory", { explicit: [ace("omar", ["Modify"]), ace("priya", ["Read"])] });
  child(state, payroll, "D:\\Payroll\\December-payroll.xlsx", "file", { content: "December payroll run" });
  return state;
}

export type NodeExtra = { content?: string; explicit?: Ace[]; inherit?: boolean; modified?: string; attributes?: Partial<FsNode["attributes"]>; target?: string };

export function child(state: MachineState, parent: FsNode, path: string, type: NodeType, extra: NodeExtra = {}) {
  const inherit = extra.inherit ?? true;
  const acl = [...(extra.explicit ?? []), ...(inherit ? inheritAces(parent, type, P.administrators).filter((item) => item.inherited) : [])];
  return createNode(state, parent, path, type, { content: extra.content, acl, inherit, modified: extra.modified, attributes: extra.attributes, target: extra.target });
}

export function createNode(state: MachineState, parent: FsNode | null, path: string, type: NodeType, extra: { content?: string; acl: Ace[]; inherit?: boolean; modified?: string; attributes?: Partial<FsNode["attributes"]>; target?: string }): FsNode {
  const fs = state.fs;
  const id = `n${fs.nextId}`;
  fs.nextId += 1;
  const name = parent ? path.slice(path.lastIndexOf("\\") + 1) : "";
  const size = extra.content ? byteLength(extra.content) : 0;
  const node: FsNode = {
    id,
    name,
    type,
    parentId: parent?.id ?? null,
    size,
    content: type === "file" ? (extra.content ?? "") : null,
    created: CREATED,
    modified: extra.modified ?? CREATED,
    accessed: extra.modified ?? CREATED,
    attributes: { readOnly: false, hidden: false, system: false, archive: type === "file", ...extra.attributes },
    owner: P.administrators,
    group: P.administrators,
    acl: extra.acl,
    inherit: extra.inherit ?? true,
    lockedBy: null,
    ...(extra.target ? { target: extra.target } : {}),
  };
  fs.nodes[id] = node;
  fs.index[path.toLowerCase()] = id;
  return node;
}

export const fileServer = {
  id: FILE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createFileServer,
};
