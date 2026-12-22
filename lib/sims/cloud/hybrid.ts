import type { CommandResult } from "./az";
import { renderTable } from "./format";
import { splitOutsideQuotes, tokenize } from "./shell";
import type { AdUser, CloudCopy, CloudState, HybridState } from "./types";

/**
 * Hybrid identity: an on-premises Active Directory, the sync server (the ADSync cmdlets) and the cloud
 * copies it feeds (Microsoft Graph PowerShell). One clock runs the 30-minute cycle, so waiting works too.
 */

export const HYBRID_CMDLETS = [
  "Get-ADUser",
  "Set-ADUser",
  "Move-ADObject",
  "Get-ADPrincipalGroupMembership",
  "Add-ADGroupMember",
  "Remove-ADGroupMember",
  "Get-ADSyncScheduler",
  "Start-ADSyncSyncCycle",
  "Connect-MgGraph",
  "Get-MgUser",
  "Get-MgUserMemberOf",
  "Update-MgUser",
  "Get-MgDomain",
];

export function isHybridCmdlet(name: string) {
  return HYBRID_CMDLETS.some((known) => known.toLowerCase() === name.toLowerCase());
}

export const AD_ROOT = "DC=contoso,DC=com";
/** OUs a user can be moved to. Contractors is real but not selected for sync. */
export const OUS = ["OU=Sales,OU=Staff", "OU=Finance,OU=Staff", "OU=IT,OU=Staff", "OU=Contractors,OU=Staff"].map((ou) => `${ou},${AD_ROOT}`);

type Row = Record<string, string>;
type Out = { rows: Row[]; columns: string[]; list: boolean };

const fail = (state: CloudState, output: string): CommandResult => ({ state, output, ok: false });
const lower = (text: string) => text.trim().toLowerCase();

export function hybridOf(state: CloudState): HybridState {
  if (!state.hybrid) throw new Error("This project has no hybrid state.");
  return state.hybrid;
}

export function formatClock(minutes: number) {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
const iso = (minutes: number) => `2026-12-21T${formatClock(minutes)}:08Z`;
function usTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `12/21/2026 ${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")}:00 ${hour < 12 ? "AM" : "PM"}`;
}

export function dnOf(user: AdUser) {
  return user.dn;
}
export function ouOf(dn: string) {
  return dn.replace(/^CN=[^,]*,/i, "");
}
const groupDn = (name: string) => `CN=${name},OU=Groups,${AD_ROOT}`;

export function inScope(hybrid: HybridState, dn: string) {
  return hybrid.scope.some((ou) => lower(ouOf(dn)) === lower(ou));
}

function findAd(hybrid: HybridState, key: string) {
  const wanted = lower(key);
  return hybrid.adUsers.find((user) => lower(user.sam) === wanted || lower(user.upn) === wanted || lower(user.dn) === wanted || lower(user.name) === wanted);
}

// ---------- the sync engine ----------

function exportToCloud(hybrid: HybridState, minutes: number): HybridState {
  let everDeleted = hybrid.everDeleted;
  const cloud: CloudCopy[] = hybrid.cloud.map((copy) => ({ ...copy }));
  for (const user of hybrid.adUsers) {
    const copy = cloud.find((item) => lower(item.upn) === lower(user.upn));
    if (inScope(hybrid, user.dn)) {
      const groups = user.groups.filter((group) => hybrid.groups.includes(group));
      if (copy) Object.assign(copy, { displayName: user.name, department: user.department, groups, lastSync: iso(minutes), deleted: false });
      else cloud.push({ upn: user.upn, displayName: user.name, immutableId: `new${cloud.length}Zk2mQ9==`, department: user.department, groups, lastSync: iso(minutes), deleted: false });
    } else if (copy && !copy.deleted) {
      copy.deleted = true;
      everDeleted = true;
    }
  }
  return { ...hybrid, cloud, everDeleted };
}

