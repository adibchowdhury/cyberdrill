import { padRight } from "./format";
import type { LocalAccounts, LocalGroup, LocalUser, MachineState } from "./types";

export const ADMIN_RID = 500;
export const LAPS_KEY = "HKLM:\\SOFTWARE\\Microsoft\\Policies\\LAPS";

const ADMIN_NOTE = "Built-in account for administering the computer/domain";
const POLICY_TEXT = "The password does not meet the password policy requirements. Check the minimum password length, password complexity and password history requirements.";

export type AccountResult = { state: MachineState; lines: string[] };

export function defaultAccounts(extraUsers: LocalUser[] = []): LocalAccounts {
  const users: LocalUser[] = [
    { name: "Administrator", rid: 500, fullName: "", description: ADMIN_NOTE, enabled: true, passwordLength: 15 },
    { name: "DefaultAccount", rid: 503, fullName: "", description: "A user account managed by the system.", enabled: false, passwordLength: 0 },
    { name: "Guest", rid: 501, fullName: "", description: "Built-in account for guest access to the computer/domain", enabled: false, passwordLength: 0 },
    { name: "WDAGUtilityAccount", rid: 504, fullName: "", description: "A user account managed and used by the system for Windows Defender Application Guard scenarios.", enabled: false, passwordLength: 24 },
    ...extraUsers,
  ];
  return {
    users,
    groups: [
      { name: "Administrators", description: "Administrators have complete and unrestricted access to the computer/domain", members: ["Administrator"] },
      { name: "Backup Operators", description: "Backup Operators can override security restrictions for the sole purpose of backing up or restoring files", members: [] },
      { name: "Guests", description: "Guests have the same access as members of the Users group by default, except for the Guest account which is further restricted", members: ["Guest"] },
      { name: "Remote Desktop Users", description: "Members in this group are granted the right to logon remotely", members: [] },
      { name: "Users", description: "Users are prevented from making accidental or intentional system-wide changes and can run most applications", members: extraUsers.map((user) => user.name) },
    ],
    minPasswordLength: 0,
  };
}

export function accountsOf(state: MachineState): LocalAccounts {
  return state.accounts ?? defaultAccounts();
}

