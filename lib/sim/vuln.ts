import { padRight } from "./format";
import { splitStatements, tokenize } from "./parse";
import type { MachineState, VulnDecision, VulnHost, VulnScan, VulnState } from "./types";

// Vulnerability management from a scan server (SCAN01): a stand-in for the scanner console ("hlscan", a HackLynx simulation
// command, not a real product), plus the Windows commands that fix what the scan reports, run on the target servers with
// Invoke-Command. The scanner only signs in to a server when the real prerequisites hold: SMB reachable from the scanner,
// Remote Registry running, and a working scan account. Only machines with state.vuln use it.

export type VulnResult = { state: MachineState; lines: string[] };

export const SCAN_POLICY = "Credentialed Patch Audit";
export const BASIC_POLICY = "Basic Network Scan";
export const POLICIES = [SCAN_POLICY, BASIC_POLICY];
export const SCAN_ACCOUNT = "svc-scan";
export const DOMAIN_PASSWORD = "Sc@n-Domain-2026";
export const DB_STALE = "Old-Sc@n-Pass-1";

export type VulnFinding = {
  id: string;
  host: string;
  title: string;
  cvss: number;
  exposure: string;
  kev: boolean;
  // Only found when the scan signed in to the server.
  creds: boolean;
  evidence: string;
  solution: string;
  // The correct priority from CVSS, exploitation, exposure and asset value (lesson 4); null when it is a different decision.
  action: "First" | "Soon" | "Schedule" | null;
};

export const FINDINGS: VulnFinding[] = [
  {
    id: "F1",
    host: "HQ-WEB01",
    title: "Remote code execution in the web server role",
    cvss: 7.5,
    exposure: "Internet-facing",
    kev: true,
    creds: false,
    evidence: "Web server banner on TCP 443 matches a version listed as vulnerable. Seen exploited in attacks (CISA KEV).",
    solution: "Install KB5099001 (wusa on HQ-WEB01), then rescan.",
    action: "First",
  },
  {
    id: "F2",
    host: "HQ-FS01",
    title: "Missing cumulative update (one update clears 31 findings)",
    cvss: 8.8,
    exposure: "Internal (holds the finance share)",
    kev: false,
    creds: true,
    evidence: "Installed updates read over the network: KB5099002 is missing. The update replaces the files behind 31 separate findings.",
    solution: "Install KB5099002 (wusa on HQ-FS01) and restart, then rescan.",
    action: "Soon",
  },
  {
    id: "F3",
    host: "HQ-APP02",
    title: "SMBv1 is enabled",
    cvss: 8.1,
    exposure: "Internal",
    kev: false,
    creds: true,
    evidence: "Registry read over the network: the SMB server setting EnableSMB1Protocol is True.",
    solution: "Set-SmbServerConfiguration -EnableSMB1Protocol $false on HQ-APP02, then rescan.",
    action: "Soon",
  },
  {
    id: "F4",
    host: "LAB-TEST01",
    title: "Remote code execution in an old lab tool",
    cvss: 9.8,
    exposure: "Isolated test VLAN, no data",
    kev: false,
    creds: false,
    evidence: "Service banner on TCP 8443 matches the vulnerable version. The test VLAN has no route to the office network and holds no data.",
    solution: "Upgrade the lab tool at the next lab rebuild.",
    action: "Schedule",
  },
  {
    id: "F5",
    host: "HQ-OLD01",
    title: "Unsupported vendor software, no patch the vendor allows",
    cvss: 9.0,
    exposure: "Internal (shipping label printing)",
    kev: false,
    creds: false,
    evidence: "Service banner on TCP 9100 shows the vendor's last supported build. The vendor does not allow patching the host.",
    solution: "Risk acceptance with a compensating control and a review date, or replace the system.",
    action: null,
  },
  {
    id: "F6",
    host: "HQ-DB01",
    title: "Possible missing update KB5088888 (unconfirmed: the scan could not sign in)",
    cvss: 7.8,
    exposure: "Internal",
    kev: false,
    creds: false,
    evidence: "Network-only guess from a version banner. Credentialed checks failed on this host, so the scanner could not read the installed updates.",
    solution: "Confirm on the server (Get-HotFix) before acting.",
    action: null,
  },
];