function runCycle(hybrid: HybridState, policy: "Delta" | "Initial", source: "manual" | "scheduled", minutes: number): HybridState {
  const exported = hybrid.scheduler.enabled && !hybrid.scheduler.staging;
  const next = exported ? exportToCloud(hybrid, minutes) : hybrid;
  return { ...next, scheduler: { ...next.scheduler, lastSync: minutes }, runs: [...next.runs, { policy, source, time: formatClock(minutes), exported }] };
}

/** Each command takes a minute. Scheduled delta cycles run when their time arrives. */
function tick(hybrid: HybridState): HybridState {
  let next: HybridState = { ...hybrid, now: hybrid.now + 1 };
  while (next.scheduler.enabled && next.now >= next.scheduler.nextSync) {
    const at = next.scheduler.nextSync;
    next = runCycle(next, "Delta", "scheduled", at);
    next = { ...next, scheduler: { ...next.scheduler, nextSync: at + next.scheduler.intervalMinutes } };
  }
  return next;
}

// ---------- parsing ----------

const SWITCHES = new Set(["passthru", "force", "whatif"]);

function parse(words: string[]) {
  const named = new Map<string, string>();
  const positional: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (/^-[A-Za-z]/.test(word)) {
      const name = word.slice(1).toLowerCase();
      const colon = name.indexOf(":");
      if (colon > 0) {
        named.set(name.slice(0, colon), name.slice(colon + 1));
        continue;
      }
      const next = words[index + 1];
      if (SWITCHES.has(name) || next === undefined || /^-[A-Za-z]/.test(next)) named.set(name, "true");
      else {
        named.set(name, next);
        index += 1;
      }
    } else positional.push(word);
  }
  return { named, positional };
}

const props = (text: string | undefined) => (text ?? "").split(",").map((item) => item.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean);
const pick = (row: Row, name: string) => Object.keys(row).find((key) => lower(key) === lower(name));

function render(out: Out) {
  if (!out.rows.length) return "";
  if (out.list) {
    const width = Math.max(...out.columns.map((column) => column.length));
    return out.rows.map((row) => out.columns.map((column) => `${column.padEnd(width)} : ${row[column] ?? ""}`).join("\n")).join("\n\n");
  }
  return `\n${renderTable(out.columns, out.rows.map((row) => out.columns.map((column) => row[column] ?? "")))}\n`;
}

/** Apply `Select-Object`, `Format-Table` and `Format-List` stages after a cmdlet. */
function pipeline(out: Out, stages: string[]): { out: Out } | { error: string } {
  let current = out;
  for (const stage of stages) {
    const { words, error } = tokenize(stage);
    if (error) return { error };
    const [name, ...rest] = words;
    const { named, positional } = parse(rest);
    if (/^select-object$/i.test(name)) {
      const wanted = props(named.get("property") ?? positional.join(","));
      if (!wanted.length) continue;
      current = { rows: current.rows.map((row) => Object.fromEntries(wanted.map((prop) => [pick(row, prop) ?? prop, row[pick(row, prop) ?? ""] ?? ""]))), columns: wanted.map((prop) => (current.rows[0] ? pick(current.rows[0], prop) : undefined) ?? prop), list: false };
    } else if (/^format-table$/i.test(name) || /^format-list$/i.test(name)) {
      const wanted = props(named.get("property") ?? positional.join(","));
      const columns = wanted.length ? wanted.map((prop) => (current.rows[0] ? pick(current.rows[0], prop) : undefined) ?? prop) : current.columns;
      current = { ...current, columns, list: /^format-list$/i.test(name) };
    } else return { error: `${name}: The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.` };
  }
  return { out: current };
}

// ---------- on-premises Active Directory ----------

const AD_DEFAULT = ["DistinguishedName", "Enabled", "GivenName", "Name", "ObjectClass", "ObjectGUID", "SamAccountName", "Surname", "UserPrincipalName"];

