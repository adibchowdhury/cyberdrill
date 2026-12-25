import { topologyStatement } from "./adtopology";
import { backupStatement } from "./backup";
import { cmStatement } from "./cm";
import { wsusStatement } from "./wsus";
import { accountSecStatement } from "./accountsec";
import { defenderBlockedMessage, defenderStatement } from "./defender";
import { hardeningStatement } from "./hardening";
import { forestStatement } from "./forest";
import { fwStatement } from "./fw";
import { alStatement } from "./applocker";
import { clockOffset, restartTimeService, timeStatement } from "./timesync";
import { iisStatement, isIisSource } from "./iis";
import { dhcpStatement } from "./dhcp";
import { pkiStatement } from "./pki";
import { adcsStatement } from "./adcs";
import { hybridStatement } from "./hybrid";
import { intuneStatement } from "./intune";
import { patchingStatement } from "./patching";
import { hyperVStatement } from "./hyperv";
import { clusterStatement } from "./cluster";
import { iscsiStatement, syncIscsi } from "./iscsi";
import { rdsStatement } from "./rds";
import { deployStatement } from "./deploy";
import { fileServicesStatement } from "./fileservices";
import { dnsStatement } from "./dns";
import { groupPolicyStatement } from "./grouppolicy";
import { regCommand, keyExists, keyOf, normalizeKey, subkeysOf, valueName, setRegistryValue } from "./registry";
import { findAdapter, findFeature, installFeature, reduce, registryPath, uninstallFeature } from "./engine";
import { featureResult, formatPsDate, isIpv4, missingParam, padLeft, padRight, psTermError, wildMatch } from "./format";
import { applyFs, canRead, driveOf, listingError, listChildren, lookup, modeOf, normalizePath, pathOf, psFsError, readContent } from "./fs";
import { aceLabel, attributeText, sddlOf } from "./security";
import { canReach, ipconfigLines, netstatLines, nslookupLines, pingHost, tracertLines } from "./network";
import { noteLookup, networkDown } from "./drivers";
import { policyStep, scriptStep, whatIfText } from "./script";
import { remotingStep } from "./remoting";
import { jeaStep } from "./jea";
import { vsphereStep } from "./vsphere";
import { hasSwitch, parseCommand, splitStatements, take, takeOne, tokenize } from "./parse";
import { resolveConsoleCommand } from "./admin";
import { isPipelineStatement, runPipeline } from "./pipeline";
import { directoryStatement } from "./directory";
import { rewriteSharePaths, sharingStatement } from "./sharing";
import { storageCommand } from "./storage";
import { powershellProcess } from "./processes";
import { netAccountCommand, psAccountCommand } from "./accounts";
import { execCmd } from "./cmd";
import { isTaskStatement, runTaskCmdlet, TASK_CMDLET_HELP } from "./tasks";
import { enterRemote, findRemote, isInvokeCommand, isSoftwareStatement, leaveRemote, markVerified, parseInvoke, REMOTE_CWD, runSoftwareStatement, unreachable } from "./software";
import { findService, psStartFailure, startService, stopService } from "./services";
import { dotNetEnvironment, setxCommand } from "./regcmd";
import type { Action, ConsoleLaunch, FsNode, MachineState, ShellContext, ShellResult, StartupType } from "./types";

const ALIASES: Record<string, string> = {
  ls: "get-childitem",
  dir: "get-childitem",
  gci: "get-childitem",
  cd: "set-location",
  sl: "set-location",
  pwd: "get-location",
  gl: "get-location",
  cat: "get-content",
  gc: "get-content",
  type: "get-content",
  cp: "copy-item",
  copy: "copy-item",
  mv: "move-item",
  move: "move-item",
  rm: "remove-item",
  del: "remove-item",
  mkdir: "new-item",
  md: "new-item",
  ni: "new-item",
  echo: "write-output",
  cls: "clear-host",
  clear: "clear-host",
  h: "get-history",
  history: "get-history",
};

const LABELS: Record<string, string> = {
  "get-childitem": "Get-ChildItem",
  "set-location": "Set-Location",
  "get-location": "Get-Location",
  "get-content": "Get-Content",
  "set-content": "Set-Content",
  "add-content": "Add-Content",
  "new-item": "New-Item",
  "remove-item": "Remove-Item",
  "copy-item": "Copy-Item",
  "move-item": "Move-Item",
  "rename-item": "Rename-Item",
  "test-path": "Test-Path",
  "get-item": "Get-Item",
  "resolve-path": "Resolve-Path",
  "get-acl": "Get-Acl",
  "get-psdrive": "Get-PSDrive",
  "out-file": "Out-File",
  hostname: "hostname",
  whoami: "whoami",
  ipconfig: "ipconfig",
  "get-computerinfo": "Get-ComputerInfo",
  "get-date": "Get-Date",
  "get-service": "Get-Service",
  "start-service": "Start-Service",
  "stop-service": "Stop-Service",
  "restart-service": "Restart-Service",
  "set-service": "Set-Service",
  "get-process": "Get-Process",
  "get-netadapter": "Get-NetAdapter",
  "get-netipaddress": "Get-NetIPAddress",
  "get-netipconfiguration": "Get-NetIPConfiguration",
  "get-netadapterbinding": "Get-NetAdapterBinding",
  "enable-netadapterbinding": "Enable-NetAdapterBinding",
  "disable-netadapterbinding": "Disable-NetAdapterBinding",
  "get-dnsclientserveraddress": "Get-DnsClientServerAddress",
  "new-netipaddress": "New-NetIPAddress",
  "remove-netipaddress": "Remove-NetIPAddress",
  "remove-netroute": "Remove-NetRoute",
  "set-netipinterface": "Set-NetIPInterface",
  "set-dnsclientserveraddress": "Set-DnsClientServerAddress",
  "test-connection": "Test-Connection",
  ping: "ping",
  tracert: "tracert",
  nslookup: "nslookup",
  netstat: "netstat",
  "new-netroute": "New-NetRoute",
  "rename-computer": "Rename-Computer",
  "restart-computer": "Restart-Computer",
  "get-windowsfeature": "Get-WindowsFeature",
  "install-windowsfeature": "Install-WindowsFeature",
  "uninstall-windowsfeature": "Uninstall-WindowsFeature",
  "get-itemproperty": "Get-ItemProperty",
  "set-itemproperty": "Set-ItemProperty",
  "new-itemproperty": "New-ItemProperty",
  "get-itempropertyvalue": "Get-ItemPropertyValue",
  "get-netfirewallrule": "Get-NetFirewallRule",
  "enable-netfirewallrule": "Enable-NetFirewallRule",
  "disable-netfirewallrule": "Disable-NetFirewallRule",
  net: "net",
  setx: "setx",
  "get-localuser": "Get-LocalUser",
  "new-localuser": "New-LocalUser",
  "set-localuser": "Set-LocalUser",
  "rename-localuser": "Rename-LocalUser",
  "enable-localuser": "Enable-LocalUser",
  "disable-localuser": "Disable-LocalUser",
  "remove-localuser": "Remove-LocalUser",
  "get-localgroup": "Get-LocalGroup",
  "new-localgroup": "New-LocalGroup",
  "remove-localgroup": "Remove-LocalGroup",
  "get-localgroupmember": "Get-LocalGroupMember",
  "add-localgroupmember": "Add-LocalGroupMember",
  "remove-localgroupmember": "Remove-LocalGroupMember",
  "get-command": "Get-Command",
  "get-help": "Get-Help",
  "get-history": "Get-History",
  "write-output": "Write-Output",
  "clear-host": "Clear-Host",
  exit: "exit",
};

