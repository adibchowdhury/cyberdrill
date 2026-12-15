import type { Ace, FileSystem, FsNode, NodeType, Principal, Right } from "./types";

export const P = {
  system: "NT AUTHORITY\\SYSTEM",
  trustedInstaller: "NT SERVICE\\TrustedInstaller",
  administrators: "BUILTIN\\Administrators",
  users: "BUILTIN\\Users",
  everyone: "Everyone",
  creatorOwner: "CREATOR OWNER",
  authenticated: "NT AUTHORITY\\Authenticated Users",
  administrator: "Administrator",
} as const;

const RANK: Record<Right, Right[]> = {
  FullControl: ["FullControl", "Modify", "ReadAndExecute", "ListDirectory", "Read", "Write", "Delete", "ReadPermissions", "ChangePermissions", "TakeOwnership", "Execute"],
  Modify: ["Modify", "ReadAndExecute", "ListDirectory", "Read", "Write", "Delete", "Execute"],
  ReadAndExecute: ["ReadAndExecute", "ListDirectory", "Read", "Execute"],
  ListDirectory: ["ListDirectory"],
  Read: ["Read"],
  Write: ["Write"],
  Delete: ["Delete"],
  ReadPermissions: ["ReadPermissions"],
  ChangePermissions: ["ChangePermissions"],
  TakeOwnership: ["TakeOwnership"],
  Execute: ["Execute"],
};

export function defaultPrincipals(): Principal[] {
  return [
    { name: P.system, kind: "user", members: [] },
    { name: P.trustedInstaller, kind: "user", members: [] },
    { name: P.administrators, kind: "group", members: [P.administrator] },
    { name: P.users, kind: "group", members: [P.administrator] },
    { name: P.everyone, kind: "wellknown", members: [] },
    { name: P.creatorOwner, kind: "wellknown", members: [] },
    { name: P.authenticated, kind: "wellknown", members: [] },
    { name: P.administrator, kind: "user", members: [] },
  ];
}

export function memberOf(fs: FileSystem, user: string, principal: string) {
  if (principal.toLowerCase() === user.toLowerCase()) return true;
  if (principal === P.everyone || principal === P.authenticated) return true;
  const group = fs.principals.find((item) => item.name.toLowerCase() === principal.toLowerCase());
  return group?.members.some((member) => member.toLowerCase() === user.toLowerCase()) ?? false;
}

export function isAdministrator(fs: FileSystem, user: string) {
  return memberOf(fs, user, P.administrators);
}

export function resolvePrincipal(fs: FileSystem, token: string) {
  const name = token.trim();
  const bare = name.includes("\\") ? name.slice(name.lastIndexOf("\\") + 1) : name;
  const found = fs.principals.find((item) => {
    const short = item.name.split("\\").pop() ?? item.name;
    return item.name.toLowerCase() === name.toLowerCase() || short.toLowerCase() === name.toLowerCase() || short.toLowerCase() === bare.toLowerCase();
  });
  return found?.name ?? null;
}

export function grants(rights: Right[], needed: Right) {
  return rights.some((right) => RANK[right].includes(needed));
}

export function allows(fs: FileSystem, node: FsNode, user: string, right: Right) {
  if ((right === "ReadPermissions" || right === "ChangePermissions") && memberOf(fs, user, node.owner) && node.owner !== P.everyone && node.owner !== P.authenticated) return true;
  if (right === "TakeOwnership" && isAdministrator(fs, user)) return true;
  const applicable = node.acl.filter((ace) => !ace.inheritOnly);
  const matching = applicable.filter((ace) => memberOf(fs, user, ace.principal));
  if (matching.some((ace) => ace.access === "Deny" && grants(ace.rights, right))) return false;
  return matching.some((ace) => ace.access === "Allow" && grants(ace.rights, right));
}

type Flag = Pick<Ace, "thisFolder" | "subfolders" | "files" | "inheritOnly" | "inherited">;

const container: Flag = { thisFolder: true, subfolders: true, files: true, inheritOnly: false, inherited: false };
const inheritOnly: Flag = { thisFolder: false, subfolders: true, files: true, inheritOnly: true, inherited: false };
const objectOnly: Flag = { thisFolder: true, subfolders: false, files: false, inheritOnly: false, inherited: false };

function allow(principal: string, rights: Right[], flags: Flag): Ace {
  return { principal, access: "Allow", rights, ...flags };
}

export function aclTemplate(name: "root" | "windows" | "programs" | "profile" | "public" | "system" | "recycle" | "junction"): Ace[] {
  if (name === "windows") {
    return [
      allow(P.trustedInstaller, ["FullControl"], container),
      allow(P.system, ["FullControl"], container),
      allow(P.administrators, ["ReadAndExecute"], container),
      allow(P.users, ["ReadAndExecute"], container),
      allow(P.creatorOwner, ["FullControl"], inheritOnly),
    ];
  }
  if (name === "programs") {
    return [
      allow(P.trustedInstaller, ["FullControl"], container),
      allow(P.system, ["FullControl"], container),
      allow(P.administrators, ["FullControl"], container),
      allow(P.users, ["ReadAndExecute"], container),
      allow(P.creatorOwner, ["FullControl"], inheritOnly),
    ];
  }
  if (name === "profile") {
    return [allow(P.administrator, ["FullControl"], container), allow(P.system, ["FullControl"], container), allow(P.administrators, ["FullControl"], container)];
  }
  if (name === "public") {
    return [allow(P.administrators, ["FullControl"], container), allow(P.system, ["FullControl"], container), allow(P.everyone, ["ReadAndExecute"], container)];
  }
  if (name === "system") return [allow(P.system, ["FullControl"], container)];
  if (name === "recycle") return [allow(P.system, ["FullControl"], container), allow(P.administrators, ["FullControl"], container)];
  if (name === "junction") {
    return [
      { principal: P.everyone, access: "Deny", rights: ["ListDirectory"], ...objectOnly },
      allow(P.system, ["FullControl"], objectOnly),
    ];
  }
  return [
    allow(P.system, ["FullControl"], container),
    allow(P.administrators, ["FullControl"], container),
    allow(P.users, ["ReadAndExecute"], container),
    allow(P.creatorOwner, ["FullControl"], inheritOnly),
  ];
}