function adRow(user: AdUser, wanted: string[]): Row {
  const [given, ...rest] = user.name.split(" ");
  const row: Row = {
    DistinguishedName: user.dn,
    Enabled: user.enabled ? "True" : "False",
    GivenName: given,
    Name: user.name,
    ObjectClass: "user",
    ObjectGUID: `c7e1a0d2-41b6-4f3a-8d59-${user.sam.padEnd(12, "0").slice(0, 12)}`,
    SamAccountName: user.sam,
    Surname: rest.join(" "),
    UserPrincipalName: user.upn,
  };
  const extra: Row = {
    Department: user.department,
    MemberOf: user.groups.map(groupDn).join("; "),
    Title: "",
  };
  for (const name of wanted) {
    const key = pick(extra, name);
    if (key) row[key] = extra[key];
  }
  return row;
}

function notFound(cmdlet: string, key: string) {
  return `${cmdlet}: Cannot find an object with identity: '${key}' under: '${AD_ROOT}'.`;
}

function replaceUser(hybrid: HybridState, before: AdUser, after: AdUser): HybridState {
  return { ...hybrid, adUsers: hybrid.adUsers.map((user) => (user === before ? after : user)) };
}

function runAd(state: CloudState, cmdlet: string, named: Map<string, string>, positional: string[]): { state: CloudState; out?: Out; error?: string } {
  const hybrid = hybridOf(state);
  const bad = (error: string) => ({ state, error });
  const identity = named.get("identity") ?? positional[0];
  const withHybrid = (next: HybridState) => ({ ...state, hybrid: next });

  switch (cmdlet) {
    case "Get-ADUser": {
      const wanted = props(named.get("properties"));
      const filter = named.get("filter");
      if (!identity && !filter) return bad("Get-ADUser: Cannot process command because of one or more missing mandatory parameters: Filter.");
      let users: AdUser[];
      if (identity) {
        const user = findAd(hybrid, identity);
        if (!user) return bad(notFound(cmdlet, identity));
        users = [user];
      } else {
        const match = /^\s*(\w+)\s+-eq\s+['"]?([^'"]*?)['"]?\s*$/i.exec(filter!);
        if (filter!.trim() !== "*" && !match) return bad("Get-ADUser: The sim understands -Filter * and -Filter \"Department -eq 'Finance'\".");
        users = hybrid.adUsers.filter((user) => !match || lower(adRow(user, ["Department"])[pick(adRow(user, ["Department"]), match[1]) ?? ""] ?? "") === lower(match[2]));
      }
      const columns = [...AD_DEFAULT, ...wanted.map((name) => (name.toLowerCase() === "memberof" ? "MemberOf" : name.toLowerCase() === "department" ? "Department" : name)).filter((name) => ["MemberOf", "Department", "Title"].includes(name))];
      return { state, out: { rows: users.map((user) => adRow(user, wanted)), columns, list: true } };
    }
    case "Set-ADUser": {
      const user = identity ? findAd(hybrid, identity) : undefined;
      if (!identity) return bad("Set-ADUser: Cannot bind argument to parameter 'Identity' because it is null.");
      if (!user) return bad(notFound(cmdlet, identity));
      const department = named.get("department");
      if (department === undefined) return bad("Set-ADUser: Nothing to change. The sim supports -Department.");
      return { state: withHybrid(replaceUser(hybrid, user, { ...user, department })) };
    }
    case "Move-ADObject": {
      const target = named.get("targetpath");
      if (!identity) return bad("Move-ADObject: Cannot bind argument to parameter 'Identity' because it is null.");
      const user = findAd(hybrid, identity);
      if (!user) return bad(`Move-ADObject: Cannot find an object with identity: '${identity}' under: '${AD_ROOT}'.`);
      if (!target) return bad("Move-ADObject: Cannot bind argument to parameter 'TargetPath' because it is null.");
      const ou = OUS.find((item) => lower(item) === lower(target));
      if (!ou) return bad(`Move-ADObject: Directory object not found (the OU '${target}' does not exist).`);
      return { state: withHybrid(replaceUser(hybrid, user, { ...user, dn: `CN=${user.name},${ou}` })) };
    }
    case "Get-ADPrincipalGroupMembership": {
      const user = identity ? findAd(hybrid, identity) : undefined;
      if (!identity) return bad("Get-ADPrincipalGroupMembership: Cannot bind argument to parameter 'Identity' because it is null.");
      if (!user) return bad(notFound(cmdlet, identity));
      const names = ["Domain Users", ...user.groups];
      return { state, out: { rows: names.map((name) => ({ distinguishedName: groupDn(name), GroupCategory: "Security", GroupScope: name === "Domain Users" ? "Global" : "Global", Name: name })), columns: ["distinguishedName", "GroupCategory", "GroupScope", "Name"], list: false } };
    }
    case "Add-ADGroupMember":
    case "Remove-ADGroupMember": {
      const group = identity ? hybrid.groups.find((item) => lower(item) === lower(identity)) : undefined;
      if (!identity) return bad(`${cmdlet}: Cannot bind argument to parameter 'Identity' because it is null.`);
      if (!group) return bad(notFound(cmdlet, identity));
      const members = props(named.get("members"));
      if (!members.length) return bad(`${cmdlet}: Cannot bind argument to parameter 'Members' because it is null.`);
      let next = hybrid;
      for (const key of members) {
        const user = findAd(next, key);
        if (!user) return bad(notFound(cmdlet, key));
        const has = user.groups.includes(group);
        if (cmdlet === "Add-ADGroupMember") {
          if (has) return bad(`${cmdlet}: The specified account name is already a member of the group`);
          next = replaceUser(next, user, { ...user, groups: [...user.groups, group] });
        } else {
          if (!has) return bad(`${cmdlet}: The specified account name is not a member of the group`);
          next = replaceUser(next, user, { ...user, groups: user.groups.filter((item) => item !== group) });
        }
      }
      return { state: withHybrid(next) };
    }
  }
  return bad(`${cmdlet}: not supported in the sim.`);
}