export const REGISTER = "C:\\IT\\scan-notes.txt";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const unquote = (value: string) => value.replace(/^["']|["']$/g, "");
const bool = (value: boolean) => (value ? "True" : "False");

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s]+)`, "i"));
  return match ? unquote(match[1]) : undefined;
}

export const findHost = (vuln: VulnState, name: string) => vuln.hosts.find((host) => eq(host.name, name));
const findingOf = (id: string) => FINDINGS.find((item) => eq(item.id, id));

function inCidr(address: string, cidr: string) {
  const [base, bits] = cidr.split("/");
  const prefix = Number(bits);
  const toInt = (value: string) => value.split(".").reduce((sum, part) => (sum * 256 + Number(part)) >>> 0, 0);
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(base) || !Number.isInteger(prefix)) return false;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (toInt(address) & mask) === (toInt(base) & mask);
}

export function smbReachable(vuln: VulnState, host: VulnHost) {
  return host.smbFrom.some((from) => from === "Any" || from === vuln.scannerIp || (from.includes("/") && inCidr(vuln.scannerIp, from)));
}
// An SMB rule is only as wide as the scanner: its own address (or /32).
export const smbScopedToScanner = (vuln: VulnState, host: VulnHost) => host.smbFrom.every((from) => from === vuln.scannerIp || from === `${vuln.scannerIp}/32`);

function stillFound(host: VulnHost, finding: VulnFinding) {
  if (finding.id === "F1") return !host.hotfixes.includes("KB5099001");
  if (finding.id === "F2") return !host.hotfixes.includes("KB5099002") || host.restartPending.includes("KB5099002");
  if (finding.id === "F3") return host.smb1;
  return true;
}

// Whether a credentialed scan can sign in to a server right now, and why not. A wrong stored password on the local account locks it.
function signIn(vuln: VulnState, host: VulnHost): { ok: boolean; reason: string; lock?: boolean } {
  if (host.local) {
    if (host.local.locked) return { ok: false, reason: `logon failure: the scan account is locked out` };
    if (vuln.stored[host.name] !== host.local.password) return { ok: false, reason: "logon failure: the stored password is wrong (the account is now locked out)", lock: true };
    if (!host.local.tokenFilter) return { ok: false, reason: "logon failure: UAC remote restrictions removed administrator rights from the local account (LocalAccountTokenFilterPolicy)" };
    return { ok: true, reason: "" };
  }
  if (!smbReachable(vuln, host)) return { ok: false, reason: `could not connect to ADMIN$: TCP 445 from ${vuln.scannerIp} timed out` };
  if (!host.regRunning) return { ok: false, reason: `could not access the remote registry: service RemoteRegistry is ${host.regStartup === "Disabled" ? "Disabled" : "Stopped"}` };
  if (vuln.stored.domain !== DOMAIN_PASSWORD) return { ok: false, reason: "logon failure: the stored domain credential is wrong" };
  if (!vuln.domainAdmins.includes(SCAN_ACCOUNT) && !vuln.scannerAdmins.includes(SCAN_ACCOUNT)) return { ok: false, reason: "access denied: the scan account is not an administrator on the server" };
  return { ok: true, reason: "" };
}

// ---------------------------------------------------------------- state helpers

export function latestScan(vuln: VulnState, credentialedOnly = false): VulnScan | undefined {
  const list = credentialedOnly ? vuln.scans.filter((scan) => scan.policy === SCAN_POLICY) : vuln.scans;
  return list[list.length - 1];
}
export const decisionOf = (vuln: VulnState, id: string): VulnDecision => vuln.decisions[id] ?? { status: "Open" };

function runScan(state: MachineState, policy: string): VulnResult {
  const vuln = state.vuln!;
  const credentialed = policy === SCAN_POLICY;
  const hosts = vuln.hosts.map((host) => ({ ...host, local: host.local ? { ...host.local } : undefined }));
  const rows = hosts.map((host) => {
    if (!credentialed) return { host: host.name, credentialed: false, reason: "network-only scan (policy has no credentials)" };
    const attempt = signIn(vuln, host);
    if (attempt.lock && host.local) host.local.locked = true;
    return { host: host.name, credentialed: attempt.ok, reason: attempt.reason };
  });
  const findings = FINDINGS.filter((finding) => {
    const host = hosts.find((item) => item.name === finding.host)!;
    const row = rows.find((item) => item.host === finding.host)!;
    if (finding.id === "F6") return !row.credentialed;
    if (finding.creds && !row.credentialed) return false;
    return stillFound(host, finding);
  }).map((finding) => finding.id);
  const scan: VulnScan = { id: vuln.scans.length + 1, policy, at: vuln.changes, hosts: rows, findings };
  const next: VulnState = { ...vuln, hosts, scans: [...vuln.scans, scan] };
  const lines = [`Scan #${scan.id} finished. Policy: ${policy}`, "", `${padRight("Host", 14)}${padRight("Credentialed", 14)}Detail`];
  for (const row of rows) lines.push(`${padRight(row.host, 14)}${padRight(row.credentialed ? "yes" : "no", 14)}${row.reason}`);
  lines.push("", `${findings.length} finding(s). Run: hlscan results`);
  if (!credentialed) lines.push("This was a network-only scan: it cannot see missing updates or settings inside the servers.");
  return { state: { ...state, vuln: next }, lines };
}

