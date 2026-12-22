import { domainDn, userDn } from "./adadmin";
import { padRight } from "./format";
import { tokenize } from "./parse";
import type { AdUser, HybridState, MachineState } from "./types";

// Microsoft Entra Connect Sync on a member server: the wizard's choices (scope, sign-in method, Seamless SSO), the sync
// cycle, and the export errors a first sync meets. The wizard itself is not simulated: Install-EntraConnect stands in for it,
// and Get-ADSyncError and Get-EntraSyncedUser stand in for the Synchronization Service Manager and the Entra admin center
// (none of the three are Microsoft cmdlets). The ADSync scheduler and password sync cmdlets, Get-AzureADSSOStatus and the
// Active Directory cmdlets are the real names. Only machines with state.hybrid use it.

export type HybridResult = { state: MachineState; lines: string[] };

export const ROUTABLE_SUFFIX = "harborline.com";
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const COMMANDS = ["import-module", "install-entraconnect", "get-adsyncscheduler", "set-adsyncscheduler", "start-adsyncsynccycle", "get-adsyncconnector", "get-adsyncaadpasswordsyncconfiguration", "get-adsyncaadcompanyfeature", "get-azureadssostatus", "get-adsyncerror", "get-entrasynceduser"];

export function defaultHybrid(): HybridState {
  return { installed: false, mode: "Custom", ous: [], signIn: "None", sso: false, cloud: [], errors: [], syncs: 0, needsFull: false, lastPolicy: null };
}

export function isHybridStatement(state: MachineState, statement: string) {
  if (!state.hybrid) return false;
  const first = (tokenize(statement.trim())[0] ?? "").toLowerCase();
  if (first === "import-module") return /\badsync\b/i.test(statement);
  return COMMANDS.includes(first);
}

export function inScope(state: MachineState, ous: string[], user: AdUser) {
  const dn = userDn(user).toLowerCase();
  return ous.some((ou) => dn.endsWith(`,${ou.toLowerCase()}`));
}

// The export errors the in-scope accounts would hit right now.
export function pendingErrors(state: MachineState, ous: string[]) {
  const users = (state.directory?.objects?.users ?? []).filter((user) => inScope(state, ous, user));
  const errors: HybridState["errors"] = [];
  for (const user of users) {
    if (!user.upn) continue;
    if (!/@[^@]+\.[a-z]{2,}$/i.test(user.upn) || /\.local$/i.test(user.upn)) {
      errors.push({ sam: user.sam, attribute: "UserPrincipalName", value: user.upn, type: "InvalidSoftMatch", detail: "The UPN suffix is not a verified domain in the tenant, so the object cannot be exported." });
    } else if (users.some((other) => other.sam !== user.sam && other.upn && eq(other.upn, user.upn))) {
      errors.push({ sam: user.sam, attribute: "UserPrincipalName", value: user.upn, type: "AttributeValueMustBeUnique", detail: "Another object already holds this UserPrincipalName." });
    }
  }
  return errors;
}