// ---------- the sync server ----------

function runSyncServer(state: CloudState, cmdlet: string, named: Map<string, string>): { state: CloudState; out?: Out; error?: string } {
  const hybrid = hybridOf(state);
  if (cmdlet === "Get-ADSyncScheduler") {
    const s = hybrid.scheduler;
    const interval = `00:${String(s.intervalMinutes).padStart(2, "0")}:00`;
    const row: Row = {
      AllowedSyncCycleInterval: interval,
      CurrentlyEffectiveSyncCycleInterval: interval,
      CustomizedSyncCycleInterval: "",
      NextSyncCyclePolicyType: "Delta",
      NextSyncCycleStartTimeInUTC: usTime(s.nextSync),
      PurgeRunHistoryInterval: "7.00:00:00",
      SyncCycleEnabled: s.enabled ? "True" : "False",
      MaintenanceEnabled: "True",
      StagingModeEnabled: s.staging ? "True" : "False",
      SchedulerSuspended: "False",
      SyncCycleInProgress: "False",
    };
    return { state, out: { rows: [row], columns: Object.keys(row), list: true } };
  }
  const type = named.get("policytype");
  if (!type) return { state, error: "Start-ADSyncSyncCycle: Cannot process command because of one or more missing mandatory parameters: PolicyType." };
  const policy = lower(type) === "delta" ? "Delta" : lower(type) === "initial" ? "Initial" : null;
  if (!policy) return { state, error: `Start-ADSyncSyncCycle: Cannot validate argument on parameter 'PolicyType'. The argument "${type}" does not belong to the set "Delta,Initial" specified by the ValidateSet attribute.` };
  return { state: { ...state, hybrid: runCycle(hybrid, policy, "manual", hybrid.now) }, out: { rows: [{ Result: "Success" }], columns: ["Result"], list: false } };
}

