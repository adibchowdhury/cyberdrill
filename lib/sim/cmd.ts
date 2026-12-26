import { isTopologyNative, topologyStatement } from "./adtopology";
import { backupStatement, isBackupStatement } from "./backup";
import { defenderBlockedMessage } from "./defender";
import { hardeningStatement, isHardeningStatement } from "./hardening";
import { forestStatement, isForestNative } from "./forest";
import { pkiStatement, isPkiNative } from "./pki";
import { adcsStatement, isAdcsNative } from "./adcs";
import { deployStatement, isDeployNative } from "./deploy";
import { isTimeNative, timeStatement } from "./timesync";
import { dsaclsStatement, isDsacls } from "./adadmin";
import { dnsStatement } from "./dns";
import { groupPolicyStatement } from "./grouppolicy";
import { resolveConsoleCommand } from "./admin";
import { setxCommand } from "./regcmd";
import { netAccountCommand } from "./accounts";
import { reduce } from "./engine";
import { cmdNotRecognized, formatCmdDate, formatNumber, padLeft } from "./format";
import { applyFs, childrenOf, cmdFsError, driveOf, listingError, lookup, normalizePath, readContent } from "./fs";
import { regCommand } from "./registry";
import { hasProcesses, tasklistCommand, taskkillCommand } from "./processes";
import { remotingStep } from "./remoting";
import { icaclsAce } from "./security";
import { runNet, runSc } from "./services";
import { runSchtasks, runWevtutil } from "./tasks";
import { driverquery, noteLookup, pnputil } from "./drivers";
import { markVerified, msiexec, winget } from "./software";
import { ipconfigLines, netshLines, netstatLines, nslookupLines, pingHost, tracertLines } from "./network";
import { rewriteSharePaths, sharingStatement } from "./sharing";
import { parseCommand, splitStatements, tokenize } from "./parse";
import { OS_BUILD } from "./types";
import type { Action, ConsoleLaunch, FsNode, MachineState, ShellContext, ShellResult } from "./types";

export function execCmd(state: MachineState, ctx: ShellContext, line: string): ShellResult {
  let current = state;
  let cwd = ctx.cwd;
  let lines: string[] = [];
  let clear = false;
  let launch: ConsoleLaunch | undefined;
  const stamp = ctx.now.toISOString();
  for (const statement of splitStatements(line)) {
    const step = runCmd(current, cwd, statement, stamp);
    const before = current;
    current = step.state ?? step.actions.reduce((item, action) => reduce(item, action, stamp), current);
    cwd = step.cwd;
    if (step.launch) launch = step.launch;
    const blocked = current.defender ? defenderBlockedMessage(before, current, statement) : null;
    if (step.clear) {
      lines = [];
      clear = true;
    } else lines.push(...step.lines, ...(blocked ? [blocked] : []));
    if (step.confirm) return { state: current, cwd, lines, clear, confirm: step.confirm, launch };
    if (step.exit) return { state: current, cwd, lines, clear, exit: true, launch };
  }
  return { state: current, cwd, lines, clear, launch };
}