function runSync(state: MachineState, policy: "Initial" | "Delta") {
  const next = structuredClone(state);
  const hybrid = next.hybrid!;
  const users = (next.directory?.objects?.users ?? []).filter((user) => inScope(next, hybrid.ous, user));
  const errors = pendingErrors(next, hybrid.ous);
  const bad = new Set(errors.map((error) => error.sam));
  const cloud = hybrid.cloud.filter((entry) => policy === "Delta" || users.some((user) => user.sam === entry.sam));
  for (const user of users) {
    if (bad.has(user.sam)) continue;
    const existing = cloud.find((entry) => entry.sam === user.sam);
    if (existing) existing.upn = user.upn;
    else cloud.push({ sam: user.sam, name: user.name, upn: user.upn });
  }
  hybrid.cloud = cloud;
  hybrid.errors = errors;
  hybrid.syncs += 1;
  hybrid.lastPolicy = policy;
  if (policy === "Initial") hybrid.needsFull = false;
  return next;
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

function option(text: string, name: string) {
  const item = `(?:"[^"]*"|'[^']*'|[^\\s|,"']+)`;
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+(${item}(?:\\s*,\\s*${item})*)`, "i"));
  return match ? match[1] : undefined;
}

const unquote = (value: string) => value.replace(/^["']|["']$/g, "");
const names = (value: string) => (value.match(/"[^"]*"|'[^']*'|[^,\s]+/g) ?? []).map(unquote).filter(Boolean);
const missing = (label: string) => ({ lines: [`${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`] });

export function hybridStatement(state: MachineState, statement: string): HybridResult | null {
  if (!isHybridStatement(state, statement)) return null;
  const hybrid = state.hybrid!;
  const text = statement.trim();
  const command = (tokenize(text)[0] ?? "").toLowerCase();
  const fail = (label: string, message: string): HybridResult => ({ state, lines: [`${label} : ${message}`] });
  if (/\|/.test(text)) return { state, lines: ["This pipeline is not supported here. Run the cmdlet on its own."] };
  const label = tokenize(text)[0];
  const onlyInstalled = (): HybridResult | null => (hybrid.installed ? null : { state, ...missing(label) });

  if (command === "import-module") {
    if (!hybrid.installed) return fail("Import-Module", "The specified module 'ADSync' was not loaded because no valid module file was found in any module directory.");
    return { state, lines: [] };
  }

  if (command === "install-entraconnect") {
    const mode = option(text, "Settings") ?? "Custom";
    if (!/^(express|custom)$/i.test(mode)) return fail("Install-EntraConnect", `Cannot validate argument on parameter 'Settings'. The argument "${mode}" does not belong to the set "Express,Custom".`);
    const express = /^express$/i.test(mode);
    let signIn: HybridState["signIn"] = "PHS";
    const signInText = option(text, "SignInMethod");
    if (signInText !== undefined && !express) {
      const value = signInText.toLowerCase().replace(/["'\s-]/g, "");
      if (["phs", "passwordhashsync", "passwordhashsynchronization"].includes(value)) signIn = "PHS";
      else if (["pta", "passthrough", "passthroughauthentication"].includes(value)) signIn = "PTA";
      else if (["federation", "adfs"].includes(value)) signIn = "Federation";
      else return fail("Install-EntraConnect", `Cannot validate argument on parameter 'SignInMethod'. The argument "${signInText}" does not belong to the set "PHS,PTA,Federation".`);
    }
    const domain = domainDn(state.domain ?? "");
    const objects = state.directory?.objects;
    let ous = [domain];
    const ouText = option(text, "OU");
    if (ouText !== undefined && !express) {
      ous = names(ouText);
      const unknown = ous.find((ou) => !objects?.ous.some((known) => eq(known, ou)));
      if (unknown) return fail("Install-EntraConnect", `The organizational unit '${unknown}' was not found in ${state.domain}. Check the distinguished name.`);
    }
    const sso = express ? false : /^\$?true$/i.test(unquote(option(text, "EnableSeamlessSso") ?? "$false"));
    const next = structuredClone(state);
    const target = next.hybrid!;
    const wasInstalled = target.installed;
    const narrower = wasInstalled && JSON.stringify(ous) !== JSON.stringify(target.ous);
    target.installed = true;
    target.mode = express ? "Express" : "Custom";
    target.ous = ous;
    target.signIn = signIn;
    target.sso = sso;
    const lines = [wasInstalled ? "Microsoft Entra Connect configuration changed." : "Microsoft Entra Connect Sync installed and configured on " + state.hostname + ".", `Settings: ${target.mode}. Sign-in method: ${signIn === "PHS" ? "Password hash synchronization" : signIn === "PTA" ? "Pass-through authentication" : "Federation with AD FS"}. Seamless single sign-on: ${sso ? "enabled" : "not enabled"}.`, "Synchronization scope: " + ous.join("; ")];
    if (narrower) {
      target.needsFull = true;
      lines.push("The filtering changed. Run Start-ADSyncSyncCycle -PolicyType Initial for the new scope to take effect: a delta sync only exports changes.");
      return { state: next, lines };
    }
    const synced = runSync(next, "Initial");
    return { state: synced, lines: [...lines, "Initial synchronization completed. Run Get-ADSyncError to see objects that did not export."] };
  }

  const gate = onlyInstalled();
  if (gate) return gate;

  if (command === "get-adsyncscheduler" || command === "set-adsyncscheduler") {
    if (command === "set-adsyncscheduler") return fail("Set-ADSyncScheduler", "This simulation keeps the default 30-minute cycle. Use Start-ADSyncSyncCycle to sync now.");
    return { state, lines: ["", "AllowedSyncCycleInterval            : 00:30:00", "CurrentlyEffectiveSyncCycleInterval : 00:30:00", "CustomizedSyncCycleInterval         :", `NextSyncCyclePolicyType             : ${hybrid.needsFull ? "Initial" : "Delta"}`, "PurgeRunHistoryInterval             : 7.00:00:00", "SyncCycleEnabled                    : True", "MaintenanceEnabled                  : True", "StagingModeEnabled                  : False", "SchedulerSuspended                  : False", "SyncCycleInProgress                 : False", ""] };
  }

  if (command === "start-adsyncsynccycle") {
    const policy = option(text, "PolicyType");
    if (policy === undefined) return fail("Start-ADSyncSyncCycle", "Missing an argument for parameter 'PolicyType'. Specify a parameter of type 'Microsoft.IdentityManagement.PowerShell.ObjectModel.SynchronizationPolicyType' and try again.");
    const kind = /^initial$/i.test(policy) ? "Initial" : /^delta$/i.test(policy) ? "Delta" : null;
    if (!kind) return fail("Start-ADSyncSyncCycle", `Cannot bind parameter 'PolicyType'. Cannot convert value "${policy}" to type "SynchronizationPolicyType". Error: "Unable to match the identifier name ${policy} to a valid enumerator name. Specify one of the following enumerator names and try again: Delta, Initial"`);
    return { state: runSync(state, kind), lines: ["", "Result", "------", "Success", ""] };
  }

  if (command === "get-adsyncconnector") {
    return { state, lines: table(["Name", "Type", "Scope"], [[state.domain ?? "", "AD", hybrid.ous.join("; ")], [`${(state.domain ?? "").split(".")[0]}.onmicrosoft.com - AAD`, "Extensible2", "All"]]) };
  }

  if (command === "get-adsyncaadpasswordsyncconfiguration") {
    const source = option(text, "SourceConnector");
    if (!source) return fail("Get-ADSyncAADPasswordSyncConfiguration", "Cannot process command because of one or more missing mandatory parameters: SourceConnector.");
    if (!eq(unquote(source), state.domain ?? "")) return fail("Get-ADSyncAADPasswordSyncConfiguration", `The connector '${unquote(source)}' was not found. Run Get-ADSyncConnector to list them.`);
    return { state, lines: ["", `Enabled : ${hybrid.signIn === "PHS" ? "True" : "False"}`, ""] };
  }

  if (command === "get-adsyncaadcompanyfeature") {
    return { state, lines: ["", `PasswordHashSync            : ${hybrid.signIn === "PHS"}`, "DeviceWriteback             : False", "UserWriteback               : False", "GroupWriteback              : False", "PasswordWriteback           : False", ""] };
  }

  if (command === "get-azureadssostatus") {
    return { state, lines: ["", `Seamless single sign-on : ${hybrid.sso ? "Enabled" : "Disabled"}`, `Forest                  : ${hybrid.sso ? state.domain : "-"}`, ""] };
  }

  if (command === "get-adsyncerror") {
    if (hybrid.errors.length === 0) return { state, lines: hybrid.syncs === 0 ? ["No synchronization has run yet."] : ["No export errors."] };
    return { state, lines: table(["Account", "Error", "Attribute", "Value"], hybrid.errors.map((error) => [error.sam, error.type, error.attribute, error.value])).concat(hybrid.errors.map((error) => `${error.sam}: ${error.detail}`), [""]) };
  }

  // Get-EntraSyncedUser
  if (hybrid.cloud.length === 0) return { state, lines: ["No synchronized users in the tenant."] };
  return { state, lines: table(["DisplayName", "UserPrincipalName", "OnPremisesSyncEnabled"], hybrid.cloud.map((entry) => [entry.name, entry.upn, "True"])) };
}