// ---------- the cloud ----------

const GRAPH_NEEDS: Record<string, string[]> = {
  "Get-MgUser": ["User.Read.All", "User.ReadWrite.All"],
  "Get-MgUserMemberOf": ["User.Read.All", "GroupMember.Read.All", "Directory.Read.All"],
  "Update-MgUser": ["User.ReadWrite.All"],
  "Get-MgDomain": ["Domain.Read.All", "Directory.Read.All"],
};

const cloudId = (hybrid: HybridState, copy: CloudCopy) => `8f2b6d10-3a47-4c9e-b5d1-${String(hybrid.cloud.indexOf(copy) + 1).padStart(12, "0")}`;
const groupId = (hybrid: HybridState, name: string) => `b41e9a07-6c2d-4e83-a0f5-${String(hybrid.groups.indexOf(name) + 1).padStart(12, "0")}`;

function findCloud(hybrid: HybridState, key: string) {
  const wanted = lower(key);
  return hybrid.cloud.find((copy) => !copy.deleted && (lower(copy.upn) === wanted || cloudId(hybrid, copy) === wanted));
}

function runCloud(state: CloudState, cmdlet: string, named: Map<string, string>, positional: string[]): { state: CloudState; out?: Out; error?: string } {
  const hybrid = hybridOf(state);
  const bad = (error: string) => ({ state, error });
  if (cmdlet === "Connect-MgGraph") {
    const raw = named.get("scopes") ?? positional[0] ?? "";
    const scopes = raw ? props(raw) : ["User.Read"];
    return { state: { ...state, hybrid: { ...hybrid, graph: { connected: true, scopes } } }, out: { rows: [{ Welcome: "Welcome To Microsoft Graph!", Scopes: scopes.join(", ") }], columns: ["Welcome", "Scopes"], list: true } };
  }
  if (!hybrid.graph.connected) return bad(`${cmdlet}: Authentication needed. Please call Connect-MgGraph.`);
  const needs = GRAPH_NEEDS[cmdlet] ?? [];
  if (!hybrid.graph.scopes.some((scope) => needs.includes(scope))) return bad(`${cmdlet}: Insufficient privileges to complete the operation. Reconnect with Connect-MgGraph -Scopes "${needs[0]}".`);
  if (cmdlet === "Get-MgDomain") {
    return { state, out: { rows: [{ Id: "contoso.com", AuthenticationType: "Managed", IsDefault: "True", IsVerified: "True" }, { Id: "contoso.onmicrosoft.com", AuthenticationType: "Managed", IsDefault: "False", IsVerified: "True" }], columns: ["Id", "AuthenticationType", "IsDefault", "IsVerified"], list: false } };
  }
  const key = named.get("userid") ?? positional[0];
  if (!key) return bad(`${cmdlet}: Cannot bind argument to parameter 'UserId' because it is null.`);
  const copy = findCloud(hybrid, key);
  if (!copy) return bad(`${cmdlet}: Resource '${key}' does not exist or one of its queried reference-property objects are not present.`);
  if (cmdlet === "Update-MgUser") {
    return bad(`${cmdlet}: Unable to update the specified properties for on-premises mastered Directory Sync objects or objects currently undergoing migration.\nChange it in Active Directory and let the sync carry it up.`);
  }
  if (cmdlet === "Get-MgUserMemberOf") {
    const rows = copy.groups.map((name) => ({ Id: groupId(hybrid, name), DeletedDateTime: "", DisplayName: name }));
    const confirmed = copy.groups.includes("Finance-Apps") ? { ...hybrid.confirmed, groups: true } : hybrid.confirmed;
    return { state: { ...state, hybrid: { ...hybrid, confirmed } }, out: { rows, columns: ["Id", "DeletedDateTime", "DisplayName"], list: false } };
  }
  const requested = props(named.get("property"));
  const all: Row = {
    DisplayName: copy.displayName,
    Id: cloudId(hybrid, copy),
    Mail: copy.upn,
    UserPrincipalName: copy.upn,
    Department: copy.department,
    OnPremisesSyncEnabled: "True",
    OnPremisesImmutableId: copy.immutableId,
    OnPremisesLastSyncDateTime: copy.lastSync,
  };
  const keep = new Set(["displayname", "id", "mail", "userprincipalname", ...requested.map(lower)]);
  const row = Object.fromEntries(Object.entries(all).map(([name, value]) => [name, keep.has(lower(name)) ? value : ""]));
  const shown = requested.some((name) => lower(name) === "department");
  const confirmed = shown && copy.department === "Finance" ? { ...hybrid.confirmed, department: true } : hybrid.confirmed;
  return { state: { ...state, hybrid: { ...hybrid, confirmed } }, out: { rows: [row], columns: ["DisplayName", "Id", "Mail", "UserPrincipalName"], list: false } };
}