const HELP: Array<[string, string]> = [
  ["Get-ChildItem", "Lists files and directories."],
  ["Set-Location", "Sets the working location."],
  ["Get-Location", "Gets the working location."],
  ["Get-Content", "Gets the content of a file."],
  ["Set-Content", "Writes text to a file."],
  ["Add-Content", "Appends text to a file."],
  ["New-Item", "Creates a file or directory."],
  ["Remove-Item", "Deletes a file or directory."],
  ["Copy-Item", "Copies a file or directory."],
  ["Move-Item", "Moves a file or directory."],
  ["Rename-Item", "Renames a file or directory."],
  ["Test-Path", "Tests whether a path exists."],
  ["Get-Item", "Gets a file or directory."],
  ["Resolve-Path", "Resolves a path."],
  ["Get-Acl", "Gets the security descriptor of an item."],
  ["Get-PSDrive", "Gets the drives in the session."],
  ["Out-File", "Sends output to a file."],
  ["Get-ComputerInfo", "Gets computer and operating system details."],
  ["Get-Date", "Gets the current date and time."],
  ["Get-Service", "Gets the status of services."],
  ["Start-Service", "Starts a stopped service."],
  ["Stop-Service", "Stops a running service."],
  ["Restart-Service", "Restarts a service."],
  ["Set-Service", "Changes a service startup type."],
  ["Get-Process", "Gets the processes running on the computer."],
  ["Get-NetAdapter", "Gets the network adapters."],
  ["Get-NetIPAddress", "Gets IP addresses."],
  ["Get-NetIPConfiguration", "Gets IP network configuration."],
  ["Get-NetAdapterBinding", "Gets the protocols bound to an adapter."],
  ["Enable-NetAdapterBinding", "Binds a protocol to an adapter."],
  ["Disable-NetAdapterBinding", "Unbinds a protocol from an adapter."],
  ["Get-DnsClientServerAddress", "Gets DNS server addresses."],
  ["New-NetIPAddress", "Assigns a static IP address."],
  ["Remove-NetIPAddress", "Removes an IP address."],
  ["New-NetRoute", "Adds an IP route, such as the default gateway."],
  ["Remove-NetRoute", "Removes an IP route."],
  ["Set-NetIPInterface", "Enables or disables DHCP."],
  ["Set-DnsClientServerAddress", "Sets the DNS servers for an adapter."],
  ["Test-Connection", "Sends ICMP echo requests."],
  ["Rename-Computer", "Renames the computer."],
  ["Restart-Computer", "Restarts the computer."],
  ["Get-WindowsFeature", "Gets roles and features."],
  ["Install-WindowsFeature", "Installs a role or feature."],
  ["Uninstall-WindowsFeature", "Removes a role or feature."],
  ["Get-ItemProperty", "Gets registry values."],
  ["Set-ItemProperty", "Sets a registry value."],
  ["New-ItemProperty", "Creates a registry value."],
  ["Get-ItemPropertyValue", "Gets the value of a registry value."],
  ["Get-NetFirewallRule", "Gets firewall rules in a group."],
  ["Enable-NetFirewallRule", "Enables a firewall rule group."],
  ["Disable-NetFirewallRule", "Disables a firewall rule group."],
  ["Get-LocalUser", "Gets local user accounts."],
  ["New-LocalUser", "Creates a local user account."],
  ["Set-LocalUser", "Changes a local user account."],
  ["Rename-LocalUser", "Renames a local user account."],
  ["Enable-LocalUser", "Enables a local user account."],
  ["Disable-LocalUser", "Disables a local user account."],
  ["Remove-LocalUser", "Deletes a local user account."],
  ["Get-LocalGroup", "Gets local security groups."],
  ["New-LocalGroup", "Creates a local security group."],
  ["Remove-LocalGroup", "Deletes a local security group."],
  ["Get-LocalGroupMember", "Gets members of a local group."],
  ["Add-LocalGroupMember", "Adds members to a local group."],
  ["Remove-LocalGroupMember", "Removes members from a local group."],
  ...TASK_CMDLET_HELP,
  ["Get-Command", "Gets the commands available in this session."],
  ["Get-Help", "Shows a short synopsis of a command."],
  ["Get-History", "Gets the command history."],
  ["Write-Output", "Sends output to the console."],
];

const PROCESSES = [
  ["132", "5", "108", "48", "0.00", "4", "0", "System"],
  ["248", "8", "1840", "6420", "0.41", "112", "0", "svchost"],
  ["612", "14", "4280", "12100", "1.08", "684", "0", "lsass"],
  ["390", "18", "6120", "15440", "0.62", "912", "0", "svchost"],
  ["276", "11", "2140", "7088", "0.15", "1288", "0", "spoolsv"],
  ["804", "32", "18440", "42300", "2.40", "2416", "1", "explorer"],
  ["488", "21", "22100", "38640", "1.12", "3104", "1", "ServerManager"],
  ["540", "24", "31220", "45112", "0.88", "4020", "1", "powershell"],
];

type Step = {
  state: MachineState;
  cwd: string;
  lines: string[];
  actions: Action[];
  clear?: boolean;
  exit?: boolean;
  restart?: boolean;
  confirm?: { prompt: string; action: Action };
  launch?: ConsoleLaunch;
};

export function execPowerShell(state: MachineState, ctx: ShellContext, line: string): ShellResult {
  let current = state;
  let cwd = ctx.cwd;
  let lines: string[] = [];
  let clear = false;
  let launch: ConsoleLaunch | undefined;
  const stamp = ctx.now.toISOString();
  for (const statement of splitStatements(line)) {
    const step = runStatement(current, { ...ctx, cwd }, statement);
    const before = current;
    current = step.actions.reduce((item, action) => reduce(item, action, stamp), step.state);
    cwd = step.cwd;
    if (step.launch) launch = step.launch;
    const blocked = current.defender ? defenderBlockedMessage(before, current, statement) : null;
    if (step.clear) {
      lines = [];
      clear = true;
    } else lines.push(...step.lines, ...(blocked ? [blocked] : []));
    if (step.confirm) return { state: current, cwd, lines, clear, confirm: step.confirm, launch };
    if (step.exit || step.restart) {
      return { state: current, cwd, lines, clear, exit: step.exit, restart: step.restart, launch };
    }
  }
  return { state: current, cwd, lines, clear, launch };
}

