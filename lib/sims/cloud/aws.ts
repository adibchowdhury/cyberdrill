import { formatResult, parseFormat } from "./format";
import { QueryError, runQuery } from "./query";
import type { Json } from "./query";
import { tokenize } from "./shell";
import type { CommandResult } from "./az";
import type { AwsAccount, AwsPolicyDoc, AwsStatement, CloudState } from "./types";

/** A small `aws` CLI for the IAM lessons: iam, sts and the root user's console-only steps. */

export const AWS_ACCOUNT_ID = "111122223333";
const ROOT_ARN = `arn:aws:iam::${AWS_ACCOUNT_ID}:root`;
const MANAGED = "arn:aws:iam::aws:policy/";

/** AWS managed policies the lessons name, with a short version of what they allow. */
const MANAGED_POLICIES: Record<string, { PolicyName: string; document: AwsPolicyDoc }> = {
  [`${MANAGED}AdministratorAccess`]: { PolicyName: "AdministratorAccess", document: doc([{ Effect: "Allow", Action: ["*"], Resource: ["*"] }]) },
  [`${MANAGED}ReadOnlyAccess`]: { PolicyName: "ReadOnlyAccess", document: doc([{ Effect: "Allow", Action: ["s3:Get*", "s3:List*", "ec2:Describe*", "iam:Get*", "iam:List*"], Resource: ["*"] }]) },
  [`${MANAGED}PowerUserAccess`]: { PolicyName: "PowerUserAccess", document: doc([{ Effect: "Allow", Action: ["*"], Resource: ["*"] }, { Effect: "Deny", Action: ["iam:*"], Resource: ["*"] }]) },
};

function doc(Statement: AwsStatement[]): AwsPolicyDoc {
  return { Version: "2012-10-17", Statement };
}

export function awsOf(state: CloudState): AwsAccount {
  if (!state.aws) throw new Error("This project has no AWS account.");
  return state.aws;
}

const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function opaqueId(prefix: string, seed: string) {
  let hash = 7;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  let out = prefix;
  for (let index = 0; index < 17; index += 1) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    out += ALPHA[hash % ALPHA.length];
  }
  return out;
}

export function userArn(account: AwsAccount, name: string) {
  return `arn:aws:iam::${account.accountId}:user/${name}`;
}
export function policyArn(account: AwsAccount, name: string) {
  return `arn:aws:iam::${account.accountId}:policy/${name}`;
}

function policyName(account: AwsAccount, arn: string) {
  return MANAGED_POLICIES[arn]?.PolicyName ?? account.policies.find((item) => item.arn === arn)?.name ?? arn.split("/").pop() ?? arn;
}

export function documentOf(account: AwsAccount, arn: string): AwsPolicyDoc | null {
  return MANAGED_POLICIES[arn]?.document ?? account.policies.find((item) => item.arn === arn)?.document ?? null;
}

