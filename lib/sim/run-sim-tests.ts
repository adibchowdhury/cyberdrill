import assert from "node:assert/strict";
import { execCmd } from "./cmd";
import { reduce } from "./engine";
import { applyFs, lookup } from "./fs";
import { computerNameError, decideIpv4, remoteDesktopActions, renameAction } from "./admin";
import { acceptAdministratorPassword, WELCOME_TEXT, createWindowsServer2025 } from "./machines/windows-server-2025";
import { findSimProject } from "./projects";
import { acceptSaved, createMemoryStore } from "./persistence";
import { buildDemoTimeline, replayDemoScript } from "./demo-script";
import { execPowerShell } from "./powershell";
import type { FsNode, MachineState } from "./types";

const now = new Date(2026, 2, 15, 9, 30, 0);
let passed = 0;
const pending: Promise<void>[] = [];

function test(name: string, run: () => void | Promise<void>) {
  const finish = (error?: unknown) => {
    if (error) {
      console.error(`FAIL ${name}`);
      console.error(error);
      process.exitCode = 1;
      return;
    }
    passed += 1;
    console.log(`ok ${name}`);
  };
  try {
    const result = run();
    if (result && typeof result.then === "function") pending.push(result.then(() => finish()).catch(finish));
    else finish();
  } catch (error) {
    finish(error);
  }
}

function ps(state: MachineState, cwd: string, line: string, history: string[] = []) {
  return execPowerShell(state, { cwd, history, now }, line);
}

function cmd(state: MachineState, cwd: string, line: string) {
  return execCmd(state, { cwd, history: [], now }, line);
}

function textOf(lines: string[]) {
  return lines.join("\n");
}

test("lists, creates, and reads files with Windows paths", () => {
  let state = createWindowsServer2025();
  const cwd = "C:\\Users\\Administrator";
  const welcome = ps(state, cwd, "Get-Content .\\Desktop\\Welcome.txt");
  assert.equal(welcome.lines.join("\n"), WELCOME_TEXT);

  const hidden = ps(state, "C:\\", "Get-ChildItem C:\\");
  assert.equal(textOf(hidden.lines).includes("ProgramData"), false);
  const forced = ps(state, "C:\\", "Get-ChildItem -Force C:\\");
  assert.equal(textOf(forced.lines).includes("ProgramData"), true);

  state = ps(state, cwd, "New-Item -ItemType Directory -Path C:/Lab").state;
  state = ps(state, cwd, "Set-Content -Path C:\\Lab\\note.txt -Value 'hello'").state;
  const moved = ps(state, cwd, "cd C:/Lab");
  assert.equal(moved.cwd, "C:\\Lab");
  state = ps(moved.state, moved.cwd, "ni extra.txt -ItemType File").state;
  state = ps(state, "C:\\Lab", "Add-Content extra.txt -Value more").state;
  const read = ps(state, "C:\\Lab", "gc .\\note.txt");
  assert.deepEqual(read.lines, ["hello"]);
  const extra = ps(state, "C:\\Lab", "type EXTRA.TXT");
  assert.deepEqual(extra.lines, ["more"]);
  assert.equal(ps(state, "C:\\Lab", "Test-Path ..\\Lab\\note.txt").lines[0], "True");

  state = ps(state, "C:\\Lab", "Copy-Item note.txt copy.txt").state;
  state = ps(state, "C:\\Lab", "Move-Item extra.txt moved.txt").state;
  state = ps(state, "C:\\Lab", "Rename-Item copy.txt renamed.txt").state;
  const listing = textOf(ps(state, "C:\\Lab", "ls").lines);
  assert.equal(listing.includes("note.txt"), true);
  assert.equal(listing.includes("moved.txt"), true);
  assert.equal(listing.includes("renamed.txt"), true);
  assert.equal(listing.includes("extra.txt"), false);

  const missing = ps(state, cwd, "Get-Content C:\\missing");
  assert.equal(textOf(missing.lines).includes("Cannot find path 'C:\\missing' because it does not exist."), true);
  const removed = ps(state, "C:\\Lab", "rm note.txt").state;
  assert.equal(lookup(removed.fs, "C:\\Lab\\note.txt").node, null);

  const command = cmd(removed, "C:\\Users\\Administrator", "type Desktop\\Welcome.txt");
  assert.equal(command.lines.join("\n"), WELCOME_TEXT);
  const made = cmd(removed, "C:\\", "mkdir CmdDir").state;
  assert.equal(lookup(made.fs, "C:\\CmdDir")?.node?.type, "directory");
  assert.equal(textOf(cmd(made, "C:\\", "frobnicate").lines), "'frobnicate' is not recognized as an internal or external command, operable program or batch file.");
});