function runStatement(state: MachineState, ctx: ShellContext, statement: string): Step {
  if (state.defender) {
    const guarded = defenderStatement(state, statement, ctx.now.toISOString());
    if (guarded) return { state: guarded.state, cwd: ctx.cwd, lines: guarded.lines, actions: [] };
  }
  if (state.hardening) {
    const hardened = hardeningStatement(state, statement);
    if (hardened) return { state: hardened.state, cwd: ctx.cwd, lines: hardened.lines, actions: [] };
  }
  if (state.backup) {
    const kept = backupStatement(state, statement, ctx.now.toISOString());
    if (kept) return { state: kept.state, cwd: ctx.cwd, lines: kept.lines, actions: [] };
  }
  if (state.iscsi) {
    state = syncIscsi(state);
    const attached = iscsiStatement(state, statement);
    if (attached) return { state: attached.state, cwd: ctx.cwd, lines: attached.lines, actions: [] };
  }
  if (state.jea) {
    const jea = jeaStep(state, statement, ctx.cwd, ctx.now.toISOString());
    if (jea) return { state: jea.state, cwd: ctx.cwd, lines: jea.lines, actions: [] };
  }
  if (state.vsphere) {
    const vsphere = vsphereStep(state, statement, ctx.cwd, ctx.now.toISOString());
    if (vsphere) return { state: vsphere.state, cwd: ctx.cwd, lines: vsphere.lines, actions: [] };
  }
  if (state.fileServices) {
    const served = fileServicesStatement(state, statement);
    if (served) return { state: served.state, cwd: ctx.cwd, lines: served.lines, actions: [], confirm: served.confirm };
  }
  if (state.rds) {
    const remote = rdsStatement(state, statement);
    if (remote) return { state: remote.state, cwd: ctx.cwd, lines: remote.lines, actions: [] };
  }
  if (state.cluster) {
    const clustered = clusterStatement(state, statement, ctx.now.toISOString());
    if (clustered) return { state: clustered.state, cwd: ctx.cwd, lines: clustered.lines, actions: [] };
  }
  if (state.hyperv) {
    const hosted = hyperVStatement(state, statement, ctx.now.toISOString());
    if (hosted) return { state: hosted.state, cwd: ctx.cwd, lines: hosted.lines, actions: [] };
  }
  if (state.deploy) {
    const imaged = deployStatement(state, statement);
    if (imaged) return { state: imaged.state, cwd: ctx.cwd, lines: imaged.lines, actions: [] };
  }
  if (state.hybrid) {
    const synced = hybridStatement(state, statement);
    if (synced) return { state: synced.state, cwd: ctx.cwd, lines: synced.lines, actions: [] };
  }
  if (state.intune) {
    const managed = intuneStatement(state, statement);
    if (managed) return { state: managed.state, cwd: ctx.cwd, lines: managed.lines, actions: [] };
  }
  if (state.patching) {
    const patched = patchingStatement(state, statement);
    if (patched) return { state: patched.state, cwd: ctx.cwd, lines: patched.lines, actions: [] };
  }
  if (state.adcs) {
    const hardened = adcsStatement(state, statement, ctx.now.toISOString(), ctx.cwd);
    if (hardened) return { state: hardened.state, cwd: ctx.cwd, lines: hardened.lines, actions: [], confirm: hardened.confirm };
  }
  if (state.pki) {
    const issued = pkiStatement(state, statement, ctx.now.toISOString());
    if (issued) return { state: issued.state, cwd: ctx.cwd, lines: issued.lines, actions: [], confirm: issued.confirm };
  }
  if (state.iis) {
    const served = iisStatement(state, statement, ctx.now.toISOString());
    if (served) return { state: served.state, cwd: ctx.cwd, lines: served.lines, actions: [] };
  }
  if (state.dhcp) {
    const leased = dhcpStatement(state, statement);
    if (leased) return { state: leased.state, cwd: ctx.cwd, lines: leased.lines, actions: [], confirm: leased.confirm };
  }
  if (state.dns) {
    const named = dnsStatement(state, statement);
    if (named) return { state: named.state, cwd: ctx.cwd, lines: named.lines, actions: [], confirm: named.confirm };
  }
  if (state.gpo) {
    const policy = groupPolicyStatement(state, statement, ctx.now.toISOString());
    if (policy) return { state: policy.state, cwd: ctx.cwd, lines: policy.lines, actions: [] };
  }
  if (state.time) {
    const timed = timeStatement(state, statement, ctx.now.toISOString());
    if (timed) return { state: timed.state, cwd: ctx.cwd, lines: timed.lines, actions: [] };
  }
  if (state.acctsec) {
    const secured = accountSecStatement(state, statement, ctx.now.toISOString());
    if (secured) return { state: secured.state, cwd: ctx.cwd, lines: secured.lines, actions: [] };
  }
  if (state.wsus) {
    const updated = wsusStatement(state, statement, ctx.now.toISOString(), ctx.cwd);
    if (updated) return { state: updated.state, cwd: ctx.cwd, lines: updated.lines, actions: [] };
  }
  if (state.applocker) {
    const locked = alStatement(state, statement);
    if (locked) return { state: locked.state, cwd: ctx.cwd, lines: locked.lines, actions: [] };
  }
  if (state.fw) {
    const walled = fwStatement(state, statement);
    if (walled) return { state: walled.state, cwd: ctx.cwd, lines: walled.lines, actions: [] };
  }
  if (state.cm) {
    const managed = cmStatement(state, statement);
    if (managed) return { state: managed.state, cwd: ctx.cwd, lines: managed.lines, actions: [] };
  }
  if (state.forest) {
    const recovered = forestStatement(state, statement, ctx.now.toISOString());
    if (recovered) return { state: recovered.state, cwd: ctx.cwd, lines: recovered.lines, actions: [] };
  }
  if (state.topology) {
    const routed = topologyStatement(state, statement, ctx.now.toISOString());
    if (routed) return { state: routed.state, cwd: ctx.cwd, lines: routed.lines, actions: [], confirm: routed.confirm, restart: routed.restart };
  }
  if (state.directory) {
    const directed = directoryStatement(state, statement, ctx.now.toISOString(), ctx.cwd);
    if (directed) return { state: directed.state, cwd: ctx.cwd, lines: directed.lines, actions: [], confirm: directed.confirm, restart: directed.restart };
  }
  if (state.sharing) {
    const shared = sharingStatement(state, statement, ctx.cwd);
    if (shared) return { state: shared.state, cwd: ctx.cwd, lines: shared.lines, actions: [], confirm: shared.confirm };
    statement = rewriteSharePaths(state, statement);
  }
  const opened = resolveConsoleCommand(statement);
  if (opened) return { state, cwd: ctx.cwd, lines: [], actions: [], launch: opened };
  const dotNet = dotNetEnvironment(state, statement);
  if (dotNet) return { state, cwd: ctx.cwd, lines: dotNet.lines, actions: dotNet.actions };
  const raw = tokenize(statement)[0] ?? statement;
  if (/^\$env:[A-Za-z_][A-Za-z0-9_]*$/i.test(raw) && tokenize(statement).length === 1) {
    return { state, cwd: ctx.cwd, lines: [envValue(state, raw.slice(5))], actions: [] };
  }
  const policy = policyStep(state, statement);
  if (policy) return { state: policy.state, cwd: ctx.cwd, lines: policy.lines, actions: [], confirm: policy.confirm };
  const script = scriptStep(state, ctx, statement, (next, context, line) => execPowerShell(next, context, line));
  if (script) return { state: script.state, cwd: ctx.cwd, lines: script.lines, actions: [], confirm: script.confirm };
  const preview = /\s-whatif\b(?!:\s*\$false)/i.test(statement) ? whatIfText(statement.replace(/\s-whatif\b(?::\$true)?/gi, "")) : null;
  if (preview) return { state, cwd: ctx.cwd, lines: [preview], actions: [] };
  if (state.drivers) state = noteLookup(state, statement);
  if (state.software) {
    const soft = softwareStep(state, ctx, statement);
    if (soft) return soft;
    if (/^(?:\$[A-Za-z_]\w*\s*=\s*)?get-package\b/i.test(statement.trim())) state = markVerified(state);
  }
  if (isTaskStatement(statement)) {
    const result = runTaskCmdlet(state, ctx, statement);
    return { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] };
  }
  const processResult = powershellProcess(state, statement);
  if (processResult) return { state, cwd: ctx.cwd, lines: processResult.lines, actions: processResult.stop.map((pid) => ({ type: "proc.stop" as const, pid })) };
  const storage = state.storage ? storageCommand(state, statement) : null;
  if (storage) return { state: storage.state, cwd: ctx.cwd, lines: storage.lines, actions: [], confirm: storage.confirm };
  const remote = state.remoting ? remotingStep(state, statement) : null;
  if (remote) return { state: remote.state, cwd: ctx.cwd, lines: remote.lines, actions: [], confirm: remote.confirm };
  if (isPipelineStatement(statement) || isIisSource(state, statement)) {
    const piped = runPipeline(state, ctx, statement);
    return { state: piped.state, cwd: ctx.cwd, lines: piped.lines, actions: [] };
  }
  const words = tokenize(statement);
  if (/^reg(\.exe)?$/i.test(words[0] ?? "")) {
    const result = regCommand(state, words.slice(1), ctx.cwd, ctx.now.toISOString());
    return { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] };
  }
  const parsed = parseCommand(statement);
  if (!parsed) return { state, cwd: ctx.cwd, lines: [], actions: [] };
  if (["sc.exe", "net", "net.exe", "schtasks", "schtasks.exe", "wevtutil", "wevtutil.exe", "icacls", "icacls.exe", "pnputil", "pnputil.exe", "driverquery", "driverquery.exe"].includes(parsed.command)) {
    const result = execCmd(state, ctx, statement);
    return { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] };
  }
  const canonical = ALIASES[parsed.command] ?? parsed.command;
  const label = LABELS[canonical];
  if (!label) return { state, cwd: ctx.cwd, lines: [psTermError(raw)], actions: [] };
  const expand = (value: string) => value.replace(/\$env:([A-Za-z_][A-Za-z0-9_]*)/gi, (_, name: string) => envValue(state, name));
  parsed.positional = parsed.positional.map(expand);
  for (const key of Object.keys(parsed.named)) parsed.named[key] = parsed.named[key].map(expand);
  if (canonical === "setx") {
    const result = setxCommand(state, tokenize(statement).slice(1));
    return { state, cwd: ctx.cwd, lines: result.lines, actions: result.actions };
  }
  if (canonical === "net") {
    const result = netAccountCommand(state, tokenize(statement).slice(1));
    return result ? { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] } : { state, cwd: ctx.cwd, lines: ["The syntax of this command is:", "", "NET USER", "NET LOCALGROUP", "NET ACCOUNTS"], actions: [] };
  }
  if (/^(get|new|set|rename|enable|disable|remove|add)-localgroupmember$|^(get|new|set|rename|enable|disable|remove)-local(user|group)$/.test(canonical)) {
    const secure = statement.match(/-Password\s+\(\s*ConvertTo-SecureString\s+(?:"([^"]*)"|'([^']*)')/i);
    const members = take(parsed, ["member"], 1) ?? [];
    const result = psAccountCommand(state, canonical, label, {
      name: takeOne(parsed, ["name"], canonical.endsWith("groupmember") ? undefined : 0),
      newName: takeOne(parsed, ["newname"], 1),
      group: canonical.endsWith("groupmember") ? takeOne(parsed, ["group"], 0) : undefined,
      members: canonical.endsWith("groupmember") ? members : [],
      description: takeOne(parsed, ["description"]),
      fullName: takeOne(parsed, ["fullname"]),
      password: secure ? (secure[1] ?? secure[2] ?? "") : undefined,
      noPassword: hasSwitch(parsed, ["nopassword"]),
    });
    return { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] };
  }
  return dispatch(canonical, label, parsed, state, ctx, raw);
}