function glob(pattern: string, value: string) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`, "i").test(value);
}

export type Decision = "allowed" | "implicitDeny" | "explicitDeny";

/** Evaluate identity policies the way the lessons describe: explicit deny wins, then an allow, otherwise implicit deny. */
export function decide(documents: AwsPolicyDoc[], action: string, resource: string): Decision {
  let allowed = false;
  for (const policy of documents) {
    for (const statement of policy.Statement) {
      if (!statement.Action.some((pattern) => glob(pattern, action))) continue;
      if (!statement.Resource.some((pattern) => glob(pattern, resource))) continue;
      if (statement.Effect === "Deny") return "explicitDeny";
      allowed = true;
    }
  }
  return allowed ? "allowed" : "implicitDeny";
}

/** Every policy document that applies to an IAM user: attached to the user or to one of its groups. */
export function userDocuments(account: AwsAccount, name: string): AwsPolicyDoc[] {
  const user = account.users.find((item) => item.name === name);
  if (!user) return [];
  const arns = [...user.attached];
  for (const groupName of user.groups) arns.push(...(account.groups.find((group) => group.name === groupName)?.attached ?? []));
  return arns.map((arn) => documentOf(account, arn)).filter((item): item is AwsPolicyDoc => item !== null);
}

export function userCan(state: CloudState, name: string, action: string, resource = "*"): boolean {
  return decide(userDocuments(awsOf(state), name), action, resource) === "allowed";
}

type Parsed = { positional: string[]; options: Map<string, string[]>; flags: Set<string> };

function parseArgs(words: string[]): Parsed {
  const positional: string[] = [];
  const options = new Map<string, string[]>();
  const flags = new Set<string>();
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!word.startsWith("--")) {
      positional.push(word);
      continue;
    }
    const key = word.slice(2);
    const values: string[] = [];
    while (index + 1 < words.length && !words[index + 1].startsWith("--")) {
      index += 1;
      values.push(words[index]);
    }
    if (values.length) options.set(key, values);
    else flags.add(key);
  }
  return { positional, options, flags };
}

function errorText(code: string, operation: string, message: string) {
  return `An error occurred (${code}) when calling the ${operation} operation: ${message}`;
}

function parseDocument(text: string, trust: boolean): { doc?: AwsPolicyDoc; error?: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: "Syntax errors in policy." };
  }
  if (!raw || typeof raw !== "object") return { error: "Syntax errors in policy." };
  const value = raw as { Version?: unknown; Statement?: unknown };
  if (value.Version !== undefined && value.Version !== "2012-10-17" && value.Version !== "2008-10-17") return { error: "The policy failed legacy parsing" };
  const statements = Array.isArray(value.Statement) ? value.Statement : value.Statement ? [value.Statement] : [];
  if (!statements.length) return { error: "Syntax errors in policy." };
  const out: AwsStatement[] = [];
  const list = (item: unknown): string[] | null => (typeof item === "string" ? [item] : Array.isArray(item) && item.every((entry) => typeof entry === "string") ? (item as string[]) : null);
  for (const entry of statements as Record<string, unknown>[]) {
    if (!entry || (entry.Effect !== "Allow" && entry.Effect !== "Deny")) return { error: "Syntax errors in policy." };
    const action = list(entry.Action);
    if (!action) return { error: "Policy statement must contain actions." };
    if (trust) {
      const principal = entry.Principal && typeof entry.Principal === "object" ? list((entry.Principal as Record<string, unknown>).AWS ?? (entry.Principal as Record<string, unknown>).Service) : list(entry.Principal);
      if (!principal) return { error: "Missing required field Principal" };
      out.push({ Effect: entry.Effect, Action: action, Resource: ["*"], Principal: principal });
    } else {
      const resource = list(entry.Resource);
      if (!resource) return { error: "Policy statement must contain resources." };
      out.push({ Effect: entry.Effect, Action: action, Resource: resource });
    }
  }
  return { doc: { Version: "2012-10-17", Statement: out } };
}

function documentJson(document: AwsPolicyDoc, trust: boolean): Json {
  return {
    Version: document.Version,
    Statement: document.Statement.map((statement) => {
      const body: Record<string, Json> = { Effect: statement.Effect };
      if (trust) body.Principal = { AWS: statement.Principal?.length === 1 ? statement.Principal[0] : (statement.Principal ?? []) };
      body.Action = statement.Action.length === 1 ? statement.Action[0] : statement.Action;
      if (!trust) body.Resource = statement.Resource.length === 1 ? statement.Resource[0] : statement.Resource;
      return body;
    }),
  };
}

const SIGNED_IN = ROOT_ARN;

export const AWS_HELP = `usage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]

Commands available here:
  iam    get-account-summary, list-users, list-groups, list-roles, list-policies, list-access-keys, delete-access-key,
         create-user, create-group, add-user-to-group, get-group, list-groups-for-user, create-policy, create-role,
         attach-group-policy, attach-user-policy, attach-role-policy, detach-group-policy, detach-user-policy,
         list-attached-user-policies, list-attached-group-policies, list-attached-role-policies, get-role,
         simulate-principal-policy
  sts    get-caller-identity, assume-role

Options: --query <JMESPath>, --output json|text|table. Policy documents may be given inline as JSON or as file://<name>.
The root user's console-only steps, such as assigning an MFA device, are in the console: type root-console.`;