function resultsTable(vuln: VulnState): string[] {
  const scan = latestScan(vuln);
  if (!scan) return ["No scan has been run yet. Run: hlscan scan -Policy \"Credentialed Patch Audit\""];
  const lines = [
    `Results of scan #${scan.id} (${scan.policy})`,
    "",
    `${padRight("Id", 4)}${padRight("CVSS", 6)}${padRight("Host", 12)}${padRight("KEV", 5)}${padRight("Exposure", 36)}${padRight("Status", 15)}${padRight("Action", 10)}Title`,
  ];
  for (const id of scan.findings) {
    const finding = findingOf(id)!;
    const decision = decisionOf(vuln, id);
    lines.push(`${padRight(id, 4)}${padRight(finding.cvss.toFixed(1), 6)}${padRight(finding.host, 12)}${padRight(finding.kev ? "Yes" : "No", 5)}${padRight(finding.exposure, 36)}${padRight(decision.status, 15)}${padRight(decision.action ?? "-", 10)}${finding.title}`);
  }
  if (scan.findings.length === 0) lines.push("No findings.");
  const failed = scan.hosts.filter((row) => !row.credentialed);
  if (failed.length && scan.policy === SCAN_POLICY) lines.push("", `Credentialed checks failed on: ${failed.map((row) => row.host).join(", ")}. Findings that need a sign-in are missing for those servers.`);
  return lines;
}

function setDecision(state: MachineState, id: string, change: Partial<VulnDecision>): MachineState {
  const vuln = state.vuln!;
  return { ...state, vuln: { ...vuln, decisions: { ...vuln.decisions, [id]: { ...decisionOf(vuln, id), ...change } } } };
}

const isDate = (value: string | undefined) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));