function runCmd(state: MachineState, cwd: string, statement: string, stamp: string): {
  cwd: string;
  lines: string[];
  actions: Action[];
  clear: boolean;
  exit: boolean;
  confirm?: ShellResult["confirm"];
  state?: MachineState;
  launch?: ConsoleLaunch;
} {
  const opened = resolveConsoleCommand(statement);
  if (opened) return { cwd, lines: [], actions: [], clear: false, exit: false, launch: opened };
  if (state.dns) {
    const named = dnsStatement(state, statement);
    if (named) return { cwd, lines: named.lines, actions: [], clear: false, exit: false, confirm: named.confirm, state: named.state };
  }
  if (state.gpo) {
    const policy = groupPolicyStatement(state, statement, stamp);
    if (policy) return { cwd, lines: policy.lines, actions: [], clear: false, exit: false, state: policy.state };
  }
  if (state.sharing) {
    const shared = sharingStatement(state, statement, cwd);
    if (shared) return { cwd, lines: shared.lines, actions: [], clear: false, exit: false, confirm: shared.confirm, state: shared.state };
    statement = rewriteSharePaths(state, statement);
  }
  const words = tokenize(statement);
  if (/^reg(\.exe)?$/i.test(words[0] ?? "")) {
    const result = regCommand(state, words.slice(1), cwd, stamp);
    return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  const first = (tokenize(statement)[0] ?? "").toLowerCase().replace(/\.exe$/, "");
  if ((first === "tasklist" || first === "taskkill") && hasProcesses(state)) {
    const rest = tokenize(statement).slice(1);
    const result = first === "tasklist" ? tasklistCommand(state, rest) : taskkillCommand(state, rest);
    return { cwd, lines: result.lines, actions: result.stop.map((pid) => ({ type: "proc.stop" as const, pid })), clear: false, exit: false };
  }
  if (state.hardening && isHardeningStatement(state, statement)) {
    const result = hardeningStatement(state, statement);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.backup && isBackupStatement(state, statement)) {
    const result = backupStatement(state, statement, stamp);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.deploy && isDeployNative(statement)) {
    const result = deployStatement(state, statement);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.adcs && isAdcsNative(statement)) {
    const result = adcsStatement(state, statement, stamp, cwd);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.pki && isPkiNative(statement)) {
    const result = pkiStatement(state, statement, stamp);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.time && isTimeNative(statement)) {
    const result = timeStatement(state, statement, stamp);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.forest && isForestNative(state, statement)) {
    const result = forestStatement(state, statement, stamp);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false, state: result.state };
  }
  if (state.topology && isTopologyNative(statement)) {
    const result = topologyStatement(state, statement, stamp);
    if (result) return { cwd, lines: result.lines, actions: [], clear: false, exit: false };
  }
  if (state.directory?.forest && isDsacls(statement)) {
    const result = dsaclsStatement(state, statement);
    return { cwd, lines: result.lines, actions: [{ type: "replace" as const, state: result.state }], clear: false, exit: false };
  }
  const remote = state.remoting && /^winrm(\.cmd)?\b/i.test(statement.trim()) ? remotingStep(state, statement) : null;
  if (remote) return { cwd, lines: remote.lines, actions: [], clear: false, exit: false, state: remote.state, confirm: remote.confirm };
  const parsed = parseCommand(statement);
  if (!parsed) return { cwd, lines: [] as string[], actions: [], clear: false, exit: false };
  const command = parsed.command.toLowerCase();
  const args = parsed.positional;
  const absolute = (value: string) => normalizePath(value, cwd);
  const actions: Action[] = [];
  const fail = (lines: string[]) => ({ cwd, lines, actions, clear: false, exit: false, confirm: undefined as ShellResult["confirm"] });
  const flags = cmdFlags(statement);

  if (command === "cls") return { cwd, lines: [], actions, clear: true, exit: false };
  if (command === "exit") return { cwd, lines: [], actions, clear: false, exit: true };
  if (command === "ver") return fail(["", `Microsoft Windows [Version ${OS_BUILD}]`]);
  if (command === "hostname") return fail(["", state.hostname]);
  if (command === "whoami") return fail(["", `${state.hostname.toLowerCase()}\\administrator`]);
  if (command === "help") return fail(helpLines());
  if (command === "echo") return fail([args.join(" ")]);
  if (command === "cd") {
    if (flags.positional.length === 0) return fail([cwd]);
    const target = absolute(flags.positional.join(" "));
    const found = lookup(state.fs, target);
    if (!found.node || found.node.type === "file") return fail(["The system cannot find the path specified."]);
    const denied = listingError(state, found.node);
    if (denied) return fail([cmdFsError(denied)]);
    return { cwd: found.path, lines: [], actions, clear: false, exit: false };
  }
  if (command === "dir") return fail(dirCommand(state, cwd, flags));
  if (command === "type") return fail(typeCommand(state, cwd, flags));
  if (command === "md" || command === "mkdir") return applyCommand(state, cwd, stamp, flags.positional[0] ? { type: "fs.create", path: flags.positional[0], cwd, item: "directory" } : null, []);
  if (command === "rd" || command === "rmdir") return rdCommand(state, cwd, stamp, flags);
  if (command === "del" || command === "erase") return applyCommand(state, cwd, stamp, flags.positional[0] ? { type: "fs.remove", path: flags.positional[0], cwd, recurse: flags.has("s"), force: flags.has("f") } : null, []);
  if (command === "copy" || command === "move") {
    if (flags.positional.length < 2) return fail(["The syntax of the command is incorrect."]);
    return applyCommand(state, cwd, stamp, { type: command === "copy" ? "fs.copy" : "fs.move", from: flags.positional[0], to: flags.positional[1], cwd, recurse: command === "move", force: true }, command === "copy" ? ["        1 file(s) copied."] : ["        1 file(s) moved."]);
  }
  if (command === "xcopy") {
    if (flags.positional.length < 2) return fail(["The syntax of the command is incorrect."]);
    return applyCommand(state, cwd, stamp, { type: "fs.copy", from: flags.positional[0], to: flags.positional[1], cwd, recurse: flags.has("e") || flags.has("s"), force: flags.has("y") }, ["1 File(s) copied"]);
  }
  if (command === "ren" || command === "rename") {
    if (flags.positional.length < 2) return fail(["The syntax of the command is incorrect."]);
    return applyCommand(state, cwd, stamp, { type: "fs.rename", path: flags.positional[0], cwd, newName: flags.positional[1] }, []);
  }
  if (command === "mklink") return mklinkCommand(state, cwd, stamp, flags);
  if (command === "compact") return compactCommand(state, cwd, stamp, flags);
  if (command === "attrib") return attribCommand(state, cwd, stamp, flags);
  if (command === "icacls") return icaclsCommand(state, cwd, stamp, flags, statement);
  if (command === "takeown") return takeownCommand(state, cwd, stamp, flags);
  if (command === "fsutil") return fail(fsutilCommand(state, flags));
  if (command === "tree") return fail(treeCommand(state, cwd, flags));
  if (command === "ipconfig") return fail(ipconfigLines(state, parsed.switches.has("all")));
  if (command === "ping") {
    if (!args[0]) return fail(["The syntax of the command is incorrect."]);
    return fail(pingHost(state, args[0]));
  }
  if (command === "tracert") return fail(tracertLines(state, tokenize(statement).slice(1)));
  if (command === "nslookup") return fail(nslookupLines(state, tokenize(statement).slice(1)));
  if (command === "netstat") return fail(netstatLines(state, tokenize(statement).slice(1)));
  if (command === "netsh") {
    const rest = statement.trim().slice(command.length).trim().toLowerCase();
    if (rest === "interface ipv4 show config") return fail(netshLines(state));
    return fail(["The following command was not found: " + rest]);
  }
  if (command === "systeminfo") return fail(systemInfo(state));
  if (command === "sc" || command === "sc.exe") {
    const result = runSc(state, tokenize(statement).slice(1));
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  if (command === "schtasks" || command === "schtasks.exe") {
    const result = runSchtasks(state, statement.trim(), stamp);
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  if (state.drivers && (command === "pnputil" || command === "pnputil.exe" || command === "driverquery" || command === "driverquery.exe")) {
    const args = tokenize(statement).slice(1);
    const looked = noteLookup(state, `${command.replace(/\.exe$/, "")} ${args.join(" ")}`);
    const result = command.startsWith("pnputil") ? pnputil(looked, args) : driverquery(looked, args);
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  if (state.software && (command === "msiexec" || command === "msiexec.exe")) {
    const result = msiexec(state, tokenize(statement).slice(1), cwd, stamp);
    return { cwd, lines: [], actions, clear: false, exit: false, state: result.state };
  }
  if (state.software && (command === "winget" || command === "winget.exe")) {
    const args = tokenize(statement).slice(1);
    const result = winget(args[0]?.toLowerCase() === "list" ? markVerified(state) : state, args);
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  if (command === "wevtutil" || command === "wevtutil.exe") {
    const result = runWevtutil(state, tokenize(statement).slice(1));
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  if (command === "setx") {
    const result = setxCommand(state, tokenize(statement).slice(1));
    return { cwd, lines: result.lines, actions: result.actions, clear: false, exit: false };
  }
  if (command === "net" || command === "net.exe") {
    const account = netAccountCommand(state, tokenize(statement).slice(1));
    if (account) return { cwd, lines: account.lines, actions, clear: false, exit: false, state: account.state };
    const verb = args[0]?.toLowerCase();
    const name = args.slice(1).join(" ");
    if ((verb !== "start" && verb !== "stop") || !name) return fail(["The syntax of this command is:", "", "NET START [service]", "NET STOP [service]"]);
    const result = runNet(state, verb, name);
    return { cwd, lines: result.lines, actions, clear: false, exit: false, state: result.state };
  }
  return fail([cmdNotRecognized(tokenize(statement)[0] ?? command)]);
}

function cmdFlags(statement: string) {
  const tokens = tokenize(statement).slice(1);
  const positional: string[] = [];
  const named = new Map<string, string>();
  const present = new Set<string>();
  for (const token of tokens) {
    if (token.startsWith("/") || token.startsWith("+") || token.startsWith("-")) {
      const body = token.replace(/^[/+-]/, "");
      const colon = body.indexOf(":");
      const name = colon < 0 ? body : body.slice(0, colon);
      const value = colon < 0 ? "" : body.slice(colon + 1);
      present.add(name.toLowerCase());
      if (token.startsWith("+")) present.add(`+${name.toLowerCase()}`);
      if (token.startsWith("-")) present.add(`-${name.toLowerCase()}`);
      if (value) named.set(name.toLowerCase(), value);
      continue;
    }
    positional.push(token);
  }
  return { positional, named, has: (name: string) => present.has(name.toLowerCase()) };
}

function applyCommand(state: MachineState, cwd: string, stamp: string, action: Action | null, success: string[]) {
  if (!action) return { cwd, lines: ["The syntax of the command is incorrect."], actions: [] as Action[], clear: false, exit: false };
  const result = applyFs(state, action, stamp);
  if (result.error) return { cwd, lines: [cmdFsError(result.error)], actions: [] as Action[], clear: false, exit: false };
  return { cwd, lines: success, actions: [] as Action[], clear: false, exit: false, state: result.state };
}

function mklinkCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>) {
  const fail = (lines: string[]) => ({ cwd, lines, actions: [] as Action[], clear: false, exit: false });
  const [link, target] = flags.positional;
  if (!link || !target) return fail(["The syntax of the command is incorrect."]);
  if (!flags.has("j")) return fail(["You do not have sufficient privilege to perform this operation."]);
  const targetPath = normalizePath(target, cwd);
  const found = lookup(state.fs, targetPath);
  if (!found.node || found.node.type === "file") return fail(["The system cannot find the path specified."]);
  const linkPath = normalizePath(link, cwd);
  return applyCommand(state, cwd, stamp, { type: "fs.create", path: link, cwd, item: "junction", target: found.path }, [`Junction created for ${linkPath} <<===>> ${found.path}`]);
}

function compactCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>) {
  const fail = (lines: string[]) => ({ cwd, lines, actions: [] as Action[], clear: false, exit: false });
  const compress = flags.has("c");
  const uncompress = flags.has("u");
  const path = flags.named.get("s") ?? flags.positional[0] ?? cwd;
  const found = lookup(state.fs, normalizePath(path, cwd));
  if (!found.node) return fail(["The system cannot find the path specified."]);
  if (!compress && !uncompress) {
    const mark = found.node.attributes.compressed ? "C" : " ";
    return fail([` Listing ${found.path}`, " New files added to this directory will not be compressed.", "", `${mark} ${found.node.name}`]);
  }
  const result = applyFs(state, { type: "fs.attributes", path: found.path, cwd, compressed: compress, recurse: flags.has("s") }, stamp);
  if (result.error) return fail([cmdFsError(result.error)]);
  return { cwd, lines: [` ${compress ? "Compressing" : "Uncompressing"} files in ${found.path}`, "", `${compress ? "1 files within 1 directories were compressed." : "1 files within 1 directories were uncompressed."}`], actions: [] as Action[], clear: false, exit: false, state: result.state };
}

function rdCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>) {
  if (!flags.positional[0]) return { cwd, lines: ["The syntax of the command is incorrect."], actions: [] as Action[], clear: false, exit: false };
  const action: Action = { type: "fs.remove", path: flags.positional[0], cwd, recurse: flags.has("s"), force: true };
  if (flags.has("s") && !flags.has("q")) {
    const found = lookup(state.fs, normalizePath(flags.positional[0], cwd));
    return {
      cwd,
      lines: [`${found.path}, Are you sure (Y/N)?`],
      actions: [] as Action[],
      clear: false,
      exit: false,
      confirm: { prompt: "cmd", action },
    };
  }
  return applyCommand(state, cwd, stamp, action, []);
}

function dirCommand(state: MachineState, cwd: string, flags: ReturnType<typeof cmdFlags>) {
  const target = normalizePath(flags.positional[0] ?? cwd, cwd);
  const leaf = target.slice(target.lastIndexOf("\\") + 1);
  const wildcard = leaf.includes("*") || leaf.includes("?");
  const directoryPath = wildcard ? target.slice(0, target.lastIndexOf("\\")) || `${target.slice(0, 2)}\\` : target;
  const found = lookup(state.fs, directoryPath);
  if (!found.node) return [found.error ? cmdFsError(found.error) : "The system cannot find the path specified."];
  if (found.node.type !== "file") {
    const denied = listingError(state, found.node);
    if (denied) return [cmdFsError(denied)];
  }
  const listed = found.node.type === "junction" ? lookup(state.fs, found.node.target ?? "").node : found.node;
  if (!listed) return ["The system cannot find the path specified."];
  let nodes = listed.type === "file" ? [listed] : childrenOf(state.fs, listed);
  const attribute = flags.named.get("a");
  if (!flags.has("a")) nodes = nodes.filter((node) => !node.attributes.hidden && !node.attributes.system);
  else if (attribute === "h") nodes = nodes.filter((node) => node.attributes.hidden);
  else if (attribute === "s") nodes = nodes.filter((node) => node.attributes.system);
  else if (attribute === "d") nodes = nodes.filter((node) => node.type !== "file");
  else if (attribute === "-h") nodes = nodes.filter((node) => !node.attributes.hidden);
  if (wildcard) nodes = nodes.filter((node) => node.name.toLowerCase().includes(leaf.replace(/\*/g, "").toLowerCase()) || matchWild(leaf, node.name));
  nodes.sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
  if (flags.has("s") && found.node.type !== "file") nodes = [...nodes, ...nestedFiles(state, found.node)];
  if (flags.has("b")) return nodes.map((node) => node.name);
  return dirLines(state, found.path, nodes);
}

function matchWild(pattern: string, name: string) {
  const expression = `^${pattern.toLowerCase().replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`;
  return new RegExp(expression).test(name.toLowerCase());
}

function nestedFiles(state: MachineState, directory: FsNode): FsNode[] {
  return childrenOf(state.fs, directory).flatMap((child) => (child.type === "file" ? [] : [child, ...nestedFiles(state, child), ...childrenOf(state.fs, child).filter((item) => item.type === "file")]));
}

function typeCommand(state: MachineState, cwd: string, flags: ReturnType<typeof cmdFlags>) {
  if (!flags.positional[0]) return ["The syntax of the command is incorrect."];
  const found = lookup(state.fs, normalizePath(flags.positional[0], cwd));
  if (!found.node || found.node.type !== "file") return [found.error ? cmdFsError(found.error) : "The system cannot find the file specified."];
  if (found.node.lockedBy) return ["The process cannot access the file because it is being used by another process."];
  const denied = listingError(state, found.node);
  if (denied) return [cmdFsError(denied)];
  return readContent(found.node) ?? [];
}

function attribCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>) {
  const target = flags.positional[0];
  if (!target) return { cwd, lines: ["The syntax of the command is incorrect."], actions: [] as Action[], clear: false, exit: false };
  const found = lookup(state.fs, normalizePath(target, cwd));
  if (!found.node) return { cwd, lines: ["File not found - " + target], actions: [] as Action[], clear: false, exit: false };
  const changing = ["+r", "-r", "+h", "-h", "+s", "-s", "+a", "-a"].some((flag) => flags.has(flag));
  if (!changing) {
    const mark = `${found.node.attributes.archive ? "A" : " "}  ${found.node.attributes.system ? "S" : " "}${found.node.attributes.hidden ? "H" : " "}${found.node.attributes.readOnly ? "R" : " "}`;
    return { cwd, lines: [`${mark}             ${found.path}`], actions: [] as Action[], clear: false, exit: false };
  }
  const attributes = { ...found.node.attributes };
  if (flags.has("+r")) attributes.readOnly = true;
  if (flags.has("-r")) attributes.readOnly = false;
  if (flags.has("+h")) attributes.hidden = true;
  if (flags.has("-h")) attributes.hidden = false;
  if (flags.has("+s")) attributes.system = true;
  if (flags.has("-s")) attributes.system = false;
  if (flags.has("+a")) attributes.archive = true;
  if (flags.has("-a")) attributes.archive = false;
  return applyCommand(state, cwd, stamp, { type: "fs.attributes", path: target, cwd, ...attributes }, []);
}

function icaclsCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>, statement = "") {
  const target = flags.positional[0];
  if (!target) return { cwd, lines: ["The syntax of the command is incorrect."], actions: [] as Action[], clear: false, exit: false };
  const found = lookup(state.fs, normalizePath(target, cwd));
  if (!found.node) return { cwd, lines: ["The system cannot find the file specified.", "Successfully processed 0 files; Failed processing 1 files"], actions: [] as Action[], clear: false, exit: false };
  const spec = flags.positional[1];
  const inheritance = flags.named.get("inheritance") as "e" | "d" | "r" | undefined;
  if (!spec && !inheritance && !flags.has("reset")) {
    const visible = found.node.acl.filter((item) => !item.inheritOnly).map(icaclsAce);
    const lines = visible.length ? visible.map((text, index) => (index === 0 ? `${found.path} ${text}` : `${" ".repeat(found.path.length + 1)}${text}`)) : [found.path];
    lines.push("", "Successfully processed 1 files; Failed processing 0 files");
    return { cwd, lines, actions: [] as Action[], clear: false, exit: false };
  }
  // icacls takes several /grant switches in one command: apply each in turn.
  const tokens = tokenize(statement).slice(1);
  const grants = tokens.flatMap((token, index) => (/^\/grant(?::r)?$/i.test(token) && tokens[index + 1] ? [{ replace: /:r$/i.test(token), spec: tokens[index + 1] }] : []));
  if (grants.length > 1 || (grants.length === 1 && inheritance)) {
    let current = state;
    const steps: Action[] = [
      ...(inheritance ? [{ type: "fs.acl" as const, path: target, cwd, inheritance, recurse: flags.has("t") }] : []),
      ...grants.map((item) => ({ type: "fs.acl" as const, path: target, cwd, grant: item.spec, replace: item.replace, recurse: flags.has("t") })),
    ];
    for (const step of steps) {
      const done = applyFs(current, step, stamp);
      if (done.error) return { cwd, lines: [`${found.path}: ${cmdFsError(done.error)}`, "Successfully processed 0 files; Failed processing 1 files"], actions: [] as Action[], clear: false, exit: false };
      current = done.state;
    }
    return { cwd, lines: [...(flags.has("q") ? [] : [`processed file: ${found.path}`]), "Successfully processed 1 files; Failed processing 0 files"], actions: [] as Action[], clear: false, exit: false, state: current };
  }
  const quiet = flags.has("q");
  const processed = (path: string) => (quiet ? [] : [`processed file: ${path}`]);
  // icacls /remove takes several names in one command: remove each in turn.
  const removals = flags.has("remove") ? flags.positional.slice(1) : [];
  if (removals.length > 1) {
    let current = state;
    for (const name of removals) {
      const done = applyFs(current, { type: "fs.acl", path: target, cwd, removePrincipal: name, recurse: flags.has("t") }, stamp);
      if (done.error) return { cwd, lines: [`${found.path}: ${cmdFsError(done.error)}`, "Successfully processed 0 files; Failed processing 1 files"], actions: [] as Action[], clear: false, exit: false };
      current = done.state;
    }
    return { cwd, lines: [...processed(found.path), "Successfully processed 1 files; Failed processing 0 files"], actions: [] as Action[], clear: false, exit: false, state: current };
  }
  const action: Action = {
    type: "fs.acl",
    path: target,
    cwd,
    grant: flags.has("grant") ? spec : undefined,
    deny: flags.has("deny") ? spec : undefined,
    replace: flags.named.get("grant")?.toLowerCase() === "r",
    removePrincipal: flags.has("remove") ? spec : undefined,
    setOwner: flags.has("setowner") ? spec : undefined,
    inheritance,
    reset: flags.has("reset"),
    recurse: flags.has("t"),
  };
  const result = applyFs(state, action, stamp);
  if (result.error) {
    return { cwd, lines: [`${found.path}: ${cmdFsError(result.error)}`, "Successfully processed 0 files; Failed processing 1 files"], actions: [] as Action[], clear: false, exit: false };
  }
  return { cwd, lines: [...processed(found.path), "Successfully processed 1 files; Failed processing 0 files"], actions: [] as Action[], clear: false, exit: false, state: result.state };
}