/** Run one hybrid-identity pipeline. */
export function runHybrid(state: CloudState, line: string): CommandResult {
  const [first, ...later] = splitOutsideQuotes(line, "|").map((stage) => stage.trim()).filter(Boolean);
  const { words, error } = tokenize(first);
  if (error) return fail(state, error);
  const [name, ...rest] = words;
  const cmdlet = HYBRID_CMDLETS.find((known) => known.toLowerCase() === name.toLowerCase())!;
  const { named, positional } = parse(rest);
  const result = /ADSync/.test(cmdlet) ? runSyncServer(state, cmdlet, named) : /Mg/.test(cmdlet) ? runCloud(state, cmdlet, named, positional) : runAd(state, cmdlet, named, positional);
  if (result.error) return fail(state, result.error);
  let next = result.state;
  next = { ...next, hybrid: tick(hybridOf(next)) };
  if (!result.out) {
    if (later.length) return fail(state, `${later[0].split(/\s+/)[0]}: The ${cmdlet} command produced no output to pass on.`);
    return { state: next, output: "", ok: true };
  }
  const shaped = pipeline(result.out, later);
  if ("error" in shaped) return fail(state, shaped.error);
  return { state: next, output: render(shaped.out), ok: true };
}

/** Contoso's on-premises directory and the sync that feeds the cloud, with Chris still in Sales. */
export function createHybridState(): HybridState {
  const user = (sam: string, name: string, ou: string, department: string, groups: string[]): AdUser => ({ sam, name, upn: `${sam}@contoso.com`, dn: `CN=${name},OU=${ou},OU=Staff,${AD_ROOT}`, department, enabled: true, groups });
  const adUsers = [
    user("chris", "Chris Okoye", "Sales", "Sales", ["Sales-Apps"]),
    user("grace", "Grace Liu", "IT", "IT", []),
    user("priya", "Priya Shah", "Finance", "Finance", ["Finance-Apps"]),
  ];
  const groups = ["Sales-Apps", "Finance-Apps"];
  const synced: CloudCopy[] = adUsers.map((item, index) => ({ upn: item.upn, displayName: item.name, immutableId: ["k9QpX2mR7ehDfA1ZtC0o3w==", "Qm4vT8nB1yXcL0sJh2uKpA==", "Zx7eD3wH9aRfN5tM1bGq6g=="][index], department: item.department, groups: item.groups, lastSync: "2026-12-21T09:12:08Z", deleted: false }));
  return {
    adUsers,
    groups,
    scope: OUS.slice(0, 3),
    scheduler: { enabled: true, staging: false, intervalMinutes: 30, lastSync: 9 * 60 + 12, nextSync: 9 * 60 + 42 },
    now: 9 * 60 + 35,
    cloud: synced,
    runs: [],
    everDeleted: false,
    graph: { connected: false, scopes: [] },
    confirmed: { department: false, groups: false },
  };
}