function hlscan(state: MachineState, statement: string): VulnResult {
  const vuln = state.vuln!;
  const tokens = tokenize(statement.trim());
  const sub = (tokens[1] ?? "").toLowerCase();
  const fail = (text: string) => ({ state, lines: [text] });
  if (!sub || sub === "help") {
    return {
      state,
      lines: [
        "hlscan: the HackLynx stand-in for a vulnerability scanner console (a simulation, not a real product).",
        "  hlscan scan -Policy <name>                      run a scan (policies: \"Credentialed Patch Audit\", \"Basic Network Scan\")",
        "  hlscan results                                  findings of the latest scan",
        "  hlscan show <id>                                evidence and solution for one finding",
        "  hlscan credentials                              what the scanner has stored for each target",
        "  hlscan set-credential -Target <domain|host> -Account <name> -Password <pw>",
        "  hlscan priority <id> -Action First|Soon|Schedule",
        "  hlscan finding <id> -Status FalsePositive|Accepted -Reason <text> [-Owner <name> -Review <yyyy-mm-dd> -Control <text>]",
        "  hlscan close <id>                               close a finding once a credentialed rescan no longer reports it",
      ],
    };
  }
  if (sub === "credentials") {
    const lines = ["Target       Account    Password", `${padRight("domain", 13)}${padRight(SCAN_ACCOUNT, 11)}********`];
    for (const host of vuln.hosts.filter((item) => item.local)) lines.push(`${padRight(host.name, 13)}${padRight(SCAN_ACCOUNT, 11)}********`);
    return { state, lines };
  }
  if (sub === "set-credential") {
    const target = option(statement, "Target");
    const account = option(statement, "Account");
    const password = option(statement, "Password");
    if (!target || !account || !password) return fail("hlscan set-credential: -Target, -Account and -Password are required.");
    const key = eq(target, "domain") ? "domain" : findHost(vuln, target)?.name;
    if (!key || (key !== "domain" && !findHost(vuln, key)?.local)) return fail(`hlscan: there is no credential slot for '${target}'. Use domain, or a workgroup server such as HQ-DB01.`);
    if (!eq(account, SCAN_ACCOUNT)) return fail(`hlscan: the scan account is ${SCAN_ACCOUNT}.`);
    return { state: { ...state, vuln: { ...vuln, stored: { ...vuln.stored, [key]: password } } }, lines: [`Stored the credential for ${key} in the scanner's credential store.`] };
  }
  if (sub === "scan") {
    const wanted = option(statement, "Policy");
    if (!wanted) return fail("hlscan scan: -Policy is required.");
    const policy = POLICIES.find((name) => eq(name, wanted));
    if (!policy) return fail(`hlscan scan: unknown policy '${wanted}'. Policies: ${POLICIES.join(", ")}.`);
    return runScan(state, policy);
  }
  if (sub === "results") return { state, lines: resultsTable(vuln) };
  const id = (tokens[2] ?? "").toUpperCase();
  const finding = findingOf(id);
  if (["show", "priority", "finding", "close"].includes(sub) && !finding) return fail(`hlscan ${sub}: no finding with id '${tokens[2] ?? ""}'. Run: hlscan results`);
  if (!finding) return fail(`hlscan: unknown command '${tokens[1]}'. Run: hlscan help`);
  if (sub === "show") {
    const decision = decisionOf(vuln, id);
    return {
      state,
      lines: [
        `${finding.id}  ${finding.title}`,
        `Host      : ${finding.host}`,
        `CVSS      : ${finding.cvss.toFixed(1)}`,
        `Exposure  : ${finding.exposure}`,
        `Known exploited (KEV): ${finding.kev ? "Yes" : "No"}`,
        `Evidence  : ${finding.evidence}`,
        `Solution  : ${finding.solution}`,
        `Status    : ${decision.status}${decision.action ? `, action ${decision.action}` : ""}`,
      ],
    };
  }
  if (sub === "priority") {
    const action = ["First", "Soon", "Schedule"].find((name) => eq(name, option(statement, "Action") ?? ""));
    if (!action) return fail("hlscan priority: -Action must be First, Soon or Schedule.");
    return { state: setDecision(state, id, { action: action as "First" | "Soon" | "Schedule" }), lines: [`${id}: action set to ${action}.`] };
  }
  if (sub === "finding") {
    const status = option(statement, "Status");
    const reason = option(statement, "Reason");
    if (!status || !/^(falsepositive|accepted)$/i.test(status)) return fail("hlscan finding: -Status must be FalsePositive or Accepted.");
    if (!reason || reason.trim().length < 8) return fail("hlscan finding: a reason is required (at least a short sentence), so the decision can be reviewed.");
    if (/^falsepositive$/i.test(status)) {
      const verified = vuln.hotfixChecked.includes(finding.host);
      return { state: setDecision(state, id, { status: "FalsePositive", reason, verified }), lines: [`${id}: marked false positive. Reason recorded.`] };
    }
    const owner = option(statement, "Owner");
    const review = option(statement, "Review");
    const control = option(statement, "Control");
    if (!owner || !isDate(review) || !control) return fail("hlscan finding: a risk acceptance needs -Owner, -Review (a date, yyyy-mm-dd) and -Control (the compensating control).");
    return { state: setDecision(state, id, { status: "Accepted", reason, owner, review, control }), lines: [`${id}: risk accepted by ${owner}, review ${review}.`] };
  }
  // close
  const scan = latestScan(vuln, true);
  const row = scan?.hosts.find((item) => item.host === finding.host);
  if (!scan || !row?.credentialed) return fail(`${id}: cannot close. Run a credentialed scan that signs in to ${finding.host} first.`);
  if (scan.findings.includes(id)) return fail(`${id}: cannot close. Scan #${scan.id} still reports it.`);
  if (scan.at !== vuln.changes) return fail(`${id}: cannot close. The servers changed after scan #${scan.id}; rescan with the same policy first.`);
  return { state: setDecision(state, id, { status: "Closed" }), lines: [`${id}: closed. Verified by credentialed scan #${scan.id}.`] };
}