test("rename waits for restart", () => {
  const state = createWindowsServer2025();
  const renamed = ps(state, "C:\\", "Rename-Computer -NewName HQ-FILE1 -Force");
  assert.equal(renamed.lines[0], "WARNING: The changes will take effect after you restart the computer WIN-3K7Q2LM8DPA.");
  assert.equal(renamed.state.hostname, "WIN-3K7Q2LM8DPA");
  assert.equal(renamed.state.pendingHostname, "HQ-FILE1");
  assert.deepEqual(ps(renamed.state, "C:\\", "hostname").lines, ["WIN-3K7Q2LM8DPA"]);
  assert.deepEqual(ps(renamed.state, "C:\\", "$env:COMPUTERNAME").lines, ["WIN-3K7Q2LM8DPA"]);
  const restarted = ps(renamed.state, "C:\\", "Restart-Computer -Force");
  assert.equal(restarted.restart, true);
  assert.equal(restarted.state.hostname, "HQ-FILE1");
  assert.equal(restarted.state.pendingHostname, null);
  assert.equal(restarted.state.env.COMPUTERNAME, "HQ-FILE1");
  assert.equal(restarted.state.desktop.windows.length, 0);
});

test("sets a static address and DNS order", () => {
  let state = createWindowsServer2025();
  const invalid = ps(state, "C:\\", "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 999.1.1.1 -PrefixLength 24");
  assert.equal(invalid.state.adapters[0].ipv4, "10.0.10.57");
  assert.equal(textOf(invalid.lines).includes("not a valid IPv4 address"), true);

  state = ps(state, "C:\\", "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.0.10.40 -PrefixLength 24 -DefaultGateway 10.0.10.1").state;
  assert.equal(state.adapters[0].dhcp, false);
  assert.equal(state.adapters[0].ipv4, "10.0.10.40");
  state = ps(state, "C:\\", "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.0.10.10,10.0.10.11").state;
  assert.deepEqual(state.adapters[0].dns, ["10.0.10.10", "10.0.10.11"]);
  const config = textOf(ps(state, "C:\\", "ipconfig /all").lines);
  assert.equal(config.includes("10.0.10.40"), true);
  assert.equal(config.includes("255.255.255.0"), true);
  assert.ok(config.indexOf("10.0.10.10") < config.indexOf("10.0.10.11"));
  const command = textOf(cmd(state, "C:\\", "ipconfig /all").lines);
  assert.equal(command.includes("10.0.10.40"), true);

  const ping = ps(state, "C:\\", "ping 10.0.10.1");
  assert.equal(textOf(ping.lines).includes("Reply from 10.0.10.1"), true);
  const timeout = ps(state, "C:\\", "Test-Connection 8.8.8.8");
  assert.equal(textOf(timeout.lines).includes("The request timed out."), true);
  const own = ps(state, "C:\\", "ping 10.0.10.40");
  assert.equal(textOf(own.lines).includes("Reply from 10.0.10.40"), true);

  state = ps(state, "C:\\", "Set-NetIPInterface -InterfaceAlias Ethernet -Dhcp Enabled").state;
  assert.equal(state.adapters[0].dhcp, true);
  assert.equal(state.adapters[0].ipv4, "10.0.10.57");
  assert.deepEqual(state.adapters[0].dns, ["10.0.10.10"]);
});

test("installs a windows feature", () => {
  const state = createWindowsServer2025();
  const before = textOf(ps(state, "C:\\", "Get-WindowsFeature FS-FileServer").lines);
  assert.equal(before.includes("[ ]"), true);
  assert.equal(before.includes("FS-FileServer"), true);
  const installed = ps(state, "C:\\", "Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools");
  assert.equal(textOf(installed.lines).includes("Installation progress: 100%"), true);
  assert.equal(textOf(installed.lines).includes("Success"), true);
  assert.equal(textOf(installed.lines).includes("FS-FileServer"), true);
  assert.equal(installed.state.features.find((feature) => feature.name === "FS-FileServer")?.installed, true);
  assert.equal(installed.state.features.find((feature) => feature.name === "File-Services")?.installed, true);
  const after = textOf(ps(installed.state, "C:\\", "Get-WindowsFeature FS-FileServer").lines);
  assert.equal(after.includes("[X]"), true);
  assert.equal(after.includes("Installed"), true);
});

