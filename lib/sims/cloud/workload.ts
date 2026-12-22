import { ROLES, canDo, rid } from "./ops";
import { USER_NAME } from "./data";
import { tokenize } from "./shell";
import type { CommandResult } from "./az";
import type { Json } from "./query";
import type { CloudState, KeyVault, WorkloadState } from "./types";

/** Managed identities, key vaults and script sign-in for the workload identity projects. */
type Context = {
  state: CloudState;
  verbs: string[];
  options: Map<string, string>;
  finish: (data: Json, columns: [string, string][] | null, next?: CloudState) => CommandResult;
  fail: (message: string) => CommandResult;
};

export const STORAGE_READ = "Microsoft.Storage/storageAccounts/blobServices/containers/read";
const VAULT_TYPE = "Microsoft.KeyVault/vaults";
const lower = (text: string) => text.toLowerCase();

export function workloadOf(state: CloudState): WorkloadState {
  return state.workload ?? { identities: [], vaults: [], account: { upn: "", password: "", exposed: "" }, lastRun: null };
}

/** A stable fake object ID for a managed identity. */
function principalIdFor(vm: string) {
  let h = 2166136261;
  for (const char of vm) h = Math.imul(h ^ char.charCodeAt(0), 16777619) >>> 0;
  const hex = h.toString(16).padStart(8, "0");
  return `${hex}-4c1e-4b7a-9d52-${hex}a1f3c0de`.slice(0, 36);
}

const notFound = (ctx: Context, what: string, name: string) => ctx.fail(`ERROR: (ResourceNotFound) The Resource '${what}/${name}' under resource group '${ctx.options.get("resource-group") ?? ""}' was not found.\nCode: ResourceNotFound`);

function findVm(ctx: Context) {
  const name = ctx.options.get("name");
  const group = ctx.options.get("resource-group");
  if (!name || !group) return { error: ctx.fail(`az vm identity ${ctx.verbs[2]}: error: the following arguments are required: --name/-n, --resource-group/-g`) };
  const vm = ctx.state.vms.find((item) => item.subscriptionId === ctx.state.cli.subscriptionId && lower(item.name) === lower(name) && lower(item.resourceGroup) === lower(group));
  if (!vm) return { error: notFound(ctx, "Microsoft.Compute/virtualMachines", name) };
  return { vm };
}

function tenantOf(state: CloudState) {
  return state.subscriptions.find((sub) => sub.id === state.cli.subscriptionId)?.tenantId ?? "";
}

function findVault(state: CloudState, name: string | undefined) {
  return workloadOf(state).vaults.find((item) => item.subscriptionId === state.cli.subscriptionId && lower(item.name) === lower(name ?? ""));
}

function vaultJson(vault: KeyVault): Json {
  return { id: rid(vault.subscriptionId, vault.resourceGroup, VAULT_TYPE, vault.name), location: vault.location, name: vault.name, properties: { vaultUri: `https://${vault.name}.vault.azure.net/`, enableRbacAuthorization: true }, resourceGroup: vault.resourceGroup, type: VAULT_TYPE };
}

function secretJson(vault: KeyVault, name: string, value: string | null): Json {
  return { attributes: { enabled: true }, id: `https://${vault.name}.vault.azure.net/secrets/${name}/0a1b2c3d4e5f60718293a4b5c6d7e8f9`, name, ...(value === null ? {} : { value }) };
}