// ---------------------------------------------------------------- the target servers (Invoke-Command)

const table = (header: string[], widths: number[], rows: string[][]) => [header.map((cell, i) => padRight(cell, widths[i])).join("").trimEnd(), widths.map((w, i) => "-".repeat(Math.max(3, header[i].length)).padEnd(w)).join("").trimEnd(), ...rows.map((row) => row.map((cell, i) => padRight(cell, widths[i])).join("").trimEnd())];

function updateHost(state: MachineState, name: string, change: (host: VulnHost) => VulnHost, count = true): MachineState {
  const vuln = state.vuln!;
  return { ...state, vuln: { ...vuln, hosts: vuln.hosts.map((host) => (host.name === name ? change(host) : host)), changes: vuln.changes + (count ? 1 : 0) } };
}

function hotfixTable(host: VulnHost): string[] {
  const rows = host.hotfixes.map((id) => [host.name, "Security Update", id, "NT AUTHORITY\\SYSTEM", "11/10/2026 12:00:00 AM"]);
  return ["", ...table(["Source", "Description", "HotFixID", "InstalledBy", "InstalledOn"], [14, 17, 12, 21, 24], rows)];
}

function remote(state: MachineState, hostName: string, statement: string): VulnResult {
  const vuln = state.vuln!;
  const host = findHost(vuln, hostName)!;
  const text = statement.trim();
  const word = (tokenize(text)[0] ?? "").toLowerCase();
  const head = text.split("|")[0].trim();
  const out = (lines: string[], next = state): VulnResult => ({ state: next, lines });

  if (word === "get-hotfix") {
    const next = { ...state, vuln: { ...vuln, hotfixChecked: vuln.hotfixChecked.includes(host.name) ? vuln.hotfixChecked : [...vuln.hotfixChecked, host.name] } };
    return out(hotfixTable(host), next);
  }
  if (word === "get-service") {
    const name = option(head, "Name") ?? tokenize(head)[1];
    if (!name || !/^(remoteregistry)$/i.test(name)) return out([`Get-Service : Cannot find any service with service name '${name ?? ""}'.`]);
    const status = host.regRunning ? "Running" : "Stopped";
    if (/starttype/i.test(text)) return out(["", ...table(["Status", "StartType"], [10, 12], [[status, host.regStartup]])]);
    return out(["", ...table(["Status", "Name", "DisplayName"], [10, 16, 20], [[status, "RemoteRegistry", "Remote Registry"]])]);
  }
  if (word === "set-service") {
    const name = option(head, "Name");
    const type = ["Automatic", "Manual", "Disabled"].find((value) => eq(value, option(head, "StartupType") ?? ""));
    if (!name || !eq(name, "RemoteRegistry")) return out(["Set-Service : This simulation changes the RemoteRegistry service on the target servers."]);
    if (!type) return out(["Set-Service : Cannot validate argument on parameter 'StartupType'. The argument does not belong to the set \"Automatic,Manual,Disabled\"."]);
    return out([], updateHost(state, host.name, (item) => ({ ...item, regStartup: type as VulnHost["regStartup"], regRunning: type === "Disabled" ? false : item.regRunning })));
  }
  if (word === "start-service") {
    const name = option(head, "Name") ?? tokenize(head)[1];
    if (!name || !eq(name, "RemoteRegistry")) return out([`Start-Service : Cannot find any service with service name '${name ?? ""}'.`]);
    if (host.regStartup === "Disabled") return out([`Start-Service : Service 'Remote Registry (RemoteRegistry)' cannot be started due to the following error: Cannot start service RemoteRegistry on computer '.'.`]);
    return out([], updateHost(state, host.name, (item) => ({ ...item, regRunning: true })));
  }
  if (word === "new-netfirewallrule") {
    const port = option(head, "LocalPort");
    const action = option(head, "Action") ?? "Allow";
    const name = option(head, "DisplayName");
    if (!name) return out(["New-NetFirewallRule : Cannot process command because of one or more missing mandatory parameters: DisplayName."]);
    const address = option(head, "RemoteAddress") ?? "Any";
    const allow = eq(action, "Allow") && port === "445" && /^(tcp)$/i.test(option(head, "Protocol") ?? "");
    const next = allow ? updateHost(state, host.name, (item) => ({ ...item, smbFrom: [...item.smbFrom, address] })) : state;
    return out(["", `Name          : {${host.name.toLowerCase()}-rule}`, `DisplayName   : ${name}`, "Enabled       : True", "Direction     : Inbound", `Action        : ${eq(action, "Block") ? "Block" : "Allow"}`], next);
  }
  if (word === "wusa" || word === "wusa.exe") {
    const kb = text.match(/KB\d{7}/i)?.[0].toUpperCase();
    if (!kb) return out(["wusa: give the path of an update file, for example wusa C:\\Updates\\windows-KB5099001.msu /quiet /norestart"]);
    const applies = (host.name === "HQ-WEB01" && kb === "KB5099001") || (host.name === "HQ-FS01" && kb === "KB5099002");
    if (!applies) return out([`Windows Update Standalone Installer: ${kb} is not applicable to your computer (0x80240017).`]);
    if (host.hotfixes.includes(kb)) return out([`Windows Update Standalone Installer: ${kb} is already installed on this computer.`]);
    return out([], updateHost(state, host.name, (item) => ({ ...item, hotfixes: [...item.hotfixes, kb], restartPending: kb === "KB5099002" ? [...item.restartPending, kb] : item.restartPending })));
  }
  if (word === "restart-computer") {
    return out([`${host.name} restarted.`], updateHost(state, host.name, (item) => ({ ...item, restartPending: [], regRunning: item.regStartup !== "Disabled" ? item.regRunning : false })));
  }
  if (word === "get-smbserverconfiguration") return out(["", "EnableSMB1Protocol", "------------------", bool(host.smb1)]);
  if (word === "set-smbserverconfiguration") {
    const value = option(head, "EnableSMB1Protocol");
    if (value === undefined) return out(["Set-SmbServerConfiguration : This simulation changes -EnableSMB1Protocol."]);
    if (!/^\$?(true|false)$/i.test(value)) return out(["Set-SmbServerConfiguration : Cannot convert value to type System.Boolean."]);
    if (!/-force/i.test(head)) return out(["Confirm", "Are you sure you want to perform this action? (add -Force to skip this prompt)"]);
    return out([], updateHost(state, host.name, (item) => ({ ...item, smb1: /true/i.test(value) })));
  }
  if (word === "net" || word === "net.exe") {
    const args = tokenize(text).slice(1);
    if (!/^user$/i.test(args[0] ?? "")) return out(["The syntax of this command is: NET USER"]);
    if (!args[1] || !eq(args[1], SCAN_ACCOUNT) || !host.local) return out(["The user name could not be found.", "", "More help is available by typing NET HELPMSG 2221."]);
    const local = host.local;
    const rest = args.slice(2);
    if (rest.length === 0) {
      return out([`User name                    ${SCAN_ACCOUNT}`, `Account active               ${local.locked ? "Locked" : "Yes"}`, "Local Group Memberships      *Administrators"]);
    }
    let password = local.password;
    let locked = local.locked;
    for (const arg of rest) {
      if (/^\/active:yes$/i.test(arg)) locked = false;
      else if (/^\/active:no$/i.test(arg)) locked = true;
      else if (!arg.startsWith("/")) password = unquote(arg);
    }
    if (password !== local.password && password.length < 8) return out(["The password does not meet the password policy requirements. Check the minimum password length, password complexity and password history requirements.", "", "More help is available by typing NET HELPMSG 2245."]);
    return out(["The command completed successfully."], updateHost(state, host.name, (item) => ({ ...item, local: { ...item.local!, password, locked } })));
  }
  if ((word === "reg" || word === "set-itemproperty") && /LocalAccountTokenFilterPolicy/i.test(text)) {
    if (!host.local) return out(["The scan account on this server is a domain account, so this setting does not apply."]);
    const on = /(\/d\s+1\b|-Value\s+1\b)/i.test(text);
    return out(word === "reg" ? ["The operation completed successfully."] : [], updateHost(state, host.name, (item) => ({ ...item, local: { ...item.local!, tokenFilter: on } })));
  }
  return out([`The simulation does not run '${text.split(/\s+/)[0]}' on ${host.name}. It covers Get-HotFix, Get-Service, Set-Service, Start-Service, New-NetFirewallRule, wusa, Restart-Computer, Get-SmbServerConfiguration, Set-SmbServerConfiguration, net user and the LocalAccountTokenFilterPolicy value.`]);
}