test("updates registry and firewall groups", () => {
  const state = createWindowsServer2025();
  const path = "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server";
  const before = ps(state, "C:\\", `Get-ItemProperty -Path '${path}' -Name fDenyTSConnections`);
  assert.equal(textOf(before.lines).includes("fDenyTSConnections : 1"), true);
  const changed = ps(state, "C:\\", `Set-ItemProperty -Path '${path}' -Name fDenyTSConnections -Value 0`);
  assert.equal(changed.state.registry[path].fDenyTSConnections, 0);
  const missing = ps(state, "C:\\", "Get-ItemProperty -Path HKLM:\\Nope");
  assert.equal(textOf(missing.lines).includes("Cannot find path 'HKLM:\\Nope' because it does not exist."), true);

  const enabled = ps(state, "C:\\", 'Enable-NetFirewallRule -DisplayGroup "Remote Desktop"');
  assert.equal(enabled.state.firewall.find((group) => group.displayGroup === "Remote Desktop")?.enabled, true);
  const shown = ps(enabled.state, "C:\\", 'Get-NetFirewallRule -DisplayGroup "Remote Desktop"');
  assert.equal(textOf(shown.lines).includes("Enabled      : True"), true);
  const disabled = ps(enabled.state, "C:\\", 'Disable-NetFirewallRule -DisplayGroup "File and Printer Sharing"');
  assert.equal(disabled.state.firewall.find((group) => group.displayGroup === "File and Printer Sharing")?.enabled, false);
});

test("reports unknown commands and missing parameters", () => {
  const state = createWindowsServer2025();
  const unknown = ps(state, "C:\\", "frobnicate");
  assert.equal(
    unknown.lines[0],
    "frobnicate : The term 'frobnicate' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.",
  );
  const missing = ps(state, "C:\\", "Rename-Computer");
  assert.equal(textOf(missing.lines).includes("Missing an argument for parameter 'NewName'."), true);
  const date = ps(state, "C:\\", "Get-Date");
  assert.equal(date.lines[0].includes("2026"), true);
  assert.equal(date.lines[0].includes("March"), true);
});

test("reducer and saved versions stay explicit", async () => {
  const state = createWindowsServer2025();
  const created = reduce(state, { type: "fs.create", path: "from-reducer", cwd: "C:\\Users\\Administrator\\Desktop", item: "directory" });
  assert.equal(lookup(created.fs, "C:\\Users\\Administrator\\Desktop\\from-reducer")?.node?.type, "directory");
  const store = createMemoryStore();
  const info = await store.save("windows-server-2025", created);
  assert.ok(info.bytes > 1000);
  assert.ok(info.ms >= 0);
  assert.equal((await store.load("windows-server-2025"))?.hostname, "WIN-3K7Q2LM8DPA");
  assert.equal(acceptSaved({ ...created, version: 0 }), null);
  assert.equal(acceptSaved({ ...created, version: 1 }), null);
  await store.clear("windows-server-2025");
  assert.equal(await store.load("windows-server-2025"), null);
});

function nodeAt(state: MachineState, path: string) {
  return lookup(state.fs, path).node;
}

test("rejects invalid names, preserves case, and strips trailing dots", () => {
  const state = createWindowsServer2025();
  const cwd = "C:\\Users\\Administrator\\Desktop";
  for (const name of ["CON", "aux.txt", "COM1", "bad|name", "end<here"]) {
    const created = ps(state, cwd, `New-Item -ItemType File -Path ${name}`);
    assert.equal(textOf(created.lines).includes("filename, directory name, or volume label syntax is incorrect"), true, name);
  }
  const cased = ps(state, cwd, "New-Item -ItemType File -Path File.TXT -Value hello");
  assert.equal(nodeAt(cased.state, `${cwd}\\file.txt`)?.name, "File.TXT");
  assert.deepEqual(ps(cased.state, cwd, "Get-Content file.txt").lines, ["hello"]);
  const dotted = ps(state, cwd, "New-Item -ItemType File -Path note.txt. -Value hi");
  assert.equal(nodeAt(dotted.state, `${cwd}\\note.txt`)?.name, "note.txt");
  assert.equal(textOf(ps(state, cwd, "Get-ChildItem \\\\server\\share").lines).includes("network path was not found"), true);
  assert.equal(textOf(cmd(state, cwd, "dir \\\\server\\share").lines).includes("The network path was not found."), true);
});