/** Handle `az vm identity`, `az keyvault`, role assignments for a managed identity and the service account's password. Null for anything else. */
export function runAzWorkload(ctx: Context): CommandResult | null {
  const { state, verbs, options } = ctx;
  const key = verbs.join(" ");
  const workload = state.workload;
  const isWorkloadRole = key === "role assignment create" && options.has("assignee-object-id");
  const isAccountUpdate = key === "ad user update" && workload && lower(options.get("id") ?? "") === lower(workload.account.upn);
  const handled = ["vm identity assign", "vm identity show", "vm identity remove", "keyvault create", "keyvault list", "keyvault secret set", "keyvault secret show", "keyvault secret list"];
  if (!handled.includes(key) && !isWorkloadRole && !isAccountUpdate) return null;
  if (!state.cli.signedIn) return ctx.fail("ERROR: Please run 'az login' to setup account.");
  const sub = state.cli.subscriptionId;
  const current = workloadOf(state);

  if (key.startsWith("vm identity")) {
    const found = findVm(ctx);
    if (found.error) return found.error;
    const vm = found.vm!;
    const existing = current.identities.find((item) => item.vm === vm.name && item.resourceGroup === vm.resourceGroup && item.subscriptionId === sub);
    if (verbs[2] === "show") {
      return ctx.finish(existing ? { principalId: existing.principalId, tenantId: tenantOf(state), type: "SystemAssigned" } : { type: null }, null);
    }
    if (verbs[2] === "remove") {
      if (!existing) return ctx.finish({ type: null }, null);
      const next = { ...state, workload: { ...current, identities: current.identities.filter((item) => item !== existing) } };
      return ctx.finish({ type: null }, null, next);
    }
    const identity = existing ?? { vm: vm.name, resourceGroup: vm.resourceGroup, subscriptionId: sub, principalId: principalIdFor(vm.name) };
    const next = existing ? state : { ...state, workload: { ...current, identities: [...current.identities, identity] } };
    return ctx.finish({ systemAssignedIdentity: identity.principalId, userAssignedIdentities: {} }, null, next);
  }

  if (key === "keyvault create") {
    const name = options.get("name");
    const group = options.get("resource-group");
    if (!name || !group) return ctx.fail("az keyvault create: error: the following arguments are required: --name/-n, --resource-group/-g");
    if (!/^[A-Za-z][A-Za-z0-9-]{1,22}[A-Za-z0-9]$/.test(name)) return ctx.fail(`ERROR: (VaultNameNotValid) The vault name '${name}' is invalid. A vault name must be 3 to 24 characters: letters, numbers and hyphens, starting with a letter.`);
    const rg = state.resourceGroups.find((item) => item.subscriptionId === sub && lower(item.name) === lower(group));
    if (!rg) return ctx.fail(`ERROR: (ResourceGroupNotFound) Resource group '${group}' could not be found.\nCode: ResourceGroupNotFound`);
    if (current.vaults.some((item) => lower(item.name) === lower(name))) return ctx.fail(`ERROR: (VaultAlreadyExists) The vault name '${name}' is already in use. Vault names are globally unique.`);
    const vault: KeyVault = { name, resourceGroup: rg.name, subscriptionId: sub, location: (options.get("location") ?? rg.location).toLowerCase().replace(/\s/g, ""), secrets: {} };
    const next: CloudState = {
      ...state,
      resources: [...state.resources, { name, type: VAULT_TYPE, location: vault.location, resourceGroup: rg.name, subscriptionId: sub, tags: null }],
      workload: { ...current, vaults: [...current.vaults, vault] },
    };
    return ctx.finish(vaultJson(vault), null, next);
  }
  if (key === "keyvault list") {
    return ctx.finish(current.vaults.filter((item) => item.subscriptionId === sub).map(vaultJson), [["name", "Name"], ["location", "Location"], ["resourceGroup", "ResourceGroup"]]);
  }
  if (key.startsWith("keyvault secret")) {
    const vaultName = options.get("vault-name");
    if (!vaultName) return ctx.fail(`az keyvault secret ${verbs[2]}: error: the following arguments are required: --vault-name`);
    const vault = findVault(state, vaultName);
    if (!vault) return ctx.fail(`ERROR: (VaultNotFound) The Vault '${vaultName}' was not found in the current subscription.`);
    const replace = (next: KeyVault): CloudState => ({ ...state, workload: { ...current, vaults: current.vaults.map((item) => (item === vault ? next : item)) } });
    if (verbs[2] === "list") return ctx.finish(Object.keys(vault.secrets).map((name) => secretJson(vault, name, null)), [["name", "Name"]]);
    const name = options.get("name");
    if (!name) return ctx.fail(`az keyvault secret ${verbs[2]}: error: the following arguments are required: --name/-n`);
    if (verbs[2] === "show") {
      if (!(name in vault.secrets)) return ctx.fail(`ERROR: (SecretNotFound) A secret with (name/id) ${name} was not found in this key vault.`);
      return ctx.finish(secretJson(vault, name, vault.secrets[name]), null);
    }
    const value = options.get("value");
    if (!value) return ctx.fail("az keyvault secret set: error: one of the arguments --file --encoding/-e --value is required");
    if (!/^[A-Za-z0-9-]{1,127}$/.test(name)) return ctx.fail(`ERROR: (BadParameter) The secret name '${name}' is not valid. Use letters, numbers and hyphens only.`);
    return ctx.finish(secretJson(vault, name, value), null, replace({ ...vault, secrets: { ...vault.secrets, [name]: value } }));
  }

  if (isAccountUpdate && workload) {
    const password = options.get("password");
    if (!password) return ctx.fail("ERROR: Nothing to update. Pass --password with the new value.");
    if (password.length < 12) return ctx.fail("ERROR: (Request_BadRequest) The password does not meet the length requirement: use at least 12 characters.");
    if (password === workload.account.password || password === workload.account.exposed) return ctx.fail("ERROR: (Request_BadRequest) The new password must be different from the current one.");
    return { state: { ...state, workload: { ...workload, account: { ...workload.account, password } } }, output: "", ok: true };
  }

  // az role assignment create --assignee-object-id <principal id> ...
  const principal = options.get("assignee-object-id")!;
  const identity = current.identities.find((item) => lower(item.principalId) === lower(principal));
  if (!identity) return ctx.fail(`ERROR: Cannot find user or service principal in graph database for '${principal}'. If the assignee is a principal ID, make sure the managed identity is enabled and pass --assignee-principal-type ServicePrincipal.`);
  const type = options.get("assignee-principal-type");
  if (type && lower(type) !== "serviceprincipal") return ctx.fail(`ERROR: (PrincipalTypeMismatch) The principal type '${type}' does not match the object. A managed identity is a ServicePrincipal.`);
  const wanted = options.get("role");
  if (!wanted) return ctx.fail("az role assignment create: error: the following arguments are required: --role");
  const role = ROLES.find((item) => lower(item) === lower(wanted.replace(/^"|"$/g, "")));
  if (!role) return ctx.fail(`ERROR: (RoleDefinitionDoesNotExist) The role definition '${wanted}' could not be found. Known roles in this sim: ${ROLES.join(", ")}.`);
  const scope = (options.get("scope") ?? `/subscriptions/${sub}`).replace(/\/$/, "");
  const scopeOk =
    lower(scope) === lower(`/subscriptions/${sub}`) ||
    state.resourceGroups.some((item) => lower(`/subscriptions/${item.subscriptionId}/resourceGroups/${item.name}`) === lower(scope)) ||
    state.resources.some((item) => lower(rid(item.subscriptionId, item.resourceGroup, item.type, item.name)) === lower(scope));
  if (!scopeOk) return ctx.fail(`ERROR: (MissingSubscription) The scope '${scope}' is not valid. Use a subscription, resource group or resource ID.`);
  if (!canDo(state, USER_NAME, "Microsoft.Authorization/roleAssignments/write", scope)) return ctx.fail(`ERROR: (AuthorizationFailed) The client '${USER_NAME}' does not have authorization to perform action 'Microsoft.Authorization/roleAssignments/write' over scope '${scope}'.`);
  if (state.roleAssignments.some((item) => item.principal === identity.principalId && item.role === role && lower(item.scope) === lower(scope))) return ctx.fail("ERROR: (RoleAssignmentExists) The role assignment already exists.");
  const id = `${scope}/providers/Microsoft.Authorization/roleAssignments/${String(state.roleAssignments.length + 1).padStart(8, "0")}-0000-4000-8000-${identity.principalId.replace(/-/g, "").slice(0, 12)}`;
  const next = { ...state, roleAssignments: [...state.roleAssignments, { id, principal: identity.principalId, role, scope }] };
  return ctx.finish({ id, principalId: identity.principalId, principalType: "ServicePrincipal", roleDefinitionName: role, scope, type: "Microsoft.Authorization/roleAssignments" }, null, next);
}