export const ROOT_CONSOLE_HELP = `root-console: HackLynx simulation of the AWS console's root user pages.
Some root tasks can only be done by signing in to the console as root. Commands:
  root-console enable-mfa    Security credentials > Assign MFA device (authenticator app)`;

/** The console-only steps for the root user. */
export function runRootConsole(state: CloudState, line: string): CommandResult {
  const words = tokenize(line).words.slice(1);
  if (!state.aws) return { state, output: "root-console: command not found", ok: false };
  if (words[0] !== "enable-mfa") return { state, output: ROOT_CONSOLE_HELP, ok: words.length === 0 };
  const account = state.aws;
  if (account.rootMfa) return { state, output: "The root user already has an MFA device assigned.", ok: false };
  return {
    state: { ...state, aws: { ...account, rootMfa: true } },
    output: "Signed in as root. Security credentials > Assign MFA device > Authenticator app.\nMFA device assigned to the root user. Keep the recovery codes with the shared-mailbox owner.",
    ok: true,
  };
}

export function runAws(state: CloudState, line: string): CommandResult {
  const { words, error } = tokenize(line);
  const fail = (message: string): CommandResult => ({ state, output: message, ok: false });
  if (error) return fail(error);
  const args = parseArgs(words.slice(1));
  if (!args.positional.length || args.flags.has("help")) return { state, output: AWS_HELP, ok: args.flags.has("help") || !args.positional.length };
  if (!state.aws) return fail("Unable to locate credentials. You can configure credentials by running \"aws configure\".");
  const account = state.aws;
  const [service, command] = args.positional;
  const opt = (key: string) => args.options.get(key)?.[0];
  const rawOutput = opt("output");
  const format = rawOutput === undefined ? "json" : rawOutput === "text" ? "tsv" : parseFormat(rawOutput);
  if (!format) return fail(`aws: error: argument --output: Invalid choice, valid choices are:\n\njson | text | table`);

  let next: AwsAccount = account;
  const finish = (result: Json): CommandResult => {
    let shown = result;
    const query = opt("query");
    if (query) {
      try {
        const lead = /^([A-Za-z]\w*)(\[.*)$/.exec(query.trim());
        if (lead && result && typeof result === "object" && !Array.isArray(result)) {
          const part = (result as { [key: string]: Json })[lead[1]];
          shown = runQuery(lead[2], part ?? null);
        } else shown = runQuery(query, result);
      } catch (caught) {
        return fail(caught instanceof QueryError ? caught.message : "Bad jmespath expression");
      }
    }
    const output = shown === null && format !== "none" ? (format === "json" ? "null" : "None") : formatResult(shown, format, null);
    return { state: next === account ? state : { ...state, aws: next }, output, ok: true };
  };
  const missing = (key: string) => fail(`usage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]\naws: error: the following arguments are required: --${key}`);

  function documentArg(key: string, operation: string, trust: boolean): { doc?: AwsPolicyDoc; failure?: CommandResult } {
    const value = opt(key);
    if (value === undefined) return { failure: missing(key) };
    let text = args.options.get(key)?.join(" ") ?? "";
    if (value.startsWith("file://")) {
      const file = value.slice(7);
      if (!(file in state.files)) return { failure: fail(`Error parsing parameter '--${key}': Unable to load paramfile ${value}: [Errno 2] No such file or directory: '${file}'`) };
      text = state.files[file];
    }
    const parsed = parseDocument(text, trust);
    if (!parsed.doc) return { failure: fail(errorText("MalformedPolicyDocument", operation, parsed.error ?? "Syntax errors in policy.")) };
    return { doc: parsed.doc };
  }

  const userNamed = (key = "user-name") => {
    const name = opt(key);
    return name ? account.users.find((item) => item.name === name) : undefined;
  };
  const noUser = (operation: string, name: string) => fail(errorText("NoSuchEntity", operation, `The user with name ${name} cannot be found.`));
  const noGroup = (operation: string, name: string) => fail(errorText("NoSuchEntity", operation, `The group with name ${name} cannot be found.`));
  const noRole = (operation: string, name: string) => fail(errorText("NoSuchEntity", operation, `The role with name ${name} cannot be found.`));
  const noPolicy = (operation: string, arn: string) => fail(errorText("NoSuchEntity", operation, `Policy ${arn} was not found.`));
  const policyKnown = (arn: string) => documentOf(account, arn) !== null;
  const attachedJson = (arns: string[]): Json => ({ AttachedPolicies: arns.map((arn) => ({ PolicyName: policyName(account, arn), PolicyArn: arn })) });

  if (service === "sts") {
    if (command === "get-caller-identity") {
      return finish({ UserId: opaqueId("AIDA", "root"), Account: account.accountId, Arn: SIGNED_IN });
    }
    if (command === "assume-role") {
      const arn = opt("role-arn");
      const session = opt("role-session-name");
      if (!arn) return missing("role-arn");
      if (!session) return missing("role-session-name");
      const role = account.roles.find((item) => item.arn === arn);
      if (!role) return fail(errorText("AccessDenied", "AssumeRole", `User: ${SIGNED_IN} is not authorized to perform: sts:AssumeRole on resource: ${arn}`));
      return finish({
        Credentials: { AccessKeyId: opaqueId("ASIA", arn + session), SecretAccessKey: "(hidden in the simulation)", SessionToken: "(hidden in the simulation)", Expiration: "2026-12-22T11:00:00+00:00" },
        AssumedRoleUser: { AssumedRoleId: `${opaqueId("AROA", role.name)}:${session}`, Arn: `arn:aws:sts::${account.accountId}:assumed-role/${role.name}/${session}` },
      });
    }
    return fail(`aws: error: argument operation: Invalid choice, valid choices are:\n\nassume-role | get-caller-identity`);
  }
  if (service !== "iam") return fail(`aws: error: argument command: Invalid choice, valid choices are:\n\niam | sts`);

  switch (command) {
    case "get-account-summary":
      return finish({
        SummaryMap: {
          Users: account.users.length,
          Groups: account.groups.length,
          Roles: account.roles.length,
          Policies: account.policies.length,
          AccountMFAEnabled: account.rootMfa ? 1 : 0,
          AccountAccessKeysPresent: account.rootKeys.length,
        },
      });
    case "list-users":
      return finish({ Users: account.users.map((user) => ({ Path: "/", UserName: user.name, UserId: opaqueId("AIDA", user.name), Arn: userArn(account, user.name), CreateDate: user.created })) });
    case "list-groups":
      return finish({ Groups: account.groups.map((group) => ({ Path: "/", GroupName: group.name, Arn: `arn:aws:iam::${account.accountId}:group/${group.name}` })) });
    case "list-roles":
      return finish({ Roles: account.roles.map((role) => ({ Path: "/", RoleName: role.name, Arn: role.arn })) });
    case "list-policies": {
      const local = opt("scope") === "Local";
      const rows = [...(local ? [] : Object.entries(MANAGED_POLICIES).map(([arn, item]) => ({ PolicyName: item.PolicyName, Arn: arn, AttachmentCount: 0 }))), ...account.policies.map((item) => ({ PolicyName: item.name, Arn: item.arn, AttachmentCount: attachmentCount(account, item.arn) }))];
      return finish({ Policies: rows });
    }
    case "list-access-keys": {
      const name = opt("user-name");
      if (name) {
        if (!userNamed()) return noUser("ListAccessKeys", name);
        return finish({ AccessKeyMetadata: [] });
      }
      return finish({ AccessKeyMetadata: account.rootKeys.map((id) => ({ AccessKeyId: id, Status: "Active", CreateDate: "2025-03-04T10:12:00+00:00" })) });
    }
    case "delete-access-key": {
      const id = opt("access-key-id");
      if (!id) return missing("access-key-id");
      if (opt("user-name")) return fail(errorText("NoSuchEntity", "DeleteAccessKey", `The Access Key with id ${id} cannot be found.`));
      if (!account.rootKeys.includes(id)) return fail(errorText("NoSuchEntity", "DeleteAccessKey", `The Access Key with id ${id} cannot be found.`));
      next = { ...account, rootKeys: account.rootKeys.filter((key) => key !== id) };
      return finish(null);
    }
    case "create-user": {
      const name = opt("user-name");
      if (!name) return missing("user-name");
      if (account.users.some((user) => user.name === name)) return fail(errorText("EntityAlreadyExists", "CreateUser", `User with name ${name} already exists.`));
      next = { ...account, users: [...account.users, { name, groups: [], attached: [], created: "2026-12-22T09:30:00+00:00" }] };
      return finish({ User: { Path: "/", UserName: name, UserId: opaqueId("AIDA", name), Arn: userArn(account, name), CreateDate: "2026-12-22T09:30:00+00:00" } });
    }
    case "create-group": {
      const name = opt("group-name");
      if (!name) return missing("group-name");
      if (account.groups.some((group) => group.name === name)) return fail(errorText("EntityAlreadyExists", "CreateGroup", `Group with name ${name} already exists.`));
      next = { ...account, groups: [...account.groups, { name, attached: [] }] };
      return finish({ Group: { Path: "/", GroupName: name, GroupId: opaqueId("AGPA", name), Arn: `arn:aws:iam::${account.accountId}:group/${name}`, CreateDate: "2026-12-22T09:30:00+00:00" } });
    }
    case "add-user-to-group": {
      const group = opt("group-name");
      const name = opt("user-name");
      if (!group) return missing("group-name");
      if (!name) return missing("user-name");
      if (!account.groups.some((item) => item.name === group)) return noGroup("AddUserToGroup", group);
      if (!userNamed()) return noUser("AddUserToGroup", name);
      next = { ...account, users: account.users.map((user) => (user.name === name && !user.groups.includes(group) ? { ...user, groups: [...user.groups, group] } : user)) };
      return finish(null);
    }
    case "get-group": {
      const group = opt("group-name");
      if (!group) return missing("group-name");
      if (!account.groups.some((item) => item.name === group)) return noGroup("GetGroup", group);
      const members = account.users.filter((user) => user.groups.includes(group));
      return finish({ Users: members.map((user) => ({ UserName: user.name, Arn: userArn(account, user.name) })), Group: { GroupName: group, Arn: `arn:aws:iam::${account.accountId}:group/${group}` } });
    }
    case "list-groups-for-user": {
      const name = opt("user-name");
      if (!name) return missing("user-name");
      const user = userNamed();
      if (!user) return noUser("ListGroupsForUser", name);
      return finish({ Groups: user.groups.map((group) => ({ GroupName: group, Arn: `arn:aws:iam::${account.accountId}:group/${group}` })) });
    }
    case "create-policy": {
      const name = opt("policy-name");
      if (!name) return missing("policy-name");
      const parsed = documentArg("policy-document", "CreatePolicy", false);
      if (parsed.failure) return parsed.failure;
      const arn = policyArn(account, name);
      if (account.policies.some((item) => item.arn === arn)) return fail(errorText("EntityAlreadyExists", "CreatePolicy", `A policy called ${name} already exists. Duplicate names are not allowed.`));
      next = { ...account, policies: [...account.policies, { name, arn, document: parsed.doc as AwsPolicyDoc }] };
      return finish({ Policy: { PolicyName: name, PolicyId: opaqueId("ANPA", name), Arn: arn, DefaultVersionId: "v1", AttachmentCount: 0 } });
    }
    case "create-role": {
      const name = opt("role-name");
      if (!name) return missing("role-name");
      const parsed = documentArg("assume-role-policy-document", "CreateRole", true);
      if (parsed.failure) return parsed.failure;
      if (account.roles.some((role) => role.name === name)) return fail(errorText("EntityAlreadyExists", "CreateRole", `Role with name ${name} already exists.`));
      const arn = `arn:aws:iam::${account.accountId}:role/${name}`;
      next = { ...account, roles: [...account.roles, { name, arn, trust: parsed.doc as AwsPolicyDoc, attached: [] }] };
      return finish({ Role: { Path: "/", RoleName: name, RoleId: opaqueId("AROA", name), Arn: arn, AssumeRolePolicyDocument: documentJson(parsed.doc as AwsPolicyDoc, true) } });
    }
    case "get-role": {
      const name = opt("role-name");
      if (!name) return missing("role-name");
      const role = account.roles.find((item) => item.name === name);
      if (!role) return noRole("GetRole", name);
      return finish({ Role: { Path: "/", RoleName: role.name, Arn: role.arn, AssumeRolePolicyDocument: documentJson(role.trust, true), MaxSessionDuration: 3600 } });
    }
    case "attach-group-policy":
    case "detach-group-policy":
    case "attach-user-policy":
    case "detach-user-policy":
    case "attach-role-policy": {
      const kind = command.endsWith("group-policy") ? "group" : command.endsWith("user-policy") ? "user" : "role";
      const attach = command.startsWith("attach");
      const operation = command.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("");
      const key = `${kind}-name`;
      const name = opt(key);
      const arn = opt("policy-arn");
      if (!name) return missing(key);
      if (!arn) return missing("policy-arn");
      if (kind === "group" && !account.groups.some((item) => item.name === name)) return noGroup(operation, name);
      if (kind === "user" && !account.users.some((item) => item.name === name)) return noUser(operation, name);
      if (kind === "role" && !account.roles.some((item) => item.name === name)) return noRole(operation, name);
      if (attach && !policyKnown(arn)) return noPolicy(operation, arn);
      const current = kind === "group" ? account.groups.find((item) => item.name === name)?.attached : kind === "user" ? account.users.find((item) => item.name === name)?.attached : account.roles.find((item) => item.name === name)?.attached;
      if (!attach && !current?.includes(arn)) return noPolicy(operation, arn);
      const update = (list: string[]) => (attach ? (list.includes(arn) ? list : [...list, arn]) : list.filter((item) => item !== arn));
      next = {
        ...account,
        groups: kind === "group" ? account.groups.map((item) => (item.name === name ? { ...item, attached: update(item.attached) } : item)) : account.groups,
        users: kind === "user" ? account.users.map((item) => (item.name === name ? { ...item, attached: update(item.attached) } : item)) : account.users,
        roles: kind === "role" ? account.roles.map((item) => (item.name === name ? { ...item, attached: update(item.attached) } : item)) : account.roles,
      };
      return finish(null);
    }
    case "list-attached-user-policies": {
      const name = opt("user-name");
      if (!name) return missing("user-name");
      const user = userNamed();
      return user ? finish(attachedJson(user.attached)) : noUser("ListAttachedUserPolicies", name);
    }
    case "list-attached-group-policies": {
      const name = opt("group-name");
      if (!name) return missing("group-name");
      const group = account.groups.find((item) => item.name === name);
      return group ? finish(attachedJson(group.attached)) : noGroup("ListAttachedGroupPolicies", name);
    }
    case "list-attached-role-policies": {
      const name = opt("role-name");
      if (!name) return missing("role-name");
      const role = account.roles.find((item) => item.name === name);
      return role ? finish(attachedJson(role.attached)) : noRole("ListAttachedRolePolicies", name);
    }
    case "simulate-principal-policy": {
      const source = opt("policy-source-arn");
      const actions = args.options.get("action-names");
      if (!source) return missing("policy-source-arn");
      if (!actions) return missing("action-names");
      const resources = args.options.get("resource-arns") ?? ["*"];
      const match = /^arn:aws:iam::\d{12}:user\/(.+)$/.exec(source);
      const user = match ? account.users.find((item) => item.name === match[1]) : undefined;
      if (!user) return fail(errorText("NoSuchEntity", "SimulatePrincipalPolicy", `Entity ${source} not found.`));
      const documents = userDocuments(account, user.name);
      return finish({
        EvaluationResults: actions.flatMap((action) =>
          resources.map((resource) => ({ EvalActionName: action, EvalResourceName: resource, EvalDecision: decide(documents, action, resource), MatchedStatements: [], MissingContextValues: [] })),
        ),
      });
    }
    default:
      return fail(`aws: error: argument operation: Invalid choice for iam: ${command ?? ""}\nType "aws iam help" for the commands this simulation supports.`);
  }
}

function attachmentCount(account: AwsAccount, arn: string) {
  return account.users.filter((user) => user.attached.includes(arn)).length + account.groups.filter((group) => group.attached.includes(arn)).length + account.roles.filter((role) => role.attached.includes(arn)).length;
}

export const AWS_MANAGED_ARNS = { admin: `${MANAGED}AdministratorAccess`, readOnly: `${MANAGED}ReadOnlyAccess` };