test("enforces MAX_PATH for Explorer and PowerShell until long paths are enabled", () => {
  const state = createWindowsServer2025();
  const long = `C:\\Users\\Administrator\\Desktop\\${"a".repeat(230)}.txt`;
  assert.ok(long.length >= 260);
  const explorer = applyFs(state, { type: "fs.create", path: long, cwd: "C:\\", item: "file", content: "x", channel: "explorer" }, now.toISOString());
  assert.equal(explorer.error?.code, "too-long");
  const blocked = ps(state, "C:\\", `New-Item -ItemType File -Path '${long}'`);
  assert.equal(textOf(blocked.lines).includes("too long"), true);
  const enabled = ps(state, "C:\\", "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem' -Name LongPathsEnabled -Value 1");
  const created = ps(enabled.state, "C:\\", `New-Item -ItemType File -Path '${long}' -Value ok`);
  assert.equal(nodeAt(created.state, long)?.type, "file");
});

test("denies protected deletes, lets Deny win, and inherits a granted ACE", () => {
  const state = createWindowsServer2025();
  const removed = ps(state, "C:\\", "Remove-Item C:\\Windows\\System32\\cmd.exe -Force");
  assert.equal(textOf(removed.lines).includes("Access to the path 'C:\\Windows\\System32\\cmd.exe' is denied."), true);
  assert.equal(textOf(removed.lines).includes("UnauthorizedAccessException"), true);
  assert.ok(nodeAt(removed.state, "C:\\Windows\\System32\\cmd.exe"));
  assert.equal(textOf(cmd(state, "C:\\Windows\\System32", "del cmd.exe").lines).includes("Access is denied."), true);

  let lab = ps(state, "C:\\", "New-Item -ItemType Directory -Path C:\\Lab").state;
  lab = cmd(lab, "C:\\", "icacls C:\\Lab /inheritance:r").state;
  lab = cmd(lab, "C:\\", "icacls C:\\Lab /grant Administrator:(OI)(CI)M").state;
  lab = ps(lab, "C:\\Lab", "New-Item -ItemType File -Path child.txt -Value inherited").state;
  const listed = textOf(cmd(lab, "C:\\", "icacls C:\\Lab\\child.txt").lines);
  assert.equal(listed.includes("Administrator:"), true);
  assert.equal(listed.includes("(I)"), true);
  assert.equal(listed.includes("(M)"), true);
  const child = nodeAt(lab, "C:\\Lab\\child.txt");
  assert.equal(child?.acl.some((ace) => ace.inherited && ace.principal === "Administrator" && ace.rights.includes("Modify")), true);

  lab = cmd(lab, "C:\\Lab", "icacls child.txt /deny Administrator:W").state;
  const denied = ps(lab, "C:\\Lab", "Set-Content child.txt -Value nope");
  assert.equal(textOf(denied.lines).includes("Access to the path 'C:\\Lab\\child.txt' is denied."), true);
  assert.equal(nodeAt(denied.state, "C:\\Lab\\child.txt")?.content, "inherited");
});

test("takeown and icacls grant allow a protected delete", () => {
  let state = createWindowsServer2025();
  state = cmd(state, "C:\\Windows\\System32", "takeown /f cmd.exe").state;
  assert.equal(nodeAt(state, "C:\\Windows\\System32\\cmd.exe")?.owner, "Administrator");
  state = cmd(state, "C:\\Windows\\System32", "icacls cmd.exe /grant Administrator:F").state;
  const removed = ps(state, "C:\\Windows\\System32", "Remove-Item cmd.exe -Force");
  assert.equal(removed.lines.length, 0);
  assert.equal(nodeAt(removed.state, "C:\\Windows\\System32\\cmd.exe"), null);
});