/** `Select-String -Path file -Pattern regex` over one file. Prints path:line:text like PowerShell. */
export function runSelectString(state: CloudState, line: string): CommandResult {
  const { words } = tokenize(line);
  let path: string | undefined;
  let pattern: string | undefined;
  let caseSensitive = false;
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    if (/^-path$/i.test(word)) path = words[(index += 1)];
    else if (/^-pattern$/i.test(word)) pattern = words[(index += 1)];
    else if (/^-casesensitive(:\$true)?$/i.test(word)) caseSensitive = true;
    else if (/^-casesensitive:\$false$/i.test(word)) caseSensitive = false;
    else if (!word.startsWith("-") && path === undefined) path = word;
    else if (!word.startsWith("-") && pattern === undefined) pattern = word;
  }
  if (!path || pattern === undefined) return { state, output: "Select-String: Cannot bind parameter. Pass -Path <file> and -Pattern <text>.", ok: false };
  const file = path.replace(/^\.[\\/]/, "");
  if (!(file in state.files)) return { state, output: `Select-String: Cannot find path '${path}' because it does not exist.`, ok: false };
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, caseSensitive ? "" : "i");
  } catch {
    return { state, output: `Select-String: Cannot parse the pattern '${pattern}': it is not a valid regular expression.`, ok: false };
  }
  const rows = state.files[file].split("\n").map((text, index) => ({ text, number: index + 1 })).filter((row) => regex.test(row.text));
  return { state, output: rows.map((row) => `${file}:${row.number}:${row.text}`).join("\n"), ok: true };
}