export function inheritAces(parent: FsNode, childType: NodeType, creator: string): Ace[] {
  const aces: Ace[] = [];
  for (const ace of parent.acl) {
    const applies = childType === "file" ? ace.files : ace.subfolders;
    if (!applies) continue;
    if (ace.principal === P.creatorOwner) {
      aces.push({ ...ace, principal: creator, inherited: false, inheritOnly: false, thisFolder: true });
      if (childType !== "file") aces.push({ ...ace, inherited: true, inheritOnly: true, thisFolder: false });
      continue;
    }
    aces.push({ ...ace, inherited: true, inheritOnly: false, thisFolder: true, ...(childType === "file" ? { files: false, subfolders: false } : {}) });
  }
  return aces;
}

export function rightsFromToken(token: string): Right[] | null {
  const name = token.toUpperCase();
  const table: Record<string, Right[]> = {
    F: ["FullControl"],
    M: ["Modify"],
    RX: ["ReadAndExecute"],
    R: ["Read"],
    W: ["Write"],
    D: ["Delete"],
    N: [],
  };
  return table[name] ?? null;
}

export function parseAceSpec(spec: string): { principal: string; ace: Omit<Ace, "principal" | "access" | "inherited"> } | null {
  const splitAt = spec.indexOf(":");
  if (splitAt <= 0) return null;
  const principal = spec.slice(0, splitAt).trim();
  let rest = spec.slice(splitAt + 1).trim();
  const flags = { thisFolder: true, subfolders: false, files: false, inheritOnly: false };
  const flagRe = /^\((OI|CI|IO|NP)\)/i;
  let sawFlag = false;
  while (flagRe.test(rest)) {
    const flag = rest.slice(1, 3).toUpperCase();
    rest = rest.slice(4);
    sawFlag = true;
    if (flag === "OI") flags.files = true;
    else if (flag === "CI") flags.subfolders = true;
    else if (flag === "IO") flags.inheritOnly = true;
    else if (flag !== "NP") return null;
  }
  rest = rest.replace(/^\(|\)$/g, "");
  const rights = rightsFromToken(rest);
  if (!principal || !rights) return null;
  if (!sawFlag) flags.thisFolder = true;
  if (flags.inheritOnly) flags.thisFolder = false;
  return { principal, ace: { rights, ...flags } };
}

const SDDL: Record<string, string> = {
  [P.system]: "SY",
  [P.administrators]: "BA",
  [P.users]: "BU",
  [P.everyone]: "WD",
  [P.creatorOwner]: "CO",
  [P.authenticated]: "AU",
  [P.administrator]: "LA",
  [P.trustedInstaller]: "TI",
};

function sddlRights(rights: Right[]) {
  if (grants(rights, "FullControl")) return "FA";
  if (grants(rights, "Modify")) return "0x1301bf";
  if (grants(rights, "ReadAndExecute")) return "0x1200a9";
  if (grants(rights, "Write")) return "FW";
  if (grants(rights, "Read")) return "FR";
  return "0x0";
}

export function sddlOf(node: FsNode) {
  const aces = node.acl
    .filter((ace) => !ace.inheritOnly)
    .map((ace) => {
      const flags = `${ace.files ? "OI" : ""}${ace.subfolders ? "CI" : ""}${ace.inherited ? "ID" : ""}`;
      return `(${ace.access === "Allow" ? "A" : "D"};${flags};${sddlRights(ace.rights)};;;${SDDL[ace.principal] ?? "S-1-5-21"})`;
    })
    .join("");
  return `O:${SDDL[node.owner] ?? "LA"}G:${SDDL[node.group] ?? "BA"}D:${node.inherit ? "AI" : ""}${aces}`;
}

export function aceLabel(ace: Ace) {
  const rights = ace.rights.includes("FullControl")
    ? "FullControl"
    : ace.rights.includes("Modify")
      ? "Modify"
      : ace.rights.includes("ReadAndExecute")
        ? "ReadAndExecute"
        : ace.rights.join(", ");
  return `${ace.principal} ${ace.access}  ${rights}`;
}

export function icaclsAce(ace: Ace) {
  const flags = `${ace.inherited ? "(I)" : ""}${ace.files ? "(OI)" : ""}${ace.subfolders ? "(CI)" : ""}${ace.inheritOnly ? "(IO)" : ""}`;
  const right = ace.rights.includes("FullControl") ? "F" : ace.rights.includes("Modify") ? "M" : ace.rights.includes("ReadAndExecute") ? "RX" : ace.rights.includes("Write") ? "W" : ace.rights.includes("Read") ? "R" : "N";
  const deny = ace.access === "Deny" ? "(DENY)" : "";
  return `${ace.principal}:${flags}${deny}(${right})`;
}

export function attributeText(node: FsNode) {
  const names = [
    node.attributes.archive ? "Archive" : "",
    node.attributes.readOnly ? "ReadOnly" : "",
    node.attributes.hidden ? "Hidden" : "",
    node.attributes.system ? "System" : "",
    node.attributes.compressed ? "Compressed" : "",
  ].filter(Boolean);
  return names.length ? names.join(", ") : "Normal";
}