test("blocks read-only and locked files, wildcards, and a full disk", () => {
  let state = createWindowsServer2025();
  state = ps(state, "C:\\Users\\Administrator\\Desktop", "New-Item -ItemType File -Path locked-note.txt -Value keep").state;
  state = ps(state, "C:\\Users\\Administrator\\Desktop", "Set-ItemProperty locked-note.txt -Name Attributes -Value ReadOnly").state;
  const blocked = ps(state, "C:\\Users\\Administrator\\Desktop", "Remove-Item locked-note.txt");
  assert.equal(textOf(blocked.lines).toLowerCase().includes("read-only"), true);
  assert.ok(nodeAt(blocked.state, "C:\\Users\\Administrator\\Desktop\\locked-note.txt"));
  const forced = ps(blocked.state, "C:\\Users\\Administrator\\Desktop", "Remove-Item locked-note.txt -Force");
  assert.equal(nodeAt(forced.state, "C:\\Users\\Administrator\\Desktop\\locked-note.txt"), null);

  const page = ps(state, "C:\\", "Remove-Item C:\\pagefile.sys -Force");
  assert.equal(textOf(page.lines).includes("being used by another process"), true);
  assert.equal(textOf(cmd(state, "C:\\", "del C:\\pagefile.sys").lines).includes("being used by another process"), true);

  let folder = ps(state, "C:\\Users\\Administrator\\Desktop", "New-Item -ItemType Directory -Path pile").state;
  folder = ps(folder, "C:\\Users\\Administrator\\Desktop\\pile", "New-Item a.txt -ItemType File").state;
  folder = ps(folder, "C:\\Users\\Administrator\\Desktop\\pile", "New-Item b.txt -ItemType File").state;
  const cleared = ps(folder, "C:\\Users\\Administrator\\Desktop\\pile", "Remove-Item *.txt");
  assert.equal(nodeAt(cleared.state, "C:\\Users\\Administrator\\Desktop\\pile\\a.txt"), null);
  assert.equal(nodeAt(cleared.state, "C:\\Users\\Administrator\\Desktop\\pile\\b.txt"), null);

  const crowded = createWindowsServer2025();
  crowded.fs.volumes[0].used = crowded.fs.volumes[0].total - 4;
  const full = ps(crowded, "C:\\Users\\Administrator\\Desktop", "Set-Content big.txt -Value 'hello world'");
  assert.equal(textOf(full.lines).includes("There is not enough space on the disk."), true);
  assert.equal(nodeAt(full.state, "C:\\Users\\Administrator\\Desktop\\big.txt"), null);
});

test("copies keep modified time, moves keep both, and the junction is denied", () => {
  const state = createWindowsServer2025();
  const source = nodeAt(state, "C:\\Users\\Administrator\\Desktop\\Welcome.txt") as FsNode;
  const copied = ps(state, "C:\\Users\\Administrator\\Desktop", "Copy-Item Welcome.txt Welcome-Copy.txt");
  const copy = nodeAt(copied.state, "C:\\Users\\Administrator\\Desktop\\Welcome-Copy.txt") as FsNode;
  assert.equal(copy.modified, source.modified);
  assert.equal(copy.created, now.toISOString());
  assert.notEqual(copy.created, source.created);
  const moved = ps(copied.state, "C:\\Users\\Administrator\\Desktop", "Move-Item Welcome-Copy.txt C:\\Users\\Administrator\\Documents\\Welcome-Copy.txt");
  const movedNode = nodeAt(moved.state, "C:\\Users\\Administrator\\Documents\\Welcome-Copy.txt") as FsNode;
  assert.equal(movedNode.created, copy.created);
  assert.equal(movedNode.modified, copy.modified);
  const junction = ps(state, "C:\\", 'Get-ChildItem "C:\\Documents and Settings"');
  assert.equal(textOf(junction.lines).includes("Access to the path 'C:\\Documents and Settings' is denied."), true);
  assert.equal(textOf(cmd(state, "C:\\", 'dir "C:\\Documents and Settings"').lines).includes("Access is denied."), true);
});