function softwareStep(state: MachineState, ctx: ShellContext, statement: string): Step | null {
  if (isInvokeCommand(state, statement)) {
    const request = parseInvoke(state, statement);
    if (typeof request === "string") return { state, cwd: ctx.cwd, lines: [request], actions: [] };
    let current = state;
    const lines: string[] = [];
    for (const computer of request.computers) {
      const pc = findRemote(current, computer);
      if (!pc) {
        lines.push(...unreachable(computer));
        continue;
      }
      const remote = execPowerShell(enterRemote(current, pc), { ...ctx, cwd: REMOTE_CWD }, request.block);
      current = leaveRemote(current, remote.state);
      lines.push(...remote.lines);
    }
    if (request.assign) {
      const next = structuredClone(current);
      next.psVars = { ...(next.psVars ?? {}) };
      next.psVars[request.assign] = { type: "scalar", items: lines.map((line) => (/^-?\d+$/.test(line) ? Number(line) : line)) };
      return { state: next, cwd: ctx.cwd, lines: [], actions: [] };
    }
    return { state: current, cwd: ctx.cwd, lines, actions: [] };
  }
  if (isSoftwareStatement(state, statement)) {
    const result = runSoftwareStatement(state, statement, ctx.cwd, ctx.now.toISOString());
    return { state: result.state, cwd: ctx.cwd, lines: result.lines, actions: [] };
  }
  return null;
}

function envValue(state: MachineState, name: string) {
  const key = Object.keys(state.env).find((item) => item.toLowerCase() === name.toLowerCase());
  return key ? state.env[key] : "";
}

function dispatch(
  command: string,
  label: string,
  parsed: ReturnType<typeof parseCommand> & object,
  state: MachineState,
  ctx: ShellContext,
  raw: string,
): Step {
  const idle = (lines: string[], extra?: Partial<Step>): Step => ({ state, cwd: ctx.cwd, lines, actions: [], ...extra });
  const need = (name: string, names: string[], index?: number) => takeOne(parsed, names, index);
  switch (command) {
    case "clear-host":
      return idle([], { clear: true });
    case "exit":
      return idle([], { exit: true });
    case "get-history":
      return idle(historyLines(ctx.history));
    case "get-help":
      return idle(helpLines(need("Name", ["name"], 0)));
    case "get-command":
      return idle(commandLines(need("Name", ["name"], 0), raw));
    case "write-output":
      return idle([parsed.positional.join(" ")]);
    case "get-location":
      return idle(["", "Path", "----", ctx.cwd]);
    case "hostname":
      return idle([state.hostname]);
    case "whoami":
      return idle([`${state.hostname.toLowerCase()}\\administrator`]);
    case "get-date":
      return idle([
        new Date(ctx.now.getTime() + clockOffset(state) * 1000).toLocaleString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }),
      ]);
    case "get-computerinfo":
      return idle(computerInfo(state));
    case "get-process":
      return idle(processLines());
    case "ipconfig":
      return idle(ipconfigLines(state, hasSwitch(parsed, ["all"])));
    case "ping": {
      const target = need("TargetName", ["targetname", "computername"], 0);
      if (!target) return idle([missingParam(label, "TargetName")]);
      return idle(pingHost(state, target));
    }
    case "tracert":
      return idle(tracertLines(state, parsed.args));
    case "nslookup":
      return idle(nslookupLines(state, parsed.args));
    case "netstat":
      return idle(netstatLines(state, parsed.args));
    case "test-connection": {
      const target = need("ComputerName", ["computername", "targetname"], 0);
      if (!target) return idle([missingParam(label, "ComputerName")]);
      return idle(canReach(state, target) ? testConnection(state.hostname, target) : [`Test-Connection : Testing connection to computer '${target}' failed: The request timed out.`]);
    }
    case "get-netadapter":
      return idle(adapterLines(state));
    case "get-netipaddress":
      return idle(addressLines(state, need("InterfaceAlias", ["interfacealias"]), need("AddressFamily", ["addressfamily"])));
    case "get-netipconfiguration":
      return idle(configurationLines(state));
    case "get-dnsclientserveraddress":
      return idle(dnsLines(state));
    case "get-netadapterbinding":
      return idle(bindingLines(state, need("Name", ["name"], 0), need("ComponentID", ["componentid"])));
    case "restart-computer":
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "computer.restart" }], restart: true };
    default:
      break;
  }
  return commandWithActions(command, label, parsed, state, ctx, raw);
}