function takeownCommand(state: MachineState, cwd: string, stamp: string, flags: ReturnType<typeof cmdFlags>) {
  const target = flags.positional[0] ?? flags.named.get("f");
  if (!target) return { cwd, lines: ["ERROR: Invalid argument/option - "], actions: [] as Action[], clear: false, exit: false };
  const result = applyFs(state, { type: "fs.acl", path: target, cwd, setOwner: state.currentUser }, stamp);
  if (result.error) return { cwd, lines: [`ERROR: ${cmdFsError(result.error)}`], actions: [] as Action[], clear: false, exit: false };
  const found = lookup(result.state.fs, normalizePath(target, cwd));
  return {
    cwd,
    lines: [`SUCCESS: The file (or folder): "${found.path}" now owned by user "${state.hostname}\\${state.currentUser}".`],
    actions: [] as Action[],
    clear: false,
    exit: false,
    state: result.state,
  };
}

function fsutilCommand(state: MachineState, flags: ReturnType<typeof cmdFlags>) {
  if (flags.positional[0]?.toLowerCase() !== "volume" || flags.positional[1]?.toLowerCase() !== "diskfree") return ["The FSUTIL utility requires a local volume."];
  const letter = (flags.positional[2] ?? "c:").slice(0, 1);
  const volume = driveOf(state, letter);
  if (!volume) return ["Error:  The device is not ready."];
  const free = volume.total - volume.used;
  return [`Total # of free bytes        : ${formatNumber(free)}`, `Total # of bytes             : ${formatNumber(volume.total)}`, `Total # of avail free bytes  : ${formatNumber(free)}`];
}