test("recycles from Explorer and restores the original file", () => {
  const state = createWindowsServer2025();
  const stamp = now.toISOString();
  const recycled = applyFs(state, { type: "fs.recycle", path: "C:\\Users\\Administrator\\Desktop\\Welcome.txt", cwd: "C:\\" }, stamp);
  assert.equal(recycled.error, null);
  assert.equal(lookup(recycled.state.fs, "C:\\Users\\Administrator\\Desktop\\Welcome.txt").node, null);
  assert.equal(recycled.state.fs.recycle.length, 1);
  assert.equal(recycled.state.fs.recycle[0].originalPath, "C:\\Users\\Administrator\\Desktop\\Welcome.txt");
  const restored = applyFs(recycled.state, { type: "fs.restore", id: recycled.state.fs.recycle[0].nodeId }, stamp);
  const welcome = nodeAt(restored.state, "C:\\Users\\Administrator\\Desktop\\Welcome.txt");
  assert.equal(welcome?.content, WELCOME_TEXT);
  assert.equal(restored.state.fs.recycle.length, 0);
});

test("project tasks follow the server setup and the administrator password", () => {
  const project = findSimProject("windows-administration", "windows-server-infrastructure", "windows-server-deployment", "build-a-windows-server");
  assert.ok(project);
  assert.equal(project.ticket.access.password, project.machine.administratorPassword);
  const task = (id: string) => project.tasks.find((item) => item.id === id);
  let state = project.machine.create();
  assert.equal(project.tasks.every((item) => item.check(state)), false);

  const pendingName = ps(state, "C:\\", "Rename-Computer -NewName HQ-FS01 -Force");
  assert.equal(pendingName.state.pendingHostname, "HQ-FS01");
  assert.equal(task("rename")?.check(pendingName.state), false);
  state = ps(pendingName.state, "C:\\", "Restart-Computer -Force").state;
  assert.equal(task("rename")?.check(state), true);

  state = ps(state, "C:\\", "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.0.10.20 -PrefixLength 16 -DefaultGateway 10.0.10.1").state;
  assert.equal(task("address")?.check(state), false);
  state = ps(state, "C:\\", "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.0.10.20 -PrefixLength 24 -DefaultGateway 10.0.10.1").state;
  assert.equal(task("address")?.check(state), true);

  state = ps(state, "C:\\", "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.0.10.11,10.0.10.10").state;
  assert.equal(task("dns")?.check(state), false);
  state = ps(state, "C:\\", "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.0.10.10,10.0.10.11").state;
  assert.equal(task("dns")?.check(state), true);

  state = ps(state, "C:\\", "Install-WindowsFeature -Name FS-FileServer").state;
  assert.equal(task("role")?.check(state), true);

  state = ps(state, "C:\\", "Set-ItemProperty -Path 'HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server' -Name fDenyTSConnections -Value 0").state;
  assert.equal(task("rdp")?.check(state), false);
  state = ps(state, "C:\\", 'Enable-NetFirewallRule -DisplayGroup "Remote Desktop"').state;
  assert.equal(task("rdp")?.check(state), true);
  assert.equal(project.tasks.every((item) => item.check(state)), true);

  const recorded = reduce(state, { type: "workspace.ticket", patch: { completedAt: "2026-12-05T18:00:00.000Z" } });
  const broken = ps(recorded, "C:\\", "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.0.10.11,10.0.10.10").state;
  assert.equal(task("dns")?.check(broken), false);
  assert.equal(broken.workspace.ticket.completedAt, "2026-12-05T18:00:00.000Z");

  assert.equal(acceptAdministratorPassword("cyberdrill!2026"), false);
  assert.equal(acceptAdministratorPassword("wrong"), false);
  assert.equal(acceptAdministratorPassword(""), false);
  assert.equal(acceptAdministratorPassword(project.machine.administratorPassword), true);
});

