import { option, splitPipe, table, writeFile } from "./adcs";
import { objectsOf } from "./adadmin";
import { tokenize } from "./parse";
import type { MachineState, MdiAlert, MdiExclusion, MdiLogon, MdiSensor, MdiState } from "./types";

// Triaging an identity alert the way Defender for Identity (MDI) and Defender for Endpoint present it: the sensor list
// and its health, the incident's alerts and their classification, an IdentityLogonEvents-style look at an account's
// sign-ins, containing the account and the machine, and narrow alert exclusions. Get-MDISensor, Install-MDISensor,
// Get-MDIAlert, Set-MDIAlert, Get-IdentityLogon, Invoke-MachineIsolation, Get-MDIExclusion and Add-MDIExclusion stand in
// for the portal (they are not Microsoft cmdlets); Set-MDIConfiguration is the real DefenderForIdentity cmdlet.
// Only machines with state.mdi use it.

export type MdiResult = { state: MachineState; lines: string[] };

export const ALERT_TYPES = {
  dns: "Network mapping reconnaissance (DNS)",
  pth: "Suspected identity theft (pass-the-hash)",
  dcsync: "Replication of password data (DCSync)",
} as const;
const ALIASES: Record<string, string> = {
  dns: ALERT_TYPES.dns,
  dnsrecon: ALERT_TYPES.dns,
  pth: ALERT_TYPES.pth,
  passthehash: ALERT_TYPES.pth,
  dcsync: ALERT_TYPES.dcsync,
};
const CLASSES = ["TruePositive", "BenignTruePositive", "FalsePositive"];

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function sensorHealth(sensor: MdiSensor) {
  if (!sensor.installed) return "No sensor";
  return sensor.auditOk ? "Healthy" : "Missing audit settings";
}

export function defaultMdi(): MdiState {
  const sensor = (dc: string, site: string, installed: boolean, auditOk: boolean): MdiSensor => ({ dc, site, installed, auditOk });
  const alert = (fields: Omit<MdiAlert, "classification" | "note">): MdiAlert => ({ ...fields, classification: "", note: "" });
  const logon = (account: string, device: string, logonType: string, protocol: string, count: number): MdiLogon => ({ account, device, logonType, protocol, count });
  return {
    sensors: [sensor("HQ-DC01", "Head office", true, true), sensor("HQ-DC02", "Head office", true, false), sensor("BR-DC03", "Branch (read-only)", false, false)],
    alerts: [
      alert({ id: 1, incident: 8812, severity: "High", phase: "Lateral movement", name: ALERT_TYPES.pth, account: "svc-backup", source: "WKS-0417", targets: ["HQ-APP01", "HQ-FS01", "HQ-SQL02"], time: "02:11-02:19 UTC", detail: "NTLM authentication, no prior history for this account on these servers" }),
      alert({ id: 2, incident: 8812, severity: "Medium", phase: "Reconnaissance", name: ALERT_TYPES.dns, account: "", source: "WKS-0417", targets: [], time: "01:52 UTC", detail: "DNS zone transfer attempts and name enumeration from a workstation" }),
    ],
    logons: [
      logon("svc-backup", "HQ-BK01", "Interactive", "Kerberos", 168),
      logon("svc-backup", "WKS-0417", "Interactive", "NTLM", 3),
      logon("svc-backup", "HQ-APP01", "Network", "NTLM", 2),
      logon("svc-backup", "HQ-FS01", "Network", "NTLM", 2),
      logon("svc-backup", "HQ-SQL02", "Network", "NTLM", 2),
      logon("tbrooks", "ACC-PC07", "Interactive", "Kerberos", 41),
      logon("tbrooks", "HQ-FS01", "Network", "Kerberos", 38),
      logon("mpatel", "HQ-DC01", "Network", "Kerberos", 12),
    ],
    computers: ["WKS-0417", "HQ-APP01", "HQ-FS01", "HQ-SQL02", "HQ-BK01", "ACC-PC07", "HQ-DC01", "HQ-DC02", "BR-DC03"],
    isolated: [],
    hunted: [],
    exclusions: [],
  };
}

export function isMdiStatement(state: MachineState, statement: string) {
  if (!state.mdi) return false;
  return /^(get-mdisensor|install-mdisensor|set-mdiconfiguration|get-mdialert|set-mdialert|get-identitylogon|invoke-machineisolation|get-mdiexclusion|add-mdiexclusion)\b/i.test(statement.trim());
}

function alertTypeOf(value: string) {
  const key = value.toLowerCase().replace(/[^a-z]/g, "");
  if (ALIASES[key]) return ALIASES[key];
  return Object.values(ALERT_TYPES).find((name) => eq(name, value));
}