function treeCommand(state: MachineState, cwd: string, flags: ReturnType<typeof cmdFlags>) {
  const target = normalizePath(flags.positional[0] ?? cwd, cwd);
  const found = lookup(state.fs, target);
  if (!found.node || found.node.type === "file") return ["The system cannot find the path specified."];
  const denied = listingError(state, found.node);
  if (denied) return [cmdFsError(denied)];
  const lines = ["Folder PATH listing", "Volume serial number is A4C1-7E20", found.path.toUpperCase()];
  drawTree(state, found.node, "", flags.has("f"), lines);
  return lines;
}

function drawTree(state: MachineState, directory: FsNode, prefix: string, files: boolean, lines: string[]) {
  const children = childrenOf(state.fs, directory).filter((node) => files || node.type !== "file");
  children.forEach((child, index) => {
    const last = index === children.length - 1;
    lines.push(`${prefix}${last ? "\\---" : "+---"}${child.name}`);
    if (child.type !== "file") drawTree(state, child, `${prefix}${last ? "    " : "|   "}`, files, lines);
  });
}

function dirLines(state: MachineState, directory: string, nodes: FsNode[]) {
  const volume = driveOf(state, directory.slice(0, 1));
  const folders = nodes.filter((node) => node.type !== "file").length + 2;
  const files = nodes.filter((node) => node.type === "file");
  const lines = [" Volume in drive C has no label.", " Volume Serial Number is A4C1-7E20", "", ` Directory of ${directory}`, ""];
  lines.push(`${formatCmdDate("2026-03-15T14:22:00.000Z")}    <DIR>          .`);
  lines.push(`${formatCmdDate("2026-03-15T14:22:00.000Z")}    <DIR>          ..`);
  for (const node of nodes) {
    const stamp = formatCmdDate(node.modified);
    if (node.type === "junction") lines.push(`${stamp}    <JUNCTION>     ${node.name} [${node.target ?? ""}]`);
    else if (node.type !== "file") lines.push(`${stamp}    <DIR>          ${node.name}`);
    else lines.push(`${stamp}        ${padLeft(formatNumber(node.size), 14)} ${node.name}`);
  }
  const free = volume ? volume.total - volume.used : 0;
  lines.push(`${padLeft(String(files.length), 16)} File(s) ${padLeft(formatNumber(files.reduce((total, file) => total + file.size, 0)), 16)} bytes`);
  lines.push(`${padLeft(String(folders), 16)} Dir(s)  ${formatNumber(free)} bytes free`);
  return lines;
}