function eq(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

export function bareName(value: string) {
  const name = value.trim();
  const cut = name.lastIndexOf("\\");
  return cut >= 0 ? name.slice(cut + 1) : name;
}

export function findUser(accounts: LocalAccounts, name: string) {
  return accounts.users.find((user) => eq(user.name, bareName(name))) ?? null;
}

export function findGroup(accounts: LocalAccounts, name: string) {
  return accounts.groups.find((group) => eq(group.name, name.trim())) ?? null;
}

export function isMember(accounts: LocalAccounts, group: string, user: string) {
  return findGroup(accounts, group)?.members.some((member) => eq(member, user)) ?? false;
}

const BUILTIN_GROUPS = new Set(["administrators", "users", "guests", "backup operators", "remote desktop users"]);

// Keep the file system's list of security principals in step with the local accounts, so that
// a group the learner creates or changes can be used in an ACL.
function syncPrincipals(state: MachineState) {
  const accounts = state.accounts;
  if (!accounts) return;
  const principals = state.fs.principals;
  const upsert = (name: string, kind: "user" | "group", members: string[]) => {
    const found = principals.find((item) => eq(item.name, name));
    if (found) found.members = members;
    else principals.push({ name, kind, members });
  };
  for (const group of accounts.groups) {
    if (BUILTIN_GROUPS.has(group.name.toLowerCase())) {
      const found = principals.find((item) => eq(item.name, `BUILTIN\\${group.name}`));
      if (found) found.members = [...group.members];
    } else upsert(group.name, "group", [...group.members]);
  }
  for (const user of accounts.users) if (!principals.some((item) => eq(item.name, user.name))) principals.push({ name: user.name, kind: "user", members: [] });
}

function edit(state: MachineState, change: (accounts: LocalAccounts) => void): MachineState {
  const next = structuredClone(state);
  next.accounts = structuredClone(accountsOf(state));
  change(next.accounts);
  syncPrincipals(next);
  return next;
}

function psTable(headers: string[], rows: string[][]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const line = (cells: string[]) => cells.map((cell, column) => (column === cells.length - 1 ? cell : padRight(cell, widths[column] + 1))).join("").trimEnd();
  return ["", line(headers), line(widths.map((width) => "-".repeat(width))), ...rows.map(line), ""];
}

function userTable(users: LocalUser[]) {
  return psTable(["Name", "Enabled", "Description"], users.map((user) => [user.name, user.enabled ? "True" : "False", user.description]));
}

const nameProblem = (name: string) => /["/\\\[\]:;|=,+*?<>@]/.test(name) || name.trim() === "" || name.length > 20;

function passwordTooShort(accounts: LocalAccounts, length: number) {
  return length < accounts.minPasswordLength;
}

export type PsAccountArgs = {
  name?: string;
  newName?: string;
  group?: string;
  members: string[];
  description?: string;
  fullName?: string;
  password?: string;
  noPassword: boolean;
};

export function psAccountCommand(state: MachineState, command: string, label: string, args: PsAccountArgs): AccountResult {
  const accounts = accountsOf(state);
  const out = (lines: string[], next = state): AccountResult => ({ state: next, lines });
  const err = (text: string) => out([`${label} : ${text}`]);
  const user = args.name ? findUser(accounts, args.name) : null;
  const userVerb = ["get-localuser", "set-localuser", "rename-localuser", "disable-localuser", "enable-localuser", "remove-localuser"];

  if (command === "get-localuser") {
    if (!args.name) return out(userTable(accounts.users));
    if (!user) return err(`User ${args.name} was not found.`);
    return out(userTable([user]));
  }
  if (command === "get-localgroup") {
    if (!args.name) return out(psTable(["Name", "Description"], accounts.groups.map((group) => [group.name, group.description])));
    const group = findGroup(accounts, args.name);
    if (!group) return err(`Group ${args.name} was not found.`);
    return out(psTable(["Name", "Description"], [[group.name, group.description]]));
  }
  if (command === "new-localuser") {
    if (!args.name) return out([`${label} : Missing an argument for parameter 'Name'. Specify a parameter of type 'System.String' and try again.`]);
    if (nameProblem(args.name)) return err(`Invalid name: ${args.name}`);
    if (user) return err(`User ${user.name} already exists.`);
    if (args.password === undefined && !args.noPassword) return err("Either -Password or -NoPassword must be specified.");
    const length = args.noPassword ? 0 : (args.password ?? "").length;
    if (!args.noPassword && passwordTooShort(accounts, length)) return err(POLICY_TEXT);
    const nextRid = Math.max(1000, ...accounts.users.map((item) => item.rid)) + 1;
    const created: LocalUser = { name: args.name, rid: nextRid, fullName: args.fullName ?? "", description: args.description ?? "", enabled: true, passwordLength: length };
    return out(userTable([created]), edit(state, (draft) => draft.users.push(created)));
  }
  if (userVerb.includes(command) && !args.name) return out([`${label} : Missing an argument for parameter 'Name'. Specify a parameter of type 'System.String' and try again.`]);
  if (userVerb.includes(command) && !user) return err(`User ${args.name} was not found.`);
  if (command === "disable-localuser" || command === "enable-localuser") {
    const enabled = command === "enable-localuser";
    return out([], edit(state, (draft) => {
      const found = findUser(draft, user!.name);
      if (found) found.enabled = enabled;
    }));
  }
  if (command === "rename-localuser") {
    if (!args.newName) return out([`${label} : Missing an argument for parameter 'NewName'. Specify a parameter of type 'System.String' and try again.`]);
    if (nameProblem(args.newName)) return err(`Invalid name: ${args.newName}`);
    const clash = findUser(accounts, args.newName);
    if (clash && clash !== user) return err(`User ${clash.name} already exists.`);
    const oldName = user!.name;
    return out([], edit(state, (draft) => {
      const found = findUser(draft, oldName);
      if (found) found.name = args.newName!;
      for (const group of draft.groups) group.members = group.members.map((member) => (eq(member, oldName) ? args.newName! : member));
    }));
  }
  if (command === "remove-localuser") {
    if (user!.rid < 1000) return err(`The user ${user!.name} is a built-in account and cannot be removed.`);
    return out([], edit(state, (draft) => {
      draft.users = draft.users.filter((item) => !eq(item.name, user!.name));
      for (const group of draft.groups) group.members = group.members.filter((member) => !eq(member, user!.name));
    }));
  }
  if (command === "set-localuser") {
    if (args.password !== undefined && passwordTooShort(accounts, args.password.length)) return err(POLICY_TEXT);
    return out([], edit(state, (draft) => {
      const found = findUser(draft, user!.name);
      if (!found) return;
      if (args.fullName !== undefined) found.fullName = args.fullName;
      if (args.description !== undefined) found.description = args.description;
      if (args.password !== undefined) found.passwordLength = args.password.length;
    }));
  }
  if (command === "new-localgroup") {
    if (!args.name) return out([`${label} : Missing an argument for parameter 'Name'. Specify a parameter of type 'System.String' and try again.`]);
    if (nameProblem(args.name)) return err(`Invalid name: ${args.name}`);
    if (findGroup(accounts, args.name)) return err(`Group ${args.name} already exists.`);
    const created: LocalGroup = { name: args.name, description: args.description ?? "", members: [] };
    return out(psTable(["Name", "Description"], [[created.name, created.description]]), edit(state, (draft) => draft.groups.push(created)));
  }
  const groupName = args.group ?? args.name;
  if (!groupName) return out([`${label} : Missing an argument for parameter 'Group'. Specify a parameter of type 'System.String' and try again.`]);
  const group = findGroup(accounts, groupName);
  if (!group) return err(`Group ${groupName} was not found.`);
  if (command === "remove-localgroup") {
    if (["Administrators", "Backup Operators", "Guests", "Remote Desktop Users", "Users"].some((builtin) => eq(builtin, group.name))) return err(`The group ${group.name} is a built-in group and cannot be removed.`);
    return out([], edit(state, (draft) => {
      draft.groups = draft.groups.filter((item) => !eq(item.name, group.name));
    }));
  }
  if (command === "get-localgroupmember") {
    const rows = group.members.map((member) => ["User", `${state.hostname}\\${member}`, "Local"]);
    return out(rows.length ? psTable(["ObjectClass", "Name", "PrincipalSource"], rows) : []);
  }
  if (command === "add-localgroupmember" || command === "remove-localgroupmember") {
    if (args.members.length === 0) return out([`${label} : Missing an argument for parameter 'Member'. Specify a parameter of type 'Microsoft.PowerShell.Commands.LocalPrincipal[]' and try again.`]);
    const adding = command === "add-localgroupmember";
    const lines: string[] = [];
    const found: string[] = [];
    for (const raw of args.members) {
      const member = findUser(accounts, raw);
      if (!member) {
        lines.push(`${label} : Principal ${raw} was not found.`);
        continue;
      }
      const present = group.members.some((item) => eq(item, member.name));
      if (adding && present) lines.push(`${label} : User ${state.hostname}\\${member.name} is already a member of group ${group.name}`);
      else if (!adding && !present) lines.push(`${label} : User ${state.hostname}\\${member.name} was not found in group ${group.name}`);
      else found.push(member.name);
    }
    const next = found.length
      ? edit(state, (draft) => {
          const target = findGroup(draft, group.name)!;
          target.members = adding ? [...target.members, ...found] : target.members.filter((item) => !found.some((name) => eq(name, item)));
        })
      : state;
    return out(lines, next);
  }
  return out([`${label} : The command is not supported.`]);
}

const HELP_MSG = (code: number) => ["", `More help is available by typing NET HELPMSG ${code}.`];
const DONE = "The command completed successfully.";

function columns(names: string[]) {
  const rows: string[] = [];
  for (let index = 0; index < names.length; index += 3) rows.push(names.slice(index, index + 3).map((name) => padRight(name, 25)).join("").trimEnd());
  return rows;
}

function netFail(text: string, code: number): AccountResult["lines"] {
  return [text, ...HELP_MSG(code)];
}

export function netAccountCommand(state: MachineState, tokens: string[]): AccountResult | null {
  const verb = tokens[0]?.toLowerCase();
  if (verb !== "user" && verb !== "localgroup" && verb !== "accounts") return null;
  const accounts = accountsOf(state);
  const switches = tokens.slice(1).filter((token) => token.startsWith("/"));
  const words = tokens.slice(1).filter((token) => !token.startsWith("/"));
  const has = (name: string) => switches.some((item) => item.toLowerCase() === `/${name}`);
  const valueOf = (name: string) => switches.find((item) => item.toLowerCase().startsWith(`/${name}:`))?.slice(name.length + 2);
  const out = (lines: string[], next = state): AccountResult => ({ state: next, lines });
  const syntax = () => out(["The syntax of this command is:", "", "NET USER [username [password | *] [options]] [/DOMAIN]", "NET LOCALGROUP [groupname [/COMMENT:\"text\"]] [/DOMAIN]", "NET ACCOUNTS [/MINPWLEN:length]"]);

  if (verb === "accounts") {
    const length = valueOf("minpwlen");
    if (length === undefined) {
      return out(["Force user logoff how long after time expires?:       Never", "Minimum password age (days):                          0", "Maximum password age (days):                          42", `Minimum password length:                              ${accounts.minPasswordLength}`, "Length of password history maintained:                None", "Lockout threshold:                                    Never", "Lockout duration (minutes):                           30", "Lockout observation window (minutes):                 30", "Computer role:                                        SERVER", DONE]);
    }
    const value = Number(length);
    if (!/^\d+$/.test(length) || value > 14) return out(["The syntax of this command is:", "", "NET ACCOUNTS [/MINPWLEN:length]"]);
    return out([DONE], edit(state, (draft) => {
      draft.minPasswordLength = value;
    }));
  }

  if (verb === "user") {
    if (words.length === 0) return out(["", `User accounts for \\\\${state.hostname}`, "", "-------------------------------------------------------------------------------", ...columns(accounts.users.map((user) => user.name).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))), DONE]);
    const user = findUser(accounts, words[0]);
    if (has("add")) {
      if (user) return out(netFail("The account already exists.", 2224));
      if (nameProblem(words[0])) return out(netFail("The user name is invalid.", 2202));
      const password = words[1] ?? "";
      if (passwordTooShort(accounts, password.length)) return out(netFail(POLICY_TEXT, 2245));
      const nextRid = Math.max(1000, ...accounts.users.map((item) => item.rid)) + 1;
      return out([DONE], edit(state, (draft) => {
        draft.users.push({ name: words[0], rid: nextRid, fullName: "", description: "", enabled: true, passwordLength: password.length });
        findGroup(draft, "Users")?.members.push(words[0]);
      }));
    }
    if (!user) return out(netFail("The user name could not be found.", 2221));
    if (has("delete")) {
      if (user.rid < 1000) return out(["The account is a built-in account and cannot be deleted.", ...HELP_MSG(2226)]);
      return out([DONE], edit(state, (draft) => {
        draft.users = draft.users.filter((item) => !eq(item.name, user.name));
        for (const group of draft.groups) group.members = group.members.filter((member) => !eq(member, user.name));
      }));
    }
    const active = valueOf("active");
    if (active !== undefined) {
      if (!/^(yes|no)$/i.test(active)) return syntax();
      return out([DONE], edit(state, (draft) => {
        const found = findUser(draft, user.name);
        if (found) found.enabled = active.toLowerCase() === "yes";
      }));
    }
    if (words[1] !== undefined) {
      if (passwordTooShort(accounts, words[1].length)) return out(netFail(POLICY_TEXT, 2245));
      return out([DONE], edit(state, (draft) => {
        const found = findUser(draft, user.name);
        if (found) found.passwordLength = words[1].length;
      }));
    }
    const memberships = accounts.groups.filter((group) => isMember(accounts, group.name, user.name)).map((group) => `*${group.name}`);
    return out([
      `User name                    ${user.name}`,
      `Full Name                    ${user.fullName}`,
      "Comment                      " + (user.rid === ADMIN_RID ? ADMIN_NOTE : user.description),
      "Account active               " + (user.enabled ? "Yes" : "No"),
      "Account expires              Never",
      "",
      "Password required            Yes",
      "User may change password     Yes",
      "",
      `Local Group Memberships      ${memberships.join("  ") || ""}`.trimEnd(),
      "Global Group memberships     *None",
      DONE,
    ]);
  }

  if (words.length === 0) return out(["", `Aliases for \\\\${state.hostname}`, "", "-------------------------------------------------------------------------------", ...accounts.groups.map((group) => `*${group.name}`), DONE]);
  const group = findGroup(accounts, words[0]);
  if (has("add") && words.length === 1) {
    if (group) return out(netFail("The specified local group already exists.", 2223));
    if (nameProblem(words[0])) return out(netFail("The group name is invalid.", 2202));
    return out([DONE], edit(state, (draft) => draft.groups.push({ name: words[0], description: "", members: [] })));
  }
  if (!group) return out(netFail("The specified local group does not exist.", 2220));
  if (has("delete") && words.length === 1) {
    if (["Administrators", "Backup Operators", "Guests", "Remote Desktop Users", "Users"].some((builtin) => eq(builtin, group.name))) return out(["Access is denied.", ...HELP_MSG(5)]);
    return out([DONE], edit(state, (draft) => {
      draft.groups = draft.groups.filter((item) => !eq(item.name, group.name));
    }));
  }
  if (words.length === 1) {
    return out(["Alias name     " + group.name, "Comment        " + group.description, "", "Members", "", "-------------------------------------------------------------------------------", ...group.members, DONE]);
  }
  const adding = has("add");
  if (!adding && !has("delete")) return syntax();
  const added: string[] = [];
  for (const raw of words.slice(1)) {
    const member = findUser(accounts, raw);
    if (!member) return out(["There is no such global user or group : " + raw]);
    const present = isMember(accounts, group.name, member.name);
    if (adding && present) return out(["System error 1378 has occurred.", "", "The specified account name is already a member of the group."]);
    if (!adding && !present) return out(["System error 1377 has occurred.", "", "The specified account name is not a member of the group."]);
    added.push(member.name);
  }
  return out([DONE], edit(state, (draft) => {
    const target = findGroup(draft, group.name)!;
    target.members = adding ? [...target.members, ...added] : target.members.filter((member) => !added.some((name) => eq(name, member)));
  }));
}