function invokeCommand(state: MachineState, statement: string): VulnResult | null {
  const match = statement.trim().match(/^invoke-command\s+(?:-computername\s+)?("[^"]+"|'[^']+'|[^\s{]+)\s+(?:-scriptblock\s+)?\{([\s\S]*)\}\s*$/i);
  if (!match) return { state, lines: ["Invoke-Command : This simulation runs a script block on one server: Invoke-Command -ComputerName HQ-FS01 -ScriptBlock { Get-HotFix }"] };
  const vuln = state.vuln!;
  const name = unquote(match[1]);
  const host = findHost(vuln, name);
  if (!host) return { state, lines: [`[${name}] Connecting to remote server ${name} failed with the following error message : WinRM cannot process the request because the server name cannot be resolved.`] };
  let current = state;
  const lines: string[] = [];
  for (const inner of splitStatements(match[2])) {
    const step = remote(current, host.name, inner);
    current = step.state;
    lines.push(...step.lines);
  }
  return { state: current, lines };
}

// ---------------------------------------------------------------- the scan server itself

function connectionTest(state: MachineState, statement: string): VulnResult | null {
  const vuln = state.vuln!;
  const name = option(statement, "ComputerName") ?? tokenize(statement)[1];
  const host = name ? findHost(vuln, unquote(name)) : undefined;
  if (!host) return null;
  const port = Number(option(statement, "Port") ?? "0");
  if (!port) return { state, lines: ["", `ComputerName : ${host.name}`, `RemoteAddress: ${host.ip}`, "PingSucceeded: True"] };
  const open = port === 445 ? smbReachable(vuln, host) || Boolean(host.local && smbReachable(vuln, host)) : false;
  const lines = [];
  if (!open) lines.push(`WARNING: TCP connect to (${host.ip} : ${port}) failed`);
  lines.push("", `ComputerName     : ${host.name}`, `RemoteAddress    : ${host.ip}`, `RemotePort       : ${port}`, "InterfaceAlias   : Ethernet", `SourceAddress    : ${vuln.scannerIp}`, `TcpTestSucceeded : ${bool(open)}`);
  return { state, lines };
}

function adCommand(state: MachineState, word: string, statement: string): VulnResult {
  const vuln = state.vuln!;
  const group = option(statement, "Identity") ?? unquote(tokenize(statement)[1] ?? "");
  if (word === "get-adprincipalgroupmembership") {
    const names = [vuln.domainAdmins.includes(SCAN_ACCOUNT) ? "Domain Admins" : "", vuln.scannerAdmins.includes(SCAN_ACCOUNT) ? "Scanner Local Admins" : "", "Domain Users"].filter(Boolean);
    return { state, lines: ["", ...table(["Name", "GroupScope"], [24, 12], names.map((name) => [name, "Global"]))] };
  }
  const isDa = eq(group, "Domain Admins");
  const isScan = eq(group, "Scanner Local Admins");
  if (!isDa && !isScan) return { state, lines: [`${word === "get-adgroupmember" ? "Get-ADGroupMember" : "Remove-ADGroupMember"} : Cannot find an object with identity: '${group}' under: 'DC=harborline,DC=local'.`] };
  const members = isDa ? vuln.domainAdmins : vuln.scannerAdmins;
  if (word === "get-adgroupmember") return { state, lines: ["", ...table(["name", "SamAccountName", "objectClass"], [18, 18, 12], members.map((name) => [name, name, "user"]))] };
  const who = option(statement, "Members");
  if (!who || !eq(who, SCAN_ACCOUNT)) return { state, lines: ["Remove-ADGroupMember : This simulation removes " + SCAN_ACCOUNT + ": use -Members svc-scan."] };
  if (!/-confirm:\$false/i.test(statement)) return { state, lines: ["Confirm", `Are you sure you want to perform this action? (add -Confirm:$false to skip this prompt)`] };
  if (!members.includes(SCAN_ACCOUNT)) return { state, lines: [`Remove-ADGroupMember : The specified account name is not a member of the group.`] };
  const next = isDa ? { domainAdmins: vuln.domainAdmins.filter((name) => name !== SCAN_ACCOUNT) } : { scannerAdmins: vuln.scannerAdmins.filter((name) => name !== SCAN_ACCOUNT) };
  return { state: { ...state, vuln: { ...vuln, ...next, changes: vuln.changes + 1 } }, lines: [] };
}

export function vulnStatement(state: MachineState, statement: string, _now: string): VulnResult | null {
  if (!state.vuln) return null;
  void _now;
  const text = statement.trim();
  const word = (tokenize(text)[0] ?? "").toLowerCase();
  if (word === "hlscan") return hlscan(state, text);
  if (word === "invoke-command") return invokeCommand(state, text);
  if (word === "test-netconnection") return connectionTest(state, text);
  if (word === "get-hotfix") {
    const name = option(text, "ComputerName");
    const host = name ? findHost(state.vuln, name) : undefined;
    if (host) return remote(state, host.name, "Get-HotFix");
    return null;
  }
  if (["get-adgroupmember", "remove-adgroupmember", "get-adprincipalgroupmembership"].includes(word)) return adCommand(state, word, text);
  return null;
}