function systemInfo(state: MachineState) {
  return [
    "",
    `Host Name:                 ${state.hostname}`,
    `OS Name:                   Microsoft ${state.osEdition}`,
    `OS Version:                ${OS_BUILD} N/A Build 26100`,
    "OS Manufacturer:           Microsoft Corporation",
    "System Manufacturer:       Microsoft Corporation",
    "System Model:              Virtual Machine",
    "System Type:               x64-based PC",
    `Domain:                    ${state.domain}`,
  ];
}

function helpLines() {
  return [
    "For more information on a specific command, type HELP command-name",
    "DIR        Displays a list of files and subdirectories.",
    "CD         Displays the name of or changes the current directory.",
    "MD         Creates a directory.",
    "RD         Removes a directory.",
    "DEL        Deletes one or more files.",
    "COPY       Copies one or more files.",
    "MOVE       Moves files.",
    "REN        Renames a file.",
    "TYPE       Displays the contents of a text file.",
    "ECHO       Displays messages.",
    "CLS        Clears the screen.",
    "HOSTNAME   Prints the computer name.",
    "WHOAMI     Prints the current user.",
    "IPCONFIG   Displays IP configuration.",
    "PING       Sends ICMP echo requests.",
    "NETSH      Shows IPv4 interface configuration.",
    "SC         Queries and configures services.",
    "MSIEXEC    Installs and removes Windows Installer (MSI) packages.",
    "WINGET     Installs and manages software with the Windows Package Manager.",
    "SCHTASKS   Creates, runs, queries and deletes scheduled tasks.",
    "WEVTUTIL   Reads and configures event logs.",
    "NET        Manages services, users, local groups and account policy.",
    "SYSTEMINFO Displays system information.",
    "ATTRIB     Displays or changes file attributes.",
    "COMPACT    Displays or alters the compression of files on NTFS partitions.",
    "MKLINK     Creates Symbolic Links and Hard Links.",
    "ICACLS     Displays or modifies discretionary access lists.",
    "TAKEOWN    Takes ownership of a file.",
    "FSUTIL     Displays volume disk space.",
    "TREE       Displays a directory tree.",
    "XCOPY      Copies files and directories.",
    "VER        Displays the Windows version.",
    "EXIT       Quits the command interpreter.",
  ];
}