export type ScriptReading = { identity: boolean; credential: boolean };

/** What a script does to sign in, ignoring commented lines. */
export function readScript(text: string): ScriptReading {
  const code = text.split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
  return { identity: /Connect-AzAccount\s+(?:[^\n]*\s)?-Identity\b/i.test(code), credential: /Connect-AzAccount\s+(?:[^\n]*\s)?-Credential\b/i.test(code) };
}

const SCRIPT_STORAGE = "stexports01";
const SCRIPT_VM = "vm-export01";

/** Run a script on the server the way the scheduled task would, from vm-export01. */
export function runScript(state: CloudState, file: string): CommandResult {
  const text = state.files[file];
  if (text === undefined) return { state, output: `.\\${file}: The term '.\\${file}' is not recognized as a name of a cmdlet, function, script file, or executable program.`, ok: false };
  const workload = state.workload;
  if (!workload) return { state, output: `.\\${file}: There is no server to run this script on in this project.`, ok: false };
  const reading = readScript(text);
  const stamp = (signIn: "identity" | "password" | "none", ok: boolean): CloudState => ({ ...state, workload: { ...workload, lastRun: { script: file, signIn, ok } } });
  const header = `Running ${file} on ${SCRIPT_VM} (as the scheduled task)`;
  const uses = /Get-AzStorageBlob/i.test(text) && text.toLowerCase().includes(SCRIPT_STORAGE);
  const listing = ["Name                       Length  LastModified", "nightly-2026-12-19.csv    48213   2026-12-19 23:58", "nightly-2026-12-20.csv    48377   2026-12-20 23:58"].join("\n");
  if (reading.identity) {
    const identity = workload.identities.find((item) => item.vm === SCRIPT_VM);
    if (!identity) return { state: stamp("identity", false), output: `${header}\nConnect-AzAccount: ManagedIdentityCredential authentication unavailable. No Managed Identity endpoint found on ${SCRIPT_VM}. Turn on the VM's managed identity first.`, ok: false };
    if (!uses) return { state: stamp("identity", false), output: `${header}\nSigned in with the managed identity ${identity.principalId}.\nThe script does not read the nightly container in ${SCRIPT_STORAGE} any more.`, ok: false };
    const storage = state.storage.find((item) => item.name === SCRIPT_STORAGE);
    const scope = storage ? rid(storage.subscriptionId, storage.resourceGroup, "Microsoft.Storage/storageAccounts", storage.name) : "";
    if (!canDo(state, identity.principalId, STORAGE_READ, scope)) {
      return { state: stamp("identity", false), output: `${header}\nSigned in with the managed identity ${identity.principalId}.\nGet-AzStorageBlob: This request is not authorized to perform this operation using this permission. (AuthorizationPermissionMismatch)\nThe identity has no role that lets it read blobs in ${SCRIPT_STORAGE}. A new identity has no access until you assign a role.`, ok: false };
    }
    return { state: stamp("identity", true), output: `${header}\nSigned in with the managed identity ${identity.principalId}.\n${listing}`, ok: true };
  }
  if (reading.credential) {
    const match = /\$password\s*=\s*"([^"]*)"/i.exec(text);
    if (!match || match[1] !== workload.account.password) return { state: stamp("password", false), output: `${header}\nConnect-AzAccount: AADSTS50126: Error validating credentials due to invalid username or password.\nThe password in the script is no longer the account's password.`, ok: false };
    return { state: stamp("password", true), output: `${header}\nSigned in as ${workload.account.upn} with a password written in the script.\n${listing}`, ok: true };
  }
  return { state: stamp("none", false), output: `${header}\nGet-AzStorageBlob: Run Connect-AzAccount to login.`, ok: false };
}