// An exclusion is broad when it hides every alert type, a whole range of addresses, an identity (privileged or not)
// or a detection that should always be read.
function isBroad(alertType: string, source: string, account: string) {
  if (account) return true;
  if (alertType === "All") return true;
  if (alertType !== ALERT_TYPES.dns) return true;
  return !source || /[/*]/.test(source) || !/^(\d{1,3}(\.\d{1,3}){3}|[a-z][\w-]*)$/i.test(source);
}

export function mdiStatement(state: MachineState, statement: string, now: string, cwd = "C:\\"): MdiResult | null {
  if (!isMdiStatement(state, statement)) return null;
  const mdi = state.mdi!;
  const stages = splitPipe(statement.trim());
  const head = stages[0];
  const out = stages.slice(1);
  const command = (tokenize(head)[0] ?? "").toLowerCase();
  const fail = (label: string, message: string): MdiResult => ({ state, lines: [`${label} : ${message}`] });
  const finish = (lines: string[]): MdiResult => {
    if (out.length === 0) return { state, lines };
    if (out.length === 1 && /^out-file\b/i.test(out[0])) return writeFile(state, lines, out[0], cwd, now);
    return { state, lines: [`${out[0].split(/\s/)[0]} : This pipeline stage is not supported here. Use Out-File to save the output.`] };
  };
  const positional = () => tokenize(head).slice(1).find((token) => !token.startsWith("-"))?.replace(/^["']|["']$/g, "");
  const clone = () => {
    const next = structuredClone(state);
    return { next, mdi: next.mdi! };
  };

  if (command === "get-mdisensor") {
    return finish(table(["Domain controller", "Site", "Sensor", "Health"], mdi.sensors.map((item) => [item.dc, item.site, item.installed ? "Installed" : "Not installed", sensorHealth(item)])));
  }

  if (command === "install-mdisensor") {
    const name = option(head, "ComputerName") ?? positional();
    if (!name) return fail("Install-MDISensor", "Cannot process command because of one or more missing mandatory parameters: ComputerName.");
    const index = mdi.sensors.findIndex((item) => eq(item.dc, name));
    if (index < 0) return fail("Install-MDISensor", `'${name}' is not a domain controller in this domain. Run Get-MDISensor to list them.`);
    if (mdi.sensors[index].installed) return fail("Install-MDISensor", `${mdi.sensors[index].dc} already has a sensor.`);
    const { next, mdi: copy } = clone();
    copy.sensors[index].installed = true;
    return { state: next, lines: [`Sensor installed on ${mdi.sensors[index].dc}. It reports to the service over HTTPS.`, "Check Get-MDISensor: a sensor can run and still show a health issue until auditing is configured."] };
  }

  if (command === "set-mdiconfiguration") {
    const mode = option(head, "Mode");
    const configuration = option(head, "Configuration");
    if (!mode) return fail("Set-MDIConfiguration", "Cannot process command because of one or more missing mandatory parameters: Mode.");
    if (!eq(mode, "Domain")) return fail("Set-MDIConfiguration", `Cannot validate argument on parameter 'Mode'. The simulation supports Domain only.`);
    if (!configuration || !eq(configuration, "All")) return fail("Set-MDIConfiguration", "Cannot process command because of one or more missing mandatory parameters: Configuration. Use -Configuration All.");
    const { next, mdi: copy } = clone();
    copy.sensors.forEach((item) => (item.auditOk = true));
    return { state: next, lines: ["Advanced audit policy and object auditing for Defender for Identity are now configured in the domain.", "Sensors pick up the change at their next health check."] };
  }

  if (command === "get-mdialert") {
    const id = option(head, "Id") ?? positional();
    if (id !== undefined) {
      const found = mdi.alerts.find((item) => String(item.id) === id);
      if (!found) return fail("Get-MDIAlert", `No alert with Id '${id}'.`);
      return finish(["", `Id             : ${found.id}`, `Incident       : ${found.incident}`, `Severity       : ${found.severity}`, `Phase          : ${found.phase}`, `Name           : ${found.name}`, `Account        : ${found.account || "(none)"}`, `Source         : ${found.source}`, `Targets        : ${found.targets.join(", ") || "(none)"}`, `Time           : ${found.time}`, `Detail         : ${found.detail}`, `Classification : ${found.classification || "Unclassified"}`, `Note           : ${found.note || ""}`, ""]);
    }
    return finish(table(["Id", "Incident", "Severity", "Phase", "Name", "Account", "Source", "Classification"], mdi.alerts.map((item) => [String(item.id), String(item.incident), item.severity, item.phase, item.name, item.account || "-", item.source, item.classification || "Unclassified"])));
  }

  if (command === "set-mdialert") {
    const id = option(head, "Id");
    if (!id) return fail("Set-MDIAlert", "Cannot process command because of one or more missing mandatory parameters: Id.");
    const index = mdi.alerts.findIndex((item) => String(item.id) === id);
    if (index < 0) return fail("Set-MDIAlert", `No alert with Id '${id}'.`);
    const classification = option(head, "Classification");
    if (!classification) return fail("Set-MDIAlert", "Cannot process command because of one or more missing mandatory parameters: Classification.");
    const known = CLASSES.find((item) => eq(item, classification));
    if (!known) return fail("Set-MDIAlert", `Cannot validate argument on parameter 'Classification'. The argument "${classification}" does not belong to the set "${CLASSES.join(",")}".`);
    const note = option(head, "Note") ?? "";
    const { next, mdi: copy } = clone();
    copy.alerts[index].classification = known;
    copy.alerts[index].note = note;
    return { state: next, lines: [] };
  }

  if (command === "get-identitylogon") {
    const account = option(head, "AccountName") ?? positional();
    if (!account) return fail("Get-IdentityLogon", "Cannot process command because of one or more missing mandatory parameters: AccountName.");
    const rows = mdi.logons.filter((item) => eq(item.account, account));
    const next = structuredClone(state);
    if (rows.length > 0 && !next.mdi!.hunted.some((item) => eq(item, account))) next.mdi!.hunted.push(rows[0].account);
    const header = [`IdentityLogonEvents (simulation), last 7 days, AccountName == "${account}"`];
    const lines = rows.length === 0 ? [...header, "", "No sign-ins found for that account."] : [...header, ...table(["DeviceName", "LogonType", "Protocol", "Count"], rows.map((item) => [item.device, item.logonType, item.protocol, String(item.count)]))];
    if (out.length === 0) return { state: next, lines };
    if (out.length === 1 && /^out-file\b/i.test(out[0])) return writeFile(next, lines, out[0], cwd, now);
    return { state, lines: [`${out[0].split(/\s/)[0]} : This pipeline stage is not supported here. Use Out-File to save the output.`] };
  }

  if (command === "invoke-machineisolation") {
    const name = option(head, "ComputerName") ?? positional();
    if (!name) return fail("Invoke-MachineIsolation", "Cannot process command because of one or more missing mandatory parameters: ComputerName.");
    const known = mdi.computers.find((item) => eq(item, name));
    if (!known) return fail("Invoke-MachineIsolation", `The computer '${name}' is not onboarded.`);
    if (mdi.sensors.some((item) => eq(item.dc, known))) return fail("Invoke-MachineIsolation", `${known} is a domain controller. Isolating it would stop authentication for the whole domain, so the action is refused.`);
    if (mdi.isolated.some((item) => eq(item, known))) return fail("Invoke-MachineIsolation", `${known} is already isolated.`);
    const { next, mdi: copy } = clone();
    copy.isolated.push(known);
    return { state: next, lines: [`${known} is isolated from the network. It can still reach the security service, and the memory and disk are untouched.`] };
  }

  if (command === "get-mdiexclusion") {
    if (mdi.exclusions.length === 0) return finish(["", "No exclusions are configured. Every detection is on for every account and computer."]);
    return finish(table(["Id", "Alert type", "Source", "Account", "Reason", "Approver", "Review date"], mdi.exclusions.map((item) => [String(item.id), item.alertType, item.source || "-", item.account || "-", item.reason, item.approver, item.reviewDate])));
  }

  // Add-MDIExclusion
  const rawType = option(head, "AlertType");
  if (!rawType) return fail("Add-MDIExclusion", "Cannot process command because of one or more missing mandatory parameters: AlertType.");
  const alertType = eq(rawType, "All") ? "All" : alertTypeOf(rawType);
  if (!alertType) return fail("Add-MDIExclusion", `Unknown alert type '${rawType}'. Use one of: ${Object.values(ALERT_TYPES).map((name) => `"${name}"`).join(", ")}, or All.`);
  const source = option(head, "Source") ?? "";
  const account = option(head, "Account") ?? "";
  const reason = option(head, "Reason") ?? "";
  const approver = option(head, "Approver") ?? "";
  const reviewDate = option(head, "ReviewDate") ?? "";
  if (!source && !account) return fail("Add-MDIExclusion", "Name what to exclude: -Source (an address or computer) or -Account.");
  if (!reason) return fail("Add-MDIExclusion", "Every exclusion needs a written -Reason.");
  if (!approver) return fail("Add-MDIExclusion", "Every exclusion needs an -Approver.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewDate)) return fail("Add-MDIExclusion", "Every exclusion needs a -ReviewDate in the form YYYY-MM-DD.");
  const { next, mdi: copy } = clone();
  const entry: MdiExclusion = { id: copy.exclusions.length + 1, alertType, source, account, reason, approver, reviewDate, broad: isBroad(alertType, source, account) };
  copy.exclusions.push(entry);
  return { state: next, lines: [`Exclusion ${entry.id} added: ${alertType === "All" ? "all alert types" : alertType}, ${source ? `source ${source}` : `account ${account}`}. Review it by ${reviewDate}.`] };
}

export function userOf(state: MachineState, sam: string) {
  if (!state.directory?.objects) return undefined;
  return objectsOf(state).users.find((item) => eq(item.sam, sam));
}