test("gui actions complete the project, restore DHCP, and reject bad names", () => {
  const project = findSimProject("windows-administration", "windows-server-infrastructure", "windows-server-deployment", "build-a-windows-server");
  assert.ok(project);
  const task = (id: string) => project.tasks.find((item) => item.id === id);
  let state = project.machine.create();
  state = reduce(state, renameAction("HQ-FS01"));
  assert.equal(task("rename")?.check(state), false);
  state = reduce(state, { type: "computer.restart" });
  assert.equal(task("rename")?.check(state), true);

  const configured = decideIpv4("Ethernet", {
    automaticAddress: false,
    address: "10.0.10.20",
    mask: "255.255.255.0",
    gateway: "10.0.10.1",
    automaticDns: false,
    preferred: "10.0.10.10",
    alternate: "10.0.10.11",
  });
  assert.equal(configured.ok, true);
  if (configured.ok) for (const action of configured.actions) state = reduce(state, action);
  assert.equal(task("address")?.check(state), true);
  assert.equal(task("dns")?.check(state), true);

  state = reduce(state, { type: "feature.install", name: "FS-FileServer" });
  assert.equal(task("role")?.check(state), true);

  const remote = remoteDesktopActions(true, true);
  assert.equal(remote.some((action) => action.type === "fw.set" && action.enabled), true);
  for (const action of remote) state = reduce(state, action);
  assert.equal(state.firewall.find((group) => group.displayGroup === "Remote Desktop")?.enabled, true);
  assert.equal(task("rdp")?.check(state), true);
  assert.equal(project.tasks.every((item) => item.check(state)), true);

  const leased = project.machine.create();
  const manual = decideIpv4("Ethernet", {
    automaticAddress: false,
    address: "10.0.10.20",
    mask: "255.255.255.0",
    gateway: "10.0.10.1",
    automaticDns: false,
    preferred: "10.0.10.10",
    alternate: "10.0.10.11",
  });
  let restored = leased;
  if (manual.ok) for (const action of manual.actions) restored = reduce(restored, action);
  assert.equal(restored.adapters[0].dhcp, false);
  const automatic = decideIpv4("Ethernet", {
    automaticAddress: true,
    address: "",
    mask: "",
    gateway: "",
    automaticDns: true,
    preferred: "",
    alternate: "",
  });
  assert.equal(automatic.ok, true);
  if (automatic.ok) for (const action of automatic.actions) restored = reduce(restored, action);
  assert.equal(restored.adapters[0].dhcp, true);
  assert.equal(restored.adapters[0].ipv4, leased.adapters[0].lease.ipv4);
  assert.deepEqual(restored.adapters[0].dns, leased.adapters[0].lease.dns);

  assert.equal(computerNameError(""), "You must type a computer name.");
  assert.equal(computerNameError("12345"), "The computer name cannot contain only numbers.");
  assert.equal(computerNameError("HQ FS"), "Computer names cannot contain spaces or the following characters: ` ~ ! @ # $ % ^ & * ( ) = + _ [ ] { } \\ | ; : . ' \" , < > / ?");
  assert.match(computerNameError("THISNAMEISWAYTOOLONG") ?? "", /15 characters/);
  assert.equal(computerNameError("HQ-FS01"), null);
  const badAddress = decideIpv4("Ethernet", {
    automaticAddress: false,
    address: "10.0.10.256",
    mask: "255.255.255.0",
    gateway: "10.0.10.1",
    automaticDns: true,
    preferred: "",
    alternate: "",
  });
  assert.equal(badAddress.ok, false);
  if (!badAddress.ok) assert.match(badAddress.error, /256 is not a valid entry/);
});

test("homepage demo script finishes the server project without closing PowerShell", () => {
  const project = findSimProject("windows-administration", "windows-server-infrastructure", "windows-server-deployment", "build-a-windows-server");
  assert.ok(project);
  const { state, lines } = replayDemoScript();
  assert.equal(project.tasks.every((task) => task.check(state)), true);
  assert.equal(state.hostname, "HQ-FS01");
  assert.equal(state.desktop.windows.length, 1);
  assert.equal(state.desktop.windows[0]?.payload.app, "powershell");
  assert.ok(lines.some((line) => line.startsWith("WARNING:")));
  assert.ok(lines.some((line) => line.includes("Installation progress: 100%")));
  const timeline = buildDemoTimeline();
  const toast = timeline.find((event) => event.kind === "toast");
  const loop = timeline.find((event) => event.kind === "loop");
  assert.ok(toast && toast.at >= 23000 && toast.at <= 27000);
  assert.ok(loop && toast && loop.at === toast.at + 3000);
});

void Promise.all(pending).then(() => {
  if (process.exitCode) process.exit(process.exitCode);
  console.log(`${passed} tests passed`);
});