function commandWithActions(
  command: string,
  label: string,
  parsed: NonNullable<ReturnType<typeof parseCommand>>,
  state: MachineState,
  ctx: ShellContext,
  raw: string,
): Step {
  const fail = (lines: string[]): Step => ({ state, cwd: ctx.cwd, lines, actions: [] });
  switch (command) {
    case "set-location": {
      const input = takeOne(parsed, ["path"], 0) ?? ctx.cwd;
      const absolute = pathOfInput(input, ctx.cwd);
      const found = lookup(state.fs, absolute);
      if (!found.node) return fail([psFsError(label, found.error ?? { code: "not-found", path: absolute })]);
      if (found.node.type === "file") return fail([psFsError(label, { code: "not-directory", path: absolute })]);
      const denied = listingError(state, found.node);
      if (denied) return fail([psFsError(label, denied)]);
      return { state, cwd: found.path, lines: [], actions: [] };
    }
    case "test-path": {
      const input = takeOne(parsed, ["path"], 0);
      if (!input) return fail([missingParam(label, "Path")]);
      if (input.toLowerCase().startsWith("hklm:")) return fail([keyExists(state, input) ? "True" : "False"]);
      return fail([lookup(state.fs, pathOfInput(input, ctx.cwd)).node ? "True" : "False"]);
    }
    case "get-childitem": {
      const where = takeOne(parsed, ["path"], 0);
      if (where && where.toLowerCase().startsWith("hklm:")) return registryChildren(state, ctx, where, label);
      return childItems(state, ctx, parsed, label);
    }
    case "get-item": {
      const input = takeOne(parsed, ["path"], 0);
      if (!input) return fail([missingParam(label, "Path")]);
      const found = lookup(state.fs, pathOfInput(input, ctx.cwd));
      if (!found.node) return fail([psFsError(label, found.error ?? { code: "not-found", path: pathOfInput(input, ctx.cwd) })]);
      const parent = found.node.parentId ? pathOf(state.fs, found.node.parentId) : found.path;
      return fail(childLines(parent, [found.node]));
    }
    case "resolve-path": {
      const input = takeOne(parsed, ["path"], 0);
      if (!input) return fail([missingParam(label, "Path")]);
      const found = lookup(state.fs, pathOfInput(input, ctx.cwd));
      if (!found.node) return fail([psFsError(label, found.error ?? { code: "not-found", path: pathOfInput(input, ctx.cwd) })]);
      return fail(["", "Path", "----", found.path]);
    }
    case "get-content": {
      const input = takeOne(parsed, ["path"], 0);
      if (!input) return fail([missingParam(label, "Path")]);
      const absolute = pathOfInput(input, ctx.cwd);
      const found = lookup(state.fs, absolute);
      if (!found.node) return fail([psFsError(label, found.error ?? { code: "not-found", path: absolute })]);
      if (found.node.type !== "file") return fail([psFsError(label, { code: "denied", path: absolute })]);
      if (found.node.lockedBy) return fail([psFsError(label, { code: "in-use", path: absolute })]);
      if (!canRead(state, found.node)) return fail([psFsError(label, { code: "denied", path: absolute })]);
      let lines = readContent(found.node) ?? [];
      const total = Number(takeOne(parsed, ["totalcount"]));
      const tail = Number(takeOne(parsed, ["tail"]));
      if (Number.isInteger(total) && total >= 0) lines = lines.slice(0, total);
      if (Number.isInteger(tail) && tail >= 0) lines = lines.slice(-tail);
      return fail(lines);
    }
    case "set-content":
    case "add-content":
    case "out-file":
      return writeText(command, label, parsed, state, ctx);
    case "new-item":
      return newItem(label, parsed, state, ctx, raw);
    case "remove-item":
      return removeItem(label, parsed, state, ctx);
    case "copy-item":
    case "move-item":
      return transferItem(command, label, parsed, state, ctx);
    case "rename-item":
      return renameItem(label, parsed, state, ctx);
    case "get-acl":
      return aclLines(label, parsed, state, ctx);
    case "get-psdrive":
      return fail(driveLines(state, ctx.cwd));
    case "get-service":
      return fail(serviceLines(state, takeOne(parsed, ["name"], 0)));
    case "start-service":
    case "stop-service":
    case "restart-service": {
      const name = takeOne(parsed, ["name"], 0);
      if (!name) return fail([missingParam(label, "Name")]);
      const service = findService(state, name);
      if (!service) return fail([`Cannot find any service with service name '${name}'.`]);
      if (command === "start-service" && service.status === "Running") return { state, cwd: ctx.cwd, lines: [], actions: [] };
      if (command === "stop-service") return { state: stopService(state, service.name), cwd: ctx.cwd, lines: [], actions: [] };
      const base = command === "restart-service" ? stopService(state, service.name) : state;
      const result = startService(base, service.name);
      const started = !result.failure && /^w32time$/i.test(service.name) ? restartTimeService(result.state) : result.state;
      return { state: started, cwd: ctx.cwd, lines: result.failure ? psStartFailure(service) : [], actions: [] };
    }
    case "set-service": {
      const name = takeOne(parsed, ["name"], 0);
      const startup = takeOne(parsed, ["startuptype"]);
      if (!name) return fail([missingParam(label, "Name")]);
      if (!startup) return fail([missingParam(label, "StartupType")]);
      const service = state.services.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!service) return fail([`Cannot find any service with service name '${name}'.`]);
      const mapped = mapStartup(startup);
      if (!mapped) return fail([`Set-Service : Cannot bind parameter 'StartupType'. Invalid value '${startup}'.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "svc.set", name: service.name, startup: mapped }] };
    }
    case "new-netipaddress":
      return newAddress(state, ctx, parsed, label);
    case "remove-netipaddress": {
      const address = takeOne(parsed, ["ipaddress"], 0);
      if (!address) return fail([missingParam(label, "IPAddress")]);
      const adapter = state.adapters.find((item) => item.ipv4 === address);
      if (!adapter) return fail([`Remove-NetIPAddress : No matching address ${address}.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, clearAddress: true }] };
    }
    case "enable-netadapterbinding":
    case "disable-netadapterbinding": {
      const name = takeOne(parsed, ["name"], 0);
      const component = takeOne(parsed, ["componentid"], 1);
      if (!name) return fail([missingParam(label, "Name")]);
      if (!component) return fail([missingParam(label, "ComponentID")]);
      const adapter = state.adapters.find((item) => item.alias.toLowerCase() === name.toLowerCase());
      if (!adapter) return fail([`${label} : No MSFT_NetAdapter objects found with property 'Name' equal to '${name}'.  Verify the value of the property and retry.`]);
      if (component.toLowerCase() !== "ms_tcpip6") return fail([`${label} : No binding '${component}' is supported in this simulation. Use ms_tcpip6 for IPv6.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, ipv6: command === "enable-netadapterbinding" }] };
    }
    case "new-netroute": {
      const prefix = takeOne(parsed, ["destinationprefix"], 0);
      const hop = takeOne(parsed, ["nexthop"]);
      if (!prefix) return fail([missingParam(label, "DestinationPrefix")]);
      if (prefix !== "0.0.0.0/0") return fail([`New-NetRoute : Only the default route 0.0.0.0/0 is supported in this simulation.`]);
      if (!hop || !isIpv4(hop)) return fail([`New-NetRoute : Cannot validate argument on parameter 'NextHop'. The argument "${hop ?? ""}" is not a valid IPv4 address.`]);
      const adapter = resolveAdapter(state, takeOne(parsed, ["interfacealias"]), takeOne(parsed, ["interfaceindex"])) ?? state.adapters[0];
      if (adapter.gateway) return fail([`New-NetRoute : A default route already exists on ${adapter.alias} (next hop ${adapter.gateway}). Remove it first with Remove-NetRoute -DestinationPrefix 0.0.0.0/0.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, gateway: hop }] };
    }
    case "remove-netroute": {
      const prefix = takeOne(parsed, ["destinationprefix"], 0);
      if (!prefix) return fail([missingParam(label, "DestinationPrefix")]);
      if (prefix !== "0.0.0.0/0") return fail([`Remove-NetRoute : No matching route for destination prefix ${prefix}.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: state.adapters[0].alias, clearGateway: true }] };
    }
    case "set-netipinterface": {
      const dhcp = takeOne(parsed, ["dhcp"]);
      if (!dhcp) return fail([missingParam(label, "Dhcp")]);
      if (!/^enabled$|^disabled$/i.test(dhcp)) return fail([`Set-NetIPInterface : Cannot bind parameter 'Dhcp'. Invalid value '${dhcp}'.`]);
      const adapter = resolveAdapter(state, takeOne(parsed, ["interfacealias"]), takeOne(parsed, ["interfaceindex"]));
      if (!adapter) return fail(["Set-NetIPInterface : No matching adapter found."]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, dhcp: /^enabled$/i.test(dhcp) }] };
    }
    case "set-dnsclientserveraddress": {
      const adapter = resolveAdapter(state, takeOne(parsed, ["interfacealias"]), takeOne(parsed, ["interfaceindex"])) ?? state.adapters[0];
      if (hasSwitch(parsed, ["resetserveraddresses"])) {
        return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, dns: "reset" }] };
      }
      const servers = take(parsed, ["serveraddresses"], 0);
      if (!servers) return fail([missingParam(label, "ServerAddresses")]);
      if (servers.some((server) => !isIpv4(server))) return fail([`Set-DnsClientServerAddress : '${servers.join(",")}' is not a valid IPv4 address.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "net.configure", alias: adapter.alias, dns: servers }] };
    }
    case "rename-computer": {
      const name = takeOne(parsed, ["newname"], 0);
      if (!name) return fail([missingParam(label, "NewName")]);
      if (!validComputerName(name)) return fail([`Rename-Computer : The computer name '${name}' is not valid.`]);
      const actions: Action[] = [{ type: "computer.pending", name }];
      const restart = hasSwitch(parsed, ["restart"]);
      if (restart) actions.push({ type: "computer.restart" });
      return {
        state,
        cwd: ctx.cwd,
        lines: [`WARNING: The changes will take effect after you restart the computer ${state.hostname}.`],
        actions,
        restart,
      };
    }
    case "get-windowsfeature":
      return fail(featureLines(state, takeOne(parsed, ["name"], 0)));
    case "install-windowsfeature":
    case "uninstall-windowsfeature": {
      const names = parsed.named.name?.length ? parsed.named.name : parsed.positional;
      if (names.length === 0) return fail([missingParam(label, "Name")]);
      const removing = command === "uninstall-windowsfeature";
      const tools = !removing && hasSwitch(parsed, ["includemanagementtools"]);
      const actions: Action[] = [];
      let features = state.features;
      let changed = false;
      for (const name of names) {
        const feature = findFeature(features, name);
        if (!feature) return fail([`${label} : ArgumentNotValid: The role, role service, or feature name is not valid: '${name}'. The name was not found.`]);
        const next = removing ? uninstallFeature(features, feature.name) : installFeature(features, feature.name, tools);
        if (!next) continue;
        if (JSON.stringify(next) !== JSON.stringify(features)) changed = true;
        features = next;
        actions.push(removing ? { type: "feature.uninstall", name: feature.name } : { type: "feature.install", name: feature.name, tools });
      }
      const shown = names.map((name) => findFeature(state.features, name)?.name ?? name).join(", ");
      return {
        state,
        cwd: ctx.cwd,
        lines: featureResult(shown, changed ? "Success" : "NoChangeNeeded", removing),
        actions: changed ? actions : [],
      };
    }
    case "get-itemproperty": {
      const input = takeOne(parsed, ["path"], 0);
      if (!input) return fail([missingParam(label, "Path")]);
      if (!/^hk(lm|cu):/i.test(input)) return attributeProperty(label, parsed, state, ctx, false);
      const key = registryPath(state, input);
      if (!key) return fail([psFsError(label, { code: "not-found", path: input.replace(/\//g, "\\") })]);
      const name = takeOne(parsed, ["name"], 1);
      const values = state.registry[key];
      if (name && !(name in values)) return fail([`Get-ItemProperty : Property ${name} does not exist at path ${key}.`]);
      const rows = Object.entries(values).filter(([entry]) => !name || entry.toLowerCase() === name.toLowerCase());
      return fail(rows.map(([entry, value]) => `${entry} : ${value}`));
    }
    case "set-itemproperty": {
      const input = takeOne(parsed, ["path"], 0);
      const name = takeOne(parsed, ["name"], 1);
      const value = takeOne(parsed, ["value"], 2);
      if (!input) return fail([missingParam(label, "Path")]);
      if (!name) return fail([missingParam(label, "Name")]);
      if (value === undefined) return fail([missingParam(label, "Value")]);
      if (!/^hk(lm|cu):/i.test(input)) return attributeProperty(label, parsed, state, ctx, true);
      const key = registryPath(state, input);
      if (!key) return fail([psFsError(label, { code: "not-found", path: input.replace(/\//g, "\\") })]);
      const existing = state.registry[key][valueName(state.registry[key], name) ?? name];
      const kind = (takeOne(parsed, ["type", "propertytype"]) ?? (typeof existing === "string" ? "String" : /^-?\d+$/.test(value) ? "DWord" : "String")).toLowerCase();
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "reg.set", path: key, name, value: kind === "dword" && /^-?\d+$/.test(value) ? Number(value) : value }] };
    }
    case "new-itemproperty": {
      const input = takeOne(parsed, ["path"], 0);
      const name = takeOne(parsed, ["name"], 1);
      const value = takeOne(parsed, ["value"]);
      if (!input) return fail([missingParam(label, "Path")]);
      if (!name) return fail([missingParam(label, "Name")]);
      if (!input.toLowerCase().startsWith("hklm:")) return fail([`${label} : This simulator only supports registry paths that start with HKLM:.`]);
      const key = registryPath(state, input);
      if (!key) return fail([`${label} : Cannot find path '${input.replace(/\//g, "\\")}' because it does not exist.`]);
      const kind = (takeOne(parsed, ["propertytype", "type"]) ?? "String").toLowerCase();
      if (!["string", "dword"].includes(kind)) return fail([`${label} : The simulator supports the String and DWord property types.`]);
      if (valueName(state.registry[key], name) && !hasSwitch(parsed, ["force"])) return fail([`${label} : The property already exists.`]);
      let stored: string | number = value ?? (kind === "dword" ? 0 : "");
      if (kind === "dword") {
        if (!/^-?\d+$/.test(String(stored)) || Number(stored) < 0 || Number(stored) > 0xffffffff) return fail([`${label} : Cannot convert value "${stored}" to a DWord.`]);
        stored = Number(stored);
      }
      const created = setRegistryValue(state, key, name, stored);
      return { state: created, cwd: ctx.cwd, lines: ["", `${name.padEnd(12)}: ${stored}`], actions: [] };
    }
    case "get-itempropertyvalue": {
      const input = takeOne(parsed, ["path"], 0);
      const name = takeOne(parsed, ["name"], 1);
      if (!input) return fail([missingParam(label, "Path")]);
      if (!name) return fail([missingParam(label, "Name")]);
      const key = input.toLowerCase().startsWith("hklm:") ? registryPath(state, input) : null;
      if (!key) return fail([psFsError(label, { code: "not-found", path: input.replace(/\//g, "\\") })]);
      const found = valueName(state.registry[key], name);
      if (!found) return fail([`${label} : Property ${name} does not exist at path ${key}.`]);
      return fail([String(state.registry[key][found])]);
    }
    case "get-netfirewallrule": {
      const group = takeOne(parsed, ["displaygroup"], 0);
      if (!group) return fail([missingParam(label, "DisplayGroup")]);
      const found = state.firewall.find((item) => item.displayGroup.toLowerCase() === group.toLowerCase());
      if (!found) return fail([`Get-NetFirewallRule : No MSFT_NetFirewallRule objects found with property 'DisplayGroup' equal to '${group}'.`]);
      return fail([
        "",
        `DisplayGroup : ${found.displayGroup}`,
        `Enabled      : ${found.enabled ? "True" : "False"}`,
        "Direction    : Inbound",
        "Action       : Allow",
      ]);
    }
    case "enable-netfirewallrule":
    case "disable-netfirewallrule": {
      const group = takeOne(parsed, ["displaygroup"], 0);
      if (!group) return fail([missingParam(label, "DisplayGroup")]);
      const found = state.firewall.find((item) => item.displayGroup.toLowerCase() === group.toLowerCase());
      if (!found) return fail([`${label} : No matching firewall group '${group}'.`]);
      return { state, cwd: ctx.cwd, lines: [], actions: [{ type: "fw.set", group: found.displayGroup, enabled: command === "enable-netfirewallrule" }] };
    }
    default:
      return fail([psTermError(raw)]);
  }
}

function newAddress(state: MachineState, ctx: ShellContext, parsed: NonNullable<ReturnType<typeof parseCommand>>, label: string): Step {
  const alias = takeOne(parsed, ["interfacealias"]);
  const indexText = takeOne(parsed, ["interfaceindex"]);
  const address = takeOne(parsed, ["ipaddress"], 0);
  const prefixText = takeOne(parsed, ["prefixlength"], 1);
  const gateway = takeOne(parsed, ["defaultgateway"]);
  if (!alias && !indexText) return { state, cwd: ctx.cwd, lines: [missingParam(label, "InterfaceAlias")], actions: [] };
  if (!address) return { state, cwd: ctx.cwd, lines: [missingParam(label, "IPAddress")], actions: [] };
  if (!prefixText) return { state, cwd: ctx.cwd, lines: [missingParam(label, "PrefixLength")], actions: [] };
  if (!isIpv4(address)) return { state, cwd: ctx.cwd, lines: [`New-NetIPAddress : Cannot validate argument on parameter 'IPAddress'. The argument "${address}" is not a valid IPv4 address.`], actions: [] };
  const prefix = Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return { state, cwd: ctx.cwd, lines: [`New-NetIPAddress : Cannot validate argument on parameter 'PrefixLength'. The argument "${prefixText}" is not a valid prefix length.`], actions: [] };
  }
  if (gateway && !isIpv4(gateway)) {
    return { state, cwd: ctx.cwd, lines: [`New-NetIPAddress : Cannot validate argument on parameter 'DefaultGateway'. The argument "${gateway}" is not a valid IPv4 address.`], actions: [] };
  }
  const adapter = resolveAdapter(state, alias, indexText);
  if (!adapter) return { state, cwd: ctx.cwd, lines: ["New-NetIPAddress : No matching adapter found."], actions: [] };
  return {
    state,
    cwd: ctx.cwd,
    lines: ["", `IPAddress         : ${address}`, `InterfaceAlias    : ${adapter.alias}`, `PrefixLength      : ${prefix}`, `AddressState      : Preferred`],
    actions: [{ type: "net.configure", alias: adapter.alias, address, prefix, gateway, dhcp: false }],
  };
}

function resolveAdapter(state: MachineState, alias?: string, indexText?: string) {
  const ifIndex = indexText === undefined ? undefined : Number(indexText);
  if (indexText !== undefined && !Number.isInteger(ifIndex)) return undefined;
  return findAdapter(state, alias, ifIndex);
}

function validComputerName(name: string) {
  if (name.length < 1 || name.length > 15) return false;
  if (name.startsWith("-") || name.endsWith("-")) return false;
  if (!/^[A-Za-z0-9-]+$/.test(name)) return false;
  return !/^\d+$/.test(name);
}

function mapStartup(value: string): StartupType | null {
  const mapped: Record<string, StartupType> = { automatic: "Automatic", manual: "Manual", disabled: "Disabled" };
  return mapped[value.toLowerCase()] ?? null;
}

function pathOfInput(input: string, cwd: string) {
  return normalizePath(input, cwd);
}

function outcome(label: string, state: MachineState, ctx: ShellContext, action: Action): Step {
  const result = applyFs(state, action, ctx.now.toISOString());
  if (result.error?.code === "not-empty" && action.type === "fs.remove") {
    return {
      state,
      cwd: ctx.cwd,
      lines: [
        "Confirm",
        `The item at ${result.error.path} has children and the Recurse parameter was not specified. If you continue, all children will be removed with the item. Are you sure you want to continue?`,
        '[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"):',
      ],
      actions: [],
      confirm: { prompt: "confirm", action: { ...action, recurse: true } },
    };
  }
  if (result.error) return { state, cwd: ctx.cwd, lines: [psFsError(label, result.error)], actions: [] };
  return { state: result.state, cwd: ctx.cwd, lines: [], actions: [] };
}

function childItems(state: MachineState, ctx: ShellContext, parsed: NonNullable<ReturnType<typeof parseCommand>>, label: string): Step {
  const input = takeOne(parsed, ["path"], 0) ?? ctx.cwd;
  const absolute = pathOfInput(input, ctx.cwd);
  const place = absolute.lastIndexOf("\\");
  const leaf = absolute.slice(place + 1);
  const wildcard = leaf.includes("*") || leaf.includes("?");
  const directoryPath = wildcard ? (absolute.slice(0, place) || `${absolute.slice(0, 2)}\\`) : absolute;
  const found = lookup(state.fs, directoryPath);
  if (!found.node) return { state, cwd: ctx.cwd, lines: [psFsError(label, found.error ?? { code: "not-found", path: directoryPath })], actions: [] };
  if (found.node.type === "file") return { state, cwd: ctx.cwd, lines: childLines(pathOf(state.fs, found.node.parentId ?? found.node.id), [found.node]), actions: [] };
  const denied = listingError(state, found.node);
  if (denied) return { state, cwd: ctx.cwd, lines: [psFsError(label, denied)], actions: [] };
  const force = hasSwitch(parsed, ["force"]);
  const filter = takeOne(parsed, ["filter"]);
  const depth = Number(takeOne(parsed, ["depth"]));
  const recurse = hasSwitch(parsed, ["recurse"]) || Number.isInteger(depth);
  let nodes = collect(state, found.node, force, recurse, Number.isInteger(depth) ? depth : 64);
  if (wildcard) nodes = nodes.filter((node) => wildMatch(leaf, node.name) && node.parentId === found.node?.id);
  if (filter) nodes = nodes.filter((node) => wildMatch(filter, node.name));
  if (hasSwitch(parsed, ["file"])) nodes = nodes.filter((node) => node.type === "file");
  if (hasSwitch(parsed, ["directory"])) nodes = nodes.filter((node) => node.type !== "file");
  if (hasSwitch(parsed, ["hidden"])) nodes = nodes.filter((node) => node.attributes.hidden);
  return { state, cwd: ctx.cwd, lines: childLines(directoryPath, nodes), actions: [] };
}

function collect(state: MachineState, directory: FsNode, force: boolean, recurse: boolean, depth: number): FsNode[] {
  const nodes = listChildren(state.fs, directory, force);
  if (!recurse || depth < 0) return nodes;
  const nested = nodes.flatMap((node) => {
    if (node.type === "file") return [];
    const denied = listingError(state, node);
    if (denied) return [];
    return collect(state, node, force, true, depth - 1);
  });
  return depth === 0 ? nodes : [...nodes, ...nested];
}

function writeText(command: string, label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext): Step {
  const input = takeOne(parsed, ["path", "filepath"], 0);
  const values = take(parsed, ["value", "inputobject"], command === "out-file" ? undefined : 1) ?? (command === "out-file" ? parsed.positional.slice(1) : undefined);
  if (!input) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  if (!values) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Value")], actions: [] };
  return outcome(label, state, ctx, { type: "fs.write", path: input, cwd: ctx.cwd, content: values.join("\n"), append: command === "add-content" });
}

function newItem(label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext, raw: string): Step {
  const input = takeOne(parsed, ["path", "name"], 0);
  if (!input) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  let item = (takeOne(parsed, ["itemtype"], 1) ?? (raw.toLowerCase() === "mkdir" || raw.toLowerCase() === "md" ? "directory" : "file")).toLowerCase();
  if (item === "dir") item = "directory";
  if (item === "junction") {
    const target = takeOne(parsed, ["value", "target"]);
    if (!target) return { state, cwd: ctx.cwd, lines: [`${label} : Value cannot be null. Provide the target path with -Value.`], actions: [] };
    const targetPath = pathOfInput(target, ctx.cwd);
    const found = lookup(state.fs, targetPath);
    if (!found.node || found.node.type === "file") return { state, cwd: ctx.cwd, lines: [`${label} : Could not find a part of the path '${targetPath}'.`], actions: [] };
    return outcome(label, state, ctx, { type: "fs.create", path: input, cwd: ctx.cwd, item: "junction", target: found.path });
  }
  if (item !== "file" && item !== "directory") return { state, cwd: ctx.cwd, lines: [`New-Item : Cannot bind parameter 'ItemType'. Invalid value '${item}'.`], actions: [] };
  const content = take(parsed, ["value"])?.join("\n") ?? "";
  return outcome(label, state, ctx, { type: "fs.create", path: input, cwd: ctx.cwd, item: item === "directory" ? "directory" : "file", content, force: hasSwitch(parsed, ["force"]) });
}

function removeItem(label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext): Step {
  const input = takeOne(parsed, ["path"], 0);
  if (!input) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  return outcome(label, state, ctx, { type: "fs.remove", path: input, cwd: ctx.cwd, recurse: hasSwitch(parsed, ["recurse"]), force: hasSwitch(parsed, ["force"]) });
}

function transferItem(command: string, label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext): Step {
  const from = takeOne(parsed, ["path"], 0);
  const to = takeOne(parsed, ["destination"], 1);
  if (!from) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  if (!to) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Destination")], actions: [] };
  return outcome(label, state, ctx, {
    type: command === "copy-item" ? "fs.copy" : "fs.move",
    from,
    to,
    cwd: ctx.cwd,
    recurse: hasSwitch(parsed, ["recurse"]) || command === "move-item",
    force: hasSwitch(parsed, ["force"]),
  });
}

function renameItem(label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext): Step {
  const input = takeOne(parsed, ["path"], 0);
  const newName = takeOne(parsed, ["newname"], 1);
  if (!input) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  if (!newName) return { state, cwd: ctx.cwd, lines: [missingParam(label, "NewName")], actions: [] };
  return outcome(label, state, ctx, { type: "fs.rename", path: input, cwd: ctx.cwd, newName });
}

function aclLines(label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext): Step {
  const input = takeOne(parsed, ["path"], 0);
  if (!input) return { state, cwd: ctx.cwd, lines: [missingParam(label, "Path")], actions: [] };
  const found = lookup(state.fs, pathOfInput(input, ctx.cwd));
  if (!found.node) return { state, cwd: ctx.cwd, lines: [psFsError(label, found.error ?? { code: "not-found", path: pathOfInput(input, ctx.cwd) })], actions: [] };
  const visible = found.node.acl.filter((ace) => !ace.inheritOnly);
  const lines = ["", `Path   : Microsoft.PowerShell.Core\\FileSystem::${found.path}`, `Owner  : ${found.node.owner}`, `Group  : ${found.node.group}`, `Access : ${visible[0] ? aceLabel(visible[0]) : ""}`];
  for (const ace of visible.slice(1)) lines.push(`         ${aceLabel(ace)}`);
  lines.push("Audit  : ", `Sddl   : ${sddlOf(found.node)}`);
  return { state, cwd: ctx.cwd, lines, actions: [] };
}

function driveLines(state: MachineState, cwd: string) {
  const volume = driveOf(state);
  const used = volume ? volume.used / 1024 ** 3 : 0;
  const free = volume ? (volume.total - volume.used) / 1024 ** 3 : 0;
  const location = cwd.toLowerCase().startsWith("c:") ? cwd.slice(3) : "";
  return [
    "",
    "Name           Used (GB)     Free (GB) Provider      Root",
    "----           ---------     --------- --------      ----",
    `C           ${padLeft(used.toFixed(2), 10)}  ${padLeft(free.toFixed(2), 12)} FileSystem    C:\\     ${location}`,
  ];
}

function attributeProperty(label: string, parsed: NonNullable<ReturnType<typeof parseCommand>>, state: MachineState, ctx: ShellContext, writing: boolean): Step {
  const input = takeOne(parsed, ["path"], 0) ?? "";
  const name = takeOne(parsed, ["name"], 1);
  const found = lookup(state.fs, pathOfInput(input, ctx.cwd));
  if (!found.node) return { state, cwd: ctx.cwd, lines: [psFsError(label, found.error ?? { code: "not-found", path: pathOfInput(input, ctx.cwd) })], actions: [] };
  if (name && name.toLowerCase() !== "attributes") return { state, cwd: ctx.cwd, lines: [`${label} : Property ${name} was not found.`], actions: [] };
  if (!writing) return { state, cwd: ctx.cwd, lines: [`Attributes : ${attributeText(found.node)}`], actions: [] };
  const value = takeOne(parsed, ["value"], 2) ?? "";
  const flags = value.toLowerCase().split(",").map((item) => item.trim()).filter(Boolean);
  const known = new Set(["readonly", "hidden", "system", "archive", "normal"]);
  if (flags.some((flag) => !known.has(flag))) return { state, cwd: ctx.cwd, lines: [`${label} : Cannot bind parameter 'Value'. Invalid value '${value}'.`], actions: [] };
  const normal = flags.includes("normal") || flags.length === 0;
  return outcome(label, state, ctx, {
    type: "fs.attributes",
    path: input,
    cwd: ctx.cwd,
    readOnly: !normal && flags.includes("readonly"),
    hidden: !normal && flags.includes("hidden"),
    system: !normal && flags.includes("system"),
    archive: !normal && flags.includes("archive"),
  });
}

function childLines(directory: string, nodes: FsNode[]) {
  const rows = nodes.map((node) => ({
    mode: modeOf(node),
    time: node.modified ? formatPsDate(node.modified) : "",
    length: node.type === "file" ? String(node.size) : "",
    name: node.name,
  }));
  const lengthWidth = Math.max(6, ...rows.map((row) => row.length.length));
  const lines = ["", `    Directory: ${directory}`, "", `${padRight("Mode", 20)}${padRight("LastWriteTime", 22)}${padLeft("Length", lengthWidth)} Name`, `${padRight("----", 20)}${padRight("-------------", 22)}${padLeft("------", lengthWidth)} ----`];
  for (const row of rows) lines.push(`${padRight(row.mode, 20)}${padRight(row.time, 22)}${padLeft(row.length, lengthWidth)} ${row.name}`);
  if (rows.length === 0) lines.push("");
  return lines;
}

function serviceLines(state: MachineState, name?: string) {
  const services = state.services.filter((service) => {
    if (!name) return true;
    return wildMatch(name.includes("*") || name.includes("?") ? name : name, service.name) || service.name.toLowerCase() === name.toLowerCase() || service.displayName.toLowerCase() === name.toLowerCase();
  });
  if (name && services.length === 0 && !name.includes("*")) return [`Cannot find any service with service name '${name}'.`];
  const lines = ["", "Status   Name               DisplayName", "------   ----               -----------"];
  for (const service of services) lines.push(`${padRight(service.status, 9)}${padRight(service.name, 19)}${service.displayName}`);
  return lines;
}

function featureLines(state: MachineState, name?: string) {
  const features = state.features.filter((feature) => {
    if (!name || name === "*") return true;
    return wildMatch(name, feature.name) || wildMatch(name, feature.displayName);
  });
  const lines = ["", padRight("Display Name", 60) + padRight("Name", 28) + "Install State", padRight("------------", 60) + padRight("----", 28) + "-------------"];
  for (const feature of features) {
    const mark = `${" ".repeat(feature.depth * 4)}${feature.installed ? "[X]" : "[ ]"} ${feature.displayName}`;
    lines.push(padRight(mark, 60) + padRight(feature.name, 28) + (feature.installed ? "Installed" : "Available"));
  }
  return lines;
}

function adapterLines(state: MachineState) {
  if (networkDown(state)) return [];
  const lines = ["", "Name     InterfaceDescription                  ifIndex Status MacAddress          LinkSpeed", "----     --------------------                  ------- ------ ----------          ---------"];
  for (const adapter of state.adapters) {
    lines.push(`${padRight(adapter.alias, 9)}${padRight(adapter.description, 38)}${padLeft(String(adapter.ifIndex), 7)} ${adapter.disabled ? "Disabled " : "Up     "}${padRight(adapter.mac, 18)}${adapter.disabled ? "0 bps" : "1 Gbps"}`);
  }
  return lines;
}

function addressLines(state: MachineState, alias?: string, family?: string) {
  if (networkDown(state)) return [];
  if (family && family.toLowerCase() !== "ipv4") return [];
  const adapters = state.adapters.filter((adapter) => !alias || adapter.alias.toLowerCase() === alias.toLowerCase());
  return adapters.flatMap((adapter) => [
    "",
    `IPAddress         : ${adapter.ipv4}`,
    `InterfaceIndex    : ${adapter.ifIndex}`,
    `InterfaceAlias    : ${adapter.alias}`,
    "AddressFamily     : IPv4",
    `PrefixLength      : ${adapter.prefix}`,
  ]);
}

function configurationLines(state: MachineState) {
  if (networkDown(state)) return [];
  return state.adapters.flatMap((adapter) => [
    "",
    `InterfaceAlias     : ${adapter.alias}`,
    `InterfaceIndex     : ${adapter.ifIndex}`,
    `IPv4Address        : ${adapter.ipv4}`,
    `IPv4DefaultGateway : ${adapter.gateway}`,
    `DNSServer          : ${adapter.dns.join(", ")}`,
  ]);
}

function bindingLines(state: MachineState, name?: string, component?: string) {
  const rows: string[] = [];
  for (const adapter of state.adapters) {
    if (name && adapter.alias.toLowerCase() !== name.toLowerCase()) continue;
    const bindings: Array<[string, string, boolean]> = [
      ["Internet Protocol Version 4 (TCP/IPv4)", "ms_tcpip", true],
      ["Internet Protocol Version 6 (TCP/IPv6)", "ms_tcpip6", adapter.ipv6 !== false],
    ];
    for (const [display, id, enabled] of bindings) {
      if (component && component.toLowerCase() !== id) continue;
      rows.push(`${padRight(adapter.alias, 31)}${padRight(display, 51)}${padRight(id, 13)}${enabled ? "True" : "False"}`);
    }
  }
  if (rows.length === 0) return [];
  return ["", `${padRight("Name", 31)}${padRight("DisplayName", 51)}${padRight("ComponentID", 13)}Enabled`, `${padRight("----", 31)}${padRight("-----------", 51)}${padRight("-----------", 13)}-------`, ...rows];
}

function dnsLines(state: MachineState) {
  const lines = ["", "InterfaceAlias  InterfaceIndex AddressFamily ServerAddresses", "--------------  -------------- ------------- ---------------"];
  for (const adapter of state.adapters) lines.push(`${padRight(adapter.alias, 16)}${padLeft(String(adapter.ifIndex), 14)} IPv4          {${adapter.dns.join(", ")}}`);
  return lines;
}

function computerInfo(state: MachineState) {
  const rows: Array<[string, string]> = [
    ["WindowsProductName", state.osEdition],
    ["WindowsVersion", "2009"],
    ["OsBuildNumber", "26100"],
    ["OsArchitecture", "64-bit"],
    ["CsName", state.hostname],
    ["CsDomain", state.domain],
    ["CsUserName", `${state.hostname}\\${state.currentUser}`],
    ["CsManufacturer", "Microsoft Corporation"],
    ["CsModel", "Virtual Machine"],
  ];
  const width = Math.max(...rows.map(([name]) => name.length)) + 1;
  return rows.map(([name, value]) => `${padRight(name, width)}: ${value}`);
}

function processLines() {
  const lines = ["", "Handles  NPM(K)    PM(K)      WS(K) CPU(s)     Id SI ProcessName", "-------  ------    -----      ----- ------     -- -- -----------"];
  for (const [handles, npm, pm, ws, cpu, id, si, name] of PROCESSES) {
    lines.push(`${padLeft(handles, 7)}  ${padLeft(npm, 6)}  ${padLeft(pm, 7)}  ${padLeft(ws, 9)} ${padLeft(cpu, 6)} ${padLeft(id, 6)} ${padLeft(si, 2)} ${name}`);
  }
  return lines;
}

function testConnection(source: string, target: string) {
  const lines = ["", "Source            Destination     IPV4Address      Bytes    Time(ms)", "------            -----------     -----------      -----    --------"];
  for (let count = 0; count < 4; count += 1) lines.push(`${padRight(source, 18)}${padRight(target, 16)}${padRight(target, 17)}32       1`);
  return lines;
}

function historyLines(history: string[]) {
  const lines = ["", "  Id CommandLine", "  -- -----------"];
  history.forEach((command, index) => lines.push(`${padLeft(String(index + 1), 4)} ${command}`));
  return lines;
}

function helpLines(name?: string) {
  const rows = HELP.filter(([command]) => !name || wildMatch(name, command) || command.toLowerCase() === name.toLowerCase());
  if (name && rows.length === 0) return [psTermError(name)];
  const lines = ["", "Name                         Synopsis", "----                         --------"];
  for (const [command, synopsis] of rows) lines.push(`${padRight(command, 29)}${synopsis}`);
  return lines;
}

function commandLines(name: string | undefined, raw: string) {
  const commands = Object.entries(LABELS)
    .filter(([key]) => key !== "exit" && key !== "clear-host")
    .map(([, label]) => label);
  const aliases = Object.keys(ALIASES);
  const rows = [
    ...commands.map((command) => ["Cmdlet", command] as const),
    ...aliases.map((alias) => ["Alias", alias] as const),
  ].filter(([, command]) => !name || command.toLowerCase() === name.toLowerCase() || wildMatch(name, command));
  if (name && rows.length === 0) return [psTermError(raw)];
  const lines = ["", "CommandType     Name", "-----------     ----"];
  for (const [type, command] of rows) lines.push(`${padRight(type, 16)}${command}`);
  return lines;
}

function registryChildren(state: MachineState, ctx: ShellContext, where: string, label: string): Step {
  const normalized = normalizeKey(where);
  if (!normalized || !keyExists(state, normalized)) return { state, cwd: ctx.cwd, lines: [`${label} : Cannot find path '${where.replace(/\//g, "\\")}' because it does not exist.`], actions: [] };
  const shown = keyOf(state, normalized) ?? normalized;
  const subs = subkeysOf(state, normalized);
  if (subs.length === 0) return { state, cwd: ctx.cwd, lines: [], actions: [] };
  const hive = `    Hive: HKEY_LOCAL_MACHINE${shown.slice(5)}`;
  return { state, cwd: ctx.cwd, lines: ["", "", hive, "", "Name                           Property", "----                           --------", ...subs.map((name) => name)], actions: [] };
}
