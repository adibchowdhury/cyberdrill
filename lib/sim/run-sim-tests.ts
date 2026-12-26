import assert from "node:assert/strict";
import { execCmd } from "./cmd";
import { reduce } from "./engine";
import { applyFs, lookup } from "./fs";
import { allows } from "./security";
import { resolveConsoleCommand, computerNameError, decideIpv4, remoteDesktopActions, renameAction } from "./admin";
import { acceptAdministratorPassword, WELCOME_TEXT, createWindowsServer2025 } from "./machines/windows-server-2025";
import { findSimProject, projects as simProjects } from "./projects";
import { getCurriculum } from "../path/data";
import { createVmwareAdminServer } from "./machines/vmware-admin-server";
import { createFileServer } from "./machines/file-server";
import { createDomainController } from "./machines/domain-controller";
import { createBranchOfficeServer } from "./machines/branch-office-server";
import { createDomainUpgradeServer } from "./machines/domain-upgrade-server";
import { createStaffDomainController } from "./machines/staff-domain-controller";
import { createDhcpServer } from "./machines/dhcp-server";
import { createDepartmentFileServer } from "./machines/department-file-server";
import { createDnsFaultServer } from "./machines/dns-fault-server";
import { createWorkstationPolicyServer } from "./machines/workstation-policy-server";
import { createPrintFileServer } from "./machines/print-file-server";
import { createPrintServer } from "./machines/print-server";
import { createCertificateServer } from "./machines/certificate-server";
import { createHvHost } from "./machines/hv-host";
import { createClusterNode } from "./machines/cluster-node";
import { createIscsiFileServer } from "./machines/iscsi-file-server";
import { createBackupServer } from "./machines/backup-server";
import { createSqlServer } from "./machines/sql-server";
import { createHqFs01Baseline } from "./machines/hq-fs01-baseline";
import { setTamperProtection } from "./defender";
import { createRdsServer } from "./machines/rds-server";
import { createDeploymentServer } from "./machines/deployment-server";
import { createTimeDriftDc } from "./machines/time-drift-dc";
import { effectiveAccess } from "./sharing";
import { createInventoryServer } from "./machines/inventory-server";
import { createFrontDeskPc } from "./machines/front-desk-pc";
import { createAccountingPc } from "./machines/accounting-pc";
import { createSlowServer } from "./machines/slow-server";
import { createDepartmentDrive } from "./machines/department-drive";
import { createStorageServer } from "./machines/storage-server";
import { accountsOf, isMember } from "./accounts";
import { createItLaptop } from "./machines/it-laptop";
import { reportOk } from "./projects/prepare-a-pc-for-windows-11";
import { kernelModeOk } from "./projects/choose-the-right-windows-edition";
import { applyFirmware, bootName, createFleet, verdictFor } from "./fleet";
import { acceptSaved, createMemoryStore } from "./persistence";
import { buildDemoTimeline, replayDemoScript } from "./demo-script";
import { execPowerShell } from "./powershell";
import { findService } from "./services";
import type { FsNode, MachineState } from "./types";
import { fitWindow, ticketHidden } from "./window-layout";
import { createBlankPc } from "./machines/blank-pc";
import { BOOT_ENTRIES, bootFrom, chooseInstallType, chooseLanguage, deletePartition, finishOobe, installTo, newPartition, restartToBoot, CENTRAL } from "./setup";
import type { SetupResult } from "./setup";
import { createNewWorkstation } from "./machines/new-workstation";
import { consoleContent, MACHINE_ENV_KEY, USER_ENV_KEY, MEMORY_KEY, CRASH_KEY, VISUAL_KEY, machinePath } from "./workstation";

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
  for (const name of ["CON", "aux.txt", "COM1", "'bad|name'", "end<here"]) {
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
  lab = cmd(lab, "C:\\", "icacls C:\\Lab /remove Administrator").state;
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

const ACCOUNT_PROJECT = ["windows-administration", "core-systems-administration", "local-users-and-groups", "set-up-accounts-on-a-shared-workstation"] as const;

function accountTasks(state: MachineState) {
  const project = findSimProject(...ACCOUNT_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function run(state: MachineState, shell: "ps" | "cmd", line: string) {
  const result = shell === "ps" ? ps(state, "C:\\", line) : cmd(state, "C:\\", line);
  return { state: result.state, text: textOf(result.lines) };
}

test("account project starts with nothing done", () => {
  const state = createFrontDeskPc();
  assert.deepEqual(accountTasks(state), { builtin: false, "admin-group": false, users: false, policy: false, laps: false });
  assert.equal(state.hostname, "FRONTDESK-PC");
});

test("Get-LocalUser and Get-LocalGroup list accounts", () => {
  const state = createFrontDeskPc();
  const users = run(state, "ps", "Get-LocalUser").text;
  assert.match(users, /Name\s+Enabled Description/);
  assert.match(users, /Administrator\s+True\s+Built-in account/);
  assert.match(users, /Guest\s+False/);
  assert.match(users, /gkim\s+True/);
  assert.match(run(state, "ps", "get-localuser -name nobody").text, /User nobody was not found\./);
  assert.match(run(state, "ps", "Get-LocalGroup").text, /Remote Desktop Users/);
  assert.match(run(state, "ps", "Get-LocalGroupMember -Group Administrators").text, /User\s+FRONTDESK-PC\\Administrator\s+Local/);
});

test("learner completes the account project in PowerShell", () => {
  let state = createFrontDeskPc();
  for (const name of ["jlopez", "mwhite", "tnguyen"]) {
    const made = run(state, "ps", `New-LocalUser -Name ${name} -Password (ConvertTo-SecureString "Welcome!2026x" -AsPlainText -Force) -FullName "${name}"`);
    assert.match(made.text, new RegExp(`${name}\\s+True`));
    state = made.state;
    state = run(state, "ps", `Add-LocalGroupMember -Group Users -Member ${name}`).state;
  }
  state = run(state, "ps", "Add-LocalGroupMember -Group Administrators -Member gkim").state;
  state = run(state, "ps", "Rename-LocalUser -Name Administrator -NewName srv-localadmin").state;
  state = run(state, "ps", "Disable-LocalUser -Name srv-localadmin").state;
  state = run(state, "cmd", "net accounts /minpwlen:12").state;
  assert.equal(accountTasks(state).policy, true);
  state = run(state, "ps", "Set-ItemProperty -Path HKLM:\\SOFTWARE\\Microsoft\\Policies\\LAPS -Name BackupDirectory -Value 2").state;
  assert.deepEqual(accountTasks(state), { builtin: true, "admin-group": true, users: true, policy: true, laps: true });
  const admins = run(state, "ps", "Get-LocalGroupMember Administrators").text;
  assert.match(admins, /srv-localadmin/);
  assert.match(admins, /gkim/);
  assert.equal(isMember(accountsOf(state), "Users", "jlopez"), true);
});

test("learner completes the account project with net commands", () => {
  let state = createFrontDeskPc();
  state = run(state, "cmd", "net accounts /minpwlen:12").state;
  for (const name of ["jlopez", "mwhite", "tnguyen"]) {
    const made = run(state, "cmd", `net user ${name} Welcome!2026x /add`);
    assert.equal(made.text, "The command completed successfully.");
    state = made.state;
  }
  assert.equal(isMember(accountsOf(state), "Users", "mwhite"), true);
  state = run(state, "cmd", "net localgroup Administrators gkim /add").state;
  state = run(state, "ps", "Rename-LocalUser Administrator localadmin").state;
  state = run(state, "cmd", "net user localadmin /active:no").state;
  state = run(state, "ps", "Set-ItemProperty HKLM:\\SOFTWARE\\Microsoft\\Policies\\LAPS BackupDirectory 1").state;
  assert.equal(Object.values(accountTasks(state)).every(Boolean), true);
  assert.match(run(state, "cmd", "net user").text, /User accounts for \\\\FRONTDESK-PC/);
  assert.match(run(state, "cmd", "net localgroup Administrators").text, /gkim/);
  assert.match(run(state, "cmd", "net user gkim").text, /Account active\s+Yes/);
});

test("account commands are case-insensitive and report common errors", () => {
  let state = createFrontDeskPc();
  state = run(state, "cmd", "net user JLOPEZ pw123456 /add").state;
  assert.match(run(state, "cmd", "net user jlopez pw /add").text, /The account already exists\./);
  assert.match(run(state, "cmd", "net user ghost").text, /The user name could not be found\./);
  assert.match(run(state, "cmd", "net localgroup Nothing").text, /The specified local group does not exist\./);
  assert.match(run(state, "cmd", "net localgroup Administrators gkim /add").text, /command completed/);
  state = run(state, "cmd", "net localgroup administrators GKIM /add").state;
  assert.match(run(state, "cmd", "net localgroup Administrators gkim /add").text, /System error 1378/);
  const removed = run(state, "cmd", "net localgroup Administrators gkim /delete");
  assert.match(removed.text, /command completed/);
  assert.match(run(removed.state, "cmd", "net localgroup Administrators gkim /delete").text, /System error 1377/);
  assert.match(run(state, "ps", "New-LocalUser -Name jlopez -NoPassword").text, /User JLOPEZ already exists\./);
  assert.match(run(state, "ps", "Add-LocalGroupMember -Group Administrators -Member ghost").text, /Principal ghost was not found\./);
  assert.match(run(state, "ps", "Add-LocalGroupMember -Group Admins -Member gkim").text, /Group Admins was not found\./);
  assert.match(run(state, "ps", "Remove-LocalUser -Name Administrator").text, /built-in account/);
});

test("password policy applies to new accounts", () => {
  let state = run(createFrontDeskPc(), "cmd", "net accounts /minpwlen:12").state;
  const shortPassword = run(state, "cmd", "net user tnguyen short1 /add");
  assert.match(shortPassword.text, /does not meet the password policy requirements/);
  assert.equal(accountsOf(shortPassword.state).users.some((user) => user.name === "tnguyen"), false);
  const psShort = run(state, "ps", 'New-LocalUser -Name tnguyen -Password (ConvertTo-SecureString "short1" -AsPlainText -Force)');
  assert.match(psShort.text, /does not meet the password policy requirements/);
  assert.match(run(state, "cmd", "net accounts").text, /Minimum password length:\s+12/);
  state = run(state, "ps", "New-LocalUser -Name kiosk -NoPassword").state;
  assert.equal(accountsOf(state).users.some((user) => user.name === "kiosk"), true);
});

test("common mistakes leave the account tasks unfinished", () => {
  let state = createFrontDeskPc();
  state = run(state, "ps", "Disable-LocalUser -Name Administrator").state;
  assert.equal(accountTasks(state).builtin, false);
  state = run(state, "ps", "Rename-LocalUser -Name Administrator -NewName boss").state;
  assert.equal(accountTasks(state).builtin, true);
  state = run(state, "cmd", "net user jlopez Welcome!2026x /add").state;
  state = run(state, "cmd", "net localgroup Administrators jlopez /add").state;
  assert.equal(accountTasks(state).users, false);
  state = run(state, "cmd", "net localgroup Administrators gkim /add").state;
  assert.equal(accountTasks(state)["admin-group"], false);
  state = run(state, "cmd", "net localgroup Administrators jlopez /delete").state;
  assert.equal(accountTasks(state)["admin-group"], true);
  state = run(state, "cmd", "net accounts /minpwlen:8").state;
  assert.equal(accountTasks(state).policy, false);
  assert.equal(accountTasks(state).laps, false);
  state = run(state, "ps", "Disable-LocalUser -Name nobody").state;
  assert.equal(accountTasks(state).laps, false);
});

test("deleting an account removes its group memberships", () => {
  let state = createFrontDeskPc();
  state = run(state, "ps", "Remove-LocalUser -Name gkim").state;
  assert.equal(isMember(accountsOf(state), "Users", "gkim"), false);
  state = run(state, "ps", "New-LocalGroup -Name Reception -Description Front desk").state;
  state = run(state, "ps", "New-LocalUser -Name amy -NoPassword").state;
  state = run(state, "ps", "Add-LocalGroupMember -Group Reception -Member amy").state;
  assert.match(run(state, "ps", "Get-LocalGroupMember Reception").text, /amy/);
  state = run(state, "ps", "Remove-LocalGroupMember -Group Reception -Member amy").state;
  assert.equal(run(state, "ps", "Get-LocalGroupMember Reception").text, "");
  state = run(state, "ps", "Remove-LocalGroup -Name Reception").state;
  assert.equal(accountsOf(state).groups.some((group) => group.name === "Reception"), false);
  assert.match(run(state, "ps", "Remove-LocalGroup -Name Users").text, /built-in group/);
});

test("the original server machine still has default accounts and its project is unchanged", () => {
  const state = createWindowsServer2025();
  assert.equal(state.accounts, undefined);
  assert.match(run(state, "cmd", "net user").text, /Administrator/);
  assert.equal(accountsOf(state).users.some((user) => user.name === "gkim"), false);
});

const FOLDER_PROJECT = ["windows-administration", "core-systems-administration", "access-control", "fix-the-department-folder-permissions"] as const;

function folderTasks(state: MachineState) {
  const project = findSimProject(...FOLDER_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function runAll(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "cmd", line).state, state);
}

function aclOf(state: MachineState, path: string) {
  return textOf(cmd(state, "C:\\", `icacls ${path}`).lines);
}

const FIX_FINANCE = [
  "icacls D:\\Finance /grant:r Finance-RW:(OI)(CI)M",
  "icacls D:\\Finance /grant Finance-RO:(OI)(CI)(RX)",
  "icacls D:\\Finance /remove priya",
  "icacls D:\\Finance /remove dan",
  "icacls D:\\Finance /remove omar",
];
const FIX_BUDGETS = ["icacls D:\\Finance\\Budgets /remove omar", "icacls D:\\Finance\\Budgets /inheritance:e"];
const FIX_PAYROLL = ["icacls D:\\Payroll /inheritance:r", "icacls D:\\Payroll /grant Payroll-RW:(OI)(CI)M", "icacls D:\\Payroll /remove omar", "icacls D:\\Payroll /remove priya"];

test("every Windows project in the simulator is found at its curriculum address", () => {
  const curriculum = getCurriculum("windows-administration");
  assert.ok(curriculum);
  const addresses = curriculum.phases.flatMap((phase) => phase.modules.map((item) => `${phase.slug}/${item.slug}/${item.project.slug}`));
  for (const project of simProjects) assert.ok(addresses.includes(`${project.phase}/${project.module}/${project.slug}`), project.slug);
});

test("windows saved on a wider desktop are brought back into reach", () => {
  const bounds = { width: 1054, height: 826 };
  assert.equal(fitWindow({ x: 24, y: 24, width: 980, height: 640 }, bounds), null);
  // Past the right and bottom edges: moved, not shrunk.
  assert.deepEqual(fitWindow({ x: 1360, y: 790, width: 760, height: 460 }, bounds), { x: 294, y: 318, width: 760, height: 460 });
  // Wider than the desktop: shrunk to it.
  assert.deepEqual(fitWindow({ x: 300, y: 0, width: 1440, height: 804 }, bounds), { x: 0, y: 0, width: 1054, height: 778 });
  assert.deepEqual(fitWindow({ x: -90, y: -20, width: 500, height: 300 }, bounds), { x: 0, y: 0, width: 500, height: 300 });
  // Fitting is stable: a fitted window needs no second move.
  assert.equal(fitWindow(fitWindow({ x: 1360, y: 790, width: 1760, height: 1460 }, bounds)!, bounds), null);
});

test("old floating ticket placement never hides the ticket column", () => {
  const old = { x: 1100, y: 500, collapsed: true, hidden: true, completedAt: null };
  assert.equal(ticketHidden(old), false);
  assert.equal(ticketHidden({ ...old, docked: true }), true);
  assert.equal(ticketHidden({ ...old, docked: true, hidden: false }), false);
  // An old save with these flags still loads, with the learner's work intact.
  const state = createWindowsServer2025();
  state.workspace.ticket = old;
  const loaded = acceptSaved(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.equal(ticketHidden(loaded!.workspace.ticket), false);
  const toggled = reduce(loaded!, { type: "workspace.ticket", patch: { hidden: true, docked: true } });
  assert.equal(ticketHidden(toggled.workspace.ticket), true);
});

test("folder project starts broken for the staff in the ticket", () => {
  const state = createFileServer();
  assert.equal(state.hostname, "FS01");
  assert.deepEqual(folderTasks(state), { "finance-groups": false, individuals: false, "finance-access": false, payroll: false });
  const payroll = nodeAt(state, "D:\\Payroll");
  assert.ok(payroll);
  assert.equal(allows(state.fs, payroll, "intern", "Read"), true);
  const budgets = nodeAt(state, "D:\\Finance\\Budgets");
  assert.ok(budgets);
  assert.equal(allows(state.fs, budgets, "priya", "Write"), false);
  assert.match(textOf(ps(state, "C:\\", "Get-ChildItem D:\\").lines), /Payroll/);
});

test("learner completes the folder project with icacls", () => {
  const state = runAll(createFileServer(), [...FIX_FINANCE, ...FIX_BUDGETS, ...FIX_PAYROLL]);
  assert.deepEqual(folderTasks(state), { "finance-groups": true, individuals: true, "finance-access": true, payroll: true });
  const intern = nodeAt(state, "D:\\Payroll\\December-payroll.xlsx");
  assert.ok(intern);
  assert.equal(allows(state.fs, intern, "lee", "Write"), true);
  assert.equal(allows(state.fs, intern, "intern", "Read"), false);
  assert.equal(allows(state.fs, intern, "priya", "Read"), false);
  const budget = nodeAt(state, "D:\\Finance\\Budgets\\FY2026-budget.xlsx");
  assert.ok(budget);
  assert.equal(allows(state.fs, budget, "dan", "Write"), true);
  assert.equal(allows(state.fs, budget, "sam", "Write"), false);
  assert.equal(allows(state.fs, budget, "sam", "Read"), true);
});

test("learner completes the folder project with reset and PowerShell-made groups", () => {
  let state = createFileServer();
  state = runAll(state, ["icacls D:\\Finance /reset /T", "icacls D:\\Finance /grant FS01\\Finance-RW:(OI)(CI)M", "icacls D:\\Finance /grant Finance-RO:(OI)(CI)R"]);
  assert.equal(folderTasks(state)["finance-groups"], true);
  assert.equal(folderTasks(state)["finance-access"], true);
  state = run(state, "ps", "Add-LocalGroupMember -Group Finance-RO -Member lee").state;
  const invoice = nodeAt(state, "D:\\Finance\\Invoice-log.xlsx");
  assert.ok(invoice);
  assert.equal(allows(state.fs, invoice, "lee", "Read"), true);
  assert.equal(allows(state.fs, invoice, "lee", "Write"), false);
  state = run(state, "ps", "New-LocalGroup -Name Auditors").state;
  state = run(state, "ps", "Add-LocalGroupMember -Group Auditors -Member intern").state;
  state = runAll(state, ["icacls D:\\Finance /grant Auditors:(OI)(CI)R"]);
  assert.equal(allows(state.fs, nodeAt(state, "D:\\Finance\\Invoice-log.xlsx")!, "intern", "Read"), true);
});

test("common mistakes leave the folder tasks unfinished", () => {
  const groupsOnly = runAll(createFileServer(), ["icacls D:\\Finance /grant Finance-RW:M", "icacls D:\\Finance /grant Finance-RO:R"]);
  assert.equal(folderTasks(groupsOnly)["finance-groups"], false, "no (OI)(CI) means children do not get the group");
  const noBudgets = runAll(createFileServer(), FIX_FINANCE);
  assert.equal(folderTasks(noBudgets)["finance-groups"], true);
  assert.equal(folderTasks(noBudgets).individuals, false, "Budgets still has omar");
  assert.equal(folderTasks(noBudgets)["finance-access"], false, "Budgets still blocks inheritance");
  const keepInheritance = runAll(createFileServer(), ["icacls D:\\Payroll /grant Payroll-RW:(OI)(CI)M", "icacls D:\\Payroll /remove omar", "icacls D:\\Payroll /remove priya"]);
  assert.equal(folderTasks(keepInheritance).payroll, false, "Users group still reads Payroll through inheritance");
  const denyIntern = runAll(createFileServer(), ["icacls D:\\Payroll /deny intern:(OI)(CI)R"]);
  assert.equal(folderTasks(denyIntern).payroll, false);
  assert.equal(folderTasks(denyIntern).individuals, false, "a deny entry for a person is still an individual entry");
  const readOnlyWrite = runAll(createFileServer(), ["icacls D:\\Finance /grant Finance-RO:(OI)(CI)M"]);
  assert.equal(folderTasks(readOnlyWrite)["finance-groups"], false);
  const removedAll = runAll(createFileServer(), ["icacls D:\\Payroll /inheritance:r", "icacls D:\\Payroll /remove omar", "icacls D:\\Payroll /remove priya"]);
  assert.equal(folderTasks(removedAll).payroll, false, "nobody can write once everything is removed");
});

test("icacls changes flow down to children that inherit", () => {
  let state = createFileServer();
  state = runAll(state, ["icacls D:\\Finance /grant Finance-RW:(OI)(CI)M"]);
  assert.match(aclOf(state, "D:\\Finance\\Reports\\Q3-summary.docx"), /Finance-RW:\(I\)\(M\)/);
  assert.match(aclOf(state, "D:\\Finance\\Reports"), /Finance-RW:\(I\)\(OI\)\(CI\)\(M\)/);
  assert.doesNotMatch(aclOf(state, "D:\\Finance\\Budgets\\FY2026-budget.xlsx"), /Finance-RW/);
  state = runAll(state, ["icacls D:\\Finance /remove Finance-RW"]);
  assert.doesNotMatch(aclOf(state, "D:\\Finance\\Reports\\Q3-summary.docx"), /Finance-RW/);
});

test("icacls grant adds to, merges with or replaces earlier entries", () => {
  let state = createFileServer();
  state = runAll(state, ["icacls D:\\Finance /grant Finance-RW:(OI)(CI)R", "icacls D:\\Finance /grant Finance-RW:(OI)(CI)W"]);
  const finance = nodeAt(state, "D:\\Finance")!;
  const entries = finance.acl.filter((ace) => ace.principal === "Finance-RW");
  assert.equal(entries.length, 1);
  assert.deepEqual([...entries[0].rights].sort(), ["Read", "Write"]);
  state = runAll(state, ["icacls D:\\Finance /grant:r Finance-RW:(OI)(CI)RX"]);
  assert.deepEqual(nodeAt(state, "D:\\Finance")!.acl.filter((ace) => ace.principal === "Finance-RW").map((ace) => ace.rights), [["ReadAndExecute"]]);
  assert.match(aclOf(state, "D:\\Finance"), /Finance-RW:\(OI\)\(CI\)\(RX\)/);
});

test("icacls output puts the first entry on the path line and reports bad input", () => {
  const state = createFileServer();
  const lines = cmd(state, "C:\\", "icacls D:\\Payroll").lines;
  assert.equal(lines[0].startsWith("D:\\Payroll omar:(OI)(CI)(M)"), true);
  assert.equal(lines[1].startsWith(" ".repeat("D:\\Payroll ".length)), true);
  assert.equal(lines.at(-1), "Successfully processed 1 files; Failed processing 0 files");
  assert.match(textOf(cmd(state, "C:\\", "icacls D:\\Payroll /grant nobody:(M)").lines), /No mapping between account names and security IDs was done|not found|cannot find/i);
  assert.match(textOf(cmd(state, "C:\\", "icacls D:\\Nope").lines), /cannot find the file/);
  assert.match(textOf(cmd(state, "C:\\", "icacls D:\\Payroll /grant omar:(ZZ)").lines), /Failed processing 1 files/);
});

test("the owner group keeps the right to change permissions after inheritance is removed", () => {
  let state = createFileServer();
  state = runAll(state, ["icacls D:\\Payroll /inheritance:r"]);
  assert.doesNotMatch(aclOf(state, "D:\\Payroll"), /SYSTEM|Administrators|Users/);
  const fixed = run(state, "cmd", "icacls D:\\Payroll /grant Payroll-RW:(OI)(CI)M");
  assert.match(fixed.text, /Successfully processed 1 files/);
  const converted = runAll(createFileServer(), ["icacls D:\\Payroll /inheritance:d"]);
  assert.match(aclOf(converted, "D:\\Payroll"), /Users:\(OI\)\(CI\)\(RX\)/);
  assert.doesNotMatch(aclOf(converted, "D:\\Payroll"), /\(I\)/);
});

test("Get-Acl shows the owner and entries on the file server", () => {
  const state = createFileServer();
  const text = run(state, "ps", "Get-Acl D:\\Payroll").text;
  assert.match(text, /Owner\s+: BUILTIN\\Administrators/);
  assert.match(text, /omar Allow\s+Modify/);
});

test("the original machines are unchanged by the file server", () => {
  assert.equal(nodeAt(createWindowsServer2025(), "D:\\"), null);
  assert.equal(nodeAt(createFrontDeskPc(), "D:\\Finance"), null);
});

const DRIVE_PROJECT = ["windows-administration", "windows-foundations", "filesystem-management", "organize-a-department-drive"] as const;

function driveTasks(state: MachineState) {
  const project = findSimProject(...DRIVE_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const OLD_FILES = ["Budget-2021.xlsx", "Invoices-2022.xlsx", "Vendor-list-2023.docx"];

test("department drive project starts with nothing done", () => {
  const state = createDepartmentDrive();
  assert.deepEqual(driveTasks(state), { archive: false, attributes: false, junction: false, compress: false, log: false });
  assert.equal(nodeAt(state, "D:\\Finance\\Current-Reports")?.type, "junction");
  assert.match(run(state, "cmd", "dir D:\\Finance").text, /<JUNCTION>\s+Current-Reports \[D:\\Finance\\Reports-2019\]/);
  assert.doesNotMatch(run(state, "cmd", "dir D:\\Finance").text, /Thumbs\.db/);
  assert.match(run(state, "cmd", "dir D:\\Finance /a:h").text, /Thumbs\.db/);
});

test("learner completes the department drive project with cmd", () => {
  let state = createDepartmentDrive();
  state = run(state, "cmd", "mkdir D:\\Archive\\Finance").state;
  for (const name of OLD_FILES) state = run(state, "cmd", `move D:\\Finance\\${name} D:\\Archive\\Finance\\${name}`).state;
  assert.equal(driveTasks(state).archive, true);
  assert.equal(nodeAt(state, "D:\\Archive\\Finance\\Budget-2021.xlsx")?.modified, "2022-03-10T09:00:00.000Z");
  for (const path of ["D:\\Archive\\Finance\\Budget-2021.xlsx", "D:\\Finance\\Q4-2024-forecast.xlsx", "D:\\Finance\\Budget-2026.xlsx"]) state = run(state, "cmd", `attrib -h -s ${path}`).state;
  assert.equal(driveTasks(state).attributes, true);
  state = run(state, "cmd", "rd D:\\Finance\\Current-Reports").state;
  assert.equal(nodeAt(state, "D:\\Finance\\Current-Reports"), null);
  assert.ok(nodeAt(state, "D:\\Finance\\Reports\\Q3-summary.docx"));
  const linked = run(state, "cmd", "mklink /J D:\\Finance\\Current-Reports D:\\Finance\\Reports");
  assert.match(linked.text, /Junction created for D:\\Finance\\Current-Reports <<===>> D:\\Finance\\Reports/);
  state = linked.state;
  assert.equal(driveTasks(state).junction, true);
  assert.match(run(state, "cmd", "dir D:\\Finance\\Current-Reports").text, /Q3-summary\.docx/);
  assert.equal(driveTasks(state).compress, false);
  const squeezed = run(state, "cmd", "compact /c /s:D:\\Archive\\Finance");
  assert.match(squeezed.text, /compressed/);
  state = squeezed.state;
  assert.equal(driveTasks(state).compress, true);
  state = run(state, "ps", `Set-Content D:\\Finance\\change-log.txt "Archived: ${OLD_FILES.join(", ")}"`).state;
  assert.deepEqual(driveTasks(state), { archive: true, attributes: true, junction: true, compress: true, log: true });
});

test("learner completes the department drive project in PowerShell and Properties", () => {
  let state = createDepartmentDrive();
  state = run(state, "ps", "New-Item -ItemType Directory -Path D:\\Archive\\Finance").state;
  for (const name of OLD_FILES) state = run(state, "ps", `Move-Item -Path D:\\Finance\\${name} -Destination D:\\Archive\\Finance`).state;
  for (const path of ["D:\\Archive\\Finance\\Budget-2021.xlsx", "D:\\Finance\\Q4-2024-forecast.xlsx", "D:\\Finance\\Budget-2026.xlsx"]) {
    state = run(state, "ps", `Set-ItemProperty -Path ${path} -Name Attributes -Value Normal`).state;
  }
  state = run(state, "ps", "Remove-Item D:\\Finance\\Current-Reports").state;
  state = run(state, "ps", "New-Item -ItemType Junction -Path D:\\Finance\\Current-Reports -Value D:\\Finance\\Reports").state;
  state = applyFs(state, { type: "fs.attributes", path: "D:\\Archive\\Finance", cwd: "D:\\", compressed: true, recurse: true, channel: "explorer" }, "2026-12-05T12:00:00.000Z").state;
  state = run(state, "ps", `Set-Content D:\\Finance\\change-log.txt "Moved to archive: Budget-2021.xlsx, Invoices-2022.xlsx, Vendor-list-2023.docx"`).state;
  assert.equal(Object.values(driveTasks(state)).every(Boolean), true);
});

test("department drive common mistakes are not accepted", () => {
  let state = createDepartmentDrive();
  state = run(state, "cmd", "mkdir D:\\Archive\\Finance").state;
  // Archiving a file that is only two years old by year, or deleting instead of moving, does not count.
  state = run(state, "cmd", "move D:\\Finance\\Q4-2024-forecast.xlsx D:\\Archive\\Finance\\Q4-2024-forecast.xlsx").state;
  for (const name of OLD_FILES) state = run(state, "cmd", `move D:\\Finance\\${name} D:\\Archive\\Finance\\${name}`).state;
  assert.equal(driveTasks(state).archive, false);
  const deleted = createDepartmentDrive();
  assert.equal(driveTasks(run(deleted, "cmd", "del /f D:\\Finance\\Budget-2021.xlsx").state).archive, false);
  // Un-hiding everything also un-hides the junk files, which fails the attribute task.
  let loud = createDepartmentDrive();
  for (const name of ["Thumbs.db", "desktop.ini", "Budget-2026.xlsx", "Q4-2024-forecast.xlsx", "Budget-2021.xlsx"]) loud = run(loud, "cmd", `attrib -h -s D:\\Finance\\${name}`).state;
  assert.equal(driveTasks(loud).attributes, false);
  // Only some of the user files are visible.
  const partial = run(createDepartmentDrive(), "cmd", "attrib -h -s D:\\Finance\\Budget-2026.xlsx").state;
  assert.equal(driveTasks(partial).attributes, false);
  // A junction to the wrong place, a plain folder, and compressing only the folder are not enough.
  let link = run(createDepartmentDrive(), "cmd", "rd D:\\Finance\\Current-Reports").state;
  link = run(link, "cmd", "mklink /J D:\\Finance\\Current-Reports D:\\Archive").state;
  assert.equal(driveTasks(link).junction, false);
  link = run(createDepartmentDrive(), "cmd", "rd D:\\Finance\\Current-Reports").state;
  link = run(link, "cmd", "mkdir D:\\Finance\\Current-Reports").state;
  assert.equal(driveTasks(link).junction, false);
  assert.equal(driveTasks(run(createDepartmentDrive(), "cmd", "compact /c D:\\Archive").state).compress, false);
  // A log that skips a file does not count.
  const log = run(createDepartmentDrive(), "ps", 'Set-Content D:\\Finance\\change-log.txt "Archived Budget-2021.xlsx"').state;
  assert.equal(driveTasks(log).log, false);
});

test("mklink and compact report errors like Windows", () => {
  const state = createDepartmentDrive();
  assert.match(run(state, "cmd", "mklink D:\\Finance\\x").text, /syntax of the command is incorrect/);
  assert.match(run(state, "cmd", "mklink D:\\Finance\\x D:\\Finance\\Reports").text, /sufficient privilege/);
  assert.match(run(state, "cmd", "mklink /J D:\\Finance\\x D:\\Nowhere").text, /cannot find the path specified/);
  assert.match(run(state, "cmd", "mklink /j D:\\Finance\\Reports D:\\Finance").text, /already exists/);
  assert.match(run(state, "ps", "New-Item -ItemType Junction -Path D:\\Finance\\x -Value D:\\Nowhere").text, /Could not find a part of the path/);
  assert.match(run(state, "cmd", "compact /c /s:D:\\Nowhere").text, /cannot find the path specified/);
  const made = run(state, "ps", "New-Item -ItemType Junction -Path D:\\Finance\\x -Value D:\\Finance\\Reports");
  assert.equal(nodeAt(made.state, "D:\\Finance\\x")?.type, "junction");
  const packed = run(state, "cmd", "compact /c /s:D:\\Finance\\Reports").state;
  assert.match(run(packed, "ps", "Get-ItemProperty D:\\Finance\\Reports\\Q3-summary.docx -Name Attributes").text, /Compressed/);
});

test("the original machines are unchanged by the department drive", () => {
  assert.equal(nodeAt(createFileServer(), "D:\\Archive"), null);
  assert.equal(nodeAt(createWindowsServer2025(), "D:\\Finance"), null);
});

const INVENTORY_PROJECT = ["windows-administration", "windows-foundations", "powershell-fundamentals", "build-a-system-inventory-report"] as const;

function inventoryTasks(state: MachineState) {
  const project = findSimProject(...INVENTORY_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function psAll(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

function contentAt(state: MachineState, path: string) {
  return nodeAt(state, path)?.content ?? "";
}

const FIX_INVENTORY = [
  "New-Item -ItemType Directory -Path C:\\Reports",
  "$os = Get-CimInstance Win32_OperatingSystem",
  "Get-Volume | Where-Object { $_.DriveType -eq 'Fixed' } | Select-Object @{n='ComputerName';e={$env:COMPUTERNAME}}, @{n='OSVersion';e={$os.Version}}, @{n='Drive';e={$_.DriveLetter}}, @{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,2)}}, @{n='TotalGB';e={[math]::Round($_.Size/1GB,2)}} | Export-Csv C:\\Reports\\inventory.csv -NoTypeInformation",
  "Get-HotFix | Select-Object HotFixID, InstalledOn | Export-Csv C:\\Reports\\updates.csv -NoTypeInformation",
];

test("inventory project is registered and starts with nothing done", () => {
  const state = createInventoryServer();
  assert.equal(state.hostname, "HQ-FS01");
  assert.deepEqual(inventoryTasks(state), { "inventory-columns": false, "inventory-rows": false, updates: false, "no-type-line": false });
});

test("a learner completes the inventory project with PowerShell", () => {
  const state = psAll(createInventoryServer(), FIX_INVENTORY);
  assert.deepEqual(inventoryTasks(state), { "inventory-columns": true, "inventory-rows": true, updates: true, "no-type-line": true });
  const lines = contentAt(state, "C:\\Reports\\inventory.csv").split("\n");
  assert.equal(lines[0], '"ComputerName","OSVersion","Drive","FreeGB","TotalGB"');
  assert.equal(lines[1], '"HQ-FS01","10.0.26100","C","73.6","126"');
  assert.equal(lines[2], '"HQ-FS01","10.0.26100","D","62.5","250"');
  assert.equal(contentAt(state, "C:\\Reports\\updates.csv").split("\n")[1], '"KB5048667","10/14/2026 12:00:00 AM"');
});

test("Export-Csv without -NoTypeInformation writes the #TYPE line", () => {
  let state = psAll(createInventoryServer(), ["New-Item -ItemType Directory -Path C:\\Reports"]);
  state = psAll(state, ["Get-HotFix | Select-Object HotFixID, InstalledOn | Export-Csv C:\\Reports\\updates.csv"]);
  assert.equal(contentAt(state, "C:\\Reports\\updates.csv").split("\n")[0], "#TYPE Selected.System.Management.Automation.PSCustomObject".replace("System.Management.Automation.PSCustomObject", "System.Management.ManagementObject#root\\cimv2\\Win32_QuickFixEngineering"));
  assert.equal(inventoryTasks(state)["no-type-line"], false);
  assert.equal(inventoryTasks(state).updates, true);
});

test("exporting raw bytes instead of GB, or the wrong columns, does not pass", () => {
  let state = psAll(createInventoryServer(), ["New-Item -ItemType Directory -Path C:\\Reports"]);
  state = psAll(state, ["Get-Volume | Select-Object DriveLetter, SizeRemaining, Size | Export-Csv C:\\Reports\\inventory.csv -NoTypeInformation"]);
  assert.equal(inventoryTasks(state)["inventory-columns"], false);
  state = psAll(state, ["$os = Get-CimInstance Win32_OperatingSystem", "Get-Volume | Select-Object @{n='ComputerName';e={$env:COMPUTERNAME}}, @{n='OSVersion';e={$os.Version}}, @{n='Drive';e={$_.DriveLetter}}, @{n='FreeGB';e={$_.SizeRemaining}}, @{n='TotalGB';e={$_.Size}} | Export-Csv C:\\Reports\\inventory.csv -NoTypeInformation"]);
  assert.equal(inventoryTasks(state)["inventory-columns"], true);
  assert.equal(inventoryTasks(state)["inventory-rows"], false);
});

test("Export-Csv to a folder that does not exist fails and writes nothing", () => {
  const result = run(createInventoryServer(), "ps", "Get-HotFix | Export-Csv C:\\Reports\\updates.csv");
  assert.match(result.text, /Export-Csv : Could not find a part of the path 'C:\\Reports\\updates.csv'/);
  assert.equal(nodeAt(result.state, "C:\\Reports\\updates.csv"), null);
});

test("Get-HotFix, Get-Volume and Get-CimInstance print tables", () => {
  const state = createInventoryServer();
  const hot = run(state, "ps", "Get-HotFix").text;
  assert.match(hot, /Source\s+Description\s+HotFixID\s+InstalledBy\s+InstalledOn/);
  assert.match(hot, /HQ-FS01\s+Security Update\s+KB5048667\s+NT AUTHORITY\\SYSTEM\s+10\/14\/2026 12:00:00 AM/);
  assert.match(run(state, "ps", "Get-HotFix -Id KB5049981").text, /KB5049981/);
  assert.match(run(state, "ps", "Get-HotFix -Id KB1").text, /Cannot find the requested hotfix/);
  const volume = run(state, "ps", "Get-Volume").text;
  assert.match(volume, /DriveLetter\s+FriendlyName\s+FileSystemType\s+DriveType\s+HealthStatus\s+OperationalStatus\s+SizeRemaining\s+Size/);
  assert.match(volume, /D\s+Data\s+NTFS\s+Fixed\s+Healthy\s+OK\s+62\.50 GB\s+250\.00 GB/);
  assert.match(run(state, "ps", "Get-Volume -DriveLetter Z").text, /No MSFT_Volume objects found/);
  const os = run(state, "ps", "Get-CimInstance -ClassName Win32_OperatingSystem | Select-Object CSName, Version").text;
  assert.match(os, /CSName\s+Version/);
  assert.match(os, /HQ-FS01\s+10\.0\.26100/);
  assert.match(run(state, "ps", "Get-CimInstance Win32_Nothing").text, /Invalid class/);
});

test("Where-Object, Sort-Object and Select-Object filter, order and trim objects", () => {
  const state = createInventoryServer();
  const filtered = run(state, "ps", "Get-HotFix | Where-Object Description -eq 'Security Update' | Select-Object HotFixID").text;
  assert.match(filtered, /KB5048667/);
  assert.match(filtered, /KB5050009/);
  assert.doesNotMatch(filtered, /KB5049981/);
  const newest = run(state, "ps", "Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 1 HotFixID").text;
  assert.match(newest, /KB5050009/);
  assert.doesNotMatch(newest, /KB5048667/);
  const ids = run(state, "ps", "Get-HotFix | Select-Object -ExpandProperty HotFixID").text;
  assert.equal(ids, "KB5048667\nKB5049981\nKB5050009");
  assert.match(run(state, "ps", "Get-Volume | Where-Object { $_.SizeRemaining -gt 100GB }").text, /^$|C/);
  assert.equal(run(state, "ps", "Get-Volume | Where-Object { $_.Size -gt 1TB }").text, "");
});

test("variables keep objects between commands, and property access works", () => {
  let state = psAll(createInventoryServer(), ["$fixes = Get-HotFix", "$disk = Get-Volume -DriveLetter D"]);
  assert.equal(run(state, "ps", "$fixes.HotFixID").text, "KB5048667\nKB5049981\nKB5050009");
  assert.equal(run(state, "ps", "$disk.FriendlyName").text, "Data");
  assert.match(run(state, "ps", "$fixes | Select-Object HotFixID").text, /KB5049981/);
  assert.equal(run(state, "ps", "[math]::Round(2.5)").text, "2");
  assert.equal(run(state, "ps", "[math]::Round(1.2345, 2)").text, "1.23");
  state = psAll(state, ["$n = 5"]);
  assert.equal(run(state, "ps", "$n").text, "5");
  assert.equal(run(state, "ps", "$missing").text, "");
});

test("Import-Csv reads a report back and reports a missing file", () => {
  const state = psAll(createInventoryServer(), FIX_INVENTORY);
  const back = run(state, "ps", "Import-Csv C:\\Reports\\updates.csv | Select-Object -First 1").text;
  assert.match(back, /HotFixID\s+InstalledOn/);
  assert.match(back, /KB5048667/);
  assert.match(run(state, "ps", "Import-Csv C:\\Reports\\nope.csv").text, /Cannot find path 'C:\\Reports\\nope.csv' because it does not exist/);
  assert.match(run(state, "ps", "Get-HotFix | Frobnicate").text, /The term 'Frobnicate' is not recognized/);
});

test("Format-List and ConvertTo-Csv show objects without saving", () => {
  const state = createInventoryServer();
  const asList = run(state, "ps", "Get-HotFix -Id KB5049981 | Format-List HotFixID, Description").text;
  assert.match(asList, /HotFixID\s+: KB5049981/);
  assert.match(asList, /Description : Update/);
  const csv = run(state, "ps", "Get-HotFix | Select-Object HotFixID | ConvertTo-Csv -NoTypeInformation").text;
  assert.equal(csv.split("\n")[0], '"HotFixID"');
  assert.equal(run(state, "ps", "Get-HotFix | Measure-Object").text.includes("Count"), true);
});

test("the inventory server leaves the other machines alone", () => {
  assert.equal(createWindowsServer2025().hotfixes, undefined);
  assert.equal(nodeAt(createWindowsServer2025(), "D:\\"), null);
  const piped = run(createWindowsServer2025(), "ps", "Get-Service | Where-Object Status -eq Running | Select-Object -First 1 Name");
  assert.match(piped.text, /Name/);
  assert.match(run(createWindowsServer2025(), "ps", "Get-Process").text, /ProcessName|Handles/);
});

const SERVICE_PROJECT = ["windows-administration", "windows-foundations", "windows-services", "fix-a-service-that-will-not-start"] as const;

function serviceMachine() {
  const project = findSimProject(...SERVICE_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

function runCmd(state: MachineState, line: string) {
  return execCmd(state, { cwd: "C:\\", history: [], now }, line);
}

function restartMachine(state: MachineState) {
  return reduce(state, { type: "computer.restart" });
}

function taskStates(project: NonNullable<ReturnType<typeof findSimProject>>, state: MachineState) {
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("service project starts with nothing done and LedgerSync stopped", () => {
  const { project, state } = serviceMachine();
  assert.equal(project.tasks.every((task) => task.check(state) === false), true);
  assert.equal(findService(state, "LedgerSync")?.status, "Stopped");
  assert.equal(state.hostname, "FIN-APP01");
});

test("sc qc shows the broken configuration", () => {
  const { state } = serviceMachine();
  const out = runCmd(state, "sc qc LedgerSync").lines.join("\n");
  assert.match(out, /START_TYPE\s+: 3\s+DEMAND_START/);
  assert.match(out, /SERVICE_START_NAME : \.\\svc-ledger-old/);
  assert.match(out, /DEPENDENCIES\s+: $/m);
  assert.match(runCmd(state, "sc qc Nope").lines.join("\n"), /FAILED 1060/);
});

test("starting by hand fails on the bad account with logon failure 1069", () => {
  const { state } = serviceMachine();
  const net = runCmd(state, "net start LedgerSync");
  assert.match(net.lines.join("\n"), /System error 1069 has occurred\./);
  assert.match(net.lines.join("\n"), /logon failure/);
  assert.equal(findService(net.state, "LedgerSync")?.status, "Stopped");
  const sc = runCmd(state, "sc start LedgerSync");
  assert.match(sc.lines.join("\n"), /\[SC\] StartService FAILED 1069:/);
  assert.match(runCmd(sc.state, "sc query LedgerSync").lines.join("\n"), /WIN32_EXIT_CODE\s+: 1069/);
  const power = ps(state, "C:\\", "Start-Service LedgerSync");
  assert.match(power.lines.join("\n"), /Service 'Ledger Sync \(LedgerSync\)' cannot be started/);
});

test("sc config changes the start type and rejects a bad value", () => {
  const { state } = serviceMachine();
  const done = runCmd(state, "sc config LedgerSync start= auto");
  assert.deepEqual(done.lines, ["[SC] ChangeServiceConfig SUCCESS"]);
  assert.equal(findService(done.state, "ledgersync")?.startup, "Automatic");
  assert.match(runCmd(done.state, "sc qc LedgerSync").lines.join("\n"), /2\s+AUTO_START/);
  assert.match(runCmd(state, "sc config LedgerSync start= sometimes").lines.join("\n"), /FAILED 87/);
  assert.match(runCmd(state, "sc config Missing start= auto").lines.join("\n"), /FAILED 1060/);
  const powered = ps(state, "C:\\", "Set-Service -Name LedgerSync -StartupType Automatic");
  assert.equal(findService(powered.state, "LedgerSync")?.startup, "Automatic");
});

test("a wrong service password still lets sc config succeed but the service will not log on", () => {
  const { state } = serviceMachine();
  const wrong = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "nope"');
  assert.deepEqual(wrong.lines, ["[SC] ChangeServiceConfig SUCCESS"]);
  assert.match(runCmd(wrong.state, "net start LedgerSync").lines.join("\n"), /System error 1069/);
  const typo = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledgr" password= "Ledg3r!Sync26"');
  assert.match(runCmd(typo.state, "net start LedgerSync").lines.join("\n"), /System error 1069/);
  const noPassword = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger"');
  assert.match(runCmd(noPassword.state, "net start LedgerSync").lines.join("\n"), /System error 1069/);
});

test("with the right account the service still dies without its database (1067)", () => {
  const { state } = serviceMachine();
  const fixed = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26"').state;
  const attempt = runCmd(fixed, "net start LedgerSync");
  const out = attempt.lines.join("\n");
  assert.match(out, /Ledger Sync service could not be started/);
  assert.match(out, /The process terminated unexpectedly/);
  assert.match(runCmd(attempt.state, "sc query LedgerSync").lines.join("\n"), /WIN32_EXIT_CODE\s+: 1067/);
});

test("declaring the dependency makes starting LedgerSync start LedgerDB first", () => {
  const { state } = serviceMachine();
  let current = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26"').state;
  const depend = runCmd(current, "sc config LedgerSync depend= LedgerDB");
  assert.deepEqual(depend.lines, ["[SC] ChangeServiceConfig SUCCESS"]);
  current = depend.state;
  assert.match(runCmd(current, "sc qc LedgerSync").lines.join("\n"), /DEPENDENCIES\s+: LedgerDB/);
  const started = runCmd(current, "net start LedgerSync");
  assert.match(started.lines.join("\n"), /started successfully/);
  assert.equal(findService(started.state, "LedgerDB")?.status, "Running");
  assert.match(runCmd(state, "sc config LedgerSync depend= NoSuchService").lines.join("\n"), /FAILED 1060/);
  const cleared = runCmd(current, "sc config LedgerSync depend= /");
  assert.equal(findService(cleared.state, "LedgerSync")?.dependsOn?.length, 0);
});

test("a disabled database or service cannot be started", () => {
  const { state } = serviceMachine();
  const disabled = runCmd(state, "sc config LedgerDB start= disabled").state;
  assert.match(runCmd(disabled, "net start LedgerDB").lines.join("\n"), /System error 1058/);
  const withDep = runCmd(runCmd(disabled, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26"').state, "sc config LedgerSync depend= LedgerDB").state;
  assert.match(runCmd(withDep, "net start LedgerSync").lines.join("\n"), /System error 1068/);
});

test("sc failure and qfailure set and show the recovery actions", () => {
  const { state } = serviceMachine();
  assert.match(runCmd(state, "sc qfailure LedgerSync").lines.join("\n"), /RESET_PERIOD \(in seconds\)\s+: 0/);
  const set = runCmd(state, "sc failure LedgerSync reset= 86400 actions= restart/60000/restart/60000/run/120000");
  assert.deepEqual(set.lines, ["[SC] ChangeServiceConfig2 SUCCESS"]);
  const shown = runCmd(set.state, "sc qfailure LedgerSync").lines.join("\n");
  assert.match(shown, /RESET_PERIOD \(in seconds\)\s+: 86400/);
  assert.match(shown, /FAILURE_ACTIONS\s+: RESTART -- Delay = 60000 milliseconds\./);
  assert.match(shown, /RUN PROCESS -- Delay = 120000 milliseconds\./);
  assert.match(runCmd(state, "sc failure LedgerSync reset= 86400 actions= bogus/1").lines.join("\n"), /FAILED 87/);
  assert.match(runCmd(state, "sc failure LedgerSync actions= restart/60000").lines.join("\n"), /reset period/);
});

test("restarting with everything wrong leaves LedgerSync stopped", () => {
  const { project, state } = serviceMachine();
  const booted = restartMachine(state);
  assert.equal(findService(booted, "LedgerSync")?.status, "Stopped");
  assert.equal(findService(booted, "Spooler")?.status, "Running");
  assert.equal(project.tasks.find((task) => task.id === "boot")?.check(booted), false);
});

test("fixing only the account and start type still fails at boot because LedgerDB is not up", () => {
  const { project, state } = serviceMachine();
  let current = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26" start= auto').state;
  current = restartMachine(current);
  assert.equal(findService(current, "LedgerSync")?.status, "Stopped");
  assert.equal(findService(current, "LedgerSync")?.exitCode, 1067);
  assert.equal(project.tasks.find((task) => task.id === "boot")?.check(current), false);
  // Making the database start automatically is not enough either: LedgerSync is tried first.
  current = restartMachine(runCmd(current, "sc config LedgerDB start= auto").state);
  assert.equal(findService(current, "LedgerDB")?.status, "Running");
  assert.equal(findService(current, "LedgerSync")?.status, "Stopped");
});

test("a learner completes the service project with sc.exe in PowerShell and a restart", () => {
  const { project, state } = serviceMachine();
  let current = state;
  const run = (line: string) => {
    const result = ps(current, "C:\\", line);
    current = result.state;
    return result;
  };
  run("sc.exe config LedgerSync start= auto");
  run('sc.exe config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26"');
  run("sc.exe config LedgerSync depend= LedgerDB");
  const recovery = run("sc.exe failure LedgerSync reset= 86400 actions= restart/60000/restart/60000/restart/60000");
  assert.deepEqual(recovery.lines, ["[SC] ChangeServiceConfig2 SUCCESS"]);
  assert.deepEqual(taskStates(project, current), { startup: true, account: true, dependency: true, recovery: true, boot: false });
  const restarted = run("Restart-Computer");
  assert.equal(restarted.restart, true);
  assert.equal(findService(current, "LedgerSync")?.status, "Running");
  assert.equal(findService(current, "LedgerDB")?.status, "Running");
  assert.equal(project.tasks.every((task) => task.check(current)), true);
  assert.match(run("Get-Service LedgerSync").lines.join("\n"), /Running\s+LedgerSync\s+Ledger Sync/);
});

test("starting the service by hand does not count as verifying after a restart", () => {
  const { project, state } = serviceMachine();
  let current = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26" depend= LedgerDB').state;
  current = runCmd(current, "net start LedgerSync").state;
  assert.equal(findService(current, "LedgerSync")?.status, "Running");
  assert.equal(project.tasks.find((task) => task.id === "boot")?.check(current), false);
});

test("net stop, sc stop and Restart-Service work on the project services", () => {
  const { state } = serviceMachine();
  let current = runCmd(state, 'sc config LedgerSync obj= ".\\svc-ledger" password= "Ledg3r!Sync26" depend= LedgerDB').state;
  current = ps(current, "C:\\", "Start-Service LedgerSync").state;
  assert.equal(findService(current, "LedgerSync")?.status, "Running");
  assert.match(runCmd(current, "net start LedgerSync").lines.join("\n"), /already been started/);
  current = runCmd(current, "net stop LedgerSync").state;
  assert.equal(findService(current, "LedgerSync")?.status, "Stopped");
  assert.match(runCmd(current, "net stop LedgerSync").lines.join("\n"), /not started/);
  current = ps(current, "C:\\", "Restart-Service LedgerSync").state;
  assert.equal(findService(current, "LedgerSync")?.status, "Running");
  const stopped = runCmd(current, "sc stop LedgerSync");
  assert.match(stopped.lines.join("\n"), /STOP_PENDING/);
  assert.equal(findService(stopped.state, "LedgerSync")?.status, "Stopped");
});

test("an account written with the computer name is the same local account", () => {
  const { project, state } = serviceMachine();
  const current = runCmd(state, 'sc config LedgerSync obj= "FIN-APP01\\svc-ledger" password= "Ledg3r!Sync26"').state;
  assert.equal(project.tasks.find((task) => task.id === "account")?.check(current), true);
  const builtIn = runCmd(current, 'sc config LedgerSync obj= "LocalSystem"').state;
  assert.equal(project.tasks.find((task) => task.id === "account")?.check(builtIn), false);
});

test("the original server project's services behave as before after a restart", () => {
  const state = createWindowsServer2025();
  const booted = restartMachine(state);
  assert.equal(findService(booted, "Spooler")?.status, "Running");
  assert.equal(findService(booted, "TermService")?.status, "Stopped");
  assert.match(runCmd(booted, "sc query Spooler").lines.join("\n"), /STATE\s+: 4  RUNNING/);
  assert.match(runCmd(booted, "sc qc Spooler").lines.join("\n"), /SERVICE_START_NAME : LocalSystem/);
});

const STORAGE_PROJECT = ["windows-administration", "windows-foundations", "storage-management", "add-storage-to-a-server"] as const;

function storageTasks(state: MachineState) {
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

  const project = findSimProject(...STORAGE_PROJECT);
const SLOW_PROJECT = ["windows-administration", "windows-foundations", "processes-and-threads", "find-what-is-slowing-the-server"] as const;

function slowTasks(state: MachineState) {
  const project = findSimProject(...SLOW_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const NO_STORAGE_DONE = { online: false, gpt: false, space: false, volume: false, "space-freed": false, "no-data-loss": false };

function prepareDisks(state: MachineState) {
  let current = state;
  for (const number of [2, 3]) {
    current = run(current, "ps", `Set-Disk -Number ${number} -IsOffline $false`).state;
    current = run(current, "ps", `Initialize-Disk -Number ${number} -PartitionStyle GPT`).state;
  }
  return current;
}

test("storage project starts with two offline raw disks and D: at 96%", () => {
  const state = createStorageServer();
  assert.deepEqual(storageTasks(state), NO_STORAGE_DONE);
  const disks = run(state, "ps", "Get-Disk").text;
  assert.match(disks, /2\s+Msft Virtual Disk\s+VHD-\d+\s+Healthy\s+Offline\s+500 GB\s+RAW/);
  assert.match(disks, /1\s+Msft Virtual Disk.*Online\s+500 GB\s+GPT/);
  assert.match(run(state, "ps", "Get-Volume").text, /D\s+Data\s+NTFS\s+Fixed\s+Healthy\s+OK\s+20 GB\s+500 GB/);
  assert.match(run(state, "ps", "Get-PhysicalDisk -CanPool $true").text, /PhysicalDisk2/);
  assert.doesNotMatch(run(state, "ps", "Get-PhysicalDisk -CanPool $true").text, /PhysicalDisk1/);
});

test("learner completes the storage project step by step", () => {
  let state = prepareDisks(createStorageServer());
  assert.equal(storageTasks(state).online, true);
  assert.equal(storageTasks(state).gpt, true);
  assert.match(run(state, "ps", "Get-Disk").text, /2\s+Msft Virtual Disk.*Online\s+500 GB\s+GPT/);
  const pooled = run(state, "ps", 'New-StoragePool -FriendlyName "Data2Pool" -StorageSubsystemFriendlyName "Windows Storage*" -PhysicalDisks (Get-PhysicalDisk -CanPool $true)');
  assert.match(pooled.text, /Data2Pool\s+OK\s+Healthy\s+False\s+False/);
  state = pooled.state;
  assert.doesNotMatch(run(state, "ps", "Get-Disk").text, /\n2\s+Msft/);
  assert.match(run(state, "ps", "Get-StoragePool").text, /Primordial[\s\S]*Data2Pool/);
  const virtual = run(state, "ps", "New-VirtualDisk -StoragePoolFriendlyName Data2Pool -FriendlyName Data2Mirror -ResiliencySettingName Mirror -UseMaximumSize");
  assert.match(virtual.text, /Data2Mirror\s+Mirror\s+OK\s+Healthy\s+False\s+500 GB/);
  state = virtual.state;
  assert.equal(storageTasks(state).space, true);
  assert.equal(storageTasks(state).volume, false);
  state = run(state, "ps", "Initialize-Disk -Number 4 -PartitionStyle GPT").state;
  const partitioned = run(state, "ps", "New-Partition -DiskNumber 4 -UseMaximumSize -DriveLetter E");
  assert.match(partitioned.text, /PartitionNumber/);
  state = partitioned.state;
  assert.match(run(state, "ps", "Get-Volume").text, /\nE\s+Fixed/);
  const formatted = run(state, "ps", "Format-Volume -DriveLetter E -FileSystem NTFS -NewFileSystemLabel Data2 -Confirm:$false");
  assert.match(formatted.text, /E\s+Data2\s+NTFS/);
  state = formatted.state;
  assert.equal(storageTasks(state).volume, true);
  assert.equal(storageTasks(state)["space-freed"], false);
  const moved = run(state, "ps", "Move-Item -Path D:\\Archive2023 -Destination E:\\");
  assert.equal(moved.text, "");
  state = moved.state;
  assert.ok(nodeAt(state, "E:\\Archive2023\\ledger-2023.bak"));
  assert.equal(nodeAt(state, "D:\\Archive2023"), null);
  assert.deepEqual(storageTasks(state), { online: true, gpt: true, space: true, volume: true, "space-freed": true, "no-data-loss": true });
  assert.match(run(state, "ps", "Get-Volume -DriveLetter D").text, /D\s+Data\s+NTFS\s+Fixed\s+Healthy\s+OK\s+140 GB\s+500 GB/);
});

test("learner completes the storage project with New-Volume and pipelines", () => {
  let state = createStorageServer();
  state = run(state, "ps", "Get-Disk | Where-Object IsOffline -eq $true | Set-Disk -IsOffline $false").state;
  assert.equal(storageTasks(state).online, true);
  state = run(state, "ps", "Get-Disk | Where-Object PartitionStyle -eq 'RAW' | Initialize-Disk -PartitionStyle GPT").state;
  assert.equal(storageTasks(state).gpt, true);
  state = run(state, "ps", 'Get-PhysicalDisk -CanPool $true | New-StoragePool -FriendlyName Data2Pool -StorageSubsystemFriendlyName "Windows Storage*"').state;
  const made = run(state, "ps", "New-Volume -StoragePoolFriendlyName Data2Pool -FriendlyName Data2 -FileSystem NTFS -DriveLetter E -ResiliencySettingName Mirror -Size 400GB");
  assert.match(made.text, /E\s+Data2\s+NTFS\s+Fixed\s+Healthy\s+OK\s+400 GB\s+400 GB/);
  state = run(made.state, "cmd", "move D:\\Projects E:\\Projects").state;
  assert.deepEqual(storageTasks(state), { online: true, gpt: true, space: true, volume: true, "space-freed": true, "no-data-loss": true });
});

test("storage project common mistakes are not accepted", () => {
  const fresh = createStorageServer();
  // Skipping the online step: the offline disk cannot be initialized.
  const offline = run(fresh, "ps", "Initialize-Disk -Number 2 -PartitionStyle GPT");
  assert.match(offline.text, /Initialize-Disk : The disk is offline/);
  assert.equal(storageTasks(offline.state).gpt, false);
  // Initializing a disk that already has a partition table.
  assert.match(run(fresh, "ps", "Initialize-Disk -Number 1").text, /already been initialized/);
  // MBR instead of GPT does not count.
  let mbr = run(fresh, "ps", "Set-Disk -Number 2 -IsOffline $false").state;
  mbr = run(mbr, "ps", "Initialize-Disk -Number 2 -PartitionStyle MBR").state;
  assert.equal(storageTasks(mbr).online, false);
  assert.equal(storageTasks(mbr).gpt, false);
  // The default resiliency is Simple, which does not survive a disk failure.
  let state = prepareDisks(fresh);
  state = run(state, "ps", "New-StoragePool -FriendlyName P -StorageSubsystemFriendlyName 'Windows Storage*' -PhysicalDisks (Get-PhysicalDisk -CanPool $true)").state;
  const simple = run(state, "ps", "New-VirtualDisk -StoragePoolFriendlyName P -FriendlyName V -UseMaximumSize");
  assert.match(simple.text, /V\s+Simple\s+OK\s+Healthy\s+False\s+1000 GB/);
  assert.equal(storageTasks(simple.state).space, false);
  // A pool built from one disk cannot hold a mirror.
  const single = run(prepareDisks(createStorageServer()), "ps", "New-StoragePool -FriendlyName P -StorageSubsystemFriendlyName 'Windows Storage*' -PhysicalDisks PhysicalDisk2");
  assert.match(run(single.state, "ps", "New-VirtualDisk -StoragePoolFriendlyName P -FriendlyName V -ResiliencySettingName Mirror -UseMaximumSize").text, /not have enough physical disks/);
  assert.equal(storageTasks(single.state).space, false);
  // The mirror cannot be larger than half the raw space.
  assert.match(run(state, "ps", "New-VirtualDisk -StoragePoolFriendlyName P -FriendlyName V -ResiliencySettingName Mirror -Size 600GB").text, /not enough free space/);
  // Wrong label or letter.
  let wrong = run(simple.state, "ps", "Initialize-Disk -Number 4").state;
  wrong = run(wrong, "ps", "New-Volume -DiskNumber 4 -FriendlyName Backup -DriveLetter F").state;
  assert.equal(storageTasks(wrong).volume, false);
  // Pooling a disk twice, a used letter, a missing parameter.
  assert.match(run(state, "ps", "New-StoragePool -FriendlyName Q -StorageSubsystemFriendlyName 'Windows Storage*' -PhysicalDisks PhysicalDisk2").text, /already in a storage pool/);
  assert.match(run(state, "ps", "New-StoragePool -FriendlyName Q -PhysicalDisks PhysicalDisk2").text, /StorageSubsystemFriendlyName/);
  assert.match(run(prepareDisks(createStorageServer()), "ps", "New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter D").text, /requested access path is already in use/);
  assert.match(run(fresh, "ps", "Get-Disk -Number 9").text, /No MSFT_Disk objects found/);
  assert.match(run(fresh, "ps", "New-Partition -DiskNumber 2 -UseMaximumSize").text, /offline/);
});

test("formatting D: erases the data and the project notices", () => {
  const state = createStorageServer();
  const asked = ps(state, "C:\\", "Format-Volume -DriveLetter D -FileSystem NTFS -NewFileSystemLabel Data");
  assert.match(textOf(asked.lines), /Are you sure you want to perform this action/);
  assert.ok(nodeAt(asked.state, "D:\\Projects\\site-photos.zip"));
  assert.ok(asked.confirm);
  const confirmed = reduce(asked.state, asked.confirm.action);
  assert.equal(nodeAt(confirmed, "D:\\Projects"), null);
  assert.equal(storageTasks(confirmed)["no-data-loss"], false);
  const forced = run(state, "ps", "Format-Volume -DriveLetter D -FileSystem NTFS -Confirm:$false");
  assert.equal(nodeAt(forced.state, "D:\\Archive2023"), null);
  assert.match(run(state, "ps", "Format-Volume -DriveLetter C -FileSystem NTFS -Confirm:$false").text, /operating system/);
  assert.match(run(state, "ps", "Format-Volume -DriveLetter D -FileSystem ReFS -Confirm:$false").text, /not supported in this simulator/);
});

test("moving between volumes moves the space, and a full volume refuses", () => {
  let state = prepareDisks(createStorageServer());
  state = run(state, "ps", "New-StoragePool -FriendlyName P -StorageSubsystemFriendlyName 'Windows Storage*' -PhysicalDisks (Get-PhysicalDisk -CanPool $true)").state;
  state = run(state, "ps", "New-Volume -StoragePoolFriendlyName P -FriendlyName Data2 -FileSystem NTFS -DriveLetter E -ResiliencySettingName Mirror -Size 100GB").state;
  const refused = run(state, "ps", "Move-Item -Path D:\\Projects -Destination E:\\");
  assert.match(refused.text, /not enough space/i);
  assert.ok(nodeAt(refused.state, "D:\\Projects\\site-photos.zip"));
  assert.equal(refused.state.fs.volumes.find((volume) => volume.letter === "D")?.used, 480 * 1024 ** 3);
});

test("other machines have no storage layout and keep their shell behavior", () => {
  assert.equal(createWindowsServer2025().storage, undefined);
  assert.equal(createDepartmentDrive().storage, undefined);
  assert.match(run(createWindowsServer2025(), "ps", "Get-Process").text, /Handles|ProcessName/);
});

const REG_PROJECT = ["windows-administration", "windows-foundations", "windows-registry", "fix-a-setting-through-the-registry"] as const;
const LEDGER = "HKLM:\\SOFTWARE\\Harborline\\LedgerApp";

function regTasks(state: MachineState) {
  const project = findSimProject(...REG_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function winTasks(state: MachineState) {
  const project = findSimProject("windows-administration", "windows-foundations", "hardware-and-firmware", "prepare-a-pc-for-windows-11");
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("registry project starts with nothing done", () => {
  const state = createAccountingPc();
  assert.deepEqual(regTasks(state), { backup: false, rollback: false, setting: false, document: false });
  assert.equal(state.hostname, "ACCT-PC01");
  assert.ok(nodeAt(state, "C:\\Backup"));
  assert.match(run(state, "ps", `Get-ItemProperty ${LEDGER}`).text, /ExportMode : 0/);
  assert.equal(run(state, "ps", "Test-Path HKLM:\\SOFTWARE\\Harborline").text, "True");
  assert.equal(run(state, "ps", "Test-Path HKLM:\\SOFTWARE\\Nope").text, "False");
  assert.match(run(state, "ps", "Get-ChildItem HKLM:\\SOFTWARE\\Harborline").text, /LedgerApp/);
  assert.equal(run(state, "ps", `Get-ItemPropertyValue -Path ${LEDGER} -Name ExportMode`).text, "0");
});

test("reg query reads keys, values and subkeys", () => {
  const state = createAccountingPc();
  const all = run(state, "cmd", "reg query HKLM\\Software\\Harborline\\LedgerApp").text;
  assert.match(all, /HKEY_LOCAL_MACHINE\\SOFTWARE\\Harborline\\LedgerApp/);
  assert.match(all, /ExportMode\s+REG_DWORD\s+0x0/);
  assert.match(all, /Version\s+REG_SZ\s+4\.2\.1/);
  assert.match(all, /LedgerApp\\Updates/);
  assert.match(run(state, "cmd", "reg query HKLM\\Software\\Harborline\\LedgerApp /v ExportMode").text, /ExportMode\s+REG_DWORD\s+0x0/);
  assert.match(run(state, "cmd", "reg query HKLM\\Software\\Harborline\\LedgerApp /v Missing").text, /unable to find the specified registry key or value/);
  assert.match(run(state, "cmd", "reg query HKLM\\Software\\Nope").text, /unable to find the specified registry key or value/);
});

test("learner completes the registry project with reg.exe", () => {
  let state = createAccountingPc();
  const exported = run(state, "cmd", "reg export HKLM\\Software\\Harborline\\LedgerApp C:\\Backup\\ledgerapp-before.reg");
  assert.match(exported.text, /The operation completed successfully\./);
  state = exported.state;
  const file = nodeAt(state, "C:\\Backup\\ledgerapp-before.reg");
  assert.match(file?.content ?? "", /^Windows Registry Editor Version 5\.00\r\n\r\n\[HKEY_LOCAL_MACHINE\\SOFTWARE\\Harborline\\LedgerApp\]/);
  assert.match(file?.content ?? "", /"ExportMode"=dword:00000000/);
  assert.match(file?.content ?? "", /"InstallDir"="C:\\\\Program Files\\\\Harborline\\\\Ledger"/);
  assert.match(file?.content ?? "", /\[HKEY_LOCAL_MACHINE\\SOFTWARE\\Harborline\\LedgerApp\\Updates\]/);
  assert.deepEqual(regTasks(state), { backup: true, rollback: true, setting: false, document: false });
  state = run(state, "cmd", "reg add HKLM\\Software\\Harborline\\LedgerApp /v ExportMode /t REG_DWORD /d 2 /f").state;
  assert.equal(state.registry[LEDGER].ExportMode, 2);
  assert.equal(regTasks(state).setting, true);
  state = run(state, "ps", `Set-Content C:\\Backup\\change-note.txt "ExportMode changed from 0 to 2 on ACCT-PC01. Undo: reg import C:\\Backup\\ledgerapp-before.reg"`).state;
  assert.deepEqual(regTasks(state), { backup: true, rollback: true, setting: true, document: true });
  const rolled = run(state, "cmd", "reg import C:\\Backup\\ledgerapp-before.reg");
  assert.match(rolled.text, /The operation completed successfully\./);
  assert.equal(rolled.state.registry[LEDGER].ExportMode, 0);
  assert.equal(regTasks(rolled.state).setting, false);
});

test("learner completes the registry project in PowerShell", () => {
  let state = createAccountingPc();
  state = run(state, "ps", `reg export "HKLM\\SOFTWARE\\Harborline\\LedgerApp" C:\\Backup\\before.reg`).state;
  const set = run(state, "ps", `Set-ItemProperty -Path ${LEDGER} -Name ExportMode -Value 2`);
  assert.equal(set.state.registry[LEDGER].ExportMode, 2);
  assert.equal(regTasks(set.state).setting, true);
  assert.equal(run(set.state, "ps", `Get-ItemPropertyValue -Path ${LEDGER} -Name ExportMode`).text, "2");
  const added = run(set.state, "ps", `New-ItemProperty -Path ${LEDGER} -Name Mode2 -Value 5 -PropertyType DWord`);
  assert.equal(added.state.registry[LEDGER].Mode2, 5);
  assert.match(run(added.state, "ps", `New-ItemProperty -Path ${LEDGER} -Name Mode2 -Value 6 -PropertyType DWord`).text, /already exists/);
  assert.equal(run(added.state, "ps", `New-ItemProperty -Path ${LEDGER} -Name Mode2 -Value 6 -PropertyType DWord -Force`).state.registry[LEDGER].Mode2, 6);
});

test("registry project: exporting after the change gives a rollback that does not roll back", () => {
  let state = createAccountingPc();
  state = run(state, "cmd", "reg add HKLM\\Software\\Harborline\\LedgerApp /v ExportMode /t REG_DWORD /d 2 /f").state;
  state = run(state, "cmd", "reg export HKLM\\Software\\Harborline\\LedgerApp C:\\Backup\\late.reg").state;
  assert.deepEqual(regTasks(state), { backup: true, rollback: false, setting: true, document: false });
});

test("registry project: common mistakes are not accepted", () => {
  const base = createAccountingPc();
  const asString = run(base, "ps", `Set-ItemProperty -Path ${LEDGER} -Name ExportMode -Value 2 -Type String`).state;
  assert.equal(asString.registry[LEDGER].ExportMode, "2");
  assert.equal(regTasks(asString).setting, false);
  const wrongKey = run(base, "cmd", "reg add HKLM\\Software\\Harborline\\Ledger /v ExportMode /t REG_DWORD /d 2 /f").state;
  assert.equal(regTasks(wrongKey).setting, false);
  assert.equal(wrongKey.registry[LEDGER].ExportMode, 0);
  const wrongValue = run(base, "cmd", "reg add HKLM\\Software\\Harborline\\LedgerApp /v ExportMode /t REG_DWORD /d 3 /f").state;
  assert.equal(regTasks(wrongValue).setting, false);
  const noForce = run(base, "cmd", "reg add HKLM\\Software\\Harborline\\LedgerApp /v ExportMode /t REG_DWORD /d 2");
  assert.equal(noForce.state.registry[LEDGER].ExportMode, 0);
  const missingFolder = run(base, "cmd", "reg export HKLM\\Software\\Harborline\\LedgerApp C:\\Nowhere\\a.reg");
  assert.match(missingFolder.text, /ERROR/);
  assert.match(run(base, "cmd", "reg export HKLM\\Software\\Nope C:\\Backup\\a.reg").text, /unable to find the specified registry key or value/);
  const emptyNote = run(base, "ps", "Set-Content C:\\Backup\\note.txt 'changed a setting'").state;
  assert.equal(regTasks(emptyNote).document, false);
  const notRegFile = run(base, "ps", `Set-Content C:\\Backup\\x.reg "hello"`).state;
  assert.match(run(notRegFile, "cmd", "reg import C:\\Backup\\x.reg").text, /ERROR/);
  assert.equal(regTasks(notRegFile).backup, false);
  assert.match(run(base, "cmd", "reg import C:\\Backup\\missing.reg").text, /cannot find the file/);
  assert.match(run(base, "cmd", "reg bogus").text, /Invalid syntax/);
});

test("regedit opens the Registry Editor and other machines keep their registry", () => {
  assert.equal(execCmd(createAccountingPc(), { cwd: "C:\\", now, history: [] }, "regedit").launch?.kind, "registry");
  assert.equal(execPowerShell(createAccountingPc(), { cwd: "C:\\", now, history: [] }, "regedit.exe").launch?.kind, "registry");
  assert.equal(Object.keys(createWindowsServer2025().registry).some((key) => key.includes("Harborline")), false);
  assert.equal(nodeAt(createWindowsServer2025(), "C:\\Backup"), null);
  const plain = reduce(createWindowsServer2025(), { type: "reg.set", path: "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem", name: "longpathsenabled", value: 1 });
  assert.equal(plain.registry["HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem"].LongPathsEnabled, 1);
});

function procNames(state: MachineState) {
  return (state.processes ?? []).map((item) => item.name);
}

test("slow server project starts with only the running checks passing", () => {
  const state = createSlowServer();
  assert.deepEqual(slowTasks(state), { stop: false, keep: true, "no-reboot": true, document: false });
  assert.equal(state.hostname, "INV01");
});

test("Get-Process lists the inventory server processes and sorts by CPU", () => {
  const state = createSlowServer();
  const all = run(state, "ps", "Get-Process").text;
  assert.match(all, /Handles\s+NPM\(K\)\s+PM\(K\)\s+WS\(K\)\s+CPU\(s\)\s+Id\s+SI ProcessName/);
  assert.match(all, /BatchExport/);
  const top = run(state, "ps", "Get-Process | Sort-Object CPU -Descending | Select-Object -First 3").text.split("\n").filter((line) => /\d\s+\d+\s+\d+\s+\w/.test(line));
  assert.equal(top.length, 3);
  assert.match(top[0], /BatchExport/);
  assert.match(top[1], /sqlservr/);
  const memory = run(state, "ps", "Get-Process | Sort-Object WS -Descending | Select-Object -First 1").text;
  assert.match(memory, /BatchExport/);
  assert.doesNotMatch(memory, /sqlservr/);
  const over = run(state, "ps", "Get-Process | Where-Object { $_.CPU -gt 1000 }").text;
  assert.match(over, /sqlservr/);
  assert.doesNotMatch(over, /svchost/);
  assert.match(run(state, "ps", "Get-Process -Name batchexport").text, /5812/);
  assert.match(run(state, "ps", "Get-Process -Id 5812 -IncludeUserName").text, /INV01\\jlindqvist/);
  assert.match(run(state, "ps", "Get-Process -Name nope").text, /Cannot find a process with the name "nope"/);
  assert.match(run(state, "ps", "Get-Process -Id 999").text, /Cannot find a process with the process identifier 999/);
  assert.match(run(state, "ps", "Get-Process | Sort-Object Bogus").text, /cannot be found/);
});

test("Get-Process keeps its default output on machines without a process list", () => {
  const text = run(createWindowsServer2025(), "ps", "Get-Process").text;
  assert.match(text, /ServerManager/);
  assert.match(run(createWindowsServer2025(), "cmd", "tasklist").text, /not recognized/);
});

test("tasklist shows memory and which service runs in which process", () => {
  const state = createSlowServer();
  const list = run(state, "cmd", "tasklist").text;
  assert.match(list, /Image Name\s+PID Session Name\s+Session#\s+Mem Usage/);
  assert.match(list, /BatchExport\.exe\s+5812 Console\s+2\s+6,402,000 K/);
  const services = run(state, "cmd", "tasklist /svc").text;
  assert.match(services, /sqlservr\.exe\s+2210 MSSQL\$INVENTORY/);
  assert.match(services, /BatchExport\.exe\s+5812 N\/A/);
  assert.match(run(state, "cmd", 'tasklist /fi "imagename eq batchexport.exe"').text, /5812/);
  assert.doesNotMatch(run(state, "cmd", 'tasklist /fi "pid eq 5812"').text, /sqlservr/);
  assert.match(run(state, "cmd", 'tasklist /fi "pid eq 1"').text, /No tasks are running which match/);
});

test("learner stops the runaway process with Stop-Process and documents it", () => {
  let state = createSlowServer();
  state = run(state, "ps", "Stop-Process -Id 5812").state;
  assert.equal(procNames(state).includes("BatchExport"), false);
  assert.equal(slowTasks(state).stop, true);
  assert.equal(slowTasks(state).keep, true);
  assert.equal(slowTasks(state)["no-reboot"], true);
  assert.equal(slowTasks(state).document, false);
  state = run(state, "ps", 'Set-Content C:\\Tickets\\INC-2009.txt "Cause: BatchExport.exe (PID 5812) used 87% CPU, 6 GB memory and heavy disk. It is a user process started by jlindqvist, not a service. Stopped it without a reboot."').state;
  assert.deepEqual(slowTasks(state), { stop: true, keep: true, "no-reboot": true, document: true });
});

test("learner stops the process by name or through the pipeline", () => {
  assert.equal(procNames(run(createSlowServer(), "ps", "Stop-Process -Name BatchExport").state).includes("BatchExport"), false);
  assert.equal(procNames(run(createSlowServer(), "ps", "Get-Process -Name BatchExport | Stop-Process").state).includes("BatchExport"), false);
  assert.equal(procNames(run(createSlowServer(), "ps", "Stop-Process 5812").state).includes("BatchExport"), false);
});

test("taskkill needs /F for the runaway process and reports errors the Windows way", () => {
  const state = createSlowServer();
  const soft = run(state, "cmd", "taskkill /PID 5812");
  assert.match(soft.text, /could not be terminated/);
  assert.match(soft.text, /can only be terminated forcefully \(with \/F option\)/);
  assert.equal(procNames(soft.state).includes("BatchExport"), true);
  const forced = run(state, "cmd", "taskkill /PID 5812 /F");
  assert.match(forced.text, /SUCCESS: The process with PID 5812 has been terminated\./);
  assert.equal(procNames(forced.state).includes("BatchExport"), false);
  const byImage = run(state, "cmd", "taskkill /IM batchexport.exe /F");
  assert.match(byImage.text, /SUCCESS: The process "BatchExport\.exe" with PID 5812 has been terminated\./);
  assert.match(run(state, "cmd", "taskkill /IM nope.exe /F").text, /The process "nope\.exe" not found/);
  assert.match(run(state, "cmd", "taskkill /PID 99999 /F").text, /The process "99999" not found/);
  assert.match(run(state, "cmd", "taskkill").text, /Invalid syntax/);
  assert.match(run(state, "cmd", "taskkill /PID abc /F").text, /Invalid argument/);
});

test("system processes cannot be stopped, and stopping the database fails the project", () => {
  const state = createSlowServer();
  assert.match(run(state, "ps", "Stop-Process -Name lsass -Force").text, /Cannot stop process "lsass \(684\)" because of the following error: Access is denied/);
  assert.match(run(state, "cmd", "taskkill /PID 4 /F").text, /Access is denied/);
  assert.equal(procNames(run(state, "ps", "Stop-Process -Id 684").state).includes("lsass"), true);
  const killedDatabase = run(run(state, "ps", "Stop-Process -Id 5812").state, "cmd", "taskkill /IM sqlservr.exe /F").state;
  assert.equal(slowTasks(killedDatabase).stop, true);
  assert.equal(slowTasks(killedDatabase).keep, false);
});

test("restarting the server fails the no-reboot task but the runaway process is still gone only if stopped", () => {
  const restarted = reduce(createSlowServer(), { type: "computer.restart" });
  assert.equal(slowTasks(restarted)["no-reboot"], false);
  assert.equal(restarted.restarts, 1);
  assert.equal(slowTasks(restarted).stop, false);
});

test("a vague note does not document the cause", () => {
  let state = run(createSlowServer(), "ps", "Stop-Process -Id 5812").state;
  state = run(state, "ps", 'Set-Content C:\\Tickets\\note.txt "fixed it"').state;
  assert.equal(slowTasks(state).document, false);
  state = run(state, "ps", 'Set-Content C:\\Tickets\\note.txt "the slow program was BatchExport"').state;
  assert.equal(slowTasks(state).document, false);
});

test("taskmgr opens Task Manager and the other machines are unchanged by the inventory server", () => {
  assert.deepEqual(resolveConsoleCommand("taskmgr"), { kind: "task-manager" });
  assert.equal(createWindowsServer2025().processes, undefined);
  assert.equal(createFileServer().processes, undefined);
});

function pcAction(state: MachineState, id: string, patch: Partial<Parameters<typeof applyFirmware>[1]>) {
  const pc = state.fleet!.find((item) => item.id === id)!;
  return reduce(state, { type: "pc.firmware", id, settings: { firmwareMode: pc.firmwareMode, tpmEnabled: pc.tpmEnabled, secureBoot: pc.secureBoot, bootOrder: [...pc.bootOrder], ...patch } });
}

function readyEligible(start: MachineState) {
  let state = start;
  for (const id of ["FD-01", "AC-01", "HR-01"]) state = pcAction(state, id, { firmwareMode: "UEFI", tpmEnabled: true, secureBoot: true, bootOrder: ["disk", "usb", "network"] });
  return state;
}

const GOOD_REPORT = "FD-02: replace, CPU is 7th generation and unsupported\r\nHR-02: replace, TPM is 1.2 not 2.0\r\nSA-01: replace, only 32 GB of storage\r\nFD-01, AC-01 and HR-01 are eligible.";

test("Windows 11 project starts with nothing done", () => {
  const state = createItLaptop();
  assert.deepEqual(winTasks(state), { inspect: false, uefi: false, security: false, boot: false, report: false });
  assert.equal(state.hostname, "IT-LAPTOP01");
  assert.equal(state.fleet?.length, 6);
  assert.ok(nodeAt(state, "C:\\IT"));
  assert.equal(createWindowsServer2025().fleet, undefined);
});

test("Windows 11 verdicts: three PCs pass and three fail for the right reason", () => {
  const verdicts = Object.fromEntries(createFleet().map((pc) => [pc.id, verdictFor(pc)]));
  assert.deepEqual(Object.keys(verdicts).filter((id) => verdicts[id].eligible), ["FD-01", "AC-01", "HR-01"]);
  assert.match(verdicts["FD-02"].reasons.join(), /CPU/);
  assert.match(verdicts["HR-02"].reasons.join(), /1\.2/);
  assert.match(verdicts["SA-01"].reasons.join(), /storage/);
  assert.equal(createFleet().find((pc) => pc.id === "HR-01")?.ramGb, 4);
});

test("firmware rules: Secure Boot needs UEFI, TPM needs hardware, boot names follow the mode", () => {
  const fleet = createFleet();
  const legacy = fleet.find((pc) => pc.id === "AC-01")!;
  const tryLegacy = applyFirmware(legacy, { firmwareMode: "Legacy", tpmEnabled: true, secureBoot: true, bootOrder: legacy.bootOrder });
  assert.equal(tryLegacy.secureBoot, false);
  assert.equal(tryLegacy.tpmEnabled, true);
  const noTpm = { ...fleet[0], tpm: "none" as const };
  assert.equal(applyFirmware(noTpm, { firmwareMode: "UEFI", tpmEnabled: true, secureBoot: true, bootOrder: noTpm.bootOrder }).tpmEnabled, false);
  assert.equal(applyFirmware(legacy, { firmwareMode: "UEFI", tpmEnabled: false, secureBoot: false, bootOrder: ["disk", "disk", "usb"] as never }).bootOrder?.join(), legacy.bootOrder.join());
  assert.equal(bootName("disk", "UEFI"), "Windows Boot Manager");
  assert.equal(bootName("disk", "Legacy"), "Hard Drive");
});

test("learner completes the Windows 11 project", () => {
  let state = createItLaptop();
  for (const pc of state.fleet!) state = reduce(state, { type: "pc.inspect", id: pc.id });
  assert.equal(winTasks(state).inspect, true);
  state = pcAction(state, "FD-01", { tpmEnabled: true, secureBoot: true, bootOrder: ["disk", "usb", "network"] });
  state = pcAction(state, "AC-01", { firmwareMode: "UEFI", tpmEnabled: true, secureBoot: true, bootOrder: ["disk", "usb", "network"] });
  assert.equal(winTasks(state).security, false);
  state = pcAction(state, "HR-01", { secureBoot: true });
  assert.deepEqual(winTasks(state), { inspect: true, uefi: true, security: true, boot: true, report: false });
  state = run(state, "ps", `Set-Content ${"C:\\IT\\windows-11-report.txt"} "${GOOD_REPORT.replace(/\r\n/g, '" ; Add-Content C:\\IT\\windows-11-report.txt "')}"`).state;
  assert.equal(winTasks(state).report, true);
});

test("Windows 11 project: common mistakes are not accepted", () => {
  const base = createItLaptop();
  const unsaved = reduce(base, { type: "pc.inspect", id: "FD-01" });
  assert.equal(winTasks(unsaved).inspect, false);
  const secureBootFirst = pcAction(base, "AC-01", { secureBoot: true, tpmEnabled: true });
  assert.equal(secureBootFirst.fleet!.find((pc) => pc.id === "AC-01")!.secureBoot, false);
  const touchedReplace = pcAction(readyEligible(base), "FD-02", { tpmEnabled: true, secureBoot: true });
  assert.deepEqual(winTasks(touchedReplace), { inspect: false, uefi: false, security: false, boot: false, report: false });
  const noBootFix = pcAction(pcAction(pcAction(base, "FD-01", { tpmEnabled: true, secureBoot: true }), "AC-01", { firmwareMode: "UEFI", tpmEnabled: true, secureBoot: true }), "HR-01", { secureBoot: true });
  assert.equal(winTasks(noBootFix).security, true);
  assert.equal(winTasks(noBootFix).boot, false);
  const noTpmOn = pcAction(readyEligible(base), "HR-01", { tpmEnabled: false });
  assert.equal(winTasks(noTpmOn).security, false);
  const tpmOnHr02 = pcAction(base, "HR-02", { tpmEnabled: true });
  assert.equal(tpmOnHr02.fleet!.find((pc) => pc.id === "HR-02")!.tpmEnabled, true);
});

test("Windows 11 report check", () => {
  const withReport = (text: string) => run(createItLaptop(), "ps", `Set-Content C:\\IT\\windows-11-report.txt '${text}'`).state;
  assert.equal(reportOk(createItLaptop()), false);
  assert.equal(reportOk(withReport("FD-02 replace CPU")), false);
  const lines = (rows: string[]) => {
    let state = createItLaptop();
    rows.forEach((row, index) => {
      state = run(state, "ps", `${index ? "Add-Content" : "Set-Content"} C:\\IT\\windows-11-report.txt '${row}'`).state;
    });
    return state;
  };
  assert.equal(reportOk(lines(["FD-02 replace: CPU too old", "HR-02 replace: TPM 1.2", "SA-01 replace: 32 GB storage"])), true);
  assert.equal(reportOk(lines(["FD-02 replace: CPU too old", "HR-02 replace: TPM 1.2"])), false);
  assert.equal(reportOk(lines(["FD-02 replace: CPU too old", "HR-02 replace: TPM 1.2", "SA-01 replace: 32 GB storage", "HR-01 replace: only 4 GB RAM"])), false);
  assert.equal(reportOk(lines(["FD-02 replace: CPU too old", "HR-02 replace: TPM 1.2", "SA-01 replace: 32 GB storage", "HR-01 ok, no need to replace"])), true);
  assert.equal(reportOk(lines(["FD-02 replace: RAM", "HR-02 replace: TPM 1.2", "SA-01 replace: 32 GB storage"])), false);
});

test("the other machines have no PC fleet", () => {
  assert.equal(createFrontDeskPc().fleet, undefined);
  assert.equal(createFileServer().fleet, undefined);
});


// ---------------------------------------------------------------- Task Scheduler project

const TASK_PROJECT = ["windows-administration", "windows-foundations", "scheduled-tasks", "automate-nightly-maintenance"] as const;

function taskMachine() {
  const project = findSimProject(...TASK_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

const GOOD_CREATE = 'schtasks /create /tn "\\Harborline\\CleanupTemp" /tr "powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\\Scripts\\Cleanup.ps1" /sc daily /st 02:00 /ru SYSTEM /rl HIGHEST';

test("task project starts with no tasks, history off and the scripts in place", () => {
  const { project, state } = taskMachine();
  assert.equal(project.tasks.every((task) => task.check(state) === false), true);
  assert.equal(state.hostname, "HBL-OPS01");
  assert.equal(lookup(state.fs, "C:\\Scripts\\Cleanup.ps1").node?.type, "file");
  assert.equal(lookup(state.fs, "C:\\Scripts\\Archive-Logs.ps1").node?.type, "file");
  assert.match(runCmd(state, "schtasks /query").lines.join("\n"), /no scheduled tasks/);
  assert.match(runCmd(state, "wevtutil gl Microsoft-Windows-TaskScheduler/Operational").lines.join("\n"), /enabled: false/);
});

test("schtasks /create makes the task in a new folder with the right settings", () => {
  const { project, state } = taskMachine();
  const made = runCmd(state, GOOD_CREATE);
  assert.deepEqual(made.lines, ['SUCCESS: The scheduled task "\\Harborline\\CleanupTemp" has successfully been created.']);
  const task = made.state.tasks?.[0];
  assert.equal(task?.path, "\\Harborline\\");
  assert.equal(task?.execute, "powershell.exe");
  assert.equal(task?.arguments, "-NoProfile -ExecutionPolicy Bypass -File C:\\Scripts\\Cleanup.ps1");
  assert.deepEqual(taskStates(project, made.state), { create: true, trigger: true, action: true, account: true, history: false });
  assert.match(runCmd(made.state, GOOD_CREATE).lines.join("\n"), /already exists/);
  assert.equal(runCmd(made.state, `${GOOD_CREATE} /f`).lines[0].startsWith("SUCCESS"), true);
});

test("schtasks accepts escaped quotes around the script path", () => {
  const { state } = taskMachine();
  const made = runCmd(state, 'schtasks /create /tn "\\Harborline\\CleanupTemp" /tr "powershell.exe -File \\"C:\\Scripts\\Cleanup.ps1\\"" /sc daily /st 02:00 /ru SYSTEM /rl HIGHEST');
  assert.equal(made.state.tasks?.[0].arguments, '-File "C:\\Scripts\\Cleanup.ps1"');
  assert.equal(findSimProject(...TASK_PROJECT)?.tasks.find((task) => task.id === "action")?.check(made.state), true);
});

test("schtasks /create rejects bad input", () => {
  const { state } = taskMachine();
  assert.match(runCmd(state, 'schtasks /create /tr "cmd.exe" /sc daily').lines.join("\n"), /Value expected for '\/tn'/);
  assert.match(runCmd(state, 'schtasks /create /tn X /sc daily').lines.join("\n"), /Value expected for '\/tr'/);
  assert.match(runCmd(state, 'schtasks /create /tn X /tr cmd.exe /sc fortnightly').lines.join("\n"), /Invalid value for \/SC/);
  assert.match(runCmd(state, 'schtasks /create /tn X /tr cmd.exe /sc daily /st 2am').lines.join("\n"), /Invalid value for \/ST/);
  assert.match(runCmd(state, 'schtasks /create /tn X /tr cmd.exe /sc daily /st 25:00').lines.join("\n"), /Invalid value for \/ST/);
  assert.match(runCmd(state, 'schtasks /create /tn X /tr cmd.exe /sc daily /ru nobody /rp x').lines.join("\n"), /No mapping between account names/);
  assert.match(runCmd(state, "schtasks /bogus").lines.join("\n"), /Invalid syntax/);
});

test("a task made without /ru runs as the signed-in user and fails the account check", () => {
  const { project, state } = taskMachine();
  const noPassword = runCmd(state, 'schtasks /create /tn "\\Harborline\\CleanupTemp" /tr "powershell.exe -File C:\\Scripts\\Cleanup.ps1" /sc daily /st 02:00');
  assert.match(noPassword.lines.join("\n"), /\/rp|\/it/);
  assert.equal(noPassword.state.tasks?.length, 0);
  const interactive = runCmd(state, 'schtasks /create /tn "\\Harborline\\CleanupTemp" /tr "powershell.exe -File C:\\Scripts\\Cleanup.ps1" /sc daily /st 02:00 /it');
  assert.equal(interactive.state.tasks?.[0].logon, "Interactive");
  assert.equal(taskStates(project, interactive.state).account, false);
  const withPassword = runCmd(state, 'schtasks /create /tn "\\Harborline\\CleanupTemp" /tr "powershell.exe -File C:\\Scripts\\Cleanup.ps1" /sc daily /st 02:00 /ru Administrator /rp "pw"');
  assert.equal(withPassword.state.tasks?.[0].logon, "Password");
  assert.equal(taskStates(project, withPassword.state).account, false);
});

test("the wrong time, no highest privileges and a wrong script each fail their own check", () => {
  const { project, state } = taskMachine();
  const late = runCmd(state, GOOD_CREATE.replace("02:00", "14:00"));
  assert.deepEqual(taskStates(project, late.state), { create: true, trigger: false, action: true, account: true, history: false });
  const limited = runCmd(state, GOOD_CREATE.replace(" /rl HIGHEST", ""));
  assert.equal(limited.state.tasks?.[0].runLevel, "Limited");
  assert.equal(taskStates(project, limited.state).account, false);
  const wrongScript = runCmd(state, GOOD_CREATE.replace("Cleanup.ps1", "Archive-Logs.ps1"));
  assert.equal(taskStates(project, wrongScript.state).action, false);
  const wrongFolder = runCmd(state, GOOD_CREATE.replace("\\Harborline\\CleanupTemp", "CleanupTemp"));
  assert.equal(taskStates(project, wrongFolder.state).create, false);
  const weekly = runCmd(state, GOOD_CREATE.replace("daily", "weekly"));
  assert.equal(taskStates(project, weekly.state).trigger, false);
  const noTime = runCmd(state, GOOD_CREATE.replace(" /st 02:00", ""));
  assert.equal(taskStates(project, noTime.state).trigger, false);
});

test("schtasks /query shows the task in table, list and xml form", () => {
  const { state } = taskMachine();
  const made = runCmd(state, GOOD_CREATE).state;
  const table = runCmd(made, "schtasks /query /tn \\Harborline\\CleanupTemp").lines.join("\n");
  assert.match(table, /Folder: \\Harborline/);
  assert.match(table, /CleanupTemp\s+3\/16\/2026 2:00:00 AM\s+Ready/);
  const list = runCmd(made, 'schtasks /query /tn "\\Harborline\\CleanupTemp" /v /fo list').lines.join("\n");
  assert.match(list, /TaskName:\s+\\Harborline\\CleanupTemp/);
  assert.match(list, /Run As User:\s+SYSTEM/);
  assert.match(list, /Last Result:\s+267011/);
  assert.match(list, /Schedule Type:\s+Daily/);
  const xml = runCmd(made, 'schtasks /query /tn "\\Harborline\\CleanupTemp" /xml').lines.join("\n");
  assert.match(xml, /<UserId>S-1-5-18<\/UserId>/);
  assert.match(xml, /<RunLevel>HighestAvailable<\/RunLevel>/);
  assert.match(runCmd(made, "schtasks /query /tn Nope").lines.join("\n"), /cannot find the file/);
});

test("running the task records history only while history is on", () => {
  const { project, state } = taskMachine();
  const made = runCmd(state, GOOD_CREATE).state;
  const early = runCmd(made, 'schtasks /run /tn "\\Harborline\\CleanupTemp"');
  assert.deepEqual(early.lines, ['SUCCESS: Attempted to run the scheduled task "\\Harborline\\CleanupTemp".']);
  assert.equal(early.state.tasks?.[0].lastResult, 0);
  assert.equal(early.state.taskEvents?.length, 0);
  assert.equal(taskStates(project, early.state).history, false);
  const on = runCmd(early.state, "wevtutil sl Microsoft-Windows-TaskScheduler/Operational /e:true");
  assert.deepEqual(on.lines, []);
  assert.match(runCmd(on.state, "wevtutil gl Microsoft-Windows-TaskScheduler/Operational").lines.join("\n"), /enabled: true/);
  // History is on but the earlier run left no events, so the run has to be repeated.
  assert.equal(taskStates(project, on.state).history, false);
  const again = runCmd(on.state, 'schtasks /run /tn "\\Harborline\\CleanupTemp"');
  assert.deepEqual(again.state.taskEvents?.map((event) => event.id), [100, 200, 201, 102]);
  assert.equal(taskStates(project, again.state).history, true);
  const events = runCmd(again.state, "wevtutil qe Microsoft-Windows-TaskScheduler/Operational /c:2 /rd:true /f:text").lines.join("\n");
  assert.match(events, /Event ID: 102/);
  assert.match(events, /Event ID: 201/);
  assert.match(events, /with return code 0/);
  assert.match(runCmd(on.state, "wevtutil qe Microsoft-Windows-TaskScheduler/Operational").lines.join("\n"), /^$/);
  assert.match(runCmd(state, "wevtutil gl Nope/Log").lines.join("\n"), /could not be found/);
});

test("the script path decides the result of a run", () => {
  const { state } = taskMachine();
  let current = runCmd(state, "wevtutil sl Microsoft-Windows-TaskScheduler/Operational /e:true").state;
  const make = (name: string, action: string) => {
    current = runCmd(current, `schtasks /create /tn "\\Harborline\\${name}" /tr "${action}" /sc daily /st 02:00 /ru SYSTEM /rl HIGHEST`).state;
    current = runCmd(current, `schtasks /run /tn "\\Harborline\\${name}"`).state;
    return current.tasks?.find((task) => task.name === name);
  };
  assert.equal(make("Missing", "powershell.exe -File C:\\Scripts\\Nope.ps1")?.lastResult, 1);
  assert.equal(make("Direct", "C:\\Scripts\\Cleanup.ps1")?.lastResult, 0x800700c1);
  assert.equal(make("NoExe", "C:\\Tools\\gone.exe")?.lastResult, 0x80070002);
  assert.equal(make("Fine", "powershell.exe -File C:\\Scripts\\Cleanup.ps1")?.lastResult, 0);
  const failed = runCmd(current, "wevtutil qe Microsoft-Windows-TaskScheduler/Operational /f:text").lines.join("\n");
  assert.match(failed, /Event ID: 101/);
  assert.match(failed, /Event ID: 203/);
  const info = runCmd(current, 'schtasks /query /tn "\\Harborline\\Direct" /v /fo list').lines.join("\n");
  assert.match(info, /Last Result:\s+2147942593/);
});

test("schtasks /delete needs /f and removes the task", () => {
  const { state } = taskMachine();
  const made = runCmd(state, GOOD_CREATE).state;
  assert.match(runCmd(made, 'schtasks /delete /tn "\\Harborline\\CleanupTemp"').lines.join("\n"), /\/f/);
  const gone = runCmd(made, 'schtasks /delete /tn "\\Harborline\\CleanupTemp" /f');
  assert.match(gone.lines[0], /^SUCCESS: The scheduled task .* was successfully deleted\.$/);
  assert.equal(gone.state.tasks?.length, 0);
  assert.match(runCmd(gone.state, 'schtasks /delete /tn "\\Harborline\\CleanupTemp" /f').lines.join("\n"), /cannot find the file/);
});

test("a learner completes the task project with PowerShell cmdlets", () => {
  const { project, state } = taskMachine();
  let current = state;
  const run = (line: string) => {
    const result = ps(current, "C:\\", line);
    current = result.state;
    return result.lines.join("\n");
  };
  run('$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File C:\\Scripts\\Cleanup.ps1"');
  run("$trigger = New-ScheduledTaskTrigger -Daily -At 2am");
  run("$principal = New-ScheduledTaskPrincipal -UserId SYSTEM -LogonType ServiceAccount -RunLevel Highest");
  const registered = run('Register-ScheduledTask -TaskName CleanupTemp -TaskPath "\\Harborline" -Action $action -Trigger $trigger -Principal $principal');
  assert.match(registered, /TaskPath\s+TaskName\s+State/);
  assert.match(registered, /\\Harborline\\\s+CleanupTemp\s+Ready/);
  assert.deepEqual(taskStates(project, current), { create: true, trigger: true, action: true, account: true, history: false });
  assert.match(run("Get-ScheduledTaskInfo -TaskName CleanupTemp"), /LastTaskResult\s+: 267011/);
  run("wevtutil sl Microsoft-Windows-TaskScheduler/Operational /e:true");
  assert.equal(run("Start-ScheduledTask -TaskName CleanupTemp -TaskPath '\\Harborline\\'"), "");
  assert.match(run("Get-ScheduledTaskInfo -TaskName CleanupTemp -TaskPath \\Harborline\\"), /LastTaskResult\s+: 0/);
  assert.match(run("Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational' -MaxEvents 4"), /201\s+Information\s+Task Scheduler successfully completed/);
  assert.equal(project.tasks.every((task) => task.check(current)), true);
  assert.match(run("Get-ScheduledTask -TaskName CleanupTemp"), /\\Harborline\\\s+CleanupTemp\s+Ready/);
  assert.match(run("Get-ScheduledTask -TaskName Cleanup* | Format-List *"), /RunLevel\s+: Highest/);
});

test("Register-ScheduledTask works inline, with -User and -RunLevel, and with a piped Start", () => {
  const { project, state } = taskMachine();
  let current = state;
  const run = (line: string) => {
    const result = ps(current, "C:\\", line);
    current = result.state;
    return result.lines.join("\n");
  };
  run('Register-ScheduledTask -TaskName CleanupTemp -TaskPath \\Harborline\\ -Action (New-ScheduledTaskAction -Execute powershell.exe -Argument "-File C:\\Scripts\\Cleanup.ps1") -Trigger (New-ScheduledTaskTrigger -Daily -At "02:00") -User SYSTEM -RunLevel Highest');
  assert.equal(project.tasks.filter((task) => task.id !== "history").every((task) => task.check(current)), true);
  run("wevtutil sl Microsoft-Windows-TaskScheduler/Operational /e:true");
  run("Get-ScheduledTask -TaskName CleanupTemp -TaskPath \\Harborline\\ | Start-ScheduledTask");
  assert.equal(taskStates(project, current).history, true);
  assert.match(run("Get-ScheduledTask -TaskName CleanupTemp | Get-ScheduledTaskInfo"), /LastTaskResult\s+: 0/);
  assert.match(run("Register-ScheduledTask -TaskName CleanupTemp -TaskPath \\Harborline\\ -Action (New-ScheduledTaskAction -Execute cmd.exe)"), /already exists/);
  run("Unregister-ScheduledTask -TaskName CleanupTemp -TaskPath \\Harborline\\ -Confirm:$false");
  assert.equal(current.tasks?.length, 0);
});

test("PowerShell task cmdlets report their mistakes", () => {
  const { state } = taskMachine();
  assert.match(ps(state, "C:\\", "New-ScheduledTaskAction").lines.join("\n"), /missing mandatory parameters: Execute/);
  assert.match(ps(state, "C:\\", "New-ScheduledTaskTrigger -Daily").lines.join("\n"), /missing mandatory parameters: At/);
  assert.match(ps(state, "C:\\", "New-ScheduledTaskTrigger -At 2am").lines.join("\n"), /Parameter set cannot be resolved/);
  assert.match(ps(state, "C:\\", "New-ScheduledTaskTrigger -Daily -At lunch").lines.join("\n"), /not a valid time/);
  assert.match(ps(state, "C:\\", "New-ScheduledTaskPrincipal -UserId SYSTEM -RunLevel Admin").lines.join("\n"), /RunLevel/);
  assert.match(ps(state, "C:\\", "New-ScheduledTaskPrincipal -UserId SYSTEM -Bogus 1").lines.join("\n"), /parameter cannot be found/);
  assert.match(ps(state, "C:\\", "Register-ScheduledTask -TaskName X").lines.join("\n"), /missing mandatory parameters: Action/);
  assert.match(ps(state, "C:\\", "Register-ScheduledTask -TaskName X -Action $nothing").lines.join("\n"), /not a scheduled task action/);
  assert.match(ps(state, "C:\\", "Get-ScheduledTask -TaskName Nope").lines.join("\n"), /No MSFT_ScheduledTask objects found with property 'TaskName' equal to 'Nope'/);
  assert.match(ps(state, "C:\\", "Start-ScheduledTask -TaskName Nope").lines.join("\n"), /No MSFT_ScheduledTask objects found/);
  assert.match(ps(state, "C:\\", "Start-ScheduledTask").lines.join("\n"), /missing mandatory parameters: TaskName/);
  assert.match(ps(state, "C:\\", "Get-WinEvent -LogName Microsoft-Windows-TaskScheduler/Operational").lines.join("\n"), /No events were found/);
  assert.match(ps(state, "C:\\", "Get-WinEvent -LogName Nope").lines.join("\n"), /not an event log/);
  const withUser = ps(state, "C:\\", "Register-ScheduledTask -TaskName Mine -Action (New-ScheduledTaskAction -Execute cmd.exe) -User Administrator");
  assert.equal(withUser.state.tasks?.[0].logon, "Interactive");
  assert.match(ps(state, "C:\\", "Register-ScheduledTask -TaskName Mine -Action (New-ScheduledTaskAction -Execute cmd.exe) -User ghost").lines.join("\n"), /No mapping between account names/);
});

test("schtasks and wevtutil work from PowerShell and tasks survive a restart", () => {
  const { project, state } = taskMachine();
  const made = ps(state, "C:\\", GOOD_CREATE);
  assert.match(made.lines.join("\n"), /SUCCESS/);
  const restarted = restartMachine(made.state);
  assert.equal(restarted.tasks?.length, 1);
  assert.equal(taskStates(project, restarted).account, true);
  assert.match(ps(restarted, "C:\\", "wevtutil gl Microsoft-Windows-TaskScheduler/Operational").lines.join("\n"), /enabled: false/);
  assert.match(runCmd(restarted, "help").lines.join("\n"), /SCHTASKS/);
});

const workstationProject = findSimProject("windows-administration", "windows-foundations", "windows-configuration", "configure-a-workstation-to-standard");

function workstationTasks(state: MachineState) {
  return Object.fromEntries((workstationProject?.tasks ?? []).map((task) => [task.id, task.check(state)]));
}

const DONE_ALL = { path: true, performance: true, pagefile: true, console: true, dump: true };

test("workstation project is registered and starts with nothing done", () => {
  assert.ok(workstationProject);
  assert.equal(workstationProject?.tasks.length, 5);
  const state = createNewWorkstation();
  assert.equal(state.hostname, "LENA-PC");
  assert.deepEqual(workstationTasks(state), { path: false, performance: false, pagefile: false, console: false, dump: false });
  assert.equal(nodeAt(state, "C:\\Tools")?.type, "directory");
});

test("setx /M changes the machine PATH but not the running session", () => {
  const state = createNewWorkstation();
  const result = run(state, "cmd", 'setx PATH "%PATH%;C:\\Tools" /M');
  assert.match(result.text, /SUCCESS: Specified value was saved\./);
  assert.equal(machinePath(result.state), "C:\\Windows\\system32;C:\\Windows;C:\\Tools");
  assert.equal(workstationTasks(result.state).path, true);
  assert.equal(run(result.state, "ps", "$env:PATH").text, "C:\\Windows\\system32;C:\\Windows");
});

test("setx without /M only changes the user variables, which the project does not accept", () => {
  const result = run(createNewWorkstation(), "cmd", "setx PATH C:\\Tools");
  assert.equal(workstationTasks(result.state).path, false);
  assert.equal(result.state.registry[USER_ENV_KEY].PATH, "C:\\Tools");
  assert.equal(machinePath(result.state), "C:\\Windows\\system32;C:\\Windows");
});

test("replacing the machine PATH with only C:\\Tools fails the check", () => {
  const result = run(createNewWorkstation(), "cmd", "setx PATH C:\\Tools /M");
  assert.equal(workstationTasks(result.state).path, false);
});

test("setx rejects bad syntax", () => {
  assert.match(run(createNewWorkstation(), "cmd", "setx PATH").text, /Invalid syntax/);
  assert.match(run(createNewWorkstation(), "ps", "setx").text, /Invalid syntax/);
});

test("[Environment] reads and writes the machine PATH", () => {
  const state = createNewWorkstation();
  assert.equal(run(state, "ps", '[Environment]::GetEnvironmentVariable("Path","Machine")').text, "C:\\Windows\\system32;C:\\Windows");
  const set = run(state, "ps", '[Environment]::SetEnvironmentVariable("Path", "C:\\Windows\\system32;C:\\Windows;C:\\Tools", "Machine")');
  assert.equal(workstationTasks(set.state).path, true);
  const user = run(state, "ps", '[Environment]::SetEnvironmentVariable("Path", "C:\\Tools", "User")');
  assert.equal(workstationTasks(user.state).path, false);
  assert.equal(run(user.state, "ps", '[Environment]::GetEnvironmentVariable("Path","User")').text, "C:\\Tools");
});

test("Set-ItemProperty edits the machine PATH and reads it back", () => {
  const state = createNewWorkstation();
  const set = run(state, "ps", `Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment" -Name Path -Value "C:\\Windows\\system32;C:\\Windows;C:\\Tools"`);
  assert.equal(workstationTasks(set.state).path, true);
  assert.match(run(set.state, "ps", `Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment" -Name Path`).text, /C:\\Tools/);
});

test("reg add writes registry values with reg.exe syntax", () => {
  const state = createNewWorkstation();
  const noForce = run(state, "cmd", 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CrashControl" /v CrashDumpEnabled /t REG_DWORD /d 3');
  assert.match(noForce.text, /overwrite\(Yes\/No\)/);
  assert.equal(workstationTasks(noForce.state).dump, false);
  const forced = run(state, "cmd", 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CrashControl" /v CrashDumpEnabled /t REG_DWORD /d 3 /f');
  assert.match(forced.text, /The operation completed successfully\./);
  assert.equal(forced.state.registry[CRASH_KEY].CrashDumpEnabled, 3);
  assert.equal(workstationTasks(forced.state).dump, true);
  assert.match(run(forced.state, "cmd", 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CrashControl" /v CrashDumpEnabled').text, /CrashDumpEnabled\s+REG_DWORD\s+0x3/);
  assert.match(run(state, "cmd", 'reg query "HKLM\\SOFTWARE\\Nope"').text, /unable to find the specified registry key/);
  assert.match(run(state, "cmd", "reg add").text, /Invalid syntax/);
  assert.match(run(state, "cmd", 'reg add "HKXX\\Nope" /v a /d b').text, /ERROR/);
  assert.match(run(state, "cmd", 'reg add "HKLM\\SOFTWARE\\Contoso" /v a /t REG_BAD /d b /f').text, /Invalid syntax/);
});

test("any dump type other than a small memory dump fails the check", () => {
  for (const value of [0, 1, 2, 7]) {
    const state = reduce(createNewWorkstation(), { type: "reg.set", path: CRASH_KEY, name: "CrashDumpEnabled", value });
    assert.equal(workstationTasks(state).dump, false);
  }
});

test("page file task needs automatic management, not a custom size", () => {
  const custom = reduce(createNewWorkstation(), { type: "reg.set", path: MEMORY_KEY, name: "PagingFiles", value: "C:\\pagefile.sys 8192 8192" });
  assert.equal(workstationTasks(custom).pagefile, false);
  const managed = reduce(createNewWorkstation(), { type: "reg.set", path: MEMORY_KEY, name: "PagingFiles", value: "?:\\pagefile.sys" });
  assert.equal(workstationTasks(managed).pagefile, true);
});

function performanceDone(state: MachineState) {
  let next = reduce(state, { type: "reg.set", path: VISUAL_KEY, name: "VisualFXSetting", value: 3 });
  for (const [path, name, value] of [
    ["HKCU:\\Control Panel\\Desktop\\WindowMetrics", "MinAnimate", "0"],
    ["HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", "TaskbarAnimations", 0],
    ["HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced", "ListviewShadow", 0],
  ] as const) next = reduce(next, { type: "reg.set", path, name, value });
  return next;
}

test("performance task needs custom visual effects with only smooth fonts on", () => {
  const done = performanceDone(createNewWorkstation());
  assert.equal(workstationTasks(done).performance, true);
  // Best performance (2) also turns smooth fonts off, so the learner must tick it again.
  const best = reduce(reduce(done, { type: "reg.set", path: VISUAL_KEY, name: "VisualFXSetting", value: 2 }), { type: "reg.set", path: "HKCU:\\Control Panel\\Desktop", name: "FontSmoothing", value: "0" });
  assert.equal(workstationTasks(best).performance, false);
  const animated = reduce(done, { type: "reg.set", path: "HKCU:\\Control Panel\\Desktop\\WindowMetrics", name: "MinAnimate", value: "1" });
  assert.equal(workstationTasks(animated).performance, false);
  assert.equal(workstationTasks(createNewWorkstation()).performance, false);
});

test("a saved console must name Services, Event Viewer and Disk Management", () => {
  const save = (names: string[], file = "C:\\Users\\Administrator\\Documents\\Admin.msc") =>
    applyFs(createNewWorkstation(), { type: "fs.write", path: file, cwd: "C:\\", content: consoleContent(names) }, "2026-12-05T12:00:00.000Z").state;
  assert.equal(workstationTasks(save(["Services", "Event Viewer", "Disk Management"])).console, true);
  assert.equal(workstationTasks(save(["Services", "Event Viewer", "Disk Management", "Device Manager"], "C:\\Admin.MSC")).console, true);
  assert.equal(workstationTasks(save(["Services", "Event Viewer"])).console, false);
  assert.equal(workstationTasks(save(["Services", "Event Viewer", "Disk Management"], "C:\\Admin.txt")).console, false);
});

test("the workstation project is complete when every setting is changed", () => {
  let state = performanceDone(createNewWorkstation());
  state = run(state, "cmd", 'setx PATH "%PATH%;C:\\Tools" /M').state;
  state = run(state, "cmd", 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\CrashControl" /v CrashDumpEnabled /t REG_DWORD /d 3 /f').state;
  state = run(state, "ps", `Set-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management" PagingFiles "?:\\pagefile.sys"`).state;
  state = applyFs(state, { type: "fs.write", path: "C:\\Admin.msc", cwd: "C:\\", content: consoleContent(["Services", "Event Viewer", "Disk Management"]) }, "2026-12-05T12:00:00.000Z").state;
  assert.deepEqual(workstationTasks(state), DONE_ALL);
});

test("console shortcuts open the admin tools", () => {
  assert.deepEqual(cmd(createNewWorkstation(), "C:\\", "mmc").launch, { kind: "mmc" });
  assert.deepEqual(ps(createNewWorkstation(), "C:\\", "services.msc").launch, { kind: "mmc", snapins: ["Services"] });
  assert.deepEqual(cmd(createNewWorkstation(), "C:\\", "SystemPropertiesAdvanced").launch, { kind: "system", tab: "advanced" });
});

test("the other machines have no workstation settings", () => {
  assert.equal(createWindowsServer2025().registry[MACHINE_ENV_KEY], undefined);
  assert.equal(createFrontDeskPc().registry[CRASH_KEY], undefined);
});

// ---------------------------------------------------------------- Software management project

const SOFTWARE_PROJECT = ["windows-administration", "core-systems-administration", "software-management", "roll-out-a-business-application"] as const;

function softwareMachine() {
  const project = findSimProject(...SOFTWARE_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

function softwareStates(project: NonNullable<ReturnType<typeof findSimProject>>, state: MachineState) {
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function psRun(state: MachineState, line: string) {
  const result = ps(state, "C:\\Users\\Administrator", line);
  return { state: result.state, text: textOf(result.lines) };
}

const OLD_MSI = "C:\\Deploy\\Archive\\ExpenseTrack-2.4.1.msi";
const NEW_MSI = "C:\\Deploy\\ExpenseTrack-3.2.msi";

test("software project starts with old ExpenseTrack on two PCs and nothing done", () => {
  const { project, state } = softwareMachine();
  assert.equal(state.hostname, "FIN-PC01");
  assert.deepEqual(softwareStates(project, state), { uninstall: false, install: false, winget: false, deploy: false, verify: false, document: false });
  const listed = psRun(state, "Get-Package -Name ExpenseTrack");
  assert.match(listed.text, /Name\s+Version\s+Source\s+ProviderName/);
  assert.match(listed.text, /ExpenseTrack\s+2\.4\.1\s+msi/);
  assert.match(psRun(state, "Get-Package -Name Nothing*").text, /No package found for 'Nothing\*'/);
  assert.equal(lookup(state.fs, NEW_MSI).node?.type, "file");
});

test("msiexec /x removes the old version by package file or by product code", () => {
  const { state } = softwareMachine();
  const byFile = cmd(state, "C:\\", `msiexec /x ${OLD_MSI} /qn`);
  assert.deepEqual(byFile.lines, []);
  assert.equal(psRun(byFile.state, "Get-Package -Name ExpenseTrack*").text.includes("No package found"), true);
  const byCode = psRun(state, "msiexec /x {7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162} /qn");
  assert.equal(byCode.text, "");
  assert.equal(byCode.state.software?.programs.some((item) => item.name === "ExpenseTrack"), false);
  const again = psRun(byCode.state, "msiexec /x {7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162} /qn");
  assert.equal(again.state.software?.programs.length, byCode.state.software?.programs.length);
});

test("msiexec /i installs ExpenseTrack 3.2 and a wizard install is not silent", () => {
  const { project, state } = softwareMachine();
  const removed = psRun(state, `msiexec /x ${OLD_MSI} /qn`).state;
  const wizard = psRun(removed, `msiexec /i ${NEW_MSI}`);
  assert.equal(softwareStates(project, wizard.state).install, false);
  assert.equal(wizard.state.software?.programs.find((item) => item.name === "ExpenseTrack")?.interactive, true);
  const quiet = psRun(removed, `msiexec /i ${NEW_MSI} /qn /norestart`);
  assert.equal(quiet.text, "");
  assert.deepEqual(softwareStates(project, quiet.state), { uninstall: true, install: true, winget: false, deploy: false, verify: false, document: false });
  assert.match(psRun(quiet.state, "Get-Package -Name ExpenseTrack").text, /ExpenseTrack\s+3\.2\.0\s+msi/);
});

test("msiexec keeps both versions when the old one is not removed, and a missing file installs nothing", () => {
  const { project, state } = softwareMachine();
  const both = psRun(state, `msiexec /i ${NEW_MSI} /qn`).state;
  assert.equal(both.software?.programs.filter((item) => item.name === "ExpenseTrack").length, 2);
  assert.equal(softwareStates(project, both).uninstall, false);
  assert.equal(softwareStates(project, both).install, false);
  const missing = psRun(state, "msiexec /i C:\\Deploy\\Nope.msi /qn");
  assert.equal(missing.state.software?.programs.length, state.software?.programs.length);
  const process = psRun(state, "$p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList '/i C:\\Deploy\\Nope.msi /qn'");
  assert.equal(psRun(process.state, "$p.ExitCode").text, "1619");
  const ok = psRun(state, `$p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList '/i ${NEW_MSI} /qn /norestart'`);
  assert.equal(psRun(ok.state, "$p.ExitCode").text, "0");
  assert.equal(ok.state.software?.programs.some((item) => item.version === "3.2.0"), true);
});

test("msiexec writes a verbose log when asked", () => {
  const { state } = softwareMachine();
  const done = psRun(state, `msiexec /i ${NEW_MSI} /qn /l*v C:\\Deploy\\install.log`);
  const log = lookup(done.state.fs, "C:\\Deploy\\install.log").node;
  assert.equal(log?.type, "file");
  assert.match(log?.type === "file" ? log.content ?? "" : "", /Installation completed successfully/);
});

test("winget installs, lists and refuses ambiguous or missing packages", () => {
  const { project, state } = softwareMachine();
  const found = psRun(state, "winget search sumatra");
  assert.match(found.text, /Name\s+Id\s+Version\s+Source/);
  assert.match(found.text, /SumatraPDF\s+SumatraPDF\.SumatraPDF/);
  const installed = psRun(state, "winget install --id SumatraPDF.SumatraPDF --exact --silent --accept-package-agreements --accept-source-agreements");
  assert.match(installed.text, /Found SumatraPDF \[SumatraPDF\.SumatraPDF\] Version/);
  assert.match(installed.text, /Successfully installed$/);
  assert.equal(softwareStates(project, installed.state).winget, true);
  assert.match(psRun(installed.state, "winget list --id SumatraPDF.SumatraPDF").text, /SumatraPDF\s+SumatraPDF\.SumatraPDF\s+3\.5\.2\s+winget/);
  assert.match(psRun(installed.state, "winget install --id SumatraPDF.SumatraPDF -e").text, /No available upgrade found/);
  assert.equal(psRun(state, "winget install --id Nothing.Here -e").text, "No package found matching input criteria.");
  assert.match(psRun(state, "winget install 7").text, /Found 7-Zip|Multiple packages/);
  assert.match(psRun(state, "winget install a").text, /Multiple packages found matching input criteria/);
  const removed = psRun(installed.state, "winget uninstall --id SumatraPDF.SumatraPDF");
  assert.match(removed.text, /Successfully uninstalled/);
  assert.equal(softwareStates(project, removed.state).winget, false);
  assert.match(psRun(removed.state, "winget uninstall --id SumatraPDF.SumatraPDF").text, /No installed package found/);
  assert.match(cmd(state, "C:\\", "winget source list").lines.join("\n"), /winget\s+https:\/\/cdn\.winget\.microsoft\.com\/cache/);
  assert.equal(cmd(state, "C:\\", "winget --version").lines[0], "v1.9.25200");
});

test("Get-Package output can be filtered and Win32_Product lists MSI products", () => {
  const { state } = softwareMachine();
  assert.match(psRun(state, "Get-Package | Where-Object { $_.Name -like 'Expense*' } | Select-Object Name, Version").text, /ExpenseTrack\s+2\.4\.1/);
  const products = psRun(state, "Get-CimInstance Win32_Product").text;
  assert.match(products, /7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162/);
  assert.equal(products.includes("Microsoft Edge"), false);
});

test("Get-Package piped to Uninstall-Package removes an MSI program", () => {
  const { state } = softwareMachine();
  const removed = psRun(state, "Get-Package -Name ExpenseTrack | Uninstall-Package");
  assert.equal(removed.state.software?.programs.some((item) => item.name === "ExpenseTrack"), false);
  assert.match(removed.text, /ExpenseTrack\s+2\.4\.1/);
});

test("Invoke-Command runs on other PCs and results name the PC", () => {
  const { state } = softwareMachine();
  const names = psRun(state, "Invoke-Command -ComputerName FIN-PC02, FIN-PC03 -ScriptBlock { $env:COMPUTERNAME }");
  assert.deepEqual(names.text.split("\n"), ["FIN-PC02", "FIN-PC03"]);
  const listed = psRun(state, "Invoke-Command -ComputerName FIN-PC02,FIN-PC03 -ScriptBlock { Get-Package -Name 'ExpenseTrack*' }").text;
  assert.match(listed, /PSComputerName/);
  assert.match(listed, /PSComputerName\s*: FIN-PC02/);
  assert.equal(listed.includes("FIN-PC03"), false);
  assert.match(psRun(state, "Invoke-Command -ComputerName FIN-PC99 -ScriptBlock { hostname }").text, /\[FIN-PC99\] Connecting to remote server FIN-PC99 failed/);
  assert.equal(psRun(state, "$env:COMPUTERNAME").text, "FIN-PC01");
});

test("remote installs need the installer staged, a share path fails and winget is not available", () => {
  const { state } = softwareMachine();
  const local = psRun(state, `Invoke-Command -ComputerName FIN-PC03 -ScriptBlock { msiexec /i ${NEW_MSI} /qn }`);
  assert.equal(local.state.software?.pcs.find((pc) => pc.name === "FIN-PC03")?.programs.some((item) => item.name === "ExpenseTrack"), false);
  const share = psRun(state, "Invoke-Command -ComputerName FIN-PC03 -ScriptBlock { msiexec /i \\\\FIN-PC01\\Deploy\\ExpenseTrack-3.2.msi /qn }");
  assert.equal(share.state.software?.pcs.find((pc) => pc.name === "FIN-PC03")?.programs.some((item) => item.name === "ExpenseTrack"), false);
  const winget = psRun(state, "Invoke-Command -ComputerName FIN-PC03 -ScriptBlock { winget list }");
  assert.match(winget.text, /The term 'winget' is not recognized/);
  const missing = psRun(state, "Copy-Item C:\\Deploy\\Nope.msi -Destination \\\\FIN-PC03\\C$\\Temp\\");
  assert.match(missing.text, /Cannot find path/);
  assert.match(psRun(state, `Copy-Item ${NEW_MSI} -Destination \\\\FIN-PC77\\C$\\Temp\\`).text, /network path was not found/);
  const staged = psRun(state, `Copy-Item ${NEW_MSI} -Destination \\\\FIN-PC03\\C$\\Temp\\`);
  assert.equal(staged.text, "");
  const noUi = psRun(staged.state, "Invoke-Command -ComputerName FIN-PC03 -ScriptBlock { msiexec /i C:\\Temp\\ExpenseTrack-3.2.msi }");
  assert.equal(noUi.state.software?.pcs.find((pc) => pc.name === "FIN-PC03")?.programs.some((item) => item.name === "ExpenseTrack"), false);
  const installed = psRun(staged.state, "Invoke-Command -ComputerName FIN-PC03 -ScriptBlock { msiexec /i C:\\Temp\\ExpenseTrack-3.2.msi /qn /norestart }");
  assert.equal(installed.state.software?.pcs.find((pc) => pc.name === "FIN-PC03")?.programs.some((item) => item.version === "3.2.0"), true);
  assert.equal(installed.state.software?.programs.some((item) => item.version === "3.2.0"), false);
  assert.equal(installed.state.hostname, "FIN-PC01");
});

test("a learner completes the roll out", () => {
  const { project, state: start } = softwareMachine();
  let state = start;
  const step = (line: string) => {
    const result = psRun(state, line);
    state = result.state;
    return result.text;
  };
  step(`msiexec /x ${OLD_MSI} /qn`);
  assert.equal(softwareStates(project, state).uninstall, true);
  step(`msiexec /i ${NEW_MSI} /qn /norestart`);
  step("winget install --id SumatraPDF.SumatraPDF --exact --silent --accept-package-agreements --accept-source-agreements");
  step("$pcs = Get-Content C:\\Deploy\\finance-pcs.txt");
  assert.equal(state.psVars?.pcs?.items.length, 3);
  const others = ["FIN-PC02", "FIN-PC03"];
  for (const pc of others) step(`Copy-Item ${NEW_MSI} -Destination \\\\${pc}\\C$\\Temp\\`);
  step("Invoke-Command -ComputerName FIN-PC02 -ScriptBlock { msiexec /x {7F3C2A10-5B6D-4E21-9A8C-1D2E3F405162} /qn }");
  assert.equal(softwareStates(project, state).deploy, false);
  step("Invoke-Command -ComputerName FIN-PC02, FIN-PC03 -ScriptBlock { msiexec /i C:\\Temp\\ExpenseTrack-3.2.msi /qn /norestart }");
  assert.equal(softwareStates(project, state).deploy, true);
  assert.equal(softwareStates(project, state).verify, false);
  step("Get-Package -Name ExpenseTrack");
  step("Invoke-Command -ComputerName FIN-PC02, FIN-PC03 -ScriptBlock { Get-Package -Name ExpenseTrack }");
  assert.equal(softwareStates(project, state).verify, true);
  assert.equal(softwareStates(project, state).document, false);
  state = applyFs(state, { type: "fs.create", path: "C:\\Deploy\\install-notes.txt", cwd: "C:\\", item: "file", content: `msiexec /i ${NEW_MSI} /qn /norestart` }, now.toISOString()).state;
  assert.deepEqual(softwareStates(project, state), { uninstall: true, install: true, winget: true, deploy: true, verify: true, document: true });
});

test("software project common mistakes do not pass", () => {
  const { project, state } = softwareMachine();
  // Notes without a silent switch do not count as documentation.
  const loose = applyFs(state, { type: "fs.create", path: "C:\\Deploy\\install-notes.txt", cwd: "C:\\", item: "file", content: "I ran the installer." }, now.toISOString()).state;
  assert.equal(softwareStates(project, loose).document, false);
  // Installing a second time does not duplicate the program.
  const once = psRun(state, `msiexec /i ${NEW_MSI} /qn`).state;
  const twice = psRun(once, `msiexec /i ${NEW_MSI} /qn`).state;
  assert.equal(twice.software?.programs.length, once.software?.programs.length);
  // Checking the version before the last change does not count as confirming.
  let late = psRun(state, `msiexec /x ${OLD_MSI} /qn`).state;
  late = psRun(late, `msiexec /i ${NEW_MSI} /qn`).state;
  late = psRun(late, "Get-Package -Name ExpenseTrack").state;
  assert.equal(isVerifiedOn(late, "FIN-PC01"), true);
  late = psRun(late, `msiexec /x ${NEW_MSI} /qn`).state;
  assert.equal(isVerifiedOn(late, "FIN-PC01"), false);
  assert.match(psRun(state, "msiexec /i").text, /^$/);
});

function isVerifiedOn(state: MachineState, host: string) {
  return Boolean(state.software?.verified.includes(host));
}

test("software commands do nothing on machines without software state", () => {
  const state = createWindowsServer2025();
  assert.match(psRun(state, "winget list").text, /not recognized/);
  assert.match(psRun(state, "Get-Package").text, /not recognized|Get-Package/);
});

// ---------------------------------------------------------------- Windows networking project

const NETWORK_PROJECT = ["windows-administration", "core-systems-administration", "windows-networking", "configure-networking-for-a-new-office"] as const;

function networkMachine() {
  const project = findSimProject(...NETWORK_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

const NEW_PLAN = "Servers 10.20.30.10-10.20.30.29\nPrinters 10.20.30.30 - 10.20.30.49\nDHCP pool 10.20.30.100-199";

function writePlan(state: MachineState, content: string) {
  return applyFs(state, { type: "fs.create", path: "C:\\IT\\address-plan.txt", cwd: "C:\\", item: "file", content, force: true }, now.toISOString()).state;
}

test("network project starts on the old network with nothing done", () => {
  const { project, state } = networkMachine();
  assert.equal(state.hostname, "HQ-FS01");
  assert.equal(state.adapters[0].ipv4, "10.0.10.20");
  assert.deepEqual(softwareStates(project, state), { plan: false, ipv6: false, gateway: false, adapter: false, dns: false });
  assert.match(psRun(state, "Get-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6").text, /ms_tcpip6\s+True/);
});

test("a learner completes the network project with PowerShell", () => {
  const { project, state } = networkMachine();
  let current = psRun(state, "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.20.30.20 -PrefixLength 24 -DefaultGateway 10.20.30.1").state;
  current = psRun(current, "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10,10.20.30.11").state;
  current = writePlan(current, NEW_PLAN);
  assert.deepEqual(softwareStates(project, current), { plan: true, ipv6: true, gateway: true, adapter: true, dns: true });
  assert.match(psRun(current, "ping 10.20.30.1").text, /Received = 4/);
  assert.match(psRun(current, "Test-Connection 10.20.30.10").text, /10\.20\.30\.10/);
  assert.match(psRun(current, "ipconfig /all").text, /10\.20\.30\.20/);
});

test("a learner completes the network project through the network settings window actions and pings from cmd", () => {
  const { project, state } = networkMachine();
  const adapter = structuredClone(state);
  const done = reduce(reduce(adapter, { type: "net.configure", alias: "Ethernet", dhcp: false, address: "10.20.30.20", prefix: 24, gateway: "10.20.30.1" }), { type: "net.configure", alias: "Ethernet", dns: ["10.20.30.10", "10.20.30.11"] });
  assert.equal(softwareStates(project, done).adapter, true);
  assert.match(textOf(cmd(done, "C:\\", "ping 10.20.30.11").lines), /Reply from 10\.20\.30\.11/);
});

test("network project mistakes are not counted", () => {
  const { project, state } = networkMachine();
  const wrongMask = psRun(state, "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.20.30.20 -PrefixLength 16 -DefaultGateway 10.20.30.1").state;
  assert.equal(softwareStates(project, wrongMask).adapter, false);
  const wrongGateway = psRun(state, "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.20.30.20 -PrefixLength 24 -DefaultGateway 10.20.30.254").state;
  assert.equal(softwareStates(project, wrongGateway).gateway, false);
  const swapped = psRun(state, "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.20.30.11,10.20.30.10").state;
  assert.equal(softwareStates(project, swapped).dns, false);
  const oneServer = psRun(state, "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").state;
  assert.equal(softwareStates(project, oneServer).dns, false);
  const dhcp = psRun(state, "Set-NetIPInterface -InterfaceAlias Ethernet -Dhcp Enabled").state;
  assert.equal(softwareStates(project, dhcp).adapter, false);
  assert.equal(softwareStates(project, writePlan(state, "Servers 10.20.30.10-10.20.30.29")).plan, false);
  assert.equal(softwareStates(project, writePlan(state, "Servers 10.0.10.10-29\nPrinters 10.0.10.30-49\nDHCP 10.0.10.100-199")).plan, false);
});

test("turning IPv6 off fails the IPv6 check and turning it back on passes", () => {
  const { project, state } = networkMachine();
  const moved = psRun(state, "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.20.30.20 -PrefixLength 24 -DefaultGateway 10.20.30.1").state;
  assert.equal(softwareStates(project, moved).ipv6, true);
  const off = psRun(moved, "Disable-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6");
  assert.equal(off.text, "");
  assert.match(psRun(off.state, "Get-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6").text, /ms_tcpip6\s+False/);
  assert.equal(softwareStates(project, off.state).ipv6, false);
  assert.equal(softwareStates(project, psRun(off.state, "Enable-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6").state).ipv6, true);
  assert.match(psRun(state, "Disable-NetAdapterBinding -Name Nope -ComponentID ms_tcpip6").text, /No MSFT_NetAdapter objects found/);
  assert.match(psRun(state, "Disable-NetAdapterBinding -Name Ethernet").text, /ComponentID/);
  assert.match(psRun(state, "Get-NetAdapterBinding").text, /ms_tcpip\s+True/);
});

test("ping on the office network only works from a matching subnet", () => {
  const { state } = networkMachine();
  assert.match(psRun(state, "ping 10.0.10.1").text, /Received = 4/);
  assert.match(psRun(state, "ping 10.20.30.1").text, /Received = 0/);
  const moved = psRun(state, "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.20.30.20 -PrefixLength 24 -DefaultGateway 10.20.30.1").state;
  assert.match(psRun(moved, "ping 10.20.30.1").text, /Received = 4/);
  assert.match(psRun(moved, "ping 10.0.10.1").text, /Received = 0/);
  assert.match(psRun(moved, "ping 10.20.30.77").text, /Received = 0/);
  assert.match(psRun(moved, "ping 10.20.30.20").text, /Received = 4/);
});

test("machines without an office network keep the default ping behavior", () => {
  assert.match(psRun(createWindowsServer2025(), "ping 10.0.10.1").text, /Received = 4/);
});

// ---------------------------------------------------------------- Windows network troubleshooting project

const TROUBLE_PROJECT = ["windows-administration", "core-systems-administration", "network-troubleshooting", "restore-connectivity-for-a-department"] as const;

function troubleMachine() {
  const project = findSimProject(...TROUBLE_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

function writeNotes(state: MachineState, content: string) {
  return applyFs(state, { type: "fs.create", path: "C:\\IT\\diagnosis.txt", cwd: "C:\\", item: "file", content, force: true }, now.toISOString()).state;
}

const GOOD_NOTES = "ping 10.0.20.30: replies, local network is fine\nping 10.0.10.20: destination host unreachable\nipconfig: default gateway is 10.0.20.254, should be 10.0.20.1";

function fixGateway(state: MachineState) {
  const removed = psRun(state, "Remove-NetRoute -DestinationPrefix 0.0.0.0/0").state;
  return psRun(removed, "New-NetRoute -DestinationPrefix 0.0.0.0/0 -InterfaceAlias Ethernet -NextHop 10.0.20.1").state;
}

test("troubleshooting project starts broken with the local network working", () => {
  const { project, state } = troubleMachine();
  assert.equal(state.hostname, "WH-PC04");
  assert.deepEqual(softwareStates(project, state), { gateway: false, fileserver: false, internet: false, notes: false });
  assert.match(psRun(state, "ping 127.0.0.1").text, /Received = 4/);
  assert.match(psRun(state, "ping 10.0.20.57").text, /Received = 4/);
  assert.match(psRun(state, "ping 10.0.20.30").text, /Received = 4/);
  assert.match(psRun(state, "ping 10.0.20.1").text, /Received = 4/);
  assert.match(psRun(state, "ipconfig").text, /Default Gateway[ .]*: 10\.0\.20\.254/);
});

test("pinging past the broken gateway gets destination host unreachable and names do not resolve", () => {
  const { state } = troubleMachine();
  const far = psRun(state, "ping 10.0.10.20").text;
  assert.match(far, /Reply from 10\.0\.20\.57: Destination host unreachable\./);
  assert.match(far, /Ping statistics for 10\.0\.10\.20/);
  assert.match(textOf(cmd(state, "C:\\", "ping 8.8.8.8").lines), /Destination host unreachable/);
  assert.match(psRun(state, "ping hq-fs01").text, /could not find host hq-fs01/);
  assert.match(psRun(state, "ping 10.0.20.99").text, /Request timed out/);
});

test("tracert stops at the first hop when the gateway is wrong and shows two hops when it works", () => {
  const { state } = troubleMachine();
  const broken = psRun(state, "tracert -d 10.0.10.20").text;
  assert.match(broken, /Tracing route to 10\.0\.10\.20 over a maximum of 30 hops/);
  assert.match(broken, /1\s+10\.0\.20\.57\s+reports: Destination host unreachable\./);
  assert.match(textOf(cmd(state, "C:\\", "tracert 10.0.10.20").lines), /Destination host unreachable/);
  const fixed = fixGateway(state);
  const good = psRun(fixed, "tracert 10.0.10.20").text;
  assert.match(good, /1\s+<1 ms\s+<1 ms\s+<1 ms\s+10\.0\.20\.1/);
  assert.match(good, /2\s+1 ms\s+1 ms\s+1 ms\s+10\.0\.10\.20/);
  assert.match(good, /Trace complete\./);
  assert.match(psRun(fixed, "tracert hq-fs01").text, /Tracing route to hq-fs01\.corp\.local \[10\.0\.10\.20\]/);
  assert.match(psRun(state, "tracert").text, /Usage: tracert/);
  assert.match(psRun(state, "tracert 10.0.20.30").text, /1\s+<1 ms\s+<1 ms\s+<1 ms\s+10\.0\.20\.30/);
  assert.match(psRun(state, "tracert 192.168.99.9").text, /30\s+\*\s+\*\s+\*\s+Request timed out/);
});

test("nslookup times out while the gateway is wrong and answers once it is fixed", () => {
  const { state } = troubleMachine();
  const broken = psRun(state, "nslookup hq-fs01").text;
  assert.match(broken, /DNS request timed out\./);
  assert.match(broken, /Server:\s+UnKnown/);
  assert.match(broken, /\*\*\* Request to UnKnown timed-out/);
  const fixed = fixGateway(state);
  const good = textOf(cmd(fixed, "C:\\", "nslookup hq-fs01").lines);
  assert.match(good, /Server:\s+dc01\.corp\.local/);
  assert.match(good, /Address:\s+10\.0\.10\.10/);
  assert.match(good, /Name:\s+hq-fs01\.corp\.local/);
  assert.match(good, /Address:\s+10\.0\.10\.20/);
  assert.doesNotMatch(good, /Non-authoritative/);
  assert.match(psRun(fixed, "nslookup www.example.com").text, /Non-authoritative answer:/);
  assert.match(psRun(fixed, "nslookup nosuchhost").text, /can't find nosuchhost: Non-existent domain/);
  assert.match(psRun(fixed, "nslookup 10.0.10.20").text, /Name:\s+hq-fs01\.corp\.local/);
  assert.match(psRun(fixed, "nslookup 10.9.9.9").text, /can't find 10\.9\.9\.9: Non-existent domain/);
  assert.match(psRun(fixed, "nslookup hq-fs01 10.0.10.11").text, /Server:\s+dc02\.corp\.local/);
  assert.match(psRun(fixed, "nslookup").text, /Interactive nslookup is not supported/);
});

test("netstat shows the stuck connection to the file server until the gateway is fixed", () => {
  const { state } = troubleMachine();
  const broken = psRun(state, "netstat -n").text;
  assert.match(broken, /Active Connections/);
  assert.match(broken, /TCP\s+10\.0\.20\.57:50123\s+10\.0\.10\.20:445\s+SYN_SENT/);
  assert.doesNotMatch(broken, /LISTENING/);
  const fixed = fixGateway(state);
  assert.match(psRun(fixed, "netstat -n").text, /10\.0\.10\.20:445\s+ESTABLISHED/);
  const all = psRun(fixed, "netstat -ano").text;
  assert.match(all, /State\s+PID/);
  assert.match(all, /0\.0\.0\.0:445\s+0\.0\.0\.0:0\s+LISTENING\s+4/);
  assert.match(all, /10\.0\.10\.20:445\s+ESTABLISHED\s+4/);
  assert.match(textOf(cmd(fixed, "C:\\", "netstat -an").lines), /LISTENING/);
  const named = psRun(fixed, "netstat").text;
  assert.match(named, /WH-PC04:50123\s+hq-fs01:microsoft-ds\s+ESTABLISHED/);
  assert.match(psRun(fixed, "netstat -r").text, /not supported/);
});

test("a learner completes the troubleshooting project with PowerShell", () => {
  const { project, state } = troubleMachine();
  let current = fixGateway(state);
  assert.deepEqual(softwareStates(project, current), { gateway: true, fileserver: true, internet: true, notes: false });
  assert.match(psRun(current, "ping 10.0.10.20").text, /Received = 4/);
  assert.match(psRun(current, "ping hq-fs01").text, /Pinging hq-fs01\.corp\.local \[10\.0\.10\.20\] with 32 bytes of data:/);
  assert.match(psRun(current, "ping 8.8.8.8").text, /Reply from 8\.8\.8\.8/);
  current = writeNotes(current, GOOD_NOTES);
  assert.deepEqual(softwareStates(project, current), { gateway: true, fileserver: true, internet: true, notes: true });
});

test("a learner completes the troubleshooting project through the network settings window and DHCP", () => {
  const { project, state } = troubleMachine();
  const gui = reduce(structuredClone(state), { type: "net.configure", alias: "Ethernet", gateway: "10.0.20.1" });
  assert.equal(softwareStates(project, gui).gateway, true);
  assert.equal(softwareStates(project, gui).fileserver, true);
  const dhcp = psRun(state, "Set-NetIPInterface -InterfaceAlias Ethernet -Dhcp Enabled").state;
  assert.equal(softwareStates(project, dhcp).gateway, true);
  assert.equal(softwareStates(project, dhcp).internet, true);
});

test("troubleshooting project mistakes are not counted", () => {
  const { project, state } = troubleMachine();
  const wrong = fixWith(state, "10.0.20.2");
  assert.equal(softwareStates(project, wrong).gateway, false);
  assert.equal(softwareStates(project, wrong).fileserver, false);
  const off = fixWith(state, "10.0.10.1");
  assert.equal(softwareStates(project, off).fileserver, false);
  const removed = psRun(state, "Remove-NetRoute -DestinationPrefix 0.0.0.0/0").state;
  assert.equal(softwareStates(project, removed).fileserver, false);
  assert.match(psRun(removed, "ping 10.0.10.20").text, /Destination host unreachable/);
  const wrongAddress = psRun(fixGateway(state), "New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 10.0.20.58 -PrefixLength 24 -DefaultGateway 10.0.20.1").state;
  assert.equal(softwareStates(project, wrongAddress).gateway, false);
  assert.equal(softwareStates(project, writeNotes(state, "ping failed")).notes, false);
  assert.equal(softwareStates(project, writeNotes(state, "fixed it\nall good\ndone")).notes, false);
  assert.equal(softwareStates(project, writeNotes(state, "ping 10.0.10.20 failed\nthe gateway was wrong")).notes, false);
  assert.equal(softwareStates(project, writeNotes(state, GOOD_NOTES)).gateway, false);
});

function fixWith(state: MachineState, gateway: string) {
  const removed = psRun(state, "Remove-NetRoute -DestinationPrefix 0.0.0.0/0").state;
  return psRun(removed, `New-NetRoute -DestinationPrefix 0.0.0.0/0 -NextHop ${gateway}`).state;
}

test("New-NetRoute checks its input and will not stack a second default route", () => {
  const { state } = troubleMachine();
  assert.match(psRun(state, "New-NetRoute -DestinationPrefix 0.0.0.0/0 -NextHop 10.0.20.1").text, /default route already exists/);
  const removed = psRun(state, "Remove-NetRoute -DestinationPrefix 0.0.0.0/0").state;
  assert.match(psRun(removed, "New-NetRoute").text, /DestinationPrefix/);
  assert.match(psRun(removed, "New-NetRoute -DestinationPrefix 10.1.0.0/16 -NextHop 10.0.20.1").text, /Only the default route/);
  assert.match(psRun(removed, "New-NetRoute -DestinationPrefix 0.0.0.0/0 -NextHop nonsense").text, /not a valid IPv4 address/);
  assert.match(psRun(removed, "New-NetRoute -DestinationPrefix 0.0.0.0/0").text, /NextHop/);
});

test("the new network commands do nothing special on machines without a network model", () => {
  const plain = createWindowsServer2025();
  assert.match(psRun(plain, "ping 10.0.10.1").text, /Received = 4/);
  assert.match(psRun(plain, "ping somehost").text, /Request timed out/);
  assert.match(psRun(plain, "nslookup somehost").text, /No response from server/);
  assert.doesNotMatch(psRun(plain, "netstat -an").text, /SYN_SENT|ESTABLISHED/);
  assert.match(psRun(plain, "tracert 10.0.10.1").text, /10\.0\.10\.1/);
});

function driverMachine() {
  const project = findSimProject("windows-administration", "core-systems-administration", "driver-management", "recover-from-a-bad-driver-update");
  assert.ok(project);
  return { project: project!, state: project!.machine.create() };
}

function driverStates(project: NonNullable<ReturnType<typeof findSimProject>>, state: MachineState) {
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("the warehouse PC has no network while the bad driver is installed", () => {
  const { state } = driverMachine();
  assert.equal(state.hostname, "WH-SHIP01");
  assert.equal(psRun(state, "Get-NetAdapter").text, "");
  assert.equal(psRun(state, "Get-NetIPConfiguration").text, "");
  assert.doesNotMatch(cmd(state, "C:\\", "ipconfig").lines.join("\n"), /Ethernet adapter/);
  assert.match(cmd(state, "C:\\", "ping 10.0.10.1").lines.join("\n"), /100% loss/);
  assert.match(psRun(state, "Test-Connection 10.0.10.1").text, /failed/);
});

test("Get-PnpDevice and PnPUtil show the device with the problem", () => {
  const { state } = driverMachine();
  const listed = psRun(state, "Get-PnpDevice -Class Net").text;
  assert.match(listed, /Error\s+Net\s+Realtek PCIe GbE Family Controller/);
  assert.match(psRun(state, "Get-PnpDevice -Status Error").text, /Realtek PCIe GbE/);
  assert.doesNotMatch(psRun(state, "Get-PnpDevice -Status Error").text, /Graphics/);
  assert.match(psRun(state, "Get-PnpDevice | Where-Object Status -eq 'OK'").text, /UHD Graphics/);
  assert.match(psRun(state, "Get-PnpDevice -Class Nope").text, /No matching/);
  const problems = cmd(state, "C:\\", "pnputil /enum-devices /problem").lines.join("\n");
  assert.match(problems, /Problem Code:\s+10 \(0xA\)/);
  assert.match(problems, /Driver Name:\s+oem17\.inf/);
  assert.doesNotMatch(problems, /UHD Graphics/);
  const all = cmd(state, "C:\\", "pnputil /enum-devices /class Net").lines.join("\n");
  assert.match(all, /Status:\s+Problem/);
  const entity = psRun(state, "Get-CimInstance Win32_PnPEntity | Where-Object ConfigManagerErrorCode -ne 0").text;
  assert.match(entity, /Realtek PCIe GbE/);
});

test("the driver version, date and store are visible", () => {
  const { state } = driverMachine();
  const signed = psRun(state, "Get-CimInstance Win32_PnPSignedDriver | Where-Object DeviceClass -eq 'NET' | Select-Object DeviceName, DriverVersion, DriverDate, InfName").text;
  assert.match(signed, /10\.75\.1204\.2026/);
  assert.match(signed, /12\/4\/2026/);
  assert.match(signed, /oem17\.inf/);
  const store = cmd(state, "C:\\", "pnputil /enum-drivers").lines.join("\n");
  assert.match(store, /Published Name:\s+oem4\.inf/);
  assert.match(store, /Published Name:\s+oem17\.inf/);
  assert.match(store, /Driver Version:\s+10\/08\/2024 10\.68\.1008\.2024/);
  assert.match(cmd(state, "C:\\", "pnputil /enum-drivers /class Display").lines.join("\n"), /igdlh64\.inf/);
  assert.doesNotMatch(cmd(state, "C:\\", "pnputil /enum-drivers /class Display").lines.join("\n"), /netrtl64/);
  assert.match(psRun(state, "Get-WindowsDriver -Online").text, /ProviderName\s*: Realtek/);
  assert.match(psRun(state, "Get-WindowsDriver").text, /missing mandatory parameters: Online/);
  assert.match(psRun(state, "pnputil /enum-drivers").text, /oem17\.inf/);
  assert.match(cmd(state, "C:\\", "driverquery /si").lines.join("\n"), /Realtek PCIe GbE Family Controller\s+oem17\.inf\s+TRUE/);
});

test("deleting the bad driver package rolls the device back to the older driver", () => {
  const { state } = driverMachine();
  const refused = cmd(state, "C:\\", "pnputil /delete-driver oem17.inf");
  assert.match(refused.lines.join("\n"), /presently installed/);
  assert.equal(refused.state.drivers?.devices[0].driver, "oem17.inf");
  assert.match(cmd(state, "C:\\", "pnputil /delete-driver oem99.inf /uninstall /force").lines.join("\n"), /cannot find the file/);
  const done = cmd(state, "C:\\", "pnputil /delete-driver oem17.inf /uninstall /force");
  assert.match(done.lines.join("\n"), /Driver package deleted successfully/);
  assert.equal(done.state.drivers?.devices[0].driver, "oem4.inf");
  assert.equal(done.state.drivers?.packages.some((item) => item.published === "oem17.inf"), false);
  assert.match(psRun(done.state, "Get-PnpDevice -Class Net").text, /OK\s+Net/);
  assert.match(cmd(done.state, "C:\\", "ping 10.0.10.1").lines.join("\n"), /0% loss/);
  assert.match(cmd(done.state, "C:\\", "ipconfig").lines.join("\n"), /Ethernet adapter/);
  assert.match(psRun(done.state, "Get-NetAdapter").text, /Up/);
});

test("deleting the old package, or only forcing, leaves the card without a working driver", () => {
  const { state } = driverMachine();
  const wrong = cmd(state, "C:\\", "pnputil /delete-driver oem4.inf /uninstall /force").state;
  assert.equal(wrong.drivers?.devices[0].driver, "oem17.inf");
  assert.match(cmd(wrong, "C:\\", "pnputil /delete-driver oem4.inf").lines.join("\n"), /cannot find the file/);
  const forced = cmd(state, "C:\\", "pnputil /delete-driver oem17.inf /force").state;
  assert.equal(forced.drivers?.devices[0].driver, null);
  assert.match(cmd(forced, "C:\\", "pnputil /enum-devices /problem").lines.join("\n"), /Problem Code:\s+28 \(0x1C\)/);
  const scanned = cmd(forced, "C:\\", "pnputil /scan-devices");
  assert.match(scanned.lines.join("\n"), /Scan complete/);
  assert.equal(scanned.state.drivers?.devices[0].driver, "oem4.inf");
  // No driver is left once both network packages are gone.
  const none = cmd(cmd(state, "C:\\", "pnputil /delete-driver oem4.inf /uninstall /force").state, "C:\\", "pnputil /delete-driver oem17.inf /uninstall /force").state;
  assert.equal(none.drivers?.devices[0].driver, null);
  assert.equal(psRun(none, "Get-NetAdapter").text, "");
});

test("pnputil and driverquery do nothing on machines without driver state", () => {
  const state = createWindowsServer2025();
  assert.match(cmd(state, "C:\\", "pnputil /enum-drivers").lines.join("\n"), /not recognized/);
  assert.match(cmd(state, "C:\\", "driverquery").lines.join("\n"), /not recognized/);
  assert.match(psRun(state, "Get-PnpDevice").text, /not recognized/);
  assert.match(cmd(driverMachine().state, "C:\\", "pnputil").lines.join("\n"), /Usage/);
  assert.match(cmd(driverMachine().state, "C:\\", "pnputil /bogus").lines.join("\n"), /Unknown command/);
});

test("a learner completes the bad driver recovery", () => {
  const { project, state: start } = driverMachine();
  let state = start;
  const step = (line: string) => {
    state = psRun(state, line).state;
  };
  assert.deepEqual(driverStates(project, state), { find: false, version: false, store: false, rollback: false, block: false, signing: false });
  step("Get-PnpDevice -Status Error");
  assert.equal(driverStates(project, state).find, true);
  step("Get-CimInstance Win32_PnPSignedDriver");
  assert.equal(driverStates(project, state).version, true);
  // Signing checked while the bad driver is still installed does not count.
  assert.equal(driverStates(project, state).signing, false);
  step("pnputil /enum-drivers");
  assert.equal(driverStates(project, state).store, true);
  step("pnputil /delete-driver oem17.inf /uninstall /force");
  assert.equal(driverStates(project, state).rollback, true);
  assert.equal(driverStates(project, state).block, false);
  assert.equal(driverStates(project, state).signing, false);
  step("Set-ItemProperty -Path HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate -Name ExcludeWUDriversInQualityUpdate -Value 1 -Type DWord");
  assert.equal(driverStates(project, state).block, true);
  state = cmd(state, "C:\\", "driverquery /si").state;
  assert.deepEqual(driverStates(project, state), { find: true, version: true, store: true, rollback: true, block: true, signing: true });
});

test("driver project common mistakes do not pass", () => {
  const { project, state } = driverMachine();
  // Looking at signing before the fix does not count, and the policy alone does not roll back.
  const early = cmd(state, "C:\\", "driverquery /si").state;
  assert.equal(driverStates(project, early).signing, false);
  const policy = cmd(state, "C:\\", "reg add HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate /v ExcludeWUDriversInQualityUpdate /t REG_DWORD /d 1 /f").state;
  assert.equal(driverStates(project, policy).block, true);
  assert.equal(driverStates(project, policy).rollback, false);
  // The device search setting also blocks driver downloads from Windows Update.
  const search = cmd(state, "C:\\", "reg add HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DriverSearching /v SearchOrderConfig /t REG_DWORD /d 0 /f").state;
  assert.equal(driverStates(project, search).block, true);
  // A different value does not.
  const off = cmd(state, "C:\\", "reg add HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate /v ExcludeWUDriversInQualityUpdate /t REG_DWORD /d 0 /f").state;
  assert.equal(driverStates(project, off).block, false);
  // Removing the other devices' drivers does not fix the network.
  const display = cmd(state, "C:\\", "pnputil /delete-driver oem9.inf /uninstall /force").state;
  assert.equal(driverStates(project, display).rollback, false);
  assert.equal(display.drivers?.devices[0].driver, "oem17.inf");
});

const SHARING_PROJECT = ["windows-administration", "core-systems-administration", "file-and-printer-sharing", "set-up-shared-files-and-printing"] as const;

function sharingTasks(state: MachineState) {
  const project = findSimProject(...SHARING_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const SHARE_STEPS = [
  'New-SmbShare -Name Marketing -Path D:\\Marketing -ChangeAccess Marketing',
  "icacls D:\\Marketing /grant Marketing:(OI)(CI)M",
];
const DRIVE_STEP = "net use M: \\\\HQ-FS01\\Marketing /persistent:yes";
const PRINTER_STEPS = [
  "Add-PrinterPort -Name IP_10.0.20.40 -PrinterHostAddress 10.0.20.40",
  'Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName IP_10.0.20.40',
  "Set-Printer -Name MKT-PRN01 -Shared $true -ShareName MKT-PRN01",
];
const CONNECT_STEP = "Add-Printer -ConnectionName \\\\HQ-FS01\\MKT-PRN01";

test("sharing project starts with nothing done", () => {
  const state = createPrintFileServer();
  assert.equal(state.hostname, "HQ-FS01");
  assert.deepEqual(sharingTasks(state), { share: false, permissions: false, drive: false, printer: false, deploy: false });
  assert.ok(findSimProject(...SHARING_PROJECT));
  const shares = run(state, "ps", "Get-SmbShare").text;
  assert.match(shares, /ADMIN\$\s+\*\s+C:\\Windows\s+Remote Admin/);
  assert.match(shares, /D\$\s+\*\s+D:\\\s+Default share/);
  assert.doesNotMatch(shares, /Marketing/);
  assert.match(run(state, "ps", "Get-Printer").text, /Microsoft Print to PDF/);
});

test("learner completes the sharing project in PowerShell", () => {
  let state = createPrintFileServer();
  let out = run(state, "ps", SHARE_STEPS[0]);
  assert.match(out.text, /Marketing\s+\*\s+D:\\Marketing/);
  state = out.state;
  assert.equal(sharingTasks(state).share, true);
  assert.equal(sharingTasks(state).permissions, false);
  assert.match(run(state, "ps", "Get-SmbShareAccess -Name Marketing").text, /Marketing\s+\*\s+HQ-FS01\\Marketing\s+Allow\s+Change/);
  state = run(state, "cmd", SHARE_STEPS[1]).state;
  assert.equal(sharingTasks(state).permissions, true);
  out = run(state, "ps", "New-PSDrive -Name M -PSProvider FileSystem -Root \\\\HQ-FS01\\Marketing -Persist");
  assert.match(out.text, /M\s+FileSystem\s+\\\\HQ-FS01\\Marketing/);
  state = out.state;
  assert.match(run(state, "ps", "Get-SmbMapping").text, /OK\s+M:\s+\\\\HQ-FS01\\Marketing/);
  for (const line of PRINTER_STEPS) {
    out = run(state, "ps", line);
    assert.equal(out.text, "", line);
    state = out.state;
  }
  assert.equal(sharingTasks(state).printer, true);
  assert.equal(sharingTasks(state).deploy, false);
  assert.match(run(state, "ps", "Get-Printer -Name MKT-PRN01").text, /MKT-PRN01\s+Local\s+Microsoft PCL6 Class Driver\s+IP_10.0.20.40\s+True/);
  state = run(state, "ps", CONNECT_STEP).state;
  assert.deepEqual(sharingTasks(state), { share: true, permissions: true, drive: true, printer: true, deploy: true });
  assert.match(run(state, "ps", "Get-Printer").text, /\\\\HQ-FS01\\MKT-PRN01\s+\\\\HQ-FS01\s+Connection/);
});

test("learner completes the sharing project with net share and net use", () => {
  let state = createPrintFileServer();
  let out = run(state, "cmd", "net share Marketing=D:\\Marketing /GRANT:Marketing,CHANGE");
  assert.match(out.text, /Marketing was shared successfully\./);
  state = out.state;
  assert.match(run(state, "cmd", "net share").text, /Marketing\s+D:\\Marketing/);
  assert.match(run(state, "cmd", "net share Marketing").text, /Permission\s+HQ-FS01\\Marketing, CHANGE/);
  state = run(state, "cmd", SHARE_STEPS[1]).state;
  out = run(state, "cmd", DRIVE_STEP);
  assert.match(out.text, /The command completed successfully\./);
  state = out.state;
  assert.match(run(state, "cmd", "net use").text, /OK\s+M:\s+\\\\HQ-FS01\\Marketing\s+Microsoft Windows Network/);
  assert.equal(sharingTasks(state).drive, true);
  assert.equal(sharingTasks(state).permissions, true);
});

test("share and NTFS permissions combine to the effective access", () => {
  let state = runAll(createPrintFileServer(), SHARE_STEPS);
  assert.deepEqual(effectiveAccess(state, "Marketing", "dana"), { read: true, write: true });
  // Not in the share's access list: no access, even though the Users group can read the folder.
  assert.deepEqual(effectiveAccess(state, "Marketing", "ivy"), { read: false, write: false });
  // A Read share permission wins over NTFS Modify.
  state = run(state, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Read -Force").state;
  assert.deepEqual(effectiveAccess(state, "Marketing", "mei"), { read: true, write: false });
  state = run(state, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Full -Force").state;
  assert.equal(effectiveAccess(state, "Marketing", "mei").write, true);
  // Full is more than the ticket asks for.
  assert.equal(sharingTasks(state).permissions, false);
  state = run(state, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Change -Force").state;
  assert.equal(sharingTasks(state).permissions, true);
});

test("share commands report errors the way Windows does", () => {
  const state = createPrintFileServer();
  assert.match(run(state, "ps", "New-SmbShare -Name Marketing -Path D:\\Nope").text, /New-SmbShare : The system cannot find the path specified\./);
  assert.match(run(state, "ps", "New-SmbShare -Name Marketing -Path D:\\Marketing -ChangeAccess Ghosts").text, /No mapping between account names and security IDs was done\./);
  assert.match(run(state, "ps", "New-SmbShare -Path D:\\Marketing").text, /Name/);
  assert.match(run(state, "ps", "Get-SmbShare -Name Marketing").text, /No MSFT_SmbShare objects found with property 'Name' equal to 'Marketing'/);
  assert.match(run(state, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Change -Force").text, /No MSFT_SmbShare objects found/);
  const shared = run(state, "ps", "New-SmbShare -Name Marketing -Path D:\\Marketing").state;
  assert.match(run(shared, "ps", "New-SmbShare -Name marketing -Path D:\\Marketing").text, /The name has already been shared\./);
  assert.match(run(shared, "cmd", "net share marketing=D:\\Marketing").text, /The name has already been shared\./);
  assert.match(run(shared, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Edit -Force").text, /Unable to match the identifier name Edit/);
  assert.match(run(shared, "cmd", "net use M: \\\\HQ-FS02\\Marketing").text, /System error 53 has occurred\.\s+The network path was not found\./);
  assert.match(run(shared, "cmd", "net use M: \\\\HQ-FS01\\Sales").text, /System error 67 has occurred\.\s+The network name cannot be found\./);
  assert.match(run(shared, "cmd", "net use D: \\\\HQ-FS01\\Marketing").text, /System error 85 has occurred/);
  assert.match(run(shared, "ps", "New-PSDrive -Name M -PSProvider FileSystem -Root \\\\HQ-FS01\\Marketing").text, /M\s+FileSystem/);
  assert.match(run(shared, "ps", "New-PSDrive -Name M -PSProvider FileSystem -Root D:\\Marketing -Persist").text, /the root must be a file system location on a remote computer/);
});

test("default new share lets Everyone read, which fails the ticket", () => {
  let state = run(createPrintFileServer(), "ps", "New-SmbShare -Name Marketing -Path D:\\Marketing").state;
  assert.match(run(state, "ps", "Get-SmbShareAccess -Name Marketing").text, /Everyone\s+Allow\s+Read/);
  state = runAll(state, [SHARE_STEPS[1]]);
  assert.equal(sharingTasks(state).permissions, false);
  assert.deepEqual(effectiveAccess(state, "Marketing", "ivy"), { read: true, write: false });
  state = run(state, "ps", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Change -Force").state;
  assert.equal(sharingTasks(state).permissions, false);
  state = run(state, "ps", "Revoke-SmbShareAccess -Name Marketing -AccountName Everyone -Force").state;
  assert.equal(sharingTasks(state).permissions, true);
});

test("changing share permissions asks for confirmation unless forced", () => {
  const state = run(createPrintFileServer(), "ps", "New-SmbShare -Name Marketing -Path D:\\Marketing").state;
  const asked = ps(state, "C:\\", "Grant-SmbShareAccess -Name Marketing -AccountName Marketing -AccessRight Change");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Are you sure you want to perform this action\?/);
  assert.equal(state.sharing?.shares[0].access.length, 1);
  assert.ok(asked.confirm.action.type === "replace" && asked.confirm.action.state.sharing?.shares[0].access.some((entry) => entry.right === "Change"));
  const removed = ps(state, "C:\\", "Remove-SmbShare -Name Marketing");
  assert.ok(removed.confirm);
  assert.equal(run(state, "ps", "Remove-SmbShare -Name Marketing -Force").state.sharing?.shares.length, 0);
  assert.equal(run(state, "cmd", "net share Marketing /delete").state.sharing?.shares.length, 0);
  assert.match(run(state, "cmd", "net share Marketing /delete").text, /Marketing was deleted successfully\./);
});

test("mapped drives and UNC paths open the shared folder", () => {
  let state = runAll(createPrintFileServer(), [SHARE_STEPS[0], DRIVE_STEP]);
  assert.match(run(state, "cmd", "dir M:\\").text, /Brand-guidelines\.pdf/);
  assert.match(run(state, "ps", "Get-ChildItem M:\\").text, /Campaign-calendar\.xlsx/);
  assert.match(run(state, "ps", "Get-ChildItem \\\\HQ-FS01\\Marketing").text, /Brand-guidelines\.pdf/);
  assert.equal(run(state, "ps", "Test-Path M:\\Brand-guidelines.pdf").text, "True");
  state = run(state, "cmd", "net use M: /delete").state;
  assert.equal(state.sharing?.mappings.length, 0);
  assert.match(run(state, "cmd", "net use").text, /There are no entries in the list\./);
  assert.match(run(state, "cmd", "net use M: /delete").text, /System error 2250/);
});

test("sharing project common mistakes do not pass", () => {
  const base = createPrintFileServer();
  // A drive mapped without persistence does not come back at the next sign-in.
  const temporary = runAll(base, [SHARE_STEPS[0], "net use M: \\\\HQ-FS01\\Marketing /persistent:no"]);
  assert.equal(sharingTasks(temporary).drive, false);
  const psTemporary = run(run(base, "ps", SHARE_STEPS[0]).state, "ps", "New-PSDrive -Name M -PSProvider FileSystem -Root \\\\HQ-FS01\\Marketing");
  assert.equal(sharingTasks(psTemporary.state).drive, false);
  // Drive letter M must be the one used.
  const wrongLetter = runAll(base, [SHARE_STEPS[0], "net use Z: \\\\HQ-FS01\\Marketing"]);
  assert.equal(sharingTasks(wrongLetter).drive, false);
  // Sharing the wrong folder, or only setting NTFS, leaves tasks open.
  assert.equal(sharingTasks(runAll(base, ["New-SmbShare -Name Marketing -Path D:\\Marketing\\x"])).share, false);
  assert.equal(sharingTasks(runAll(base, [SHARE_STEPS[1]])).permissions, false);
  // NTFS Full control is more than Modify.
  const full = runAll(base, [SHARE_STEPS[0], "icacls D:\\Marketing /grant Marketing:(OI)(CI)F"]);
  assert.equal(sharingTasks(full).permissions, false);
  // A printer that is added but not shared, or on the wrong port, does not pass.
  const unshared = runAll(base, PRINTER_STEPS.slice(0, 2));
  assert.equal(sharingTasks(unshared).printer, false);
  assert.match(run(unshared, "ps", CONNECT_STEP).text, /The printer name is invalid\./);
  // Connecting needs a shared printer on this server.
  assert.match(run(runAll(base, PRINTER_STEPS), "ps", "Add-Printer -ConnectionName \\\\HQ-FS02\\MKT-PRN01").text, /The network path was not found\./);
  const wrongPort = runAll(base, ["Add-PrinterPort -Name IP_10.0.20.99 -PrinterHostAddress 10.0.20.99", 'Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName IP_10.0.20.99 -Shared -ShareName MKT-PRN01']);
  assert.equal(sharingTasks(wrongPort).printer, false);
});

test("printer commands list, share and remove printers", () => {
  let state = createPrintFileServer();
  assert.match(run(state, "ps", "Get-PrinterDriver").text, /Microsoft PCL6 Class Driver\s+Windows x64\s+4\s+Microsoft/);
  assert.match(run(state, "ps", 'Add-Printer -Name MKT-PRN01 -DriverName "Contoso Laser" -PortName IP_10.0.20.40').text, /The specified driver does not exist in the driver store\./);
  assert.match(run(state, "ps", 'Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName IP_10.0.20.40').text, /The specified port does not exist\./);
  state = run(state, "ps", PRINTER_STEPS[0]).state;
  assert.match(run(state, "ps", "Get-PrinterPort").text, /IP_10\.0\.20\.40\s+10\.0\.20\.40\s+9100/);
  assert.match(run(state, "ps", PRINTER_STEPS[0]).text, /The specified port already exists\./);
  state = run(state, "ps", 'Add-Printer -Name MKT-PRN01 -DriverName "Microsoft PCL6 Class Driver" -PortName IP_10.0.20.40 -Location "2nd floor"').state;
  assert.match(run(state, "ps", PRINTER_STEPS[1]).text, /The specified printer already exists\./);
  state = run(state, "ps", "Set-Printer -Name MKT-PRN01 -Shared $true").state;
  assert.equal(state.sharing?.printers.find((item) => item.name === "MKT-PRN01")?.shareName, "MKT-PRN01");
  assert.match(run(state, "ps", "Get-Printer | Format-Table -AutoSize").text, /MKT-PRN01\s+Local/);
  state = run(state, "ps", "Set-Printer -Name MKT-PRN01 -Shared $false").state;
  assert.equal(state.sharing?.printers.find((item) => item.name === "MKT-PRN01")?.shared, false);
  assert.match(run(state, "ps", "Set-Printer -Name Nope -Shared $true").text, /No MSFT_Printer objects found/);
  state = run(state, "ps", "Remove-Printer -Name MKT-PRN01").state;
  assert.doesNotMatch(run(state, "ps", "Get-Printer").text, /MKT-PRN01/);
  assert.equal(findSimProject(...SHARING_PROJECT)?.machine.id, "print-file-server");
});

test("sharing commands do nothing special on other machines", () => {
  const state = createFileServer();
  assert.equal(state.sharing, undefined);
  assert.match(run(state, "ps", "Get-SmbShare").text, /not recognized/i);
});

const DOMAIN_PROJECT = ["windows-administration", "windows-server-infrastructure", "active-directory-fundamentals", "build-the-company-s-first-domain"] as const;
const DSRM = '(ConvertTo-SecureString "Dsrm!Pass2026" -AsPlainText -Force)';
const PROMOTE = `Install-ADDSForest -DomainName harborline.local -DomainNetbiosName HARBORLINE -SafeModeAdministratorPassword ${DSRM} -InstallDns -Force`;

function domainTasks(state: MachineState) {
  const project = findSimProject(...DOMAIN_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("domain project starts with nothing done", () => {
  const state = createDomainController();
  assert.equal(state.hostname, "HQ-DC01");
  assert.deepEqual(domainTasks(state), { role: false, dns: false, promote: false, join: false });
  assert.equal(findSimProject(...DOMAIN_PROJECT)?.machine.id, "domain-controller");
  assert.match(run(state, "ps", "Get-ADDomain").text, /not recognized/);
});

test("Install-ADDSForest only exists once the AD DS role is installed, and Get-AD cmdlets fail before promotion", () => {
  let state = createDomainController();
  assert.match(run(state, "ps", PROMOTE).text, /not recognized/);
  state = run(state, "ps", "Install-WindowsFeature AD-Domain-Services -IncludeManagementTools").state;
  assert.equal(domainTasks(state).role, true);
  assert.match(run(state, "ps", "Get-ADDomain").text, /Unable to find a default server with Active Directory Web Services running/);
  assert.match(run(state, "ps", "Get-ADComputer -Filter *").text, /Unable to find a default server/);
});

test("Install-ADDSForest rejects bad names and passwords", () => {
  const state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  assert.match(run(state, "ps", `Install-ADDSForest -SafeModeAdministratorPassword ${DSRM} -Force`).text, /Missing an argument for parameter 'DomainName'/);
  assert.match(run(state, "ps", `Install-ADDSForest -DomainName harborline -SafeModeAdministratorPassword ${DSRM} -Force`).text, /not a valid fully qualified DNS name/);
  assert.match(run(state, "ps", `Install-ADDSForest -DomainName harborline.local -DomainNetbiosName THISNAMEISFAR2OLONG -SafeModeAdministratorPassword ${DSRM} -Force`).text, /NetBIOS domain name/);
  assert.match(run(state, "ps", "Install-ADDSForest -DomainName harborline.local -Force").text, /SafeModeAdministratorPassword/);
  assert.match(run(state, "ps", 'Install-ADDSForest -DomainName harborline.local -SafeModeAdministratorPassword (ConvertTo-SecureString "password" -AsPlainText -Force) -Force').text, /complexity requirements/);
  assert.equal(domainTasks(state).promote, false);
});

test("promoting the domain controller creates the domain, DNS zones and restarts", () => {
  let state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services -IncludeManagementTools").state;
  const out = run(state, "ps", PROMOTE);
  state = out.state;
  assert.match(out.text, /A delegation for this DNS server cannot be created/);
  assert.equal(state.domain, "harborline.local");
  assert.equal(state.restarts, 1);
  assert.equal(domainTasks(state).promote, true);
  assert.match(run(state, "ps", "Get-ADDomain").text, /DNSRoot\s+: harborline\.local/);
  assert.match(run(state, "ps", "Get-ADDomain").text, /NetBIOSName\s+: HARBORLINE/);
  assert.match(run(state, "ps", "Get-ADForest").text, /RootDomain\s+: harborline\.local/);
  assert.match(run(state, "ps", "Get-ADDomainController").text, /HostName\s+: hq-dc01\.harborline\.local/);
  assert.match(run(state, "ps", "Get-DnsServerZone").text, /harborline\.local\s+Primary\s+False\s+True/);
  assert.match(run(state, "ps", "Get-DnsServerZone").text, /_msdcs\.harborline\.local/);
  assert.match(run(state, "ps", "Get-ADComputer -Filter *").text, /CN=HQ-DC01,OU=Domain Controllers,DC=harborline,DC=local/);
  assert.match(run(state, "ps", PROMOTE).text, /already a domain controller/);
});

test("promotion without -Force asks first, and -InstallDns:$false leaves the domain without DNS", () => {
  const state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  const asked = ps(state, "C:\\", PROMOTE.replace(" -InstallDns -Force", " -InstallDns"));
  assert.ok(asked.confirm);
  assert.match(asked.confirm.prompt, /configured as a domain controller/);
  assert.equal(asked.state.directory?.forest, null);
  const noDns = run(state, "ps", PROMOTE.replace("-InstallDns", "-InstallDns:$false")).state;
  assert.equal(noDns.directory?.forest?.name, "harborline.local");
  assert.equal(domainTasks(noDns).promote, false);
  assert.match(run(noDns, "ps", "Get-DnsServerZone").text, /not recognized/);
});

test("clients use the domain controller for DNS once the learner sets it", () => {
  let state = createDomainController();
  const before = run(state, "ps", "Get-DnsClientServerAddress -CimSession HQ-FS01 -InterfaceAlias Ethernet -AddressFamily IPv4").text;
  assert.match(before, /\{10\.20\.30\.1\}/);
  assert.match(run(state, "ps", "Set-DnsClientServerAddress -CimSession HQ-FS01 -InterfaceAlias Wi-Fi -ServerAddresses 10.20.30.10").text, /No MSFT_NetIPInterface objects found/);
  assert.match(run(state, "ps", "Set-DnsClientServerAddress -CimSession HQ-NOPE -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").text, /cannot be found/);
  state = run(state, "ps", "Set-DnsClientServerAddress -CimSession HQ-FS01 -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").state;
  assert.equal(domainTasks(state).dns, false);
  state = run(state, "ps", "Set-DnsClientServerAddress -CimSession ACC-PC07 -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").state;
  assert.equal(domainTasks(state).dns, true);
  assert.match(run(state, "ps", "Get-DnsClientServerAddress -CimSession ACC-PC07 -InterfaceAlias Ethernet").text, /\{10\.20\.30\.10\}/);
});

test("joining a computer fails until the domain exists and the client finds it through DNS", () => {
  let state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  const JOIN = "Add-Computer -ComputerName HQ-FS01,ACC-PC07 -DomainName harborline.local -Credential HARBORLINE\\Administrator";
  assert.match(run(state, "ps", JOIN).text, /Computer 'HQ-FS01' failed to join domain 'harborline.local' from its current workgroup 'WORKGROUP' with following error message: The specified domain either does not exist or could not be contacted\./);
  state = run(state, "ps", PROMOTE).state;
  // The domain exists now, but the clients still ask the router, which has never heard of it.
  assert.match(run(state, "ps", JOIN).text, /could not be contacted/);
  assert.equal(domainTasks(state).join, false);
  state = run(state, "ps", "Set-DnsClientServerAddress -CimSession HQ-FS01,ACC-PC07 -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").state;
  assert.equal(domainTasks(state).dns, true);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName harborline.local").text, /Missing an argument for parameter 'Credential'/);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName harborline.local -Credential Administrator").text, /user name or password is incorrect/);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName corp.local -Credential HARBORLINE\\Administrator").text, /could not be contacted/);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-XX99 -DomainName harborline.local -Credential HARBORLINE\\Administrator").text, /RPC server is unavailable/);
});

test("learner completes the domain project in PowerShell", () => {
  let state = createDomainController();
  const steps = [
    "Install-WindowsFeature AD-Domain-Services -IncludeManagementTools",
    "Set-DnsClientServerAddress -CimSession HQ-FS01,ACC-PC07 -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10",
    PROMOTE,
  ];
  for (const step of steps) state = run(state, "ps", step).state;
  assert.deepEqual(domainTasks(state), { role: true, dns: true, promote: true, join: false });
  state = run(state, "ps", '$pw = ConvertTo-SecureString "HackLynx!2026" -AsPlainText -Force').state;
  state = run(state, "ps", '$cred = New-Object System.Management.Automation.PSCredential("HARBORLINE\\Administrator", $pw)').state;
  const joined = run(state, "ps", "Add-Computer -ComputerName HQ-FS01,ACC-PC07 -DomainName harborline.local -Credential $cred");
  state = joined.state;
  assert.match(joined.text, /changes will take effect after you restart the computer HQ-FS01/);
  assert.match(joined.text, /restart the computer ACC-PC07/);
  assert.equal(domainTasks(state).join, false);
  assert.match(run(state, "ps", "Get-ADComputer -Filter *").text, /CN=HQ-FS01,CN=Computers,DC=harborline,DC=local/);
  assert.match(run(state, "ps", "Get-ADComputer -Identity ACC-PC07").text, /Name\s+: ACC-PC07/);
  assert.match(run(state, "ps", "Get-ADComputer -Identity NOBODY").text, /Cannot find an object with identity: 'NOBODY'/);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName harborline.local -Credential $cred").text, /already in that domain/);
  state = run(state, "ps", "Restart-Computer -ComputerName HQ-FS01,ACC-PC07 -Force").state;
  assert.deepEqual(domainTasks(state), { role: true, dns: true, promote: true, join: true });
});

test("Add-Computer -Restart joins and restarts in one step, and a wrong domain password is refused", () => {
  let state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  state = run(state, "ps", "Set-DnsClientServerAddress -CimSession HQ-FS01,ACC-PC07 -InterfaceAlias Ethernet -ServerAddresses 10.20.30.10").state;
  state = run(state, "ps", PROMOTE).state;
  state = run(state, "ps", '$bad = ConvertTo-SecureString "wrong" -AsPlainText -Force').state;
  state = run(state, "ps", '$cred = New-Object PSCredential("HARBORLINE\\Administrator", $bad)').state;
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName harborline.local -Credential $cred").text, /user name or password is incorrect/);
  assert.match(run(state, "ps", "Add-Computer -ComputerName HQ-FS01 -DomainName harborline.local -Credential $nope").text, /not a PSCredential/);
  state = run(state, "ps", '$ok = ConvertTo-SecureString "HackLynx!2026" -AsPlainText -Force').state;
  state = run(state, "ps", '$good = New-Object PSCredential("administrator@harborline.local", $ok)').state;
  state = run(state, "ps", "Add-Computer -ComputerName HQ-FS01,ACC-PC07 -DomainName harborline.local -Credential $good -Restart").state;
  assert.equal(domainTasks(state).join, true);
});

test("domain commands do nothing special on other machines", () => {
  const state = createFileServer();
  assert.equal(state.directory, undefined);
  assert.match(run(state, "ps", "Get-ADDomain").text, /not recognized/i);
  assert.match(run(state, "ps", "Add-Computer -ComputerName X -DomainName a.b -Credential u").text, /Add-Computer|ComputerName/);
});

const STAFF_PROJECT = ["windows-administration", "windows-server-infrastructure", "active-directory-administration", "onboard-and-offboard-employees"] as const;
const STAFF_PATH = "OU=Staff,OU=Harborline,DC=harborline,DC=local";
const TEMP_PW = '(ConvertTo-SecureString "Welcome#2026" -AsPlainText -Force)';

function staffTasks(state: MachineState) {
  const project = findSimProject(...STAFF_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function hire(state: MachineState, sam: string, given: string, surname: string, department: string) {
  return run(state, "ps", `New-ADUser -Name "${given} ${surname}" -GivenName ${given} -Surname ${surname} -SamAccountName ${sam} -UserPrincipalName ${sam}@harborline.local -Path "${STAFF_PATH}" -Department ${department} -AccountPassword ${TEMP_PW} -ChangePasswordAtLogon $true -Enabled $true`).state;
}

const DELEGATE = `dsacls "${STAFF_PATH}" /I:S /G "HARBORLINE\\HelpDesk:CA;Reset Password;user"`;

test("onboarding project starts with nothing done on an existing domain", () => {
  const state = createStaffDomainController();
  assert.equal(state.hostname, "HQ-DC01");
  assert.equal(findSimProject(...STAFF_PROJECT)?.machine.id, "staff-domain-controller");
  assert.deepEqual(staffTasks(state), { "disabled-ou": false, users: false, groups: false, leaver: false, delegate: false });
  assert.match(run(state, "ps", "Get-ADDomain").text, /DNSRoot\s+: harborline\.local/);
  assert.match(run(state, "ps", `Get-ADUser -Filter * -SearchBase "${STAFF_PATH}"`).text, /SamAccountName\s+: tbrooks/);
});

test("Get-ADOrganizationalUnit and Get-ADGroup read the starting structure", () => {
  const state = createStaffDomainController();
  const ous = run(state, "ps", "Get-ADOrganizationalUnit -Filter *").text;
  assert.match(ous, /DistinguishedName\s+: OU=Staff,OU=Harborline,DC=harborline,DC=local/);
  assert.match(run(state, "ps", "Get-ADOrganizationalUnit -Filter 'Name -like \"Sta*\"'").text, /Name\s+: Staff/);
  assert.match(run(state, "ps", "Get-ADOrganizationalUnit -Identity \"OU=Nope,DC=harborline,DC=local\"").text, /Cannot find an object with identity: 'OU=Nope,DC=harborline,DC=local'/);
  assert.match(run(state, "ps", "Get-ADGroup -Identity Shipping").text, /GroupScope\s+: Global/);
  assert.match(run(state, "ps", "Get-ADGroup -Filter *").text, /Name\s+: HelpDesk/);
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Shipping").text, /SamAccountName\s+: tbrooks/);
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Nope").text, /Cannot find an object with identity: 'Nope'/);
});

test("New-ADOrganizationalUnit creates the Disabled OU and rejects duplicates and missing parents", () => {
  let state = createStaffDomainController();
  assert.match(run(state, "ps", "New-ADOrganizationalUnit").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", 'New-ADOrganizationalUnit -Name Disabled -Path "OU=Nope,DC=harborline,DC=local"').text, /Directory object not found/);
  assert.match(run(state, "ps", 'New-ADOrganizationalUnit -Name Staff -Path "OU=Harborline,DC=harborline,DC=local"').text, /name that is already in use/);
  state = run(state, "ps", 'New-ADOrganizationalUnit -Name Disabled -Path "OU=Harborline,DC=harborline,DC=local" -ProtectedFromAccidentalDeletion $true').state;
  assert.equal(staffTasks(state)["disabled-ou"], true);
  assert.match(run(state, "ps", 'Get-ADOrganizationalUnit -Identity "OU=Disabled,OU=Harborline,DC=harborline,DC=local"').text, /ObjectClass\s+: organizationalUnit/);
  // A top-level OU named Disabled is not the one the ticket asks for.
  const wrong = run(createStaffDomainController(), "ps", 'New-ADOrganizationalUnit -Name Disabled').state;
  assert.equal(staffTasks(wrong)["disabled-ou"], false);
});

test("New-ADUser creates accounts and enforces the domain's rules", () => {
  let state = createStaffDomainController();
  assert.match(run(state, "ps", "New-ADUser").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", `New-ADUser -Name "Amira Ali" -SamAccountName aali -Path "OU=Nope,DC=harborline,DC=local"`).text, /Directory object not found/);
  assert.match(run(state, "ps", `New-ADUser -Name "Amira Ali" -SamAccountName aali -Path "${STAFF_PATH}" -AccountPassword (ConvertTo-SecureString "password" -AsPlainText -Force) -Enabled $true`).text, /does not meet the length, complexity, or history requirement/);
  assert.match(run(state, "ps", `New-ADUser -Name "Amira Ali" -SamAccountName aali -Path "${STAFF_PATH}" -Enabled $true`).text, /server is unwilling to process the request/);
  state = hire(state, "aali", "Amira", "Ali", "Finance");
  assert.match(run(state, "ps", "Get-ADUser -Identity aali").text, /UserPrincipalName\s+: aali@harborline\.local/);
  assert.match(run(state, "ps", "Get-ADUser -Identity aali").text, /DistinguishedName\s+: CN=Amira Ali,OU=Staff,OU=Harborline,DC=harborline,DC=local/);
  assert.match(run(state, "ps", "Get-ADUser -Identity AALI").text, /Enabled\s+: True/);
  assert.match(run(state, "ps", `New-ADUser -Name "Amira Ali" -SamAccountName aali -Path "${STAFF_PATH}"`).text, /The specified account already exists/);
  assert.match(run(state, "ps", "Get-ADUser -Identity nobody").text, /Cannot find an object with identity: 'nobody' under: 'DC=harborline,DC=local'/);
  // Without -Enabled $true and no password, the account is created disabled.
  const bare = run(state, "ps", `New-ADUser -Name "Test User" -SamAccountName tuser -Path "${STAFF_PATH}"`).state;
  assert.match(run(bare, "ps", "Get-ADUser -Identity tuser").text, /Enabled\s+: False/);
  assert.equal(staffTasks(bare).users, false);
});

test("Get-ADUser filters, properties and SearchBase work", () => {
  const state = createStaffDomainController();
  assert.match(run(state, "ps", "Get-ADUser -Filter {Department -eq 'Finance'}").text, /SamAccountName\s+: jlee/);
  assert.doesNotMatch(run(state, "ps", "Get-ADUser -Filter {Department -eq 'Finance'}").text, /tbrooks/);
  assert.match(run(state, "ps", `Get-ADUser -Filter "SamAccountName -like 'm*' -and Enabled -eq 'True'"`).text, /mpatel/);
  assert.match(run(state, "ps", "Get-ADUser -Filter {Department -eq}").text, /Error parsing query/);
  const props = run(state, "ps", "Get-ADUser -Identity tbrooks -Properties MemberOf,Department").text;
  assert.match(props, /MemberOf\s+: \{CN=Shipping,OU=Groups,OU=Harborline,DC=harborline,DC=local, CN=VPN-Users/);
  assert.match(props, /Department\s+: Shipping/);
  assert.doesNotMatch(run(state, "ps", "Get-ADUser -Identity tbrooks").text, /MemberOf/);
  assert.match(run(state, "ps", `Get-ADUser -Filter * -SearchBase "OU=Groups,OU=Harborline,DC=harborline,DC=local"`).text, /^\s*$/);
  assert.match(run(state, "ps", `Get-ADUser -Filter * -SearchBase "OU=Nope,DC=harborline,DC=local"`).text, /Directory object not found/);
  assert.match(run(state, "ps", "Get-ADUser -Filter * | Select-Object Name,SamAccountName").text, /Tom Brooks\s+tbrooks/);
  assert.match(run(state, "ps", "Get-ADUser -Filter * | Format-Table Name,Department").text, /Jana Lee\s+Finance/);
});

test("group membership: add, remove, duplicates and confirmations", () => {
  let state = hire(createStaffDomainController(), "aali", "Amira", "Ali", "Finance");
  assert.match(run(state, "ps", "Add-ADGroupMember -Identity Finance").text, /Missing an argument for parameter 'Members'/);
  assert.match(run(state, "ps", "Add-ADGroupMember -Identity Nope -Members aali").text, /Cannot find an object with identity: 'Nope'/);
  assert.match(run(state, "ps", "Add-ADGroupMember -Identity Finance -Members nobody").text, /Cannot find an object with identity: 'nobody'/);
  state = run(state, "ps", "Add-ADGroupMember -Identity Finance -Members aali").state;
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Finance").text, /SamAccountName\s+: aali/);
  assert.match(run(state, "ps", "Add-ADGroupMember -Identity Finance -Members aali").text, /already a member of the group/);
  const asked = ps(state, "C:\\", "Remove-ADGroupMember -Identity Finance -Members aali");
  assert.ok(asked.confirm);
  assert.match(asked.confirm.prompt, /Performing the operation "Set" on target "CN=Finance,OU=Groups,OU=Harborline,DC=harborline,DC=local"/);
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Finance").text, /aali/);
  assert.match(run(state, "ps", "Remove-ADGroupMember -Identity Shipping -Members aali -Confirm:$false").text, /not a member of the group/);
  state = run(state, "ps", "Remove-ADGroupMember -Identity Finance -Members aali -Confirm:$false").state;
  assert.doesNotMatch(run(state, "ps", "Get-ADGroupMember -Identity Finance").text, /aali/);
  state = run(state, "ps", "Add-ADPrincipalGroupMembership -Identity aali -MemberOf Finance,Marketing").state;
  assert.match(run(state, "ps", "Get-ADUser aali -Properties MemberOf").text, /CN=Finance.*CN=Marketing/);
  state = run(state, "ps", "Remove-ADPrincipalGroupMembership -Identity aali -MemberOf Marketing -Confirm:$false").state;
  assert.doesNotMatch(run(state, "ps", "Get-ADUser aali -Properties MemberOf").text, /Marketing/);
});

test("New-ADGroup validates scope and name", () => {
  let state = createStaffDomainController();
  assert.match(run(state, "ps", "New-ADGroup -Name Sales").text, /Missing an argument for parameter 'GroupScope'/);
  assert.match(run(state, "ps", "New-ADGroup -Name Sales -GroupScope Planet").text, /does not belong to the set "DomainLocal,Global,Universal"/);
  assert.match(run(state, "ps", "New-ADGroup -Name Finance -GroupScope Global").text, /The specified group already exists/);
  state = run(state, "ps", 'New-ADGroup -Name Sales -GroupScope Global -GroupCategory Security -Path "OU=Groups,OU=Harborline,DC=harborline,DC=local"').state;
  assert.match(run(state, "ps", "Get-ADGroup Sales").text, /DistinguishedName\s+: CN=Sales,OU=Groups,OU=Harborline/);
});

test("offboarding: disable, strip groups and move; Move-ADObject needs a distinguished name", () => {
  let state = run(createStaffDomainController(), "ps", 'New-ADOrganizationalUnit -Name Disabled -Path "OU=Harborline,DC=harborline,DC=local"').state;
  state = run(state, "ps", "Disable-ADAccount -Identity tbrooks").state;
  assert.match(run(state, "ps", "Get-ADUser tbrooks").text, /Enabled\s+: False/);
  assert.equal(staffTasks(state).leaver, false);
  state = run(state, "ps", "Remove-ADPrincipalGroupMembership -Identity tbrooks -MemberOf Shipping,VPN-Users -Confirm:$false").state;
  assert.equal(staffTasks(state).leaver, false);
  assert.match(run(state, "ps", `Move-ADObject -Identity tbrooks -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"`).text, /Cannot find an object with identity: 'tbrooks'/);
  assert.match(run(state, "ps", `Move-ADObject -Identity "CN=Tom Brooks,${STAFF_PATH}" -TargetPath "OU=Nope,DC=harborline,DC=local"`).text, /Directory object not found/);
  state = run(state, "ps", `Move-ADObject -Identity "CN=Tom Brooks,${STAFF_PATH}" -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"`).state;
  assert.equal(staffTasks(state).leaver, true);
  assert.match(run(state, "ps", "Get-ADUser tbrooks").text, /DistinguishedName\s+: CN=Tom Brooks,OU=Disabled,OU=Harborline/);
});

test("offboarding through a pipeline, and deleting the leaver instead is wrong", () => {
  let state = run(createStaffDomainController(), "ps", 'New-ADOrganizationalUnit -Name Disabled -Path "OU=Harborline,DC=harborline,DC=local"').state;
  const gone = ps(state, "C:\\", "Remove-ADUser -Identity tbrooks");
  assert.ok(gone.confirm);
  assert.match(gone.confirm.prompt, /Performing the operation "Remove" on target "CN=Tom Brooks/);
  const deleted = run(state, "ps", "Remove-ADUser -Identity tbrooks -Confirm:$false").state;
  assert.match(run(deleted, "ps", "Get-ADUser tbrooks").text, /Cannot find an object/);
  assert.equal(staffTasks(deleted).leaver, false);
  state = run(state, "ps", `Get-ADUser -Filter {SamAccountName -eq 'tbrooks'} | Disable-ADAccount`).state;
  state = run(state, "ps", `Get-ADUser -Identity tbrooks -Properties MemberOf | ForEach-Object { Remove-ADPrincipalGroupMembership -Identity $_.SamAccountName -MemberOf Shipping,VPN-Users -Confirm:$false }`).state;
  state = run(state, "ps", `Get-ADUser -Identity tbrooks | Move-ADObject -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"`).state;
  assert.equal(staffTasks(state).leaver, true);
});

test("bulk onboarding with a list and with Import-Csv", () => {
  let state = createStaffDomainController();
  const made = ps(state, "C:\\", `Set-Content -Path C:\\hires.csv -Value 'Name,Sam,Group','Amira Ali,aali,Finance','Bruno Garcia,bgarcia,Marketing','Chen Wu,cwu,Shipping'`);
  state = made.state;
  state = run(state, "ps", `Import-Csv C:\\hires.csv | ForEach-Object { New-ADUser -Name $_.Name -SamAccountName $_.Sam -Path "${STAFF_PATH}" -Department $_.Group -AccountPassword ${TEMP_PW} -Enabled $true; Add-ADGroupMember -Identity $_.Group -Members $_.Sam }`).state;
  assert.deepEqual(staffTasks(state).users, true);
  assert.equal(staffTasks(state).groups, true);
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Marketing").text, /SamAccountName\s+: bgarcia/);
  assert.match(run(state, "ps", "Import-Csv C:\\missing.csv | ForEach-Object { Get-ADUser $_.Sam }").text, /Cannot find path 'C:\\missing\.csv'/);
  const listed = run(createStaffDomainController(), "ps", `"aali","bgarcia" | ForEach-Object { New-ADUser -Name $_ -SamAccountName $_ -Path "${STAFF_PATH}" }`).state;
  assert.match(run(listed, "ps", "Get-ADUser -Identity bgarcia").text, /DistinguishedName\s+: CN=bgarcia,OU=Staff/);
  assert.match(run(listed, "ps", "Get-ADUser -Filter * | Sort-Object Name").text, /not recognized/);
});

test("Set-ADUser, Enable-ADAccount and Set-ADAccountPassword", () => {
  let state = hire(createStaffDomainController(), "aali", "Amira", "Ali", "Finance");
  state = run(state, "ps", "Set-ADUser -Identity aali -Title Analyst -Department Accounting -Enabled $false").state;
  assert.match(run(state, "ps", "Get-ADUser aali -Properties Title,Department").text, /Title\s+: Analyst/);
  assert.match(run(state, "ps", "Get-ADUser aali").text, /Enabled\s+: False/);
  state = run(state, "ps", "Enable-ADAccount -Identity aali").state;
  assert.match(run(state, "ps", "Get-ADUser aali").text, /Enabled\s+: True/);
  assert.match(run(state, "ps", "Set-ADAccountPassword -Identity aali -Reset").text, /Missing an argument for parameter 'NewPassword'/);
  assert.match(run(state, "ps", 'Set-ADAccountPassword -Identity aali -Reset -NewPassword (ConvertTo-SecureString "weak" -AsPlainText -Force)').text, /does not meet the length, complexity/);
  assert.equal(run(state, "ps", `Set-ADAccountPassword -Identity aali -Reset -NewPassword ${TEMP_PW}`).text, "");
  assert.match(run(state, "ps", "Disable-ADAccount -Identity ghost").text, /Cannot find an object with identity: 'ghost'/);
  assert.match(run(state, "ps", "Disable-ADAccount").text, /Missing an argument for parameter 'Identity'/);
});

test("password in a variable and the pipeline from Get-ADGroupMember", () => {
  let state = createStaffDomainController();
  state = run(state, "ps", '$pw = ConvertTo-SecureString "Welcome#2026" -AsPlainText -Force').state;
  state = run(state, "ps", `New-ADUser -Name "Amira Ali" -SamAccountName aali -Path "${STAFF_PATH}" -AccountPassword $pw -Enabled $true`).state;
  assert.match(run(state, "ps", "Get-ADUser aali").text, /Enabled\s+: True/);
  assert.match(run(state, "ps", "Get-ADGroupMember -Identity Shipping | Select-Object Name,SamAccountName").text, /Tom Brooks\s+tbrooks/);
});

test("delegating password resets with dsacls", () => {
  let state = createStaffDomainController();
  assert.match(run(state, "ps", 'dsacls "OU=Nope,DC=harborline,DC=local" /G "HARBORLINE\\HelpDesk:CA;Reset Password;user"').text, /directory object was not found/);
  assert.match(run(state, "ps", `dsacls "${STAFF_PATH}" /G "HARBORLINE\\Ghosts:CA;Reset Password;user"`).text, /Failed to resolve the principal/);
  assert.match(run(state, "ps", `dsacls "${STAFF_PATH}" /G "HARBORLINE\\HelpDesk:ZZ"`).text, /Invalid permission/);
  // Granted on the OU only, the right never reaches the users inside it.
  const thisOnly = run(state, "ps", `dsacls "${STAFF_PATH}" /G "HARBORLINE\\HelpDesk:CA;Reset Password;user"`);
  assert.match(thisOnly.text, /The command completed successfully/);
  assert.equal(staffTasks(thisOnly.state).delegate, false);
  state = run(state, "ps", DELEGATE).state;
  assert.equal(staffTasks(state).delegate, true);
  assert.match(run(state, "ps", `dsacls "${STAFF_PATH}"`).text, /HARBORLINE\\HelpDesk/);
  assert.match(run(state, "ps", `dsacls "${STAFF_PATH}"`).text, /Reset Password/);
  // Full control is far more than the ticket asks for.
  const full = run(state, "ps", `dsacls "${STAFF_PATH}" /I:T /G "HARBORLINE\\HelpDesk:GA"`).state;
  assert.equal(staffTasks(full).delegate, false);
  const removed = run(full, "ps", `dsacls "${STAFF_PATH}" /R "HARBORLINE\\HelpDesk"`).state;
  assert.equal(staffTasks(removed).delegate, false);
  // The same command works from cmd.
  const fromCmd = run(createStaffDomainController(), "cmd", DELEGATE);
  assert.equal(staffTasks(fromCmd.state).delegate, true);
  // In PowerShell an unquoted semicolon ends the command, so the grant has to be one quoted string.
  const unquoted = run(createStaffDomainController(), "ps", `dsacls "${STAFF_PATH}" /I:S /G HARBORLINE\\HelpDesk:CA;"Reset Password";user`);
  assert.equal(staffTasks(unquoted.state).delegate, false);
});

test("a learner completes the onboarding and offboarding ticket", () => {
  let state = createStaffDomainController();
  state = run(state, "ps", 'New-ADOrganizationalUnit -Name Disabled -Path "OU=Harborline,DC=harborline,DC=local"').state;
  state = hire(state, "aali", "Amira", "Ali", "Finance");
  state = hire(state, "bgarcia", "Bruno", "Garcia", "Marketing");
  state = hire(state, "cwu", "Chen", "Wu", "Shipping");
  assert.equal(staffTasks(state).users, true);
  assert.equal(staffTasks(state).groups, false);
  state = run(state, "ps", "Add-ADGroupMember -Identity Finance -Members aali; Add-ADGroupMember -Identity Marketing -Members bgarcia; Add-ADGroupMember -Identity Shipping -Members cwu").state;
  assert.equal(staffTasks(state).groups, true);
  // Putting a hire in a second group breaks the "only their department" check.
  const extra = run(state, "ps", "Add-ADGroupMember -Identity VPN-Users -Members cwu").state;
  assert.equal(staffTasks(extra).groups, false);
  state = run(state, "ps", "Disable-ADAccount -Identity tbrooks").state;
  state = run(state, "ps", "Remove-ADPrincipalGroupMembership -Identity tbrooks -MemberOf Shipping,VPN-Users -Confirm:$false").state;
  state = run(state, "ps", `Move-ADObject -Identity "CN=Tom Brooks,${STAFF_PATH}" -TargetPath "OU=Disabled,OU=Harborline,DC=harborline,DC=local"`).state;
  state = run(state, "ps", DELEGATE).state;
  assert.deepEqual(staffTasks(state), { "disabled-ou": true, users: true, groups: true, leaver: true, delegate: true });
});

test("AD administration commands fail on a domain controller that has no domain yet", () => {
  const state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  assert.match(run(state, "ps", "Get-ADUser -Filter *").text, /Unable to find a default server|not recognized/);
  assert.match(run(createFileServer(), "ps", "Get-ADUser -Filter *").text, /not recognized/);
  assert.equal(findSimProject(...STAFF_PROJECT)?.tasks.length, 5);
});

test("a freshly promoted domain starts with the built-in accounts and groups", () => {
  let state = run(createDomainController(), "ps", "Install-WindowsFeature AD-Domain-Services").state;
  state = run(state, "ps", PROMOTE).state;
  assert.match(run(state, "ps", "Get-ADUser -Identity Administrator -Properties MemberOf").text, /CN=Domain Admins,CN=Users,DC=harborline,DC=local/);
  state = run(state, "ps", 'New-ADUser -Name "Pat Doe" -SamAccountName pdoe -AccountPassword (ConvertTo-SecureString "Welcome#2026" -AsPlainText -Force) -Enabled $true').state;
  assert.match(run(state, "ps", "Get-ADUser pdoe").text, /DistinguishedName\s+: CN=Pat Doe,CN=Users,DC=harborline,DC=local/);
});

const BRANCH_PROJECT = ["windows-administration", "windows-server-infrastructure", "advanced-active-directory", "add-a-branch-office-domain-controller"] as const;
const BRANCH_PROMOTE = 'Install-ADDSDomainController -DomainName harborline.local -SiteName Denver -InstallDns -SafeModeAdministratorPassword (ConvertTo-SecureString "Dsrm#2026Pass" -AsPlainText -Force) -Force';

function branchTasks(state: MachineState) {
  const project = findSimProject(...BRANCH_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function branchSteps(state: MachineState, lines: string[]) {
  let current = state;
  for (const line of lines) current = run(current, "ps", line).state;
  return current;
}

const BRANCH_SITE = ["New-ADReplicationSite -Name Denver", "New-ADReplicationSubnet -Name 10.40.0.0/24 -Site Denver"];
const BRANCH_LINK = ["Set-ADReplicationSiteLink -Identity DEFAULTIPSITELINK -SitesIncluded @{Add='Denver'}"];
const BRANCH_ROLE = ["Install-WindowsFeature AD-Domain-Services -IncludeManagementTools"];

test("branch office project starts with the domain's single site and the FSMO roles at HQ", () => {
  const state = createBranchOfficeServer();
  assert.equal(findSimProject(...BRANCH_PROJECT)?.machine.id, "branch-office-server");
  assert.equal(state.hostname, "BR-DC01");
  assert.deepEqual(branchTasks(state), { "site-subnet": false, promote: false, "global-catalog": false, replication: false, fsmo: false, dcdiag: false });
  assert.match(run(state, "ps", "Get-ADReplicationSite -Filter *").text, /Name\s+: Default-First-Site-Name/);
  assert.match(run(state, "ps", "Get-ADReplicationSiteLink -Filter *").text, /Name\s+: DEFAULTIPSITELINK/);
  assert.match(run(state, "ps", "Get-ADReplicationSubnet -Filter * | Select-Object Name,Site").text, /10\.20\.30\.0\/24/);
  const roles = run(state, "cmd", "netdom query fsmo").text;
  assert.match(roles, /Schema master\s+hq-dc01\.harborline\.local/);
  assert.match(roles, /Infrastructure master\s+hq-dc01\.harborline\.local/);
  assert.match(roles, /The command completed successfully\./);
  assert.match(run(state, "ps", "Get-ADDomain").text, /PDCEmulator\s+: hq-dc01\.harborline\.local/);
  assert.match(run(state, "ps", "Get-ADForest").text, /Sites\s+: \{Default-First-Site-Name\}/);
  assert.match(run(state, "cmd", "nltest /dsgetsite").text, /ERROR_NO_SITENAME/);
});

test("New-ADReplicationSite and New-ADReplicationSubnet validate their input", () => {
  let state = createBranchOfficeServer();
  assert.match(run(state, "ps", "New-ADReplicationSite").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", "New-ADReplicationSite -Name default-first-site-name").text, /name that is already in use/);
  assert.match(run(state, "ps", "New-ADReplicationSubnet -Name 10.40.0.0/24 -Site Denver").text, /Directory object not found/);
  state = run(state, "ps", "New-ADReplicationSite -Name Denver").state;
  assert.match(run(state, "ps", "Get-ADReplicationSite -Identity Denver").text, /DistinguishedName\s+: CN=Denver,CN=Sites,CN=Configuration,DC=harborline,DC=local/);
  assert.match(run(state, "ps", "Get-ADReplicationSite -Identity Boulder").text, /Cannot find an object with identity: 'Boulder'/);
  assert.match(run(state, "ps", "New-ADReplicationSubnet -Name 10.40.0.5/24 -Site Denver").text, /host bits set/);
  assert.match(run(state, "ps", "New-ADReplicationSubnet -Name 10.40.0.0/40 -Site Denver").text, /subnet name is not valid/);
  assert.match(run(state, "ps", "New-ADReplicationSubnet -Name 10.20.30.0/24 -Site Denver").text, /already in use/);
  state = run(state, "ps", "New-ADReplicationSubnet -Name 10.40.0.0/24 -Site Denver").state;
  assert.match(run(state, "ps", "Get-ADReplicationSubnet -Filter {Name -eq '10.40.0.0/24'}").text, /Site\s+: CN=Denver,CN=Sites/);
  assert.equal(branchTasks(state)["site-subnet"], true);
  assert.match(run(state, "cmd", "nltest /dsgetsite").text, /^Denver/);
});

test("site links: a new site is not linked until it is added, and bad links are refused", () => {
  let state = branchSteps(createBranchOfficeServer(), BRANCH_SITE);
  assert.match(run(state, "ps", "Set-ADReplicationSiteLink -Identity DEFAULTIPSITELINK -SitesIncluded @{Add='Boulder'}").text, /Directory object not found/);
  assert.match(run(state, "ps", "Set-ADReplicationSiteLink -Identity NOPE -SitesIncluded @{Add='Denver'}").text, /Cannot find an object with identity: 'NOPE'/);
  assert.match(run(state, "ps", "New-ADReplicationSiteLink -Name Solo -SitesIncluded Denver").text, /at least two sites/);
  assert.match(run(state, "ps", "New-ADReplicationSiteLink -Name L -SitesIncluded Denver,Default-First-Site-Name -ReplicationFrequencyInMinutes 5").text, /between 15 and 10080/);
  assert.match(run(state, "ps", "New-ADReplicationSiteLink -Name L -SitesIncluded Denver,Default-First-Site-Name -Cost 0").text, /Cost/);
  state = run(state, "ps", "New-ADReplicationSiteLink -Name HQ-Denver -SitesIncluded Default-First-Site-Name,Denver -Cost 100 -ReplicationFrequencyInMinutes 15").state;
  assert.match(run(state, "ps", "Get-ADReplicationSiteLink -Identity HQ-Denver").text, /ReplicationFrequencyInMinutes\s+: 15/);
  assert.match(run(state, "ps", "New-ADReplicationSiteLink -Name HQ-Denver -SitesIncluded Default-First-Site-Name,Denver").text, /already in use/);
  const edited = run(branchSteps(createBranchOfficeServer(), BRANCH_SITE), "ps", BRANCH_LINK[0]).state;
  assert.match(run(edited, "ps", "Get-ADReplicationSiteLink -Filter * | Format-List Name,SitesIncluded").text, /SitesIncluded\s+: \{CN=Default-First-Site-Name.*CN=Denver/);
});

test("promoting BR-DC01 needs the role, DNS, a good domain and a strong restore password", () => {
  let state = branchSteps(createBranchOfficeServer(), BRANCH_SITE);
  assert.match(run(state, "ps", BRANCH_PROMOTE).text, /not recognized/);
  state = run(state, "ps", BRANCH_ROLE[0]).state;
  assert.match(run(state, "ps", "Install-ADDSDomainController -SafeModeAdministratorPassword x -Force").text, /Missing an argument for parameter 'DomainName'/);
  assert.match(run(state, "ps", BRANCH_PROMOTE.replace("harborline.local", "contoso.com")).text, /either does not exist or could not be contacted/);
  assert.match(run(state, "ps", "Install-ADDSDomainController -DomainName harborline.local -Force").text, /SafeModeAdministratorPassword/);
  assert.match(run(state, "ps", BRANCH_PROMOTE.replace("Dsrm#2026Pass", "password")).text, /complexity requirements/);
  assert.match(run(state, "ps", BRANCH_PROMOTE.replace("-SiteName Denver", "-SiteName Boulder")).text, /site name "Boulder" does not exist/);
  const wrongDns = run(state, "ps", "Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 10.40.0.1").state;
  assert.match(run(wrongDns, "ps", BRANCH_PROMOTE).text, /DNS client at 10\.20\.30\.10/);
  const asked = ps(state, "C:\\", BRANCH_PROMOTE.replace(/ -Force$/, ""));
  assert.ok(asked.confirm);
  assert.equal(asked.state.topology?.dcs.length, 1);
  assert.ok(!state.restarts);
});

test("a learner completes the branch office project", () => {
  let state = branchSteps(createBranchOfficeServer(), [...BRANCH_SITE, ...BRANCH_LINK, ...BRANCH_ROLE]);
  const promoted = run(state, "ps", BRANCH_PROMOTE);
  state = promoted.state;
  assert.equal(state.restarts, 1);
  assert.match(run(state, "ps", BRANCH_PROMOTE).text, /already a domain controller/);
  assert.match(run(state, "ps", "Get-ADDomainController -Filter * | Select-Object Name,Site,IsGlobalCatalog").text, /BR-DC01\s+Denver\s+True/);
  assert.match(run(state, "ps", "Get-ADDomainController -Identity BR-DC01").text, /NTDSSettingsObjectDN\s+: CN=NTDS Settings,CN=BR-DC01,CN=Servers,CN=Denver,CN=Sites/);
  assert.match(run(state, "ps", "Get-ADForest").text, /GlobalCatalogs\s+: \{hq-dc01\.harborline\.local, br-dc01\.harborline\.local\}/);
  assert.match(run(state, "cmd", "nltest /dsgetsite").text, /^Denver/);
  assert.match(run(state, "cmd", "nltest /dsgetdc:harborline.local").text, /Dc Site Name: Denver/);
  assert.match(run(state, "cmd", "repadmin /replsummary").text, /BR-DC01\s+04m:12s\s+0 \/   1/);
  assert.match(run(state, "cmd", "repadmin /showrepl").text, /Default-First-Site-Name\\HQ-DC01 via RPC/);
  assert.match(run(state, "cmd", "repadmin /syncall /AdeP").text, /SyncAll terminated with no errors/);
  const diag = run(state, "cmd", "dcdiag /s:BR-DC01 /a").text;
  assert.match(diag, /Home Server = BR-DC01/);
  assert.match(diag, /HQ-DC01 passed test Replications/);
  assert.match(diag, /BR-DC01 passed test Replications/);
  assert.doesNotMatch(diag, /failed test/);
  assert.deepEqual(branchTasks(state), { "site-subnet": true, promote: true, "global-catalog": true, replication: true, fsmo: true, dcdiag: true });
});

test("common mistakes: no site link, promoting before the site exists, no Global Catalog, moved roles", () => {
  // Site and subnet but no site link: the promotion works, replication does not.
  let state = branchSteps(createBranchOfficeServer(), [...BRANCH_SITE, ...BRANCH_ROLE, BRANCH_PROMOTE]);
  const tasks = branchTasks(state);
  assert.equal(tasks.promote, true);
  assert.equal(tasks.replication, false);
  assert.equal(tasks.dcdiag, false);
  assert.match(run(state, "cmd", "dcdiag /a").text, /BR-DC01 failed test Replications/);
  assert.match(run(state, "cmd", "repadmin /showrepl").text, /no inbound neighbors/);
  assert.match(run(state, "cmd", "repadmin /replsummary").text, /No inbound replication partners were found/);
  assert.match(run(state, "cmd", "repadmin /syncall").text, /terminated with errors/);
  state = branchSteps(state, BRANCH_LINK);
  assert.deepEqual(branchTasks(state), { "site-subnet": true, promote: true, "global-catalog": true, replication: true, fsmo: true, dcdiag: true });

  // Promoting before the site exists drops the server into the HQ site; Move-ADDirectoryServer fixes it.
  const early = branchSteps(createBranchOfficeServer(), [...BRANCH_ROLE, BRANCH_PROMOTE.replace("-SiteName Denver ", "")]);
  assert.match(run(early, "ps", "Get-ADDomainController -Identity BR-DC01 | Select-Object Name,Site").text, /BR-DC01\s+Default-First-Site-Name/);
  assert.equal(branchTasks(early).promote, false);
  assert.match(run(early, "cmd", "nltest /dsgetsite").text, /^Default-First-Site-Name/);
  assert.match(run(early, "ps", "Move-ADDirectoryServer -Identity BR-DC01 -Site Denver").text, /Directory object not found/);
  let fixed = branchSteps(early, [...BRANCH_SITE, ...BRANCH_LINK, "Move-ADDirectoryServer -Identity BR-DC01 -Site Denver"]);
  assert.equal(branchTasks(fixed).promote, true);
  assert.equal(branchTasks(fixed).replication, true);
  assert.match(run(fixed, "ps", "Move-ADDirectoryServer -Identity NOPE -Site Denver").text, /Cannot find an object with identity: 'NOPE'/);

  // -NoGlobalCatalog leaves the branch without one until the NTDS Settings options are set.
  const nogc = branchSteps(createBranchOfficeServer(), [...BRANCH_SITE, ...BRANCH_LINK, ...BRANCH_ROLE, BRANCH_PROMOTE.replace(/ -Force$/, " -NoGlobalCatalog -Force")]);
  assert.equal(branchTasks(nogc)["global-catalog"], false);
  const ntds = "CN=NTDS Settings,CN=BR-DC01,CN=Servers,CN=Denver,CN=Sites,CN=Configuration,DC=harborline,DC=local";
  assert.match(run(nogc, "ps", "Set-ADObject -Identity CN=Nope -Replace @{options='1'}").text, /Cannot find an object/);
  fixed = run(nogc, "ps", `Set-ADObject -Identity "${ntds}" -Replace @{options='1'}`).state;
  assert.equal(branchTasks(fixed)["global-catalog"], true);

  // Moving a role away from HQ breaks the requirement; moving it back restores it.
  const full = branchSteps(createBranchOfficeServer(), [...BRANCH_SITE, ...BRANCH_LINK, ...BRANCH_ROLE, BRANCH_PROMOTE]);
  const askedMove = ps(full, "C:\\", "Move-ADDirectoryServerOperationMasterRole -Identity BR-DC01 -OperationMasterRole PDCEmulator");
  assert.ok(askedMove.confirm);
  assert.equal(branchTasks(full).fsmo, true);
  const moved = run(full, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity BR-DC01 -OperationMasterRole PDCEmulator,RIDMaster -Force").state;
  assert.equal(branchTasks(moved).fsmo, false);
  assert.match(run(moved, "cmd", "netdom query fsmo").text, /PDC\s+br-dc01\.harborline\.local/);
  assert.match(run(moved, "ps", "Get-ADDomainController -Filter * | Format-List Name,OperationMasterRoles").text, /OperationMasterRoles : \{PDCEmulator, RIDMaster\}/);
  assert.match(run(full, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity BR-DC01 -OperationMasterRole Bogus -Force").text, /Cannot convert value "Bogus"/);
  const back = run(moved, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity HQ-DC01 -OperationMasterRole 0,1 -Force").state;
  assert.equal(branchTasks(back).fsmo, true);
});

test("dcdiag and repadmin on a server that is not yet a domain controller", () => {
  const state = createBranchOfficeServer();
  assert.match(run(state, "cmd", "dcdiag").text, /not a domain controller/);
  assert.match(run(state, "cmd", "dcdiag /s:HQ-DC01").text, /Home Server = HQ-DC01/);
  assert.match(run(state, "cmd", "dcdiag /s:NOPE").text, /LDAP bind failed/);
  assert.match(run(state, "cmd", "repadmin /replsummary").text, /HQ-DC01/);
  assert.match(run(state, "cmd", "netdom query").text, /syntax/);
  assert.match(run(state, "cmd", "nltest").text, /Usage: nltest/);
});

const GP_PROJECT = ["windows-administration", "windows-server-infrastructure", "group-policy-management", "standardize-workstations-with-group-policy"] as const;
const GP_OU = "OU=Workstations,OU=Harborline,DC=harborline,DC=local";

function gpTasks(state: MachineState) {
  const project = findSimProject(...GP_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function gpSteps(state: MachineState, lines: string[]) {
  let current = state;
  for (const line of lines) current = run(current, "ps", line).state;
  return current;
}

const GP_CREATE = ['New-GPO -Name "Workstation Baseline"', `New-GPLink -Name "Workstation Baseline" -Target "${GP_OU}"`];
const GP_SETTINGS = [
  'Set-GPPrefRegistryValue -Name "Workstation Baseline" -Context User -Key "HKCU\\Network\\S" -ValueName RemotePath -Type String -Value "\\\\HQ-FS01\\Shared"',
  'Set-GPPrefRegistryValue -Name "Workstation Baseline" -Context User -Key "HKCU\\Printers\\Connections\\,,HQ-FS01,OFFICE-PRN01" -ValueName Provider -Type String -Value win32spl.dll',
  'Set-GPRegistryValue -Name "Workstation Baseline" -Key "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -ValueName InactivityTimeoutSecs -Type DWord -Value 600',
];
const GP_LOOPBACK = 'Set-GPRegistryValue -Name "Workstation Baseline" -Key "HKLM\\Software\\Policies\\Microsoft\\Windows\\System" -ValueName UserPolicyMode -Type DWord -Value 1';
const GP_REFRESH = ["Invoke-GPUpdate -Computer ACC-PC07 -Force", "Invoke-GPUpdate -Computer SHP-PC03 -Force"];

test("group policy project starts with two GPOs, three computers and nothing done", () => {
  const state = createWorkstationPolicyServer();
  assert.equal(findSimProject(...GP_PROJECT)?.machine.id, "workstation-policy-server");
  assert.equal(state.hostname, "HQ-DC01");
  assert.deepEqual(gpTasks(state), { create: false, link: false, drive: false, printer: false, lock: false, loopback: false, reach: false, verify: false });
  const all = run(state, "ps", "Get-GPO -All").text;
  assert.match(all, /DisplayName\s+: Default Domain Policy/);
  assert.match(all, /DisplayName\s+: Legacy Desktop Policy/);
  const before = run(state, "cmd", "gpresult /s ACC-PC07 /r").text;
  assert.match(before, /RSOP data for HARBORLINE\\jlee on ACC-PC07 : Logging Mode/);
  assert.match(before, /Legacy Desktop Policy/);
  assert.doesNotMatch(before, /Workstation Baseline/);
});

test("New-GPO, New-GPLink and Get-GPInheritance", () => {
  let state = createWorkstationPolicyServer();
  const created = run(state, "ps", 'New-GPO -Name "Workstation Baseline" -Comment "Drives, printer, lock"');
  assert.match(created.text, /DisplayName\s+: Workstation Baseline/);
  assert.match(created.text, /GpoStatus\s+: AllSettingsEnabled/);
  assert.match(created.text, /Id\s+: [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  state = created.state;
  assert.equal(gpTasks(state).create, true);
  assert.equal(gpTasks(state).link, false);
  assert.match(run(state, "ps", 'New-GPO -Name "workstation baseline"').text, /already exists/);
  assert.match(run(state, "ps", "New-GPO").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", 'Get-GPO -Name "Nope"').text, /was not found/);
  assert.match(run(state, "ps", 'New-GPLink -Name "Workstation Baseline" -Target "OU=Nope,DC=harborline,DC=local"').text, /was not found/);
  assert.match(run(state, "ps", 'New-GPLink -Name "Nope" -Target "' + GP_OU + '"').text, /was not found/);
  const linked = run(state, "ps", `New-GPLink -Name "Workstation Baseline" -Target "${GP_OU}" -LinkEnabled Yes`);
  assert.match(linked.text, /Enabled\s+: True/);
  assert.match(linked.text, /Order\s+: 1/);
  assert.equal(gpTasks(linked.state).link, true);
  assert.match(run(linked.state, "ps", `New-GPLink -Name "Workstation Baseline" -Target "${GP_OU}"`).text, /already linked/);
  const inheritance = run(linked.state, "ps", `Get-GPInheritance -Target "${GP_OU}"`).text;
  assert.match(inheritance, /GpoLinks\s+: \{Workstation Baseline\}/);
  assert.match(inheritance, /InheritedGpoLinks\s+: \{Workstation Baseline, Legacy Desktop Policy, Default Domain Policy\}/);
  // A disabled link does not count.
  const off = run(linked.state, "ps", `Set-GPLink -Name "Workstation Baseline" -Target "${GP_OU}" -LinkEnabled No`).state;
  assert.equal(gpTasks(off).link, false);
  assert.equal(gpTasks(run(off, "ps", `Remove-GPLink -Name "Workstation Baseline" -Target "${GP_OU}"`).state).link, false);
});

test("Set-GPRegistryValue and Set-GPPrefRegistryValue validate their arguments", () => {
  const state = run(createWorkstationPolicyServer(), "ps", 'New-GPO -Name "Workstation Baseline"').state;
  assert.match(run(state, "ps", 'Set-GPRegistryValue -Name "Nope" -Key "HKLM\\Software\\X" -ValueName A -Type DWord -Value 1').text, /was not found/);
  assert.match(run(state, "ps", 'Set-GPRegistryValue -Name "Workstation Baseline" -Key "HKLM\\Software\\X" -ValueName A -Type Bogus -Value 1').text, /does not belong to the set/);
  assert.match(run(state, "ps", 'Set-GPRegistryValue -Name "Workstation Baseline" -Key "HKLM\\Software\\X" -ValueName A -Type DWord -Value ten').text, /Cannot convert value "ten"/);
  assert.match(run(state, "ps", 'Set-GPRegistryValue -Name "Workstation Baseline" -Key "C:\\X" -ValueName A -Type DWord -Value 1').text, /is not valid/);
  assert.match(run(state, "ps", 'Set-GPPrefRegistryValue -Name "Workstation Baseline" -Key "HKCU\\Network\\S" -ValueName RemotePath -Type String -Value x').text, /Missing an argument for parameter 'Context'/);
  assert.match(run(state, "ps", 'Set-GPPrefRegistryValue -Name "Workstation Baseline" -Context Computer -Key "HKCU\\Network\\S" -ValueName RemotePath -Type String -Value x').text, /does not match the computer context/);
  const set = run(state, "ps", 'Set-GPRegistryValue -Name "Workstation Baseline" -Key "HKEY_LOCAL_MACHINE\\Software\\Policies\\X" -ValueName A -Type DWord -Value 1');
  assert.match(set.text, /ComputerVersion\s+: AD Version: 1, SysVol Version: 1/);
  assert.match(set.text, /UserVersion\s+: AD Version: 0, SysVol Version: 0/);
});

test("a learner completes the group policy project", () => {
  let state = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, ...GP_SETTINGS]);
  let tasks = gpTasks(state);
  assert.equal(tasks.create && tasks.link && tasks.drive && tasks.printer && tasks.lock, true);
  // The drive and printer are user settings in a computer OU: without loopback they never arrive.
  assert.equal(tasks.loopback, false);
  assert.equal(tasks.reach, false);
  state = run(state, "ps", GP_LOOPBACK).state;
  tasks = gpTasks(state);
  assert.equal(tasks.loopback, true);
  assert.equal(tasks.reach, true);
  assert.equal(tasks.verify, false);
  // gpresult shows what the last refresh gave, so it still lacks the GPO before Invoke-GPUpdate.
  assert.doesNotMatch(run(state, "cmd", "gpresult /s ACC-PC07 /r").text, /Workstation Baseline/);
  assert.equal(gpTasks(run(state, "cmd", "gpresult /s ACC-PC07 /r").state).verify, false);
  state = gpSteps(state, GP_REFRESH);
  const report = run(state, "cmd", "gpresult /s ACC-PC07 /r");
  assert.match(report.text, /COMPUTER SETTINGS/);
  assert.match(report.text, /USER SETTINGS/);
  assert.match(report.text, /CN=ACC-PC07,OU=Workstations,OU=Harborline,DC=harborline,DC=local/);
  assert.match(report.text, /Applied Group Policy Objects\s+-+\s+Workstation Baseline\s+Default Domain Policy/);
  assert.match(report.text, /Applied Group Policy Objects\s+-+\s+Workstation Baseline\s+Legacy Desktop Policy/);
  assert.equal(gpTasks(report.state).verify, true);
  const tbrooks = run(state, "cmd", "gpresult /s SHP-PC03 /scope user /r").text;
  assert.match(tbrooks, /RSOP data for HARBORLINE\\tbrooks on SHP-PC03/);
  assert.match(tbrooks, /Workstation Baseline/);
  assert.doesNotMatch(tbrooks, /COMPUTER SETTINGS/);
  assert.deepEqual(Object.values(gpTasks(report.state)).every(Boolean), true);
});

test("the secure screen saver also counts as the 10-minute lock", () => {
  const key = '"HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop"';
  const saver = (name: string, type: string, value: string) => `Set-GPRegistryValue -Name "Workstation Baseline" -Key ${key} -ValueName ${name} -Type ${type} -Value ${value}`;
  let state = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, GP_SETTINGS[0], GP_SETTINGS[1], GP_LOOPBACK, saver("ScreenSaveTimeOut", "String", "600")]);
  assert.equal(gpTasks(state).lock, false);
  state = gpSteps(state, [saver("ScreenSaveActive", "String", "1"), saver("ScreenSaverIsSecure", "String", "1")]);
  assert.equal(gpTasks(state).lock, true);
  assert.equal(gpTasks(state).reach, true);
  // A wrong time (10 minutes typed as 10) does not count.
  const wrong = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, GP_SETTINGS[2].replace("-Value 600", "-Value 10")]);
  assert.equal(gpTasks(wrong).lock, false);
});

test("the user settings do not reach users without loopback, and the old policy wins until the new one is closer", () => {
  const key = '"HKCU\\Software\\Policies\\Microsoft\\Windows\\Control Panel\\Desktop"';
  const lines = ["ScreenSaveTimeOut|600", "ScreenSaveActive|1", "ScreenSaverIsSecure|1"].map((item) => {
    const [name, value] = item.split("|");
    return `Set-GPRegistryValue -Name "Workstation Baseline" -Key ${key} -ValueName ${name} -Type String -Value ${value}`;
  });
  const state = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, GP_SETTINGS[0], GP_SETTINGS[1], ...lines]);
  assert.equal(gpTasks(state).reach, false);
  // With loopback in Replace mode only the computer's OU chain supplies user settings. OU=Workstations sits under
  // OU=Harborline, so the old policy still reaches the user that way, listed after the baseline that beats it.
  const replace = run(gpSteps(state, GP_REFRESH), "ps", GP_LOOPBACK.replace("-Value 1", "-Value 2")).state;
  assert.equal(gpTasks(replace).loopback, true);
  assert.equal(gpTasks(replace).reach, true);
  const replaced = gpSteps(replace, GP_REFRESH);
  assert.match(run(replaced, "cmd", "gpresult /s ACC-PC07 /scope user /r").text, /Applied Group Policy Objects\s+-+\s+Workstation Baseline\s+Legacy Desktop Policy\s+The following/);
  // With loopback in Merge mode both apply and the baseline, applied last, wins.
  const merge = gpSteps(state, [GP_LOOPBACK, ...GP_REFRESH]);
  const mergedText = run(merge, "cmd", "gpresult /s ACC-PC07 /scope user /r").text;
  assert.match(mergedText, /Workstation Baseline\s+Legacy Desktop Policy/);
  assert.equal(mergedText.split("Legacy Desktop Policy").length, 2);
  assert.equal(gpTasks(merge).reach, true);
});

test("security filtering, enforced links and blocked inheritance change what reaches the workstations", () => {
  const base = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, ...GP_SETTINGS, GP_LOOPBACK]);
  assert.equal(gpTasks(base).reach, true);
  // Filtering to a group that holds neither the computers nor the users keeps the GPO off both.
  assert.match(run(base, "ps", 'Set-GPPermission -Name "Workstation Baseline" -TargetName Nobody -TargetType Group -PermissionLevel GpoApply').text, /could not be found/);
  assert.match(run(base, "ps", 'Set-GPPermission -Name "Workstation Baseline" -TargetName Finance -TargetType Group -PermissionLevel Bogus').text, /does not belong to the set/);
  const filtered = gpSteps(base, [
    'Set-GPPermission -Name "Workstation Baseline" -TargetName "Authenticated Users" -TargetType Group -PermissionLevel None',
    'Set-GPPermission -Name "Workstation Baseline" -TargetName Finance -TargetType Group -PermissionLevel GpoApply',
    ...GP_REFRESH,
  ]);
  assert.equal(gpTasks(filtered).reach, false);
  const out = run(filtered, "cmd", "gpresult /s ACC-PC07 /r").text;
  assert.match(out, /Workstation Baseline\s+Filtering:\s+Denied \(Security\)/);
  // Adding Domain Computers and the Finance group restores it for Finance staff, but tbrooks is in Shipping.
  const partial = gpSteps(filtered, ['Set-GPPermission -Name "Workstation Baseline" -TargetName "Domain Computers" -TargetType Group -PermissionLevel GpoApply']);
  assert.equal(gpTasks(partial).reach, false);
  const fixed = gpSteps(partial, ['Set-GPPermission -Name "Workstation Baseline" -TargetName "Domain Users" -TargetType Group -PermissionLevel GpoApply']);
  assert.equal(gpTasks(fixed).reach, true);
  // GpoRead alone does not apply the policy.
  const readOnly = run(base, "ps", 'Set-GPPermission -Name "Workstation Baseline" -TargetName "Authenticated Users" -TargetType Group -PermissionLevel GpoRead').state;
  assert.equal(gpTasks(readOnly).reach, false);
  // Blocking inheritance on OU=Workstations drops the old policy but not the baseline linked there.
  const blocked = run(base, "ps", `Set-GPInheritance -Target "${GP_OU}" -IsBlocked Yes`);
  assert.match(blocked.text, /GpoInheritanceBlocked\s+: Yes/);
  assert.match(blocked.text, /InheritedGpoLinks\s+: \{Workstation Baseline\}/);
  assert.equal(gpTasks(blocked.state).reach, true);
  // An enforced link on a parent OU beats the baseline for the same setting.
  const enforced = gpSteps(base, [
    'Set-GPRegistryValue -Name "Legacy Desktop Policy" -Key "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -ValueName InactivityTimeoutSecs -Type DWord -Value 1800',
    `Set-GPLink -Name "Legacy Desktop Policy" -Target "OU=Harborline,DC=harborline,DC=local" -Enforced Yes`,
    `Set-GPInheritance -Target "${GP_OU}" -IsBlocked Yes`,
  ]);
  assert.equal(gpTasks(enforced).reach, false);
  assert.match(run(enforced, "ps", `Get-GPInheritance -Target "${GP_OU}"`).text, /InheritedGpoLinks\s+: \{Legacy Desktop Policy, Workstation Baseline\}/);
});

test("gpupdate, Invoke-GPUpdate and gpresult errors", () => {
  const state = gpSteps(createWorkstationPolicyServer(), [...GP_CREATE, ...GP_SETTINGS, GP_LOOPBACK]);
  const local = run(state, "cmd", "gpupdate /force").text;
  assert.match(local, /Updating policy\.\.\./);
  assert.match(local, /Computer Policy update has completed successfully\./);
  assert.match(local, /User Policy update has completed successfully\./);
  assert.doesNotMatch(run(state, "cmd", "gpupdate /target:computer").text, /User Policy/);
  assert.match(run(state, "cmd", "gpupdate /bogus").text, /Invalid Argument/);
  // A local gpupdate refreshes the domain controller only, not the workstations.
  assert.doesNotMatch(run(run(state, "cmd", "gpupdate /force").state, "cmd", "gpresult /s ACC-PC07 /r").text, /Workstation Baseline/);
  assert.match(run(state, "ps", "Invoke-GPUpdate -Computer NOPE-PC -Force").text, /could not be reached/);
  assert.match(run(state, "ps", "Invoke-GPUpdate -Computer ACC-PC07 -Target Bogus").text, /does not belong to the set/);
  assert.match(run(state, "cmd", "gpresult /s NOPE-PC /r").text, /RPC server is unavailable/);
  assert.match(run(state, "cmd", "gpresult /s ACC-PC07 /user nobody /r").text, /does not have RSOP data/);
  assert.match(run(state, "cmd", "gpresult /bogus").text, /Invalid argument/);
  // The domain controller's own report lists the Default Domain Policy.
  assert.match(run(state, "cmd", "gpresult /r").text, /RSOP data for HARBORLINE\\Administrator on HQ-DC01/);
  // The same commands work from PowerShell.
  assert.match(run(state, "ps", "gpresult /s SHP-PC03 /scope computer /r").text, /COMPUTER SETTINGS/);
  // Refreshing only the user side leaves the computer side as it was.
  const userOnly = run(state, "ps", "Invoke-GPUpdate -Computer ACC-PC07 -Target User -Force").state;
  const text = run(userOnly, "cmd", "gpresult /s ACC-PC07 /r").text;
  assert.match(text, /USER SETTINGS[\s\S]*Workstation Baseline/);
  assert.doesNotMatch(text.split("USER SETTINGS")[0], /Workstation Baseline/);
});

test("group policy cmdlets ignore other machines", () => {
  assert.match(run(createWindowsServer2025(), "ps", "New-GPO -Name X").text, /not recognized/);
});

const DNS_PROJECT = ["windows-administration", "windows-server-infrastructure", "dns-administration", "fix-name-resolution-across-the-company"] as const;

function dnsTasks(state: MachineState) {
  const project = findSimProject(...DNS_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function dnsSteps(state: MachineState, lines: string[]) {
  let current = state;
  for (const line of lines) current = run(current, "ps", line).state;
  return current;
}

const DNS_FIX_A = [
  "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01 -RRType A -Force",
  "Add-DnsServerResourceRecordA -ZoneName harborline.local -Name hq-app01 -IPv4Address 10.20.30.30",
];
const DNS_CNAME = 'Add-DnsServerResourceRecordCName -ZoneName harborline.local -Name intranet -HostNameAlias "hq-app01.harborline.local."';
const DNS_REVERSE = 'Add-DnsServerPrimaryZone -NetworkId "10.20.30.0/24" -ReplicationScope Domain';
const DNS_FORWARDERS = "Set-DnsServerForwarder -IPAddress 198.51.100.53, 198.51.100.54";
const DNS_SECURE = ["Set-DnsServerPrimaryZone -Name harborline.local -DynamicUpdate Secure", "Set-DnsServerPrimaryZone -Name 30.20.10.in-addr.arpa -DynamicUpdate Secure"];

test("dns project starts with a stale record, no alias, no reverse zone and no forwarders", () => {
  const state = createDnsFaultServer();
  assert.equal(findSimProject(...DNS_PROJECT)?.machine.id, "dns-fault-server");
  assert.deepEqual(dnsTasks(state), { "a-record": false, cname: false, forwarders: false, reverse: false, secure: false, verify: false });
  const zones = run(state, "ps", "Get-DnsServerZone").text;
  assert.match(zones, /harborline\.local\s+Primary\s+False\s+True\s+False/);
  assert.doesNotMatch(zones, /30\.20\.10/);
  assert.match(run(state, "ps", "Get-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01").text, /hq-app01\s+A\s+1\s+0\s+01:00:00\s+10\.20\.30\.25/);
  assert.match(run(state, "ps", "Get-DnsServerForwarder").text, /IPAddress\s+: \{\}/);
  const stale = run(state, "cmd", "nslookup hq-app01").text;
  assert.match(stale, /\*\*\* Can't find server name for address 10\.20\.30\.10: Non-existent domain/);
  assert.match(stale, /Server:  UnKnown/);
  assert.match(stale, /Name:    hq-app01\.harborline\.local\s+Address:  10\.20\.30\.25/);
  assert.match(run(state, "cmd", "nslookup intranet").text, /can't find intranet: Non-existent domain/);
});

test("Get-DnsServerResourceRecord filters and validates", () => {
  const state = createDnsFaultServer();
  const all = run(state, "ps", "Get-DnsServerResourceRecord -ZoneName harborline.local").text;
  assert.match(all, /HostName\s+RecordType\s+Type\s+Timestamp\s+TimeToLive\s+RecordData/);
  assert.match(all, /@\s+NS\s+2/);
  assert.match(all, /hq-fs01\s+A\s+1\s+0\s+01:00:00\s+10\.20\.30\.20/);
  const onlyA = run(state, "ps", "Get-DnsServerResourceRecord harborline.local -RRType A").text;
  assert.doesNotMatch(onlyA, /\sNS\s/);
  assert.match(run(state, "ps", "Get-DnsServerResourceRecord -ZoneName harborline.local -Name nope").text, /The DNS name does not exist/);
  assert.match(run(state, "ps", "Get-DnsServerResourceRecord -ZoneName nope.local").text, /Failed to get zone information for nope\.local/);
  assert.match(run(state, "ps", "Get-DnsServerResourceRecord").text, /Missing an argument for parameter 'ZoneName'/);
  assert.match(run(state, "ps", "Get-DnsServerResourceRecord -ZoneName harborline.local -RRType Bogus").text, /RRType/);
  assert.match(run(state, "ps", "Get-DnsServerZone -Name harborline.local | Format-List").text, /DynamicUpdate\s+: None/);
  assert.match(run(state, "ps", "Get-DnsServerZone -Name nope.local").text, /Failed to get zone information/);
});

test("adding a second A record leaves the stale address, so name resolution is still wrong", () => {
  let state = run(createDnsFaultServer(), "ps", "Add-DnsServerResourceRecordA -ZoneName harborline.local -Name hq-app01 -IPv4Address 10.20.30.30").state;
  assert.equal(dnsTasks(state)["a-record"], false);
  const text = run(state, "cmd", "nslookup hq-app01").text;
  assert.match(text, /Addresses:  10\.20\.30\.25\s+10\.20\.30\.30/);
  state = run(state, "ps", "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01 -RRType A -RecordData 10.20.30.25 -Force").state;
  assert.equal(dnsTasks(state)["a-record"], true);
  assert.match(run(state, "cmd", "nslookup hq-app01.harborline.local").text, /Address:  10\.20\.30\.30/);
});

test("Remove-DnsServerResourceRecord asks to confirm unless -Force is given", () => {
  const state = createDnsFaultServer();
  const asked = ps(state, "C:\\", "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01 -RRType A");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Are you sure you want to perform this action/);
  assert.equal(dnsTasks(asked.state)["a-record"], false);
  assert.equal(run(reduce(asked.state, asked.confirm.action), "ps", "Get-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01 -RRType A").text.includes("10.20.30.25"), false);
  assert.match(run(state, "ps", "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name hq-app01").text, /Missing an argument for parameter 'RRType'/);
  assert.match(run(state, "ps", "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name ghost -RRType A -Force").text, /does not exist/);
  assert.match(run(state, "ps", "Remove-DnsServerResourceRecord -Name hq-app01 -RRType A -Force").text, /Missing an argument for parameter 'ZoneName'/);
});

test("CNAME records: alias, collisions and bad targets", () => {
  let state = dnsSteps(createDnsFaultServer(), DNS_FIX_A);
  const created = run(state, "ps", DNS_CNAME);
  assert.equal(textOf([created.text]).trim(), "");
  state = created.state;
  assert.equal(dnsTasks(state).cname, true);
  const lookup = run(state, "cmd", "nslookup intranet").text;
  assert.match(lookup, /Name:    hq-app01\.harborline\.local/);
  assert.match(lookup, /Address:  10\.20\.30\.30/);
  assert.match(lookup, /Aliases:  intranet\.harborline\.local/);
  assert.match(run(state, "ps", DNS_CNAME).text, /already exists/);
  // A CNAME cannot sit where another record already is.
  assert.match(run(state, "ps", 'Add-DnsServerResourceRecordCName -ZoneName harborline.local -Name hq-fs01 -HostNameAlias "hq-app01.harborline.local."').text, /CNAME collision/);
  assert.match(run(state, "ps", "Add-DnsServerResourceRecordA -ZoneName harborline.local -Name intranet -IPv4Address 10.20.30.31").text, /CNAME collision/);
  assert.match(run(state, "ps", "Add-DnsServerResourceRecordCName -ZoneName harborline.local -Name intranet2").text, /Missing an argument for parameter 'HostNameAlias'/);
  assert.match(run(state, "ps", "Add-DnsServerResourceRecordA -ZoneName harborline.local -Name x -IPv4Address 10.20.30").text, /invalid IP address/);
  // An alias to a name that does not exist leaves the check failing.
  const dangling = run(createDnsFaultServer(), "ps", 'Add-DnsServerResourceRecordCName -ZoneName harborline.local -Name intranet -HostNameAlias "hq-web01.harborline.local."').state;
  assert.equal(dnsTasks(dangling).cname, false);
  assert.match(run(dangling, "cmd", "nslookup intranet").text, /Non-existent domain/);
  // An alias to the stale record still reaches the wrong address until the A record is fixed.
  const early = run(createDnsFaultServer(), "ps", DNS_CNAME).state;
  assert.equal(dnsTasks(early).cname, false);
  assert.match(run(early, "cmd", "nslookup intranet").text, /Address:  10\.20\.30\.25/);
});

test("reverse zones: created from a network ID, AD-integrated, with PTR lookups", () => {
  const state = createDnsFaultServer();
  assert.match(run(state, "ps", 'Add-DnsServerPrimaryZone -NetworkId "10.20.30.0"').text, /NetworkId/);
  assert.match(run(state, "ps", 'Add-DnsServerPrimaryZone -NetworkId "10.20.30.0/24"').text, /Parameter set cannot be resolved/);
  assert.match(run(state, "ps", "Add-DnsServerPrimaryZone").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", 'Add-DnsServerPrimaryZone -NetworkId "10.20.30.0/24" -ReplicationScope Bogus').text, /does not belong to the set/);
  const created = run(state, "ps", DNS_REVERSE).state;
  assert.equal(dnsTasks(created).reverse, true);
  assert.match(run(created, "ps", "Get-DnsServerZone").text, /30\.20\.10\.in-addr\.arpa\s+Primary\s+False\s+True\s+True/);
  assert.match(run(created, "ps", DNS_REVERSE).text, /already exists/);
  // The server still has no PTR record for its own address.
  assert.match(run(created, "cmd", "nslookup hq-fs01").text, /Server:  UnKnown/);
  const withPtr = dnsSteps(created, [
    "Add-DnsServerResourceRecordPtr -ZoneName 30.20.10.in-addr.arpa -Name 10 -PtrDomainName hq-dc01.harborline.local",
    "Add-DnsServerResourceRecordPtr -ZoneName 30.20.10.in-addr.arpa -Name 20 -PtrDomainName hq-fs01.harborline.local.",
  ]);
  assert.match(run(withPtr, "cmd", "nslookup hq-fs01").text, /^Server:  hq-dc01\.harborline\.local/m);
  assert.match(run(withPtr, "cmd", "nslookup 10.20.30.20").text, /Name:    hq-fs01\.harborline\.local/);
  assert.match(run(withPtr, "cmd", "nslookup 10.20.30.99").text, /can't find 10\.20\.30\.99: Non-existent domain/);
  // Also by zone name.
  assert.equal(dnsTasks(run(state, "ps", "Add-DnsServerPrimaryZone -Name 30.20.10.in-addr.arpa -ReplicationScope Forest").state).reverse, true);
  // A file-backed reverse zone is not AD-integrated, and cannot use secure updates.
  const file = run(state, "ps", 'Add-DnsServerPrimaryZone -NetworkId "10.20.30.0/24" -ZoneFile "30.20.10.in-addr.arpa.dns"').state;
  assert.equal(dnsTasks(file).reverse, false);
  assert.match(run(file, "ps", "Set-DnsServerPrimaryZone -Name 30.20.10.in-addr.arpa -DynamicUpdate Secure").text, /only for Active Directory-integrated zones/);
  const removed = ps(file, "C:\\", "Remove-DnsServerZone -Name 30.20.10.in-addr.arpa");
  assert.ok(removed.confirm);
  assert.doesNotMatch(run(reduce(removed.state, removed.confirm.action), "ps", "Get-DnsServerZone").text, /30\.20\.10/);
  assert.doesNotMatch(run(file, "ps", "Remove-DnsServerZone -Name 30.20.10.in-addr.arpa -Force").text, /Failed/);
  assert.match(run(file, "ps", "Remove-DnsServerZone -Name nope -Force").text, /Failed to get zone information/);
});

test("forwarders: set, add, remove and validate", () => {
  const state = createDnsFaultServer();
  assert.match(run(state, "ps", "Set-DnsServerForwarder").text, /Missing an argument for parameter 'IPAddress'/);
  assert.match(run(state, "ps", "Set-DnsServerForwarder -IPAddress 198.51.100").text, /invalid IP address/);
  const set = run(state, "ps", DNS_FORWARDERS).state;
  assert.equal(dnsTasks(set).forwarders, true);
  assert.match(run(set, "ps", "Get-DnsServerForwarder").text, /IPAddress\s+: \{198\.51\.100\.53, 198\.51\.100\.54\}/);
  // A wrong address is a mistake the check catches.
  const wrong = run(state, "ps", "Set-DnsServerForwarder -IPAddress 198.51.100.53,8.8.8.8").state;
  assert.equal(dnsTasks(wrong).forwarders, false);
  assert.equal(dnsTasks(run(state, "ps", "Set-DnsServerForwarder -IPAddress 8.8.8.8").state).forwarders, false);
  const added = run(run(state, "ps", "Add-DnsServerForwarder -IPAddress 198.51.100.53").state, "ps", "Add-DnsServerForwarder -IPAddress 198.51.100.54, 198.51.100.53").state;
  assert.match(run(added, "ps", "Get-DnsServerForwarder").text, /\{198\.51\.100\.53, 198\.51\.100\.54\}/);
  assert.match(run(state, "ps", "Remove-DnsServerForwarder -IPAddress 198.51.100.53 -Force").text, /not configured/);
  const removed = run(set, "ps", "Remove-DnsServerForwarder -IPAddress 198.51.100.54 -Force").state;
  assert.match(run(removed, "ps", "Get-DnsServerForwarder").text, /\{198\.51\.100\.53\}/);
  assert.ok(ps(set, "C:\\", "Remove-DnsServerForwarder -IPAddress 198.51.100.54").confirm);
  assert.ok(ps(state, "C:\\", "Clear-DnsServerCache").confirm);
  assert.deepEqual(ps(state, "C:\\", "Clear-DnsServerCache -Force").lines, []);
});

test("secure dynamic updates need an AD-integrated zone and a valid mode", () => {
  const state = createDnsFaultServer();
  assert.match(run(state, "ps", "Set-DnsServerPrimaryZone -Name harborline.local -DynamicUpdate Everyone").text, /does not belong to the set/);
  assert.match(run(state, "ps", "Set-DnsServerPrimaryZone -Name nope.local -DynamicUpdate Secure").text, /Failed to get zone information/);
  assert.match(run(state, "ps", "Set-DnsServerPrimaryZone -DynamicUpdate Secure").text, /Missing an argument for parameter 'Name'/);
  const one = run(state, "ps", DNS_SECURE[0]).state;
  assert.match(run(one, "ps", "Get-DnsServerZone -Name harborline.local | Format-List").text, /DynamicUpdate\s+: Secure/);
  assert.equal(dnsTasks(one).secure, false);
  const loose = dnsSteps(createDnsFaultServer(), [DNS_REVERSE, "Set-DnsServerPrimaryZone -Name harborline.local -DynamicUpdate NonsecureAndSecure", DNS_SECURE[1]]);
  assert.equal(dnsTasks(loose).secure, false);
});

test("a learner completes the dns project", () => {
  let state = createDnsFaultServer();
  state = dnsSteps(state, [...DNS_FIX_A, DNS_CNAME, DNS_REVERSE, DNS_FORWARDERS, ...DNS_SECURE]);
  let tasks = dnsTasks(state);
  assert.deepEqual(tasks, { "a-record": true, cname: true, forwarders: true, reverse: true, secure: true, verify: false });
  // Checking only one name is not enough.
  state = run(state, "cmd", "nslookup intranet").state;
  assert.equal(dnsTasks(state).verify, false);
  state = run(state, "ps", "nslookup hq-app01").state;
  tasks = dnsTasks(state);
  assert.equal(Object.values(tasks).every(Boolean), true);
  // Names outside the company resolve as non-authoritative answers.
  assert.match(run(state, "cmd", "nslookup www.example.com").text, /Non-authoritative answer:\s+Name:    www\.example\.com\s+Address:  93\.184\.216\.34/);
  assert.match(run(state, "cmd", "nslookup nothing.example.org").text, /Non-existent domain/);
});

test("nslookup before the fix does not count as verification, and a later break undoes it", () => {
  let state = dnsSteps(createDnsFaultServer(), [DNS_CNAME]);
  state = run(run(state, "cmd", "nslookup intranet").state, "cmd", "nslookup hq-app01").state;
  assert.equal(dnsTasks(state).verify, false);
  const fixed = dnsSteps(createDnsFaultServer(), [...DNS_FIX_A, DNS_CNAME]);
  const looked = run(run(fixed, "cmd", "nslookup intranet").state, "cmd", "nslookup hq-app01").state;
  assert.equal(dnsTasks(looked).verify, true);
  const broken = run(looked, "ps", "Remove-DnsServerResourceRecord -ZoneName harborline.local -Name intranet -RRType CNAME -Force").state;
  assert.equal(dnsTasks(broken).verify, false);
  // nslookup pointed at another server is not answered from this server's zones.
  assert.doesNotMatch(run(createDnsFaultServer(), "cmd", "nslookup hq-app01 10.20.30.1").text, /Name:    hq-app01/);
  assert.match(run(createDnsFaultServer(), "cmd", "nslookup").text, /Interactive nslookup is not supported/);
});

test("dns cmdlets ignore other machines", () => {
  assert.match(run(createWindowsServer2025(), "ps", "Add-DnsServerForwarder -IPAddress 198.51.100.53").text, /not recognized/);
});

// ---------------------------------------------------------------- PowerShell scripts: Automate New-Hire Setup

const HIRE_PROJECT = ["windows-administration", "core-systems-administration", "powershell-automation", "automate-new-hire-setup"] as const;

const HIRE_SCRIPT = [
  '[CmdletBinding(SupportsShouldProcess)]',
  'param(',
  '    [string]$CsvPath = "C:\\Scripts\\hires.csv",',
  '    [string]$LogPath = "C:\\Logs\\new-hire.log",',
  '    [string]$HomeRoot = "C:\\Homes"',
  ')',
  '',
  'function Write-Log {',
  '    param([string]$Message, [string]$Level = "INFO")',
  '    $stamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"',
  '    Add-Content -Path $LogPath -Value "$stamp [$Level] $Message" -WhatIf:$false',
  '}',
  '',
  'function New-Hire {',
  '    [CmdletBinding(SupportsShouldProcess)]',
  '    param([string]$FullName, [string]$Username, [string]$Department)',
  '    $password = ConvertTo-SecureString "Welcome#2026!" -AsPlainText -Force',
  '    New-LocalUser -Name $Username -FullName $FullName -Password $password -ErrorAction Stop',
  '    Add-LocalGroupMember -Group $Department -Member $Username -ErrorAction Stop',
  '    $homePath = "$HomeRoot\\$Username"',
  '    New-Item -ItemType Directory -Path "$HomeRoot\\$Username" -ErrorAction Stop',
  '    if ($PSCmdlet.ShouldProcess($homePath, "Set permissions")) {',
  '        icacls "$HomeRoot\\$Username" /inheritance:r /grant "${Username}:(OI)(CI)M" /grant "Administrators:(OI)(CI)F"',
  '    }',
  '    Write-Log "Created $Username in $Department"',
  '}',
  '',
  'if (-not (Test-Path "C:\\Logs")) { New-Item -ItemType Directory -Path "C:\\Logs" -WhatIf:$false | Out-Null }',
  '$hires = Import-Csv -Path $CsvPath',
  'foreach ($row in $hires) {',
  '    try {',
  '        New-Hire -FullName $row.FullName -Username $row.Username -Department $row.Department',
  '    }',
  '    catch {',
  '        Write-Log "ERROR for $($row.Username): $($_.Exception.Message)" "ERROR"',
  '    }',
  '}',
];

function hireMachine() {
  const project = findSimProject(...HIRE_PROJECT);
  assert.ok(project);
  return { project: project!, state: project!.machine.create() };
}

function rolesMachine() {
  const project = findSimProject("windows-administration", "windows-server-infrastructure", "server-roles-and-features", "prepare-a-server-for-its-new-roles");
  assert.ok(project);
  return { project: project!, state: project!.machine.create() };
}

function withScript(state: MachineState, lines: string[], path = "C:\\Scripts\\New-Hire.ps1") {
  return applyFs(state, { type: "fs.write", path, cwd: "C:\\", content: lines.join("\r\n") }, "2026-12-05T12:00:00.000Z").state;
}

function psIn(state: MachineState, cwd: string, ...lines: string[]) {
  let current = state;
  const out: string[] = [];
  for (const line of lines) {
    const result = ps(current, cwd, line);
    current = result.state;
    out.push(...result.lines);
  }
  return { state: current, out };
}

function hireStates(state: MachineState) {
  const { project } = hireMachine();
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function logOf(state: MachineState) {
  return lookup(state.fs, "C:\\Logs\\new-hire.log").node?.content ?? "";
}

test("new-hire project is registered and starts with nothing done", () => {
  const { project, state } = hireMachine();
  assert.equal(project.ticket.id, "REQ-2020");
  assert.equal(state.hostname, "HQ-FS02");
  assert.equal(state.scripting?.policy, "Restricted");
  assert.ok(Object.values(hireStates(state)).every((done) => !done));
  assert.ok(lookup(state.fs, "C:\\Scripts\\hires.csv").node);
});

test("Get-ExecutionPolicy and Set-ExecutionPolicy", () => {
  let { state } = hireMachine();
  assert.deepEqual(ps(state, "C:\\", "Get-ExecutionPolicy").lines, ["Restricted"]);
  const list = textOf(ps(state, "C:\\", "Get-ExecutionPolicy -List").lines);
  assert.match(list, /LocalMachine Restricted/);
  const bad = ps(state, "C:\\", "Set-ExecutionPolicy Sometimes").lines.join("\n");
  assert.match(bad, /does not belong to the set/);
  // Without -Force it asks first; answering yes applies it.
  const asked = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Execution Policy Change/);
  assert.equal(ps(asked.state, "C:\\", "Get-ExecutionPolicy").lines[0], "Restricted");
  state = ps(state, "C:\\", "Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope LocalMachine -Force").state;
  assert.deepEqual(ps(state, "C:\\", "Get-ExecutionPolicy").lines, ["RemoteSigned"]);
  assert.equal(hireStates(state).policy, false, "the script file does not exist yet");
});

test("a script cannot run while the execution policy is Restricted", () => {
  let { state } = hireMachine();
  state = withScript(state, ["Write-Host 'hello'"]);
  const result = ps(state, "C:\\Scripts", ".\\New-Hire.ps1");
  assert.match(result.lines[0], /cannot be loaded because running scripts is disabled on this system/);
  assert.match(textOf(result.lines), /UnauthorizedAccess/);
  state = ps(state, "C:\\", "Set-ExecutionPolicy AllSigned -Force").state;
  assert.match(textOf(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines), /not digitally signed/);
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  assert.deepEqual(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines, ["hello"]);
  assert.equal(hireStates(state).policy, true);
});

test("script interpreter: variables, functions, if, foreach, strings and try/catch", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, [
    "param([string]$Name = 'World', [int]$Count = 2, [switch]$Loud)",
    "function Say { param([string]$Text, [string]$Mark = '.') Write-Host \"$Text$Mark\" }",
    "$total = 0",
    "foreach ($n in 1..3) { $total += $n }",
    "Say -Text \"Hello $Name\" -Mark '!'",
    "Say 'positional'",
    "if ($Loud) { Write-Host 'LOUD' } elseif ($Count -gt 5) { Write-Host 'big' } else { Write-Host 'quiet' }",
    "try { throw 'boom' } catch { Write-Host \"caught: $($_.Exception.Message)\" } finally { Write-Host 'finally' }",
    "Write-Host ('{0}-{1}' -f 'a', 'b')",
    "$names = @('x','y') ; Write-Host ($names -join '+') ; Write-Host $names.Count",
    "$stamp = Get-Date -Format 'yyyy-MM-dd'",
    "Write-Host $stamp",
  ], "C:\\Scripts\\demo.ps1");
  const run = ps(state, "C:\\Scripts", ".\\demo.ps1 -Name Ana");
  assert.deepEqual(run.lines, ["Hello Ana!", "positional.", "quiet", "caught: boom", "finally", "a-b", "x+y", "2", "2026-03-15"]);
  assert.deepEqual(ps(state, "C:\\Scripts", ".\\demo.ps1 -Loud -Count 9").lines.slice(2, 3), ["LOUD"]);
  assert.match(textOf(ps(state, "C:\\Scripts", ".\\demo.ps1 -Nope").lines), /A parameter cannot be found that matches parameter name 'Nope'/);
});

test("a script with a missing brace fails before anything runs", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, ["Write-Host 'before'", "foreach ($x in 1..2) {", "  Write-Host $x"]);
  const result = ps(state, "C:\\Scripts", ".\\New-Hire.ps1");
  assert.match(textOf(result.lines), /Missing closing '}' in statement block or type definition/);
  assert.ok(!textOf(result.lines).includes("before"));
});

test("-WhatIf needs SupportsShouldProcess and previews without changing anything", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, ["New-LocalUser -Name temp1 -NoPassword"], "C:\\Scripts\\plain.ps1");
  assert.match(textOf(ps(state, "C:\\Scripts", ".\\plain.ps1 -WhatIf").lines), /A parameter cannot be found that matches parameter name 'WhatIf'/);
  state = withScript(state, ["[CmdletBinding(SupportsShouldProcess)]", "param()", "New-LocalUser -Name temp1 -NoPassword", "New-Item -ItemType Directory -Path C:\\Homes\\temp1"], "C:\\Scripts\\plain.ps1");
  const preview = ps(state, "C:\\Scripts", ".\\plain.ps1 -WhatIf");
  assert.match(textOf(preview.lines), /What if: Performing the operation "New-LocalUser" on target "temp1"/);
  assert.match(textOf(preview.lines), /What if: Performing the operation "Create Directory" on target "Destination: C:\\Homes\\temp1"/);
  assert.ok(!accountsOf(preview.state).users.some((user) => user.name === "temp1"));
  assert.ok(!lookup(preview.state.fs, "C:\\Homes\\temp1").node);
  assert.equal(preview.state.scripting?.whatIfRuns, 1);
  const real = ps(state, "C:\\Scripts", ".\\plain.ps1");
  assert.ok(accountsOf(real.state).users.some((user) => user.name === "temp1"));
  assert.equal(real.state.scripting?.whatIfRuns, 0);
});

test("-WhatIf typed at the console previews instead of changing", () => {
  const { state } = hireMachine();
  const result = ps(state, "C:\\", "New-LocalUser -Name nobody -NoPassword -WhatIf");
  assert.match(result.lines[0], /^What if: Performing the operation/);
  assert.ok(!accountsOf(result.state).users.some((user) => user.name === "nobody"));
});

test("without -ErrorAction Stop a failing cmdlet is not caught", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, ["try { New-LocalUser -Name gwhite -NoPassword; Write-Host 'after' } catch { Write-Host 'caught' }"]);
  const result = ps(state, "C:\\Scripts", ".\\New-Hire.ps1");
  assert.match(textOf(result.lines), /New-LocalUser : User gwhite already exists/);
  assert.ok(!textOf(result.lines).includes("caught"));
  assert.ok(textOf(result.lines).includes("after"));
  state = withScript(state, ["try { New-LocalUser -Name gwhite -NoPassword -ErrorAction Stop; Write-Host 'after' } catch { Write-Host \"caught: $($_.Exception.Message)\" }"]);
  assert.deepEqual(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines, ["caught: User gwhite already exists."]);
  state = withScript(state, ["$ErrorActionPreference = 'Stop'", "try { New-LocalUser -Name gwhite -NoPassword } catch { Write-Host 'caught by preference' }"]);
  assert.deepEqual(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines, ["caught by preference"]);
});

test("Import-Csv in a script reads rows and reports a missing file", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, ["$rows = Import-Csv -Path C:\\Scripts\\hires.csv", "Write-Host $rows.Count", "Write-Host $rows[0].Username"]);
  assert.deepEqual(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines.slice(0, 1), ["6"]);
  state = withScript(state, ["Import-Csv -Path C:\\Scripts\\missing.csv"]);
  assert.match(textOf(ps(state, "C:\\Scripts", ".\\New-Hire.ps1").lines), /Import-Csv : Cannot find path 'C:\\Scripts\\missing.csv' because it does not exist/);
});

test("icacls takes several /grant switches and /inheritance:r together", () => {
  let { state } = hireMachine();
  state = psIn(state, "C:\\", "New-LocalUser -Name atorres -NoPassword", "New-Item -ItemType Directory -Path C:\\Homes\\atorres", 'icacls C:\\Homes\\atorres /inheritance:r /grant "atorres:(OI)(CI)M" /grant "Administrators:(OI)(CI)F"').state;
  const listing = textOf(ps(state, "C:\\", "icacls C:\\Homes\\atorres").lines);
  assert.match(listing, /atorres:\(OI\)\(CI\)\(M\)/);
  assert.match(listing, /BUILTIN\\Administrators:\(OI\)\(CI\)\(F\)/);
  assert.ok(!listing.includes("BUILTIN\\Users"));
});

test("a learner completes the new-hire project", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Scope LocalMachine -Force").state;
  state = withScript(state, HIRE_SCRIPT);
  const preview = ps(state, "C:\\Scripts", ".\\New-Hire.ps1 -WhatIf");
  assert.match(textOf(preview.lines), /What if: Performing the operation "New-LocalUser" on target "atorres"/);
  state = preview.state;
  assert.equal(hireStates(state).loop, false, "the preview changes nothing");
  assert.equal(hireStates(state).whatif, true);
  state = ps(state, "C:\\Scripts", ".\\New-Hire.ps1").state;
  const states = hireStates(state);
  assert.deepEqual(states, { policy: true, functions: true, errors: true, loop: true, log: true, whatif: true });
  const log = logOf(state);
  assert.match(log, /ERROR for dpatel: Group Marketing was not found/);
  assert.match(log, /ERROR for gwhite: User gwhite already exists/);
  assert.ok(isMember(accountsOf(state), "Sales", "ebrooks"), "the row after the failures still ran");
  // A new hire cannot open another hire's folder; the administrators can.
  const home = lookup(state.fs, "C:\\Homes\\atorres").node as FsNode;
  assert.equal(allows(state.fs, home, "bokoye", "Read"), false);
  assert.equal(allows(state.fs, home, "atorres", "Modify"), true);
});

test("new-hire project common mistakes do not pass", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  // Leaving out /inheritance:r keeps every signed-in user able to read every home folder.
  const open = HIRE_SCRIPT.map((line) => line.replace("/inheritance:r ", ""));
  const loose = ps(withScript(state, open), "C:\\Scripts", ".\\New-Hire.ps1").state;
  assert.equal(hireStates(loose).loop, false);
  assert.equal(hireStates(loose).errors, true);
  // Without -ErrorAction Stop the failing rows are never caught or logged as errors.
  const quiet = HIRE_SCRIPT.map((line) => line.replace(/ -ErrorAction Stop/g, ""));
  const uncaught = ps(withScript(state, quiet), "C:\\Scripts", ".\\New-Hire.ps1");
  assert.equal(hireStates(uncaught.state).errors, false);
  assert.match(textOf(uncaught.lines), /Add-LocalGroupMember : Group Marketing was not found/);
  // A script that throws on the first bad row never reaches the later hires.
  const stopping = withScript(state, ["$ErrorActionPreference = 'Stop'", "New-LocalUser -Name gwhite -NoPassword", "New-LocalUser -Name later -NoPassword"]);
  const halted = ps(stopping, "C:\\Scripts", ".\\New-Hire.ps1");
  assert.ok(!accountsOf(halted.state).users.some((user) => user.name === "later"));
  // Logging into a folder that does not exist fails until the folder is made.
  const noFolder = HIRE_SCRIPT.filter((line) => !line.startsWith("if (-not (Test-Path"));
  const failing = ps(withScript(state, noFolder), "C:\\Scripts", ".\\New-Hire.ps1");
  assert.match(textOf(failing.lines), /Add-Content : Cannot find path 'C:\\Logs' because it does not exist/);
  assert.equal(hireStates(failing.state).log, false);
  // No -WhatIf run, no credit for the preview.
  assert.equal(hireStates(ps(withScript(state, HIRE_SCRIPT), "C:\\Scripts", ".\\New-Hire.ps1").state).whatif, false);
});

test("running the new-hire script twice reports the accounts that now exist", () => {
  let { state } = hireMachine();
  state = ps(state, "C:\\", "Set-ExecutionPolicy RemoteSigned -Force").state;
  state = withScript(state, HIRE_SCRIPT);
  state = ps(state, "C:\\Scripts", ".\\New-Hire.ps1").state;
  state = ps(state, "C:\\Scripts", ".\\New-Hire.ps1").state;
  assert.match(logOf(state), /ERROR for atorres: User atorres already exists/);
  assert.equal(state.scripting?.runs, 2);
});

const DHCP_PROJECT = ["windows-administration", "windows-server-infrastructure", "dhcp-administration", "set-up-dhcp-for-a-new-floor"] as const;

function dhcpTasks(state: MachineState) {
  const project = findSimProject(...DHCP_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const DHCP_SCOPE = "Add-DhcpServerv4Scope -Name Floor3 -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0 -State Active";
const DHCP_LEASE = "Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration 1.00:00:00";
const DHCP_EXCLUDE = "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110";
const DHCP_RESERVE = [
  'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 -ClientId "00-11-22-33-44-55" -Name PRN-F3-01',
  'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.121 -ClientId "00-11-22-33-44-56" -Name PRN-F3-02',
  'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.122 -ClientId "00-11-22-33-44-57" -Name PRN-F3-03',
];
const DHCP_OPTIONS = "Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.33.1 -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain harborline.local";
const DHCP_FAILOVER = 'Add-DhcpServerv4Failover -ComputerName HQ-DC01 -PartnerServer HQ-DC02 -Name Floor3-Failover -ScopeId 10.20.33.0 -LoadBalancePercent 50 -SharedSecret "UseALongRandomSecret"';

test("dhcp project starts on HQ-DC02 with no scope and nothing done", () => {
  const state = createDhcpServer();
  assert.equal(findSimProject(...DHCP_PROJECT)?.machine.id, "dhcp-server");
  assert.equal(state.hostname, "HQ-DC02");
  assert.deepEqual(dhcpTasks(state), { scope: false, lease: false, exclusions: false, options: false, failover: false });
  assert.equal(run(state, "ps", "Get-DhcpServerv4Scope").text, "");
  assert.match(run(state, "ps", "Get-DhcpServerInDC").text, /10\.20\.30\.11\s+HQ-DC02\.harborline\.local/);
  assert.match(run(state, "ps", "Add-DhcpServerInDC").text, /already authorized/);
});

test("dhcp cmdlets ignore other machines", () => {
  assert.match(run(createWindowsServer2025(), "ps", "Get-DhcpServerv4Scope").text, /not recognized/);
});

test("Add-DhcpServerv4Scope creates the scope and Get-DhcpServerv4Scope shows it", () => {
  const state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  assert.equal(dhcpTasks(state).scope, true);
  const shown = run(state, "ps", "Get-DhcpServerv4Scope").text;
  assert.match(shown, /ScopeId\s+SubnetMask\s+Name\s+State\s+StartRange\s+EndRange\s+LeaseDuration/);
  assert.match(shown, /10\.20\.33\.0\s+255\.255\.255\.0\s+Floor3\s+Active\s+10\.20\.33\.100\s+10\.20\.33\.250\s+8\.00:00:00/);
  assert.match(run(state, "ps", "Get-DhcpServerv4Scope -ScopeId 10.20.33.0").text, /Floor3/);
  assert.match(run(state, "ps", "Get-DhcpServerv4Scope -ScopeId 10.20.99.0").text, /scope does not exist/);
  assert.equal(run(state, "ps", "Get-DhcpServerv4Lease -ScopeId 10.20.33.0").text, "");
});

test("Add-DhcpServerv4Scope rejects bad input and overlapping scopes", () => {
  const state = createDhcpServer();
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.100 -EndRange 10.20.33.250").text, /Missing an argument for parameter 'SubnetMask'/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.300 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0").text, /StartRange/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.0.255.0").text, /not a valid subnet mask/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.250 -EndRange 10.20.33.100 -SubnetMask 255.255.255.0").text, /lower than the end/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.100 -EndRange 10.20.34.250 -SubnetMask 255.255.255.0").text, /same subnet/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Scope -Name X -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0 -LeaseDuration 8").text, /LeaseDuration/);
  const made = run(state, "ps", DHCP_SCOPE).state;
  assert.match(run(made, "ps", "Add-DhcpServerv4Scope -Name Again -StartRange 10.20.33.200 -EndRange 10.20.33.230 -SubnetMask 255.255.255.0").text, /conflicts with an existing scope/);
});

test("a scope left inactive or with the wrong range does not pass", () => {
  const inactive = run(createDhcpServer(), "ps", `${DHCP_SCOPE.replace("-State Active", "-State Inactive")}`).state;
  assert.equal(dhcpTasks(inactive).scope, false);
  assert.match(run(inactive, "ps", "Get-DhcpServerv4Scope").text, /Inactive/);
  const fixed = run(inactive, "ps", "Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -State Active").state;
  assert.equal(dhcpTasks(fixed).scope, true);
  const wrong = run(createDhcpServer(), "ps", "Add-DhcpServerv4Scope -Name Floor3 -StartRange 10.20.33.1 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0").state;
  assert.equal(dhcpTasks(wrong).scope, false);
  const wide = run(createDhcpServer(), "ps", "Add-DhcpServerv4Scope -Name Floor3 -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.0.0").state;
  assert.equal(dhcpTasks(wide).scope, false);
  assert.equal(wide.dhcp?.scopes[0].id, "10.20.0.0");
});

test("Set-DhcpServerv4Scope sets the lease duration", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  assert.equal(dhcpTasks(state).lease, false);
  assert.match(run(state, "ps", "Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration 1").text, /LeaseDuration/);
  assert.match(run(state, "ps", "Set-DhcpServerv4Scope -LeaseDuration 1.00:00:00").text, /Missing an argument for parameter 'ScopeId'/);
  assert.match(run(state, "ps", "Set-DhcpServerv4Scope -ScopeId 10.20.34.0 -LeaseDuration 1.00:00:00").text, /scope does not exist/);
  state = run(state, "ps", "Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration 0.04:00:00").state;
  assert.equal(dhcpTasks(state).lease, false);
  state = run(state, "ps", DHCP_LEASE).state;
  assert.equal(dhcpTasks(state).lease, true);
  assert.match(run(state, "ps", "Get-DhcpServerv4Scope").text, /1\.00:00:00/);
  assert.match(run(state, "ps", "Get-DhcpServerv4Scope | Select-Object Name").text, /without the pipeline/);
});

test("exclusion ranges must fall inside the scope and not overlap", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  assert.match(run(state, "ps", "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.1 -EndRange 10.20.33.10").text, /not within the scope's address range/);
  assert.match(run(state, "ps", "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.110 -EndRange 10.20.33.100").text, /lower than the end/);
  assert.match(run(state, "ps", "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100").text, /Missing an argument for parameter 'EndRange'/);
  state = run(state, "ps", DHCP_EXCLUDE).state;
  assert.match(run(state, "ps", "Get-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0").text, /10\.20\.33\.0\s+10\.20\.33\.100\s+10\.20\.33\.110/);
  assert.match(run(state, "ps", "Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.105 -EndRange 10.20.33.120").text, /overlaps/);
  const stats = run(state, "ps", "Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0").text;
  assert.match(stats, /10\.20\.33\.0\s+140\s+0\s+0\s+0/);
  const removed = run(state, "ps", "Remove-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110").state;
  assert.equal(run(removed, "ps", "Get-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0").text, "");
  assert.match(run(removed, "ps", "Remove-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110").text, /does not exist/);
});

test("reservations take a MAC address, stay in the scope and cannot repeat", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  state = run(state, "ps", DHCP_RESERVE[0]).state;
  const shown = run(state, "ps", "Get-DhcpServerv4Reservation -ScopeId 10.20.33.0").text;
  assert.match(shown, /IPAddress\s+ScopeId\s+ClientId\s+Name\s+Type\s+Description/);
  assert.match(shown, /10\.20\.33\.120\s+10\.20\.33\.0\s+00-11-22-33-44-55\s+PRN-F3-01\s+Dhcp/);
  assert.match(run(state, "ps", "Get-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 | Format-List").text, /ClientId\s+: 00-11-22-33-44-55/);
  assert.match(run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.130 -ClientId "00-11-22-33-44"').text, /not a valid client ID/);
  assert.match(run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.34.5 -ClientId "00-11-22-33-44-99"').text, /not within the scope's address range/);
  assert.match(run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 -ClientId "00-11-22-33-44-99"').text, /already reserved/);
  assert.match(run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.130 -ClientId "00-11-22-33-44-55"').text, /already has a reservation/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.130").text, /Missing an argument for parameter 'ClientId'/);
  // A MAC typed without dashes is stored the way Windows shows it.
  const plain = run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.121 -ClientId 001122334456 -Name PRN-F3-02').state;
  assert.match(run(plain, "ps", "Get-DhcpServerv4Reservation -ScopeId 10.20.33.0").text, /00-11-22-33-44-56/);
  assert.match(run(state, "ps", "Remove-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.99").text, /does not exist/);
});

test("the exclusions task needs the exclusion and all three printer reservations with the right MACs", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  state = run(state, "ps", DHCP_EXCLUDE).state;
  assert.equal(dhcpTasks(state).exclusions, false);
  state = run(state, "ps", DHCP_RESERVE[0]).state;
  state = run(state, "ps", DHCP_RESERVE[1]).state;
  assert.equal(dhcpTasks(state).exclusions, false);
  // A mistyped MAC address reserves the address for the wrong device.
  const wrong = run(state, "ps", 'Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.122 -ClientId "00-11-22-33-44-58"').state;
  assert.equal(dhcpTasks(wrong).exclusions, false);
  state = run(state, "ps", DHCP_RESERVE[2]).state;
  assert.equal(dhcpTasks(state).exclusions, true);
  assert.match(run(state, "ps", "Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0").text, /137\s+0\s+3\s+0/);
  const noExclusion = DHCP_RESERVE.reduce((current, line) => run(current, "ps", line).state, run(createDhcpServer(), "ps", DHCP_SCOPE).state);
  assert.equal(dhcpTasks(noExclusion).exclusions, false);
});

test("option values show the router, DNS servers and domain in order", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  assert.equal(run(state, "ps", "Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0").text, "");
  state = run(state, "ps", DHCP_OPTIONS).state;
  assert.equal(dhcpTasks(state).options, true);
  const shown = run(state, "ps", "Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0").text;
  assert.match(shown, /OptionId\s+Name\s+Type\s+Value/);
  assert.match(shown, /3\s+Router\s+IPv4Address\s+\{10\.20\.33\.1\}/);
  assert.match(shown, /6\s+DNS Servers\s+IPv4Address\s+\{10\.20\.30\.10, 10\.20\.30\.11\}/);
  assert.match(shown, /15\s+DNS Domain Name\s+String\s+\{harborline\.local\}/);
  const swapped = run(state, "ps", "Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -DnsServer 10.20.30.11,10.20.30.10").state;
  assert.equal(dhcpTasks(swapped).options, false);
  const wrongRouter = run(state, "ps", "Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.30.1").state;
  assert.equal(dhcpTasks(wrongRouter).options, false);
  assert.match(run(state, "ps", "Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.33.999").text, /Router/);
  assert.match(run(state, "ps", "Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0").text, /at least one option/);
  assert.match(run(state, "ps", "Set-DhcpServerv4OptionValue -ScopeId 10.20.40.0 -Router 10.20.40.1").text, /scope does not exist/);
});

test("failover needs the scope and an authorized partner, and defaults to load balance at 50 percent", () => {
  const empty = createDhcpServer();
  assert.match(run(empty, "ps", DHCP_FAILOVER).text, /scope does not exist/);
  const state = run(empty, "ps", DHCP_SCOPE).state;
  assert.match(run(state, "ps", DHCP_FAILOVER.replace("-PartnerServer HQ-DC02", "-PartnerServer HQ-DC09")).text, /could not be reached/);
  assert.match(run(state, "ps", DHCP_FAILOVER.replace("-ComputerName HQ-DC01 ", "-ComputerName HQ-DC07 ")).text, /Failed to connect/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Failover -Name F -ScopeId 10.20.33.0").text, /Missing an argument for parameter 'PartnerServer'/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name F -LoadBalancePercent 50 -ServerRole Active").text, /Parameter set cannot be resolved/);
  assert.match(run(state, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name F -LoadBalancePercent 150").text, /out of range/);
  const done = run(state, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name Floor3-Failover").state;
  assert.equal(dhcpTasks(done).failover, true);
  const shown = run(done, "ps", "Get-DhcpServerv4Failover").text;
  assert.match(shown, /Name\s+: Floor3-Failover/);
  assert.match(shown, /SecondaryServerName\s+: hq-dc01\.harborline\.local/);
  assert.match(shown, /Mode\s+: LoadBalance/);
  assert.match(shown, /LoadBalancePercent\s+: 50/);
  assert.match(shown, /ScopeId\s+: \{10\.20\.33\.0\}/);
  assert.match(run(done, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name Other").text, /already part of a failover relationship/);
  assert.match(run(done, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name floor3-failover").text, /already exists/);
  assert.match(run(done, "ps", "Get-DhcpServerv4Failover -Name Nope").text, /does not exist/);
  assert.match(run(done, "ps", "Remove-DhcpServerv4Scope -ScopeId 10.20.33.0 -Force").text, /part of a failover relationship/);
});

test("the lesson's ComputerName and PartnerServer order also works, and hot standby does not pass", () => {
  const state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  assert.equal(dhcpTasks(run(state, "ps", DHCP_FAILOVER).state).failover, true);
  const standby = run(state, "ps", "Add-DhcpServerv4Failover -PartnerServer HQ-DC01 -ScopeId 10.20.33.0 -Name S -ServerRole Active -ReservePercent 5").state;
  assert.equal(dhcpTasks(standby).failover, false);
  const shown = run(standby, "ps", "Get-DhcpServerv4Failover").text;
  assert.match(shown, /Mode\s+: HotStandby/);
  assert.match(shown, /ReservePercent\s+: 5/);
});

test("changing the scope after failover must be replicated to the partner", () => {
  let state = run(createDhcpServer(), "ps", DHCP_SCOPE).state;
  state = run(state, "ps", DHCP_FAILOVER).state;
  assert.equal(dhcpTasks(state).failover, true);
  state = run(state, "ps", DHCP_OPTIONS).state;
  assert.equal(dhcpTasks(state).failover, false);
  assert.match(run(state, "ps", "Invoke-DhcpServerv4FailoverReplication -ScopeId 10.20.34.0").text, /no failover relationship/);
  state = run(state, "ps", "Invoke-DhcpServerv4FailoverReplication -ComputerName HQ-DC01 -ScopeId 10.20.33.0 -Force").state;
  assert.equal(dhcpTasks(state).failover, true);
});

test("a learner completes the DHCP project", () => {
  let state = createDhcpServer();
  for (const line of [DHCP_SCOPE, DHCP_LEASE, DHCP_EXCLUDE, ...DHCP_RESERVE, DHCP_OPTIONS, DHCP_FAILOVER]) state = run(state, "ps", line).state;
  assert.deepEqual(dhcpTasks(state), { scope: true, lease: true, exclusions: true, options: true, failover: true });
});

test("Remove-DhcpServerv4Scope asks to confirm and cmdlet names are case-insensitive", () => {
  const state = run(createDhcpServer(), "ps", "add-dhcpserverv4scope -name Floor3 -startrange 10.20.33.100 -endrange 10.20.33.250 -subnetmask 255.255.255.0").state;
  assert.equal(dhcpTasks(state).scope, true);
  const asked = ps(state, "C:\\", "Remove-DhcpServerv4Scope -ScopeId 10.20.33.0");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Are you sure you want to perform this action/);
  assert.equal(reduce(asked.state, asked.confirm.action).dhcp?.scopes.length, 0);
  assert.equal(run(state, "ps", "Remove-DhcpServerv4Scope -ScopeId 10.20.33.0 -Force").state.dhcp?.scopes.length, 0);
});

const FS_PROJECT = ["windows-administration", "windows-server-infrastructure", "file-server-administration", "build-a-departmental-file-server"] as const;

function fsTasks(state: MachineState) {
  const project = findSimProject(...FS_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const FS_PLAN = "Replicate the Finance folder D:\\Shares\\Finance.\nMembers: HQ-FS01 and BR-FS01.\nHQ-FS01 is the primary member for the first sync.\nCheck the backlog with Get-DfsrBacklog until it is empty.";

function fsWritePlan(state: MachineState, content = FS_PLAN) {
  return applyFs(state, { type: "fs.create", path: "C:\\IT\\dfsr-plan.txt", cwd: "C:\\", item: "file", content, channel: "explorer" }, now.toISOString()).state;
}

function fsShares(state: MachineState) {
  let next = state;
  for (const name of ["Finance", "Marketing", "Shipping"]) next = run(next, "ps", `New-SmbShare -Name ${name} -Path D:\\Shares\\${name} -ChangeAccess "HARBORLINE\\${name}-Modify"`).state;
  return next;
}

function fsFeatures(state: MachineState) {
  let next = state;
  for (const name of ["FS-DFS-Namespace", "FS-Resource-Manager"]) next = reduce(next, { type: "feature.install", name });
  return next;
}

function fsNamespace(state: MachineState) {
  let next = state;
  for (const line of [
    "New-Item -Path D:\\DFSRoots\\Departments -ItemType Directory",
    "New-SmbShare -Name Departments -Path D:\\DFSRoots\\Departments -FullAccess Everyone",
    'New-DfsnRoot -Path "\\\\harborline.local\\Departments" -TargetPath "\\\\HQ-FS01\\Departments" -Type DomainV2',
    ...["Finance", "Marketing", "Shipping"].map((name) => `New-DfsnFolder -Path "\\\\harborline.local\\Departments\\${name}" -TargetPath "\\\\HQ-FS01\\${name}"`),
  ]) next = run(next, "ps", line).state;
  return next;
}

const FS_QUOTA_LINES = [
  '$warn = New-FsrmAction -Type Event -EventType Warning -Body "Quota 85% used on [Quota Path]"',
  "$t85 = New-FsrmQuotaThreshold -Percentage 85 -Action $warn",
  'New-FsrmQuotaTemplate -Name "Department 10 GB" -Size 10GB -Threshold $t85',
  ...["Finance", "Marketing", "Shipping"].map((name) => `New-FsrmQuota -Path "D:\\Shares\\${name}" -Template "Department 10 GB"`),
  'New-FsrmFileScreen -Path "D:\\Shares\\Marketing" -IncludeGroup "Executable Files" -Active',
];

function fsQuotas(state: MachineState) {
  let next = state;
  for (const line of FS_QUOTA_LINES) next = run(next, "ps", line).state;
  return next;
}

const FS_ABE_LINES = [
  ...["Finance", "Marketing", "Shipping"].map((name) => `Set-SmbShare -Name ${name} -FolderEnumerationMode AccessBased -Force`),
  'Set-DfsnRoot -Path "\\\\harborline.local\\Departments" -EnableAccessBasedEnumeration $true',
];

test("the file server project starts with nothing done", () => {
  const state = createDepartmentFileServer();
  assert.deepEqual(fsTasks(state), { shares: false, namespace: false, replication: false, fsrm: false, abe: false });
  assert.equal(state.hostname, "HQ-FS01");
  assert.ok(lookup(state.fs, "D:\\Shares\\Marketing").node);
});

test("a learner completes the departmental file server project", () => {
  let state = fsFeatures(fsShares(createDepartmentFileServer()));
  state = fsNamespace(state);
  state = fsQuotas(state);
  for (const line of FS_ABE_LINES) state = run(state, "ps", line).state;
  state = fsWritePlan(state);
  assert.deepEqual(fsTasks(state), { shares: true, namespace: true, replication: true, fsrm: true, abe: true });
});

test("DFS and FSRM cmdlets need their role services", () => {
  const state = fsShares(createDepartmentFileServer());
  assert.match(run(state, "ps", 'New-DfsnRoot -Path "\\\\harborline.local\\Departments" -TargetPath "\\\\HQ-FS01\\Finance" -Type DomainV2').text, /not recognized/);
  assert.match(run(state, "ps", "Get-FsrmQuota").text, /not recognized/);
  const installed = fsFeatures(state);
  assert.doesNotMatch(run(installed, "ps", "Get-FsrmQuota").text, /not recognized/);
});

test("New-DfsnRoot and New-DfsnFolder check the namespace, the domain and the target share", () => {
  const state = fsFeatures(fsShares(createDepartmentFileServer()));
  assert.match(run(state, "ps", 'New-DfsnRoot -Path "\\\\other.local\\Departments" -TargetPath "\\\\HQ-FS01\\Finance" -Type DomainV2').text, /could not be found/);
  assert.match(run(state, "ps", 'New-DfsnRoot -Path "\\\\harborline.local\\Departments" -TargetPath "\\\\HQ-FS01\\Missing" -Type DomainV2').text, /does not exist/);
  assert.match(run(state, "ps", 'New-DfsnRoot -Path "\\\\harborline.local\\Departments" -TargetPath "\\\\HQ-FS01\\Finance" -Type Wrong').text, /ValidateSet/);
  assert.match(run(state, "ps", 'New-DfsnFolder -Path "\\\\harborline.local\\Departments\\Finance" -TargetPath "\\\\HQ-FS01\\Finance"').text, /does not exist\. Create it with New-DfsnRoot/);
  const built = fsNamespace(state);
  assert.match(run(built, "ps", 'New-DfsnRoot -Path "\\\\harborline.local\\Departments" -TargetPath "\\\\HQ-FS01\\Departments" -Type DomainV2').text, /already exists/);
  assert.match(run(built, "ps", 'New-DfsnFolder -Path "\\\\harborline.local\\Departments\\Finance" -TargetPath "\\\\HQ-FS01\\Finance"').text, /already exists/);
  assert.match(run(built, "ps", 'New-DfsnFolder -Path "\\\\harborline.local\\Departments\\Legal" -TargetPath "\\\\HQ-FS02\\Legal"').text, /Cannot reach the target server/);
  const folders = run(built, "ps", 'Get-DfsnFolder -Path "\\\\harborline.local\\Departments\\*"').text;
  assert.match(folders, /Departments\\Finance/);
  assert.match(folders, /Departments\\Shipping/);
  assert.match(run(built, "ps", 'Get-DfsnFolderTarget -Path "\\\\harborline.local\\Departments\\Finance"').text, /\\\\HQ-FS01\\Finance\s+Online/);
  assert.match(run(built, "ps", "Get-DfsnRoot").text, /DomainV2/);
});

test("a namespace folder that points at the wrong share does not complete the namespace task", () => {
  let state = fsFeatures(fsShares(createDepartmentFileServer()));
  state = fsNamespace(state);
  assert.equal(fsTasks(state).namespace, true);
  state = run(state, "ps", 'Remove-DfsnFolder -Path "\\\\harborline.local\\Departments\\Shipping" -Force').state;
  assert.equal(fsTasks(state).namespace, false);
  state = run(state, "ps", 'New-DfsnFolder -Path "\\\\harborline.local\\Departments\\Shipping" -TargetPath "\\\\HQ-FS01\\Finance"').state;
  assert.equal(fsTasks(state).namespace, false);
});

test("Set-DfsnRoot turns access-based enumeration on and off", () => {
  let state = fsNamespace(fsFeatures(fsShares(createDepartmentFileServer())));
  assert.match(run(state, "ps", 'Get-DfsnRoot -Path "\\\\harborline.local\\Departments" | Format-List').text, /EnableAccessBasedEnumeration : False/);
  state = run(state, "ps", 'Set-DfsnRoot -Path "\\\\harborline.local\\Departments" -EnableAccessBasedEnumeration $true').state;
  assert.match(run(state, "ps", 'Get-DfsnRoot -Path "\\\\harborline.local\\Departments" | Format-List').text, /EnableAccessBasedEnumeration : True/);
  assert.match(run(state, "ps", 'Set-DfsnRoot -Path "\\\\harborline.local\\Nope" -EnableAccessBasedEnumeration $true').text, /Cannot find the namespace/);
  assert.match(run(state, "ps", 'Set-DfsnRoot -Path "\\\\harborline.local\\Departments" -EnableAccessBasedEnumeration maybe').text, /Cannot convert value/);
});

test("the FSRM quota tasks need 10 GB, an 85% warning and the right paths", () => {
  const state = fsFeatures(fsShares(createDepartmentFileServer()));
  assert.equal(fsTasks(fsQuotas(state)).fsrm, true);
  const out = run(fsQuotas(state), "ps", "Get-FsrmQuota -Path D:\\Shares\\Finance").text;
  assert.match(out, /Size\s+: 10737418240/);
  assert.match(out, /Template\s+: Department 10 GB/);
  assert.match(out, /Percentage = 85/);

  // The quota on the parent folder, not on each department, leaves the tasks undone.
  const parent = run(run(state, "ps", FS_QUOTA_LINES[0]).state, "ps", FS_QUOTA_LINES[1]).state;
  let wrong = run(parent, "ps", FS_QUOTA_LINES[2]).state;
  wrong = run(wrong, "ps", 'New-FsrmQuota -Path "D:\\Shares" -Template "Department 10 GB"').state;
  assert.equal(fsTasks(wrong).fsrm, false);

  // A template with no warning threshold, or a soft limit, is not what was asked for.
  const noWarning = run(state, "ps", 'New-FsrmQuotaTemplate -Name Plain -Size 10GB').state;
  let plain = noWarning;
  for (const name of ["Finance", "Marketing", "Shipping"]) plain = run(plain, "ps", `New-FsrmQuota -Path D:\\Shares\\${name} -Template Plain`).state;
  plain = run(plain, "ps", 'New-FsrmFileScreen -Path D:\\Shares\\Marketing -IncludeGroup "Executable Files" -Active').state;
  assert.equal(fsTasks(plain).fsrm, false);
});

test("a passive file screen or a screen on the wrong share does not block executables", () => {
  let state = fsQuotas(fsFeatures(fsShares(createDepartmentFileServer())));
  state = run(state, "ps", "Remove-FsrmFileScreen -Path D:\\Shares\\Marketing -Confirm:$false").state;
  assert.equal(fsTasks(state).fsrm, false);
  const passive = run(state, "ps", 'New-FsrmFileScreen -Path D:\\Shares\\Marketing -IncludeGroup "Executable Files"').state;
  assert.equal(fsTasks(passive).fsrm, false);
  assert.match(run(passive, "ps", "Get-FsrmFileScreen").text, /Active\s+: False/);
  const wrongShare = run(state, "ps", 'New-FsrmFileScreen -Path D:\\Shares\\Finance -IncludeGroup "Executable Files" -Active').state;
  assert.equal(fsTasks(wrongShare).fsrm, false);
});

test("FSRM cmdlets report bad sizes, missing paths, duplicates and unknown groups", () => {
  const state = fsFeatures(fsShares(createDepartmentFileServer()));
  assert.match(run(state, "ps", "New-FsrmQuotaTemplate -Name T -Size lots").text, /Cannot bind parameter 'Size'/);
  assert.match(run(state, "ps", "New-FsrmQuotaTemplate -Size 10GB").text, /Name/);
  assert.match(run(state, "ps", "New-FsrmQuota -Path D:\\Shares\\Nope -Size 1GB").text, /does not exist or is not a folder/);
  assert.match(run(state, "ps", "New-FsrmQuota -Path D:\\Shares\\Finance -Template Missing").text, /does not exist/);
  assert.match(run(state, "ps", "New-FsrmQuota -Path D:\\Shares\\Finance").text, /-Size/);
  assert.match(run(state, "ps", "New-FsrmFileScreen -Path D:\\Shares\\Finance -IncludeGroup Nonsense -Active").text, /Get-FsrmFileGroup/);
  assert.match(run(state, "ps", "New-FsrmAction -Type Event").text, /\$name = New-FsrmAction|Cannot|EventType|only useful/);
  assert.match(run(state, "ps", "$a = New-FsrmAction -Type Event").text, /EventType/);
  assert.match(run(state, "ps", "$t = New-FsrmQuotaThreshold -Percentage 85 -Action $nothing").text, /not a variable/);
  assert.match(run(state, "ps", "$t = New-FsrmQuotaThreshold -Percentage lots").text, /Percentage/);
  assert.match(run(state, "ps", "Get-FsrmFileGroup").text, /Executable Files\s+\{\*\.bat/);
  const made = run(state, "ps", "New-FsrmQuota -Path D:\\Shares\\Finance -Size 5GB").state;
  assert.match(run(made, "ps", "New-FsrmQuota -Path D:\\Shares\\Finance -Size 5GB").text, /already exists/);
  const asked = ps(made, "C:\\", "Remove-FsrmQuota -Path D:\\Shares\\Finance");
  assert.ok(asked.confirm);
  assert.equal(reduce(asked.state, asked.confirm.action).fileServices?.quotas.length, 0);
  assert.equal(run(made, "ps", "Remove-FsrmQuota -Path D:\\Shares\\Finance -Confirm:$false").state.fileServices?.quotas.length, 0);
});

test("access-based enumeration is set per share with Set-SmbShare or New-SmbShare and shown by Get-SmbShare", () => {
  let state = fsShares(createDepartmentFileServer());
  assert.match(run(state, "ps", "Get-SmbShare -Name Finance | Select-Object Name, FolderEnumerationMode").text, /Finance\s+Unrestricted/);
  const asked = ps(state, "C:\\", "Set-SmbShare -Name Finance -FolderEnumerationMode AccessBased");
  assert.ok(asked.confirm);
  assert.equal(reduce(asked.state, asked.confirm.action).sharing?.shares.find((item) => item.name === "Finance")?.enumeration, "AccessBased");
  state = run(state, "ps", "Set-SmbShare -Name Finance -FolderEnumerationMode AccessBased -Force").state;
  assert.match(run(state, "ps", "Get-SmbShare -Name Finance | Select-Object Name, FolderEnumerationMode").text, /Finance\s+AccessBased/);
  assert.match(run(state, "ps", "Get-SmbShare -Name Finance | Format-List Name, FolderEnumerationMode").text, /FolderEnumerationMode : AccessBased/);
  assert.match(run(state, "ps", "Set-SmbShare -Name Finance -FolderEnumerationMode Hidden -Force").text, /Unable to match the identifier name Hidden/);
  assert.match(run(state, "ps", "Set-SmbShare -Name Nope -FolderEnumerationMode AccessBased -Force").text, /No MSFT_SmbShare objects found/);
  const created = run(createDepartmentFileServer(), "ps", "New-SmbShare -Name Shipping -Path D:\\Shares\\Shipping -FolderEnumerationMode AccessBased").state;
  assert.equal(created.sharing?.shares[0].enumeration, "AccessBased");
  assert.match(run(createDepartmentFileServer(), "ps", "New-SmbShare -Name Shipping -Path D:\\Shares\\Shipping -FolderEnumerationMode Nope").text, /Unable to match the identifier name Nope/);
});

test("access-based enumeration on the shares alone, or on the namespace alone, is not enough", () => {
  let state = fsNamespace(fsFeatures(fsShares(createDepartmentFileServer())));
  for (const line of FS_ABE_LINES.slice(0, 2)) state = run(state, "ps", line).state;
  assert.equal(fsTasks(state).abe, false);
  state = run(state, "ps", FS_ABE_LINES[3]).state;
  assert.equal(fsTasks(state).abe, false);
  state = run(state, "ps", "Set-SmbShare -Name Shipping -FolderEnumerationMode AccessBased -Force").state;
  assert.equal(fsTasks(state).abe, true);
  const namespaceOnly = run(fsNamespace(fsFeatures(fsShares(createDepartmentFileServer()))), "ps", FS_ABE_LINES[3]).state;
  assert.equal(fsTasks(namespaceOnly).abe, false);
});

test("the replication plan needs the folder, two servers, the primary member and the backlog", () => {
  const state = createDepartmentFileServer();
  assert.equal(fsTasks(fsWritePlan(state)).replication, true);
  assert.equal(fsTasks(fsWritePlan(state, "Replicate Finance.\nServers: HQ-FS01 only.\nPrimary: HQ-FS01.\nBacklog: check it.")).replication, false);
  assert.equal(fsTasks(fsWritePlan(state, "Replicate Finance between HQ-FS01 and BR-FS01.\nUse DFS Replication.\nWatch it.\nLater.")).replication, false);
  assert.equal(fsTasks(fsWritePlan(state, "HQ-FS01 BR-FS01 primary backlog Finance")).replication, false);
});

test("the file server's state survives a page reload", () => {
  const state = fsQuotas(fsNamespace(fsFeatures(fsShares(createDepartmentFileServer()))));
  const restored = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.equal(fsTasks(restored).fsrm, true);
  assert.equal(fsTasks(restored).namespace, true);
});

const PS_PROJECT = ["windows-administration", "windows-server-infrastructure", "print-server-administration", "centralize-the-office-printers"] as const;

function psTasks(state: MachineState) {
  const project = findSimProject(...PS_PROJECT)!;
  return taskStates(project, state);
}

function runLines(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

const PS_ROLE = ["Install-WindowsFeature -Name Print-Server -IncludeManagementTools"];
const PS_PRINTERS = [
  "Add-PrinterDriver -Name 'Microsoft PCL6 Class Driver'",
  "Add-PrinterDriver -Name 'Microsoft PS Class Driver'",
  "Add-PrinterPort -Name IP_10.20.30.31 -PrinterHostAddress 10.20.30.31",
  "Add-PrinterPort -Name IP_10.20.30.32 -PrinterHostAddress 10.20.30.32",
  "Add-PrinterPort -Name IP_10.20.30.33 -PrinterHostAddress 10.20.30.33",
  "Add-Printer -Name OFFICE-PRN01 -DriverName 'Microsoft PCL6 Class Driver' -PortName IP_10.20.30.31 -Shared -ShareName OFFICE-PRN01",
  "Add-Printer -Name MKT-PRN01 -DriverName 'Microsoft PS Class Driver' -PortName IP_10.20.30.32 -Shared -ShareName MKT-PRN01",
  "Add-Printer -Name SHIP-PRN01 -DriverName 'Microsoft PCL6 Class Driver' -PortName IP_10.20.30.33 -Shared -ShareName SHIP-PRN01",
];
const PS_SPOOLER = ["sc.exe failure Spooler reset= 86400 actions= restart/60000/restart/60000/restart/60000"];
function shippingSddl(state: MachineState) {
  const group = state.directory!.objects!.groups.find((item) => item.name === "Shipping-Print")!;
  return `G:SYD:(A;;LCSWSDRCWDWO;;;BA)(A;OIIO;RPWPSDRCWDWO;;;BA)(A;;SWRC;;;S-1-5-21-3623811015-3361044348-30300820-${group.rid})(A;CIIO;RC;;;CO)(A;OIIO;RPWPSDRCWDWO;;;CO)`;
}
const PS_DEPLOY = [
  "New-GPO -Name 'Printers - Everyone'",
  "New-GPO -Name 'Printers - Marketing'",
  "New-GPO -Name 'Printers - Shipping'",
  "Set-GPPrefRegistryValue -Name 'Printers - Everyone' -Key 'HKCU\\Printers\\Connections\\,,HQ-APP01,OFFICE-PRN01' -ValueName Server -Type String -Value HQ-APP01 -Context User -Action Create",
  "Set-GPPrefRegistryValue -Name 'Printers - Marketing' -Key 'HKCU\\Printers\\Connections\\,,HQ-APP01,MKT-PRN01' -ValueName Server -Type String -Value HQ-APP01 -Context User -Action Create",
  "Set-GPPrefRegistryValue -Name 'Printers - Shipping' -Key 'HKCU\\Printers\\Connections\\,,HQ-APP01,SHIP-PRN01' -ValueName Server -Type String -Value HQ-APP01 -Context User -Action Create",
  "New-GPLink -Name 'Printers - Everyone' -Target 'OU=Harborline,DC=harborline,DC=local'",
  "New-GPLink -Name 'Printers - Marketing' -Target 'OU=Marketing,OU=Harborline,DC=harborline,DC=local'",
  "New-GPLink -Name 'Printers - Shipping' -Target 'OU=Shipping,OU=Harborline,DC=harborline,DC=local'",
];

test("print server project starts with nothing done on HQ-APP01", () => {
  const state = createPrintServer();
  assert.equal(state.hostname, "HQ-APP01");
  assert.deepEqual(psTasks(state), { role: false, printers: false, spooler: false, permissions: false, deploy: false });
  assert.doesNotMatch(run(state, "ps", "Get-Printer").text, /OFFICE-PRN01/);
  assert.doesNotMatch(run(state, "ps", "Get-PrinterDriver").text, /PCL6/);
});

test("learner completes the print server project", () => {
  let state = runLines(createPrintServer(), PS_ROLE);
  assert.match(run(state, "ps", "Get-WindowsFeature Print-Server").text, /\[X\] Print Server/);
  assert.equal(psTasks(state).role, true);
  state = runLines(state, PS_PRINTERS);
  assert.equal(psTasks(state).printers, true);
  assert.match(run(state, "ps", "Get-Printer -Name MKT-PRN01").text, /MKT-PRN01\s+Local\s+Microsoft PS Class Driver\s+IP_10.20.30.32\s+True/);
  state = runLines(state, PS_SPOOLER);
  assert.equal(psTasks(state).spooler, true);
  assert.match(run(state, "cmd", "sc.exe qfailure Spooler").text, /RESTART -- Delay = 60000 milliseconds/);
  state = runLines(state, [`Set-Printer -Name SHIP-PRN01 -PermissionSDDL "${shippingSddl(state)}"`]);
  assert.equal(psTasks(state).permissions, true);
  assert.equal(psTasks(state).deploy, false);
  state = runLines(state, PS_DEPLOY);
  assert.deepEqual(psTasks(state), { role: true, printers: true, spooler: true, permissions: true, deploy: true });
  assert.doesNotMatch(run(state, "ps", "gpresult /s MKT-PC02 /r").text, /Printers - Marketing/);
  state = run(state, "ps", "Invoke-GPUpdate -Computer MKT-PC02 -Force").state;
  assert.match(run(state, "ps", "gpresult /s MKT-PC02 /r").text, /Printers - Marketing/);
});

test("add-printerdriver adds only drivers that are in the driver store", () => {
  const state = createPrintServer();
  assert.match(run(state, "ps", "Add-PrinterDriver -Name 'Acme LaserJet 9000'").text, /does not exist in the driver store/);
  assert.match(run(state, "ps", "Add-PrinterDriver").text, /Name/);
  const added = run(state, "ps", "Add-PrinterDriver -Name 'microsoft pcl6 class driver'").state;
  assert.match(run(added, "ps", "Get-PrinterDriver").text, /Microsoft PCL6 Class Driver/);
  assert.equal(run(added, "ps", "Add-PrinterDriver -Name 'Microsoft PCL6 Class Driver'").state.sharing?.drivers.length, added.sharing?.drivers.length);
});

test("a printer cannot be added until its driver and port exist", () => {
  const state = createPrintServer();
  assert.match(run(state, "ps", "Add-Printer -Name SHIP-PRN01 -DriverName 'Microsoft PCL6 Class Driver' -PortName IP_10.20.30.33").text, /driver does not exist/);
  const withDriver = run(state, "ps", "Add-PrinterDriver -Name 'Microsoft PCL6 Class Driver'").state;
  assert.match(run(withDriver, "ps", "Add-Printer -Name SHIP-PRN01 -DriverName 'Microsoft PCL6 Class Driver' -PortName IP_10.20.30.33").text, /port does not exist/);
});

test("wrong driver, port address or missing share leave the printers task undone", () => {
  const base = runLines(createPrintServer(), PS_ROLE);
  const swap = (from: string, to: string) => runLines(base, PS_PRINTERS.map((line) => line.replace(from, to)));
  assert.equal(psTasks(swap("-DriverName 'Microsoft PS Class Driver'", "-DriverName 'Microsoft PCL6 Class Driver'")).printers, false);
  assert.equal(psTasks(swap("Add-PrinterPort -Name IP_10.20.30.33 -PrinterHostAddress 10.20.30.33", "Add-PrinterPort -Name IP_10.20.30.33 -PrinterHostAddress 10.20.30.99")).printers, false);
  assert.equal(psTasks(runLines(base, PS_PRINTERS.map((line) => line.replace(" -Shared -ShareName SHIP-PRN01", "")))).printers, false);
  assert.equal(psTasks(runLines(base, PS_PRINTERS.slice(0, 7))).printers, false);
});

test("printer permissions: the default lets Everyone print, and adding the group without removing Everyone is not enough", () => {
  const state = runLines(createPrintServer(), [...PS_PRINTERS]);
  assert.match(run(state, "ps", "(Get-Printer -Name SHIP-PRN01 -Full).PermissionSDDL").text, /\(A;;SWRC;;;WD\)/);
  assert.match(run(state, "ps", "Get-Printer -Name SHIP-PRN01 -Full | Format-List Name, PermissionSDDL").text, /PermissionSDDL : G:SYD:/);
  assert.equal(psTasks(state).permissions, false);
  const group = state.directory!.objects!.groups.find((item) => item.name === "Shipping-Print")!;
  const sid = `S-1-5-21-3623811015-3361044348-30300820-${group.rid}`;
  assert.match(run(state, "ps", "Get-ADGroup Shipping-Print").text, new RegExp(sid));
  const keepsEveryone = run(state, "ps", `Set-Printer -Name SHIP-PRN01 -PermissionSDDL "${shippingSddl(state)}(A;;SWRC;;;WD)"`).state;
  assert.equal(psTasks(keepsEveryone).permissions, false);
  const usersToo = run(state, "ps", `Set-Printer -Name SHIP-PRN01 -PermissionSDDL "${shippingSddl(state)}(A;;SWRC;;;AU)"`).state;
  assert.equal(psTasks(usersToo).permissions, false);
  const noGroup = run(state, "ps", `Set-Printer -Name SHIP-PRN01 -PermissionSDDL "G:SYD:(A;;LCSWSDRCWDWO;;;BA)"`).state;
  assert.equal(psTasks(noGroup).permissions, false);
  const done = run(state, "ps", `Set-Printer -Name SHIP-PRN01 -PermissionSDDL "${shippingSddl(state)}"`).state;
  assert.equal(psTasks(done).permissions, true);
  assert.match(run(done, "ps", "(Get-Printer -Name SHIP-PRN01 -Full).PermissionSDDL").text, new RegExp(sid));
  assert.match(run(state, "ps", "Set-Printer -Name SHIP-PRN01 -PermissionSDDL nonsense").text, /security descriptor structure is invalid/);
  assert.match(run(state, "ps", "(Get-Printer -Name Nope -Full).PermissionSDDL").text, /No MSFT_Printer objects found/);
});

test("the spooler needs restart on all three failures", () => {
  const state = createPrintServer();
  assert.equal(psTasks(state).spooler, false);
  assert.equal(psTasks(runLines(state, ["sc.exe failure Spooler reset= 86400 actions= restart/60000/restart/60000/none/0"])).spooler, false);
  assert.equal(psTasks(runLines(state, ["sc.exe failure Spooler reset= 86400 actions= restart/60000"])).spooler, false);
  assert.equal(psTasks(runLines(state, PS_SPOOLER)).spooler, true);
  assert.equal(psTasks(runLines(runLines(state, PS_SPOOLER), ["Set-Service Spooler -StartupType Disabled"])).spooler, false);
});

test("deployment by department: one GPO linked to the whole company, or to the wrong OU, fails", () => {
  const base = runLines(createPrintServer(), []);
  const everything = runLines(base, [
    "New-GPO -Name All",
    ...["OFFICE-PRN01", "MKT-PRN01", "SHIP-PRN01"].map((name) => `Set-GPPrefRegistryValue -Name All -Key 'HKCU\\Printers\\Connections\\,,HQ-APP01,${name}' -ValueName Server -Type String -Value HQ-APP01 -Context User -Action Create`),
    "New-GPLink -Name All -Target 'OU=Harborline,DC=harborline,DC=local'",
  ]);
  assert.equal(psTasks(everything).deploy, false);
  const swapped = runLines(base, PS_DEPLOY.map((line) => (line.includes("'Printers - Shipping' -Target") ? line.replace("OU=Shipping", "OU=Finance") : line)));
  assert.equal(psTasks(swapped).deploy, false);
  const unlinked = runLines(base, PS_DEPLOY.filter((line) => !line.includes("Marketing' -Target")));
  assert.equal(psTasks(unlinked).deploy, false);
  const wrongServer = runLines(base, PS_DEPLOY.map((line) => line.replace(/,,HQ-APP01,MKT-PRN01/, ",,HQ-FS01,MKT-PRN01")));
  assert.equal(psTasks(wrongServer).deploy, false);
  assert.equal(psTasks(runLines(base, PS_DEPLOY)).deploy, true);
});

test("the print server's state survives a page reload", () => {
  const state = runLines(createPrintServer(), [...PS_ROLE, ...PS_PRINTERS, ...PS_SPOOLER, ...PS_DEPLOY]);
  const restored = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.equal(psTasks(restored).printers, true);
  assert.equal(psTasks(restored).deploy, true);
});


const TD_PROJECT = ["windows-administration", "windows-server-infrastructure", "time-synchronization", "fix-time-drift-breaking-logons"] as const;

function tdTasks(state: MachineState) {
  return taskStates(findSimProject(...TD_PROJECT)!, state);
}

const TD_PDC = ['w32tm /config /manualpeerlist:"pool.ntp.org,0x8" /syncfromflags:manual /reliable:yes /update', "w32tm /resync"];
const TD_MEMBERS = [
  "w32tm /config /computer:HQ-FS01 /syncfromflags:domhier /update",
  "w32tm /resync /computer:HQ-FS01 /rediscover",
  "w32tm /config /computer:ACC-PC07 /syncfromflags:domhier /update",
  "w32tm /resync /computer:ACC-PC07 /rediscover",
];

test("time drift project starts broken: the PDC and its members disagree", () => {
  const state = createTimeDriftDc();
  assert.equal(state.hostname, "HQ-DC01");
  assert.deepEqual(tdTasks(state), { diagnose: false, pdc: false, members: false, skew: false });
  assert.equal(findSimProject(...TD_PROJECT)!.tasks.length, 4);
});

test("w32tm /query shows the source and status of this and other computers", () => {
  const state = createTimeDriftDc();
  assert.equal(run(state, "cmd", "w32tm /query /source").text.trim(), "Local CMOS Clock");
  assert.match(run(state, "ps", "w32tm /query /status").text, /Source: Local CMOS Clock/);
  assert.match(run(state, "ps", "w32tm /query /status").text, /Stratum: 1/);
  assert.match(run(state, "cmd", "w32tm /query /source /computer:HQ-FS01").text, /timesrv\.old-office\.local,0x8/);
  assert.match(run(state, "cmd", "w32tm /query /source /computer:ACC-PC07").text, /HQ-DC01\.harborline\.local/);
  assert.match(run(state, "cmd", "w32tm /query /configuration").text, /Type: NT5DS/);
  assert.match(run(state, "cmd", "w32tm /query /source /computer:NOPE").text, /RPC server is unavailable/);
  assert.match(run(state, "cmd", "w32tm /bogus").text, /w32tm \[/);
});

test("w32tm /monitor and /stripchart show the offsets and tick the diagnosis", () => {
  const state = createTimeDriftDc();
  const monitor = run(state, "cmd", "w32tm /monitor");
  assert.match(monitor.text, /HQ-DC01\.harborline\.local \*\*\* PDC \*\*\*/);
  assert.match(monitor.text, /HQ-FS01\.harborline\.local\[10\.20\.30\.20:123\]/);
  assert.match(monitor.text, /-1200\.0000000s|-1200\.0000000s offset/);
  assert.equal(tdTasks(monitor.state).diagnose, true);
  const chart = run(state, "ps", "w32tm /stripchart /computer:HQ-FS01 /samples:3 /dataonly");
  assert.match(chart.text, /Tracking HQ-FS01/);
  assert.equal(chart.text.split("\n").filter((line) => /, [+-]\d+\.\d{7}s$/.test(line)).length, 3);
  assert.equal(tdTasks(chart.state).diagnose, true);
  assert.match(run(state, "ps", "w32tm /stripchart /computer:nosuchhost.example /samples:1").text, /host not found/);
});

test("a learner fixes the PDC, the members and the skew", () => {
  const state = runLines(createTimeDriftDc(), ["w32tm /monitor", ...TD_PDC, ...TD_MEMBERS]);
  assert.deepEqual(tdTasks(state), { diagnose: true, pdc: true, members: true, skew: true });
  assert.match(run(state, "cmd", "w32tm /query /source").text, /pool\.ntp\.org,0x8/);
  assert.match(run(state, "cmd", "w32tm /query /source /computer:HQ-FS01").text, /HQ-DC01\.harborline\.local/);
  assert.match(run(state, "cmd", "w32tm /monitor").text, /\+00\.0000000s offset/);
  const restored = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.deepEqual(tdTasks(restored), { diagnose: true, pdc: true, members: true, skew: true });
});

test("time drift mistakes: syncing members before the PDC, wrong computer, missing /update and flags", () => {
  const early = runLines(createTimeDriftDc(), [...TD_MEMBERS, ...TD_PDC]);
  // The members copied the PDC's wrong clock before it was fixed, so a second resync is needed.
  assert.equal(tdTasks(early).members, true);
  assert.equal(tdTasks(early).skew, false);
  assert.equal(tdTasks(runLines(early, TD_MEMBERS.filter((line) => line.includes("/resync")))).skew, true);
  // Members given the pool directly are in sync with real time but are not on the hierarchy.
  const direct = runLines(createTimeDriftDc(), [...TD_PDC, 'w32tm /config /computer:HQ-FS01 /manualpeerlist:"pool.ntp.org,0x8" /syncfromflags:manual /update', "w32tm /resync /computer:HQ-FS01", "w32tm /config /computer:ACC-PC07 /syncfromflags:domhier /update", "w32tm /resync /computer:ACC-PC07"]);
  assert.equal(tdTasks(direct).members, false);
  assert.equal(tdTasks(direct).skew, true);
  // Configuring the PDC without /update changes the registry but not the running service.
  const noUpdate = run(createTimeDriftDc(), "cmd", 'w32tm /config /manualpeerlist:"pool.ntp.org,0x8" /syncfromflags:manual /reliable:yes');
  assert.equal(tdTasks(noUpdate.state).pdc, false);
  assert.match(run(noUpdate.state, "cmd", "w32tm /query /configuration").text, /NtpServer: pool\.ntp\.org,0x8/);
  assert.match(run(noUpdate.state, "cmd", "w32tm /query /source").text, /Local CMOS Clock/);
  const restarted = run(noUpdate.state, "ps", "Restart-Service w32time");
  assert.match(run(restarted.state, "cmd", "w32tm /query /source").text, /pool\.ntp\.org/);
  // Forgetting /reliable:yes, or pointing at a server that does not answer, does not complete the task.
  const unreliable = run(createTimeDriftDc(), "cmd", 'w32tm /config /manualpeerlist:"pool.ntp.org,0x8" /syncfromflags:manual /update');
  assert.equal(tdTasks(unreliable.state).pdc, false);
  const dead = runLines(createTimeDriftDc(), ['w32tm /config /manualpeerlist:"ntp.nowhere.local,0x8" /syncfromflags:manual /reliable:yes /update']);
  assert.equal(tdTasks(dead).pdc, false);
  assert.match(run(dead, "cmd", "w32tm /resync").text, /no time data was available/);
  // A manual peer list without /syncfromflags:manual leaves the type alone.
  const noFlag = run(createTimeDriftDc(), "cmd", 'w32tm /config /manualpeerlist:"pool.ntp.org,0x8" /reliable:yes /update');
  assert.equal(tdTasks(noFlag.state).pdc, false);
  assert.match(run(createTimeDriftDc(), "cmd", "w32tm /config /syncfromflags:bogus").text, /parameter is incorrect/);
});

test("w32tm needs the Windows Time service to be running on this computer", () => {
  const stopped = run(createTimeDriftDc(), "ps", "Stop-Service w32time").state;
  assert.match(run(stopped, "cmd", "w32tm /resync").text, /service has not been started/);
  assert.match(run(stopped, "cmd", "w32tm /query /status").text, /service has not been started/);
  assert.match(run(stopped, "cmd", "w32tm /resync /computer:HQ-FS01").text, /command completed successfully|no time data/);
  const started = run(stopped, "ps", "Start-Service w32time").state;
  assert.match(run(started, "cmd", "w32tm /resync").text, /command completed successfully/);
});

test("Get-Date on a drifting computer shows its clock, and it is right again after the fix", () => {
  const state = createTimeDriftDc();
  const wrong = run(state, "ps", "Get-Date").text;
  const fixed = run(runLines(state, [...TD_PDC]), "ps", "Get-Date").text;
  assert.notEqual(wrong, fixed);
  assert.equal(fixed, run(createStaffDomainController(), "ps", "Get-Date").text);
});

const REMOTE_PROJECT = ["windows-administration", "core-systems-administration", "remote-administration", "manage-servers-without-leaving-your-desk"] as const;

function remoteMachine() {
  const project = findSimProject(...REMOTE_PROJECT);
  assert.ok(project);
  return { project, state: project.machine.create() };
}

const RD_KEY = "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server";
const NLA_PATH = `${RD_KEY}\\WinStations\\RDP-Tcp`;

function enableRdp(state: MachineState) {
  let next = psRun(state, `Set-ItemProperty -Path '${RD_KEY}' -Name fDenyTSConnections -Value 0`).state;
  next = psRun(next, `Set-ItemProperty -Path '${NLA_PATH}' -Name UserAuthentication -Value 1`).state;
  return psRun(next, 'Enable-NetFirewallRule -DisplayGroup "Remote Desktop"').state;
}

test("remote administration project starts with nothing done", () => {
  const { project, state } = remoteMachine();
  assert.equal(state.hostname, "HQ-FS01");
  assert.deepEqual(softwareStates(project, state), { rdp: false, remoting: false, rsat: false, scope: false });
  assert.equal(state.registry[NLA_PATH].UserAuthentication, 0);
  assert.match(psRun(state, "Get-Service WinRM").text, /Stopped/);
});

test("Test-WSMan fails until remoting is enabled, then answers", () => {
  const { state } = remoteMachine();
  assert.match(psRun(state, "Test-WSMan -ComputerName localhost").text, /The client cannot connect to the destination specified in the request/);
  const on = psRun(state, "Enable-PSRemoting -Force").state;
  const answer = psRun(on, "Test-WSMan localhost").text;
  assert.match(answer, /ProductVendor\s+: Microsoft Corporation/);
  assert.match(answer, /wsmid/);
});

test("Enable-PSRemoting -Force starts WinRM automatically, opens its firewall group and is repeatable", () => {
  const { project, state } = remoteMachine();
  const result = psRun(state, "Enable-PSRemoting -Force");
  assert.match(result.text, /WinRM service started\./);
  assert.match(result.text, /Created a WinRM listener on HTTP:\/\/\*/);
  assert.equal(softwareStates(project, result.state).remoting, true);
  assert.match(psRun(result.state, "Get-Service WinRM").text, /Running/);
  assert.match(psRun(result.state, 'Get-NetFirewallRule -DisplayGroup "Windows Remote Management"').text, /Enabled\s+: True/);
  assert.match(psRun(result.state, "Enable-PSRemoting -Force").text, /already set up/);
  // The original machine did not change.
  assert.equal(softwareStates(project, state).remoting, false);
});

test("Enable-PSRemoting without -Force asks first and changes nothing until confirmed", () => {
  const { project, state } = remoteMachine();
  const asked = ps(state, "C:\\", "Enable-PSRemoting");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Do you want to continue\?/);
  assert.equal(softwareStates(project, asked.state).remoting, false);
  assert.equal(softwareStates(project, reduce(asked.state, asked.confirm.action)).remoting, true);
});

test("winrm quickconfig works from cmd and PowerShell, and -q skips the question", () => {
  const { project, state } = remoteMachine();
  const asked = cmd(state, "C:\\", "winrm quickconfig");
  assert.ok(asked.confirm);
  assert.match(textOf(asked.lines), /Make these changes \[y\/n\]\?/);
  assert.equal(softwareStates(project, asked.state).remoting, false);
  const quiet = cmd(state, "C:\\", "winrm quickconfig -q");
  assert.equal(softwareStates(project, quiet.state).remoting, true);
  assert.match(textOf(cmd(quiet.state, "C:\\", "winrm quickconfig").lines), /already set up for remote management/);
  assert.equal(softwareStates(project, psRun(state, "winrm quickconfig -q").state).remoting, true);
});

test("remoting is not done when only the service runs or the firewall is closed", () => {
  const { project, state } = remoteMachine();
  const started = psRun(psRun(state, "Set-Service -Name WinRM -StartupType Automatic").state, "Start-Service WinRM").state;
  assert.equal(softwareStates(project, started).remoting, false);
  const open = psRun(started, 'Enable-NetFirewallRule -DisplayGroup "Windows Remote Management"').state;
  assert.equal(softwareStates(project, open).remoting, false);
});

test("Remote Desktop needs the registry value, NLA and the firewall group", () => {
  const { project, state } = remoteMachine();
  assert.equal(softwareStates(project, enableRdp(state)).rdp, true);
  const noNla = psRun(psRun(state, `Set-ItemProperty -Path '${RD_KEY}' -Name fDenyTSConnections -Value 0`).state, 'Enable-NetFirewallRule -DisplayGroup "Remote Desktop"').state;
  assert.equal(softwareStates(project, noNla).rdp, false);
  const noFirewall = psRun(psRun(state, `Set-ItemProperty -Path '${RD_KEY}' -Name fDenyTSConnections -Value 0`).state, `Set-ItemProperty -Path '${NLA_PATH}' -Name UserAuthentication -Value 1`).state;
  assert.equal(softwareStates(project, noFirewall).rdp, false);
});

test("Set-NetFirewallRule limits a group to a subnet and Get-NetFirewallAddressFilter shows it", () => {
  const { state } = remoteMachine();
  assert.match(psRun(state, 'Get-NetFirewallRule -DisplayGroup "Remote Desktop" | Get-NetFirewallAddressFilter').text, /RemoteAddress : Any/);
  const scoped = psRun(state, 'Set-NetFirewallRule -DisplayGroup "remote desktop" -RemoteAddress 10.0.50.0/24');
  assert.equal(scoped.text, "");
  assert.match(psRun(scoped.state, 'Get-NetFirewallRule -DisplayGroup "Remote Desktop" | Get-NetFirewallAddressFilter').text, /RemoteAddress : 10\.0\.50\.0\/255\.255\.255\.0/);
  assert.match(psRun(state, 'Set-NetFirewallRule -DisplayGroup "Remote Desktop" -RemoteAddress banana').text, /Invalid remote address/);
  assert.match(psRun(state, 'Set-NetFirewallRule -DisplayGroup "Nope" -RemoteAddress Any').text, /No MSFT_NetFirewallRule objects found/);
});

test("a host address inside the subnet is stored as the subnet, and a wrong subnet fails the check", () => {
  const { project, state } = remoteMachine();
  let ready = enableRdp(psRun(state, "Enable-PSRemoting -Force").state);
  ready = psRun(ready, "Install-WindowsFeature RSAT").state;
  const wrong = psRun(psRun(ready, 'Set-NetFirewallRule -DisplayGroup "Remote Desktop" -RemoteAddress 10.0.60.0/24').state, 'Set-NetFirewallRule -DisplayGroup "Windows Remote Management" -RemoteAddress 10.0.50.0/24').state;
  assert.equal(softwareStates(project, wrong).scope, false);
  const half = psRun(ready, 'Set-NetFirewallRule -DisplayGroup "Remote Desktop" -RemoteAddress 10.0.50.0/24').state;
  assert.equal(softwareStates(project, half).scope, false);
  const done = psRun(psRun(ready, 'Set-NetFirewallRule -DisplayGroup "Remote Desktop" -RemoteAddress 10.0.50.7/24').state, 'Set-NetFirewallRule -DisplayGroup "Windows Remote Management" -RemoteAddress 10.0.50.0/255.255.255.0').state;
  assert.deepEqual(softwareStates(project, done), { rdp: true, remoting: true, rsat: true, scope: true });
});

test("scoping a rule group that is turned off does not count", () => {
  const { project, state } = remoteMachine();
  const scoped = psRun(psRun(state, 'Set-NetFirewallRule -DisplayGroup "Remote Desktop" -RemoteAddress 10.0.50.0/24').state, 'Set-NetFirewallRule -DisplayGroup "Windows Remote Management" -RemoteAddress 10.0.50.0/24').state;
  assert.equal(softwareStates(project, scoped).scope, false);
});

test("remoting commands do nothing special on other machines", () => {
  const state = createWindowsServer2025();
  assert.match(psRun(state, "Enable-PSRemoting -Force").text, /not recognized/);
  assert.match(psRun(state, "Test-WSMan localhost").text, /not recognized/);
});

test("RSAT installs through Install-WindowsFeature and is a task on its own", () => {
  const { project, state } = remoteMachine();
  const result = psRun(state, "Install-WindowsFeature RSAT");
  assert.equal(softwareStates(project, result.state).rsat, true);
  assert.equal(softwareStates(project, state).rsat, false);
});

function rolesStates(project: NonNullable<ReturnType<typeof findSimProject>>, state: MachineState) {
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function isInstalled(state: MachineState, name: string) {
  return state.features.find((feature) => feature.name === name)?.installed;
}

test("the roles server starts with Print Server installed and nothing done", () => {
  const { project, state } = rolesMachine();
  assert.equal(state.hostname, "HQ-APP01");
  assert.equal(project.ticket.access.password, project.machine.administratorPassword);
  assert.equal(isInstalled(state, "Print-Server"), true);
  assert.equal(isInstalled(state, "Web-Server"), false);
  assert.deepEqual(rolesStates(project, state), { iis: false, files: false, tools: false, noextra: false, print: false, report: false });
  assert.match(psRun(state, "Get-WindowsFeature Print-Server").text, /\[X\] Print Server\s+Print-Server\s+Installed/);
});

test("Install-WindowsFeature installs several names, default sub-features and optional tools", () => {
  const { state } = rolesMachine();
  const plain = psRun(state, "Install-WindowsFeature -Name Web-Server");
  assert.match(plain.text, /Success\s+Restart Needed\s+Exit Code/);
  assert.match(plain.text, /True\s+No\s+Success/);
  assert.equal(isInstalled(plain.state, "Web-WebServer"), true);
  assert.equal(isInstalled(plain.state, "Web-Default-Doc"), true);
  // Management tools only come with -IncludeManagementTools.
  assert.equal(isInstalled(plain.state, "Web-Mgmt-Console"), false);
  const again = psRun(plain.state, "Install-WindowsFeature Web-Server");
  assert.match(again.text, /NoChangeNeeded/);
  const both = psRun(state, "Install-WindowsFeature Web-Server, FS-FileServer -IncludeManagementTools");
  assert.equal(isInstalled(both.state, "Web-Mgmt-Console"), true);
  assert.equal(isInstalled(both.state, "FS-FileServer"), true);
  assert.equal(isInstalled(both.state, "File-Services"), true);
  assert.equal(isInstalled(both.state, "Web-Server"), true);
  const named = psRun(state, "Install-WindowsFeature -Name Web-Server,FS-FileServer");
  assert.equal(isInstalled(named.state, "FS-FileServer"), true);
  assert.equal(isInstalled(named.state, "Web-Server"), true);
  // Names are not case sensitive.
  assert.equal(isInstalled(psRun(state, "install-windowsfeature web-server").state, "Web-Server"), true);
});

test("a wrong feature name changes nothing", () => {
  const { state } = rolesMachine();
  const bad = psRun(state, "Install-WindowsFeature Web-Sever, FS-FileServer");
  assert.match(bad.text, /ArgumentNotValid: The role, role service, or feature name is not valid: 'Web-Sever'/);
  assert.equal(isInstalled(bad.state, "FS-FileServer"), false);
  assert.match(psRun(state, "Install-WindowsFeature").text, /Name/);
});

test("Uninstall-WindowsFeature removes a role with what is under it and empty parents", () => {
  const { state } = rolesMachine();
  const removed = psRun(state, "Uninstall-WindowsFeature Print-Server");
  assert.match(removed.text, /Uninstallation progress: 100%/);
  assert.equal(isInstalled(removed.state, "Print-Server"), false);
  assert.equal(isInstalled(removed.state, "Print-Services"), false);
  const again = psRun(removed.state, "Uninstall-WindowsFeature Print-Server");
  assert.match(again.text, /NoChangeNeeded/);
  // Removing the IIS role removes its sub-features and management tools too.
  const web = psRun(state, "Install-WindowsFeature Web-Server -IncludeManagementTools").state;
  const gone = psRun(web, "Uninstall-WindowsFeature Web-Server").state;
  for (const name of ["Web-Server", "Web-WebServer", "Web-Default-Doc", "Web-Mgmt-Tools", "Web-Mgmt-Console"]) assert.equal(isInstalled(gone, name), false, name);
  // Removing only the tools keeps the web server.
  const tools = psRun(web, "Uninstall-WindowsFeature Web-Mgmt-Tools").state;
  assert.equal(isInstalled(tools, "Web-Mgmt-Console"), false);
  assert.equal(isInstalled(tools, "Web-Server"), true);
  // Removing one of two file role services keeps File and iSCSI Services.
  const files = psRun(state, "Install-WindowsFeature FS-FileServer, FS-DFS-Namespace").state;
  const one = psRun(files, "Uninstall-WindowsFeature FS-DFS-Namespace").state;
  assert.equal(isInstalled(one, "FS-FileServer"), true);
  assert.equal(isInstalled(one, "File-Services"), true);
  assert.equal(isInstalled(psRun(one, "Uninstall-WindowsFeature FS-FileServer").state, "File-Services"), false);
  assert.equal(isInstalled(psRun(one, "Uninstall-WindowsFeature FS-FileServer").state, "FileAndStorage-Services"), true);
});

test("Get-WindowsFeature works in a pipeline", () => {
  const { state } = rolesMachine();
  const web = psRun(state, "Install-WindowsFeature Web-Server -IncludeManagementTools").state;
  const list = psRun(web, "Get-WindowsFeature | Where-Object Installed").text;
  assert.match(list, /Display Name\s+Name\s+Install State/);
  assert.match(list, /\[X\] Web Server \(IIS\)\s+Web-Server\s+Installed/);
  assert.match(list, /IIS Management Console/);
  assert.match(list, /Print Server/);
  assert.doesNotMatch(list, /\[ \]/);
  assert.doesNotMatch(psRun(web, "Get-WindowsFeature | Where-Object { $_.Installed -eq $true }").text, /DHCP/);
  assert.match(psRun(web, "Get-WindowsFeature -Name Web-* | Where-Object Installed").text, /Default Document/);
  assert.match(psRun(web, "Get-WindowsFeature | Where-Object Installed | Select-Object Name").text, /Web-Server/);
  assert.match(psRun(web, "Get-WindowsFeature FS-FileServer").text, /\[ \] File Server/);
});

test("a learner completes the roles project", () => {
  const { project, state: start } = rolesMachine();
  let state = start;
  const step = (line: string) => {
    state = psRun(state, line).state;
  };
  step("Install-WindowsFeature -Name Web-Server -IncludeManagementTools");
  assert.deepEqual(rolesStates(project, state), { iis: true, files: false, tools: true, noextra: false, print: false, report: false });
  step("Install-WindowsFeature -Name FS-FileServer");
  assert.equal(rolesStates(project, state).noextra, true);
  step("Uninstall-WindowsFeature -Name Print-Server");
  assert.equal(rolesStates(project, state).print, true);
  step("Get-WindowsFeature | Where-Object Installed | Out-File C:\\IT\\installed-features.txt");
  assert.deepEqual(rolesStates(project, state), { iis: true, files: true, tools: true, noextra: true, print: true, report: true });
});

test("roles project common mistakes do not pass", () => {
  const { project, state } = rolesMachine();
  // A report written before the Print Server role is removed lists it.
  const everything = psRun(psRun(state, "Install-WindowsFeature Web-Server, FS-FileServer -IncludeManagementTools").state, "Get-WindowsFeature | Where-Object Installed | Out-File C:\\IT\\installed-features.txt").state;
  assert.equal(rolesStates(project, everything).report, false);
  // Without -IncludeManagementTools there is no IIS console.
  const noTools = psRun(state, "Install-WindowsFeature Web-Server, FS-FileServer").state;
  assert.equal(rolesStates(project, noTools).tools, false);
  assert.equal(rolesStates(project, noTools).iis, true);
  // An extra role fails "nothing extra".
  const extra = psRun(noTools, "Install-WindowsFeature DHCP").state;
  assert.equal(rolesStates(project, extra).noextra, false);
  // Removing the role is not the same as installing the others.
  const removedOnly = psRun(state, "Uninstall-WindowsFeature Print-Server").state;
  assert.deepEqual(rolesStates(project, removedOnly), { iis: false, files: false, tools: false, noextra: false, print: true, report: false });
  // The report has to list the management console, not just the roles.
  const roles = psRun(noTools, "Get-WindowsFeature | Where-Object Installed | Out-File C:\\IT\\installed-features.txt").state;
  assert.equal(rolesStates(project, roles).report, false);
});

const CS_PROJECT = ["windows-administration", "windows-server-infrastructure", "certificate-services", "issue-certificates-for-internal-services"] as const;

function csTasks(state: MachineState) {
  return taskStates(findSimProject(...CS_PROJECT)!, state);
}

const CS_ROLE = "Install-WindowsFeature -Name ADCS-Cert-Authority -IncludeManagementTools";
const CS_CA = 'Install-AdcsCertificationAuthority -CAType EnterpriseRootCa -CACommonName "Harborline Root CA" -KeyLength 2048 -HashAlgorithmName SHA256 -ValidityPeriod Years -ValidityPeriodUnits 10 -Force';
const CS_TEMPLATE = "Add-CATemplate -Name HarborlineWeb -Force";
const CS_CERT = "Get-Certificate -Template HarborlineWeb -DnsName intranet.harborline.local -CertStoreLocation Cert:\\LocalMachine\\My";
const CS_GPO = [
  "New-GPO -Name 'Certificate Auto-Enrollment'",
  "Set-GPRegistryValue -Name 'Certificate Auto-Enrollment' -Key 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Cryptography\\AutoEnrollment' -ValueName AEPolicy -Type DWord -Value 7",
  "New-GPLink -Name 'Certificate Auto-Enrollment' -Target 'DC=harborline,DC=local'",
];

test("certificate project starts with nothing done on HQ-CA01", () => {
  const state = createCertificateServer();
  assert.equal(state.hostname, "HQ-CA01");
  assert.deepEqual(csTasks(state), { ca: false, template: false, certificate: false, autoenroll: false, crl: false });
  assert.equal(findSimProject(...CS_PROJECT)?.machine.id, "certificate-server");
});

test("the CA cmdlets do not exist until the role service is installed", () => {
  const state = createCertificateServer();
  assert.match(run(state, "ps", CS_CA).text, /not recognized as the name of a cmdlet/);
  const installed = runLines(state, [CS_ROLE]);
  assert.match(run(installed, "ps", "Install-AdcsCertificationAuthority").text, /Missing an argument for parameter 'CAType'/);
  assert.match(run(installed, "ps", "Install-AdcsCertificationAuthority -CAType Bogus -Force").text, /does not belong to the set/);
  assert.match(run(installed, "ps", "Install-AdcsCertificationAuthority -CAType EnterpriseRootCa -Force").text, /CACommonName/);
});

test("Install-AdcsCertificationAuthority configures the CA, asks for confirmation without -Force, and refuses a second CA", () => {
  const installed = runLines(createCertificateServer(), [CS_ROLE]);
  const asked = run(installed, "ps", 'Install-AdcsCertificationAuthority -CAType EnterpriseRootCa -CACommonName "Harborline Root CA"');
  assert.match(asked.text, /Are you sure you want to perform this action/);
  assert.equal(asked.state.pki!.ca, null);
  const done = run(installed, "ps", CS_CA);
  assert.match(done.text, /ErrorId ErrorString/);
  assert.equal(done.state.pki!.ca!.name, "Harborline Root CA");
  assert.equal(done.state.pki!.ca!.years, 10);
  assert.match(run(done.state, "ps", CS_CA).text, /already installed/);
  assert.deepEqual(csTasks(done.state), { ca: true, template: false, certificate: false, autoenroll: false, crl: false });
});

test("a Standalone CA or a wrong name does not finish the CA task, and a Standalone CA cannot issue templates", () => {
  const installed = runLines(createCertificateServer(), [CS_ROLE]);
  const standalone = runLines(installed, [CS_CA.replace("EnterpriseRootCa", "StandaloneRootCa")]);
  assert.equal(csTasks(standalone).ca, false);
  assert.match(run(standalone, "ps", CS_TEMPLATE).text, /Standalone CA/);
  const renamed = runLines(installed, [CS_CA.replace("Harborline Root CA", "Root CA")]);
  assert.equal(csTasks(renamed).ca, false);
  assert.match(run(installed, "ps", CS_TEMPLATE).text, /certification authority is not installed/);
});

test("Add-CATemplate needs the template name, publishes it once and Remove-CATemplate takes it back", () => {
  const ca = runLines(createCertificateServer(), [CS_ROLE, CS_CA]);
  assert.match(run(ca, "ps", "Add-CATemplate -Name 'Harborline Web' -Force").text, /was not found/);
  assert.match(run(ca, "ps", "Add-CATemplate -Name Nonsense -Force").text, /was not found/);
  assert.match(run(ca, "ps", "Add-CATemplate -Name HarborlineWeb").text, /Are you sure you want to perform this action/);
  const published = run(ca, "ps", CS_TEMPLATE).state;
  assert.equal(csTasks(published).template, true);
  assert.match(run(published, "ps", CS_TEMPLATE).text, /already issued/);
  assert.match(run(published, "ps", "Get-CATemplate").text, /Name\s+: HarborlineWeb/);
  assert.match(run(published, "cmd", "certutil -CATemplates").text, /HarborlineWeb: Harborline Web/);
  const removed = run(published, "ps", "Remove-CATemplate -Name HarborlineWeb -Force").state;
  assert.equal(csTasks(removed).template, false);
});

test("Get-Certificate fails until the template is issued, then puts the certificate in the store", () => {
  const ca = runLines(createCertificateServer(), [CS_ROLE, CS_CA]);
  assert.match(run(ca, "ps", CS_CERT).text, /does not issue the template "HarborlineWeb"/);
  assert.match(run(createCertificateServer(), "ps", CS_CERT).text, /no Enterprise certification authority/);
  const ready = runLines(ca, [CS_TEMPLATE]);
  assert.match(run(ready, "ps", "Get-Certificate -Template HarborlineWeb -CertStoreLocation Cert:\\LocalMachine\\My").text, /request has no name/);
  assert.match(run(ready, "ps", "Get-Certificate -Template HarborlineWeb -DnsName intranet.harborline.local").text, /Missing an argument for parameter 'CertStoreLocation'/);
  assert.match(run(ready, "ps", "Get-Certificate -Template Missing -DnsName a.harborline.local -CertStoreLocation Cert:\\LocalMachine\\My").text, /does not exist in Active Directory/);
  const issued = run(ready, "ps", CS_CERT);
  assert.match(issued.text, /Status\s+Certificate/);
  assert.match(issued.text, /Issued\s+[0-9A-F]{40}/);
  assert.equal(csTasks(issued.state).certificate, true);
  const store = run(issued.state, "ps", "Get-ChildItem Cert:\\LocalMachine\\My").text;
  assert.match(store, /Thumbprint\s+Subject/);
  assert.match(store, /CN=intranet\.harborline\.local/);
  assert.match(run(issued.state, "ps", "Get-ChildItem Cert:\\LocalMachine\\My | Format-Table Subject, NotAfter, Thumbprint").text, /Subject\s+NotAfter\s+Thumbprint/);
  assert.match(run(issued.state, "ps", "Get-ChildItem Cert:\\LocalMachine\\Root").text, /CN=Harborline Root CA, DC=harborline, DC=local/);
  assert.equal(run(createCertificateServer(), "ps", "Get-ChildItem Cert:\\LocalMachine\\My").text, "");
});

test("a certificate for the wrong name or from the wrong template does not finish the certificate task", () => {
  const ready = runLines(createCertificateServer(), [CS_ROLE, CS_CA, CS_TEMPLATE]);
  const wrongName = runLines(ready, [CS_CERT.replace("intranet.harborline.local", "intranet.harborline.com")]);
  assert.equal(csTasks(wrongName).certificate, false);
  const machine = run(ready, "ps", "Get-Certificate -Template Machine -CertStoreLocation Cert:\\LocalMachine\\My");
  assert.match(machine.text, /Issued/);
  assert.match(textOf(ps(machine.state, "C:\\", "Get-ChildItem Cert:\\LocalMachine\\My").lines), /CN=hq-ca01\.harborline\.local/);
  assert.equal(csTasks(machine.state).certificate, false);
});

test("auto-enrollment needs AEPolicy 7 in a GPO linked to the domain", () => {
  const base = createCertificateServer();
  const done = runLines(base, CS_GPO);
  assert.equal(csTasks(done).autoenroll, true);
  assert.equal(csTasks(runLines(base, CS_GPO.slice(0, 2))).autoenroll, false);
  assert.equal(csTasks(runLines(base, [CS_GPO[0], CS_GPO[1].replace("-Value 7", "-Value 1"), CS_GPO[2]])).autoenroll, false);
  assert.equal(csTasks(runLines(base, [CS_GPO[0], CS_GPO[1].replace("-Value 7", "-Value 32775"), CS_GPO[2]])).autoenroll, false);
  assert.equal(csTasks(runLines(base, [CS_GPO[0], CS_GPO[1].replace("AEPolicy", "AEPolicyX"), CS_GPO[2]])).autoenroll, false);
  assert.equal(csTasks(runLines(base, [CS_GPO[0], CS_GPO[1], CS_GPO[2].replace("DC=harborline,DC=local", "OU=Harborline,DC=harborline,DC=local")])).autoenroll, false);
});

test("certutil -ping and -CRL need a CA, and -CRL publishes the list", () => {
  const empty = createCertificateServer();
  assert.match(run(empty, "cmd", "certutil -ping").text, /FAILED/);
  assert.match(run(empty, "cmd", "certutil -crl").text, /FAILED/);
  assert.equal(csTasks(run(empty, "cmd", "certutil -crl").state).crl, false);
  const ca = runLines(empty, [CS_ROLE, CS_CA]);
  assert.match(run(ca, "cmd", "certutil -ping").text, /Server "Harborline Root CA" ICertRequest2 interface is alive/);
  assert.match(run(ca, "ps", "certutil -ping").text, /command completed successfully/);
  assert.equal(csTasks(ca).crl, false);
  const published = run(ca, "cmd", "CertUtil -CRL");
  assert.match(published.text, /-CRL command completed successfully/);
  assert.equal(csTasks(published.state).crl, true);
  assert.match(run(ca, "cmd", "certutil -dump x.cer").text, /not part of the simulation/);
  assert.match(run(ca, "cmd", "certreq -new a.inf a.req").text, /certreq is not part of this simulation/);
});

test("a learner completes the certificate project", () => {
  const state = runLines(createCertificateServer(), [CS_ROLE, CS_CA, CS_TEMPLATE, CS_CERT, ...CS_GPO]);
  const published = run(state, "cmd", "certutil -crl").state;
  assert.deepEqual(csTasks(published), { ca: true, template: true, certificate: true, autoenroll: true, crl: true });
});

test("the certificate server's state survives a page reload", () => {
  const state = runLines(createCertificateServer(), [CS_ROLE, CS_CA, CS_TEMPLATE, CS_CERT]);
  const restored = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.equal(csTasks(restored).certificate, true);
  assert.equal(csTasks(restored).ca, true);
});

function editionTasks(state: MachineState) {
  const project = findSimProject("windows-administration", "windows-foundations", "windows-architecture", "choose-the-right-windows-edition");
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function editionDoc(rows: string[]) {
  let state = createItLaptop();
  rows.forEach((row, index) => {
    state = run(state, "ps", `${index ? "Add-Content" : "Set-Content"} C:\\IT\\edition-recommendation.txt '${row}'`).state;
  });
  return state;
}

const GOOD_EDITIONS = [
  "Finance - Pro, because it needs BitLocker, domain join and Group Policy",
  "Warehouse - Home, because the kiosk only runs a browser and Home is the lowest cost",
  "Reception - Pro, because the shared PC must join the domain",
  "Drivers run in kernel mode because they need direct hardware access, so a faulty driver can crash the system",
  "Enterprise costs more and adds features we do not need",
];

test("edition project starts with nothing done", () => {
  assert.deepEqual(editionTasks(createItLaptop()), { features: false, compare: false, recommend: false, kernel: false, document: false });
});

test("learner completes the edition project", () => {
  assert.deepEqual(editionTasks(editionDoc(GOOD_EDITIONS)), { features: true, compare: true, recommend: true, kernel: true, document: true });
  assert.equal(kernelModeOk(editionDoc(GOOD_EDITIONS)), true);
});

test("edition project: common mistakes are not accepted", () => {
  const swap = (index: number, row: string) => GOOD_EDITIONS.map((line, i) => (i === index ? row : line));
  // Home for Finance cannot join the domain or use BitLocker management.
  const homeFinance = editionTasks(editionDoc(swap(0, "Finance - Home, because it needs BitLocker and a domain")));
  assert.equal(homeFinance.recommend, false);
  assert.equal(homeFinance.document, false);
  // Home for Reception cannot join the domain.
  assert.equal(editionTasks(editionDoc(swap(2, "Reception - Home, because the shared PC must join the domain"))).recommend, false);
  // Enterprise for the kiosk pays for more than needed.
  assert.equal(editionTasks(editionDoc(swap(1, "Warehouse - Enterprise, because it is a kiosk"))).recommend, false);
  // A server edition is wrong for a PC.
  assert.equal(editionTasks(editionDoc(swap(0, "Finance - Windows Server Datacenter because of BitLocker"))).recommend, false);
  // Ruling an edition out does not count as recommending it.
  assert.equal(editionTasks(editionDoc(swap(0, "Finance - Pro, not Home, because it needs BitLocker and domain join"))).document, true);
  // No reason given for a department.
  const noReason = editionTasks(editionDoc(swap(2, "Reception - Pro")));
  assert.equal(noReason.recommend, true);
  assert.equal(noReason.features, false);
  assert.equal(noReason.document, false);
  // Missing department, missing kernel-mode explanation, nothing saved.
  assert.equal(editionTasks(editionDoc(GOOD_EDITIONS.slice(0, 1))).recommend, false);
  assert.equal(editionTasks(editionDoc(GOOD_EDITIONS.filter((_, i) => i !== 3))).kernel, false);
  assert.equal(editionTasks(editionDoc(["Drivers are in kernel mode"])).kernel, false);
  assert.equal(editionTasks(editionDoc(GOOD_EDITIONS.filter((_, i) => i !== 4))).compare, false);
});

// Module 3 project: install Windows on a new workstation.
const installProject = findSimProject("windows-administration", "windows-foundations", "windows-installation", "install-windows-on-a-new-workstation")!;
function installTasks(state: MachineState) {
  return Object.fromEntries(installProject.tasks.map((task) => [task.id, task.check(state)]));
}
function step(state: MachineState, result: SetupResult) {
  return reduce(state, { type: "setup.set", setup: result.setup }, now.toISOString());
}
function installTo4(state: MachineState, edition = "Windows 11 Pro") {
  let s = state;
  s = step(s, bootFrom(s.setup!, "usb-uefi"));
  s = step(s, chooseLanguage(s.setup!, "English (United States)", edition));
  s = step(s, chooseInstallType(s.setup!, "custom"));
  s = step(s, newPartition(s.setup!, 512 * 1024 - 1000 - 100 - 16));
  s = step(s, installTo(s.setup!, 3));
  return s;
}
const OOBE = { region: "United States", keyboard: "US", timeZone: CENTRAL, accountName: "lena", password: "Winter#2026" };

test("install project: is registered and starts with Setup waiting at the boot menu", () => {
  const state = createBlankPc();
  assert.equal(state.setup?.stage, "boot");
  assert.deepEqual(Object.values(installTasks(state)), [false, false, false, false, false]);
});

test("install project: a learner completing the project passes every task", () => {
  let state = installTo4(createBlankPc());
  assert.equal(state.setup?.stage, "oobe");
  assert.deepEqual(state.setup?.partitions.map((part) => part.type), ["recovery", "efi", "msr", "primary"]);
  assert.equal(installTasks(state).partition, true);
  assert.equal(installTasks(state).oobe, false);
  const finished = finishOobe(state.setup!, OOBE);
  assert.equal(finished.error, null);
  state = step(state, finished);
  assert.equal(state.hostname, "DESKTOP-4K7QH2M");
  assert.equal(state.osEdition, "Windows 11 Pro");
  assert.equal(isMember(accountsOf(state), "Administrators", "lena"), true);
  assert.equal(installTasks(state).rename, false);
  const renamed = ps(state, "C:\\", "Rename-Computer -NewName ACC-PC07");
  assert.equal(installTasks(renamed.state).rename, false, "the new name waits for a restart");
  state = ps(renamed.state, "C:\\", "Restart-Computer -Force").state;
  assert.equal(state.hostname, "ACC-PC07");
  assert.deepEqual(Object.values(installTasks(state)), [true, true, true, true, true]);
});

test("install project: legacy BIOS boot cannot install Windows 11", () => {
  const legacy = bootFrom(createBlankPc().setup!, "usb-legacy");
  assert.equal(legacy.setup.stage, "blocked");
  assert.match(legacy.setup.notice, /UEFI and Secure Boot/);
  const state = step(createBlankPc(), legacy);
  assert.equal(installTasks(state).media, false);
  assert.equal(restartToBoot(legacy.setup).setup.stage, "boot");
  assert.ok(bootFrom(createBlankPc().setup!, "disk").error);
  assert.equal(BOOT_ENTRIES.length, 3);
});

test("install project: upgrade is not offered on a blank disk", () => {
  let setup = bootFrom(createBlankPc().setup!, "usb-uefi").setup;
  setup = chooseLanguage(setup, "English (United States)", "Windows 11 Pro").setup;
  const upgrade = chooseInstallType(setup, "upgrade");
  assert.match(upgrade.error ?? "", /Upgrade is not available/);
  assert.equal(upgrade.setup.stage, "install-type");
});

test("install project: partitioning mistakes are caught", () => {
  let setup = bootFrom(createBlankPc().setup!, "usb-uefi").setup;
  setup = chooseInstallType(chooseLanguage(setup, "English (United States)", "Windows 11 Pro").setup, "custom").setup;
  assert.ok(installTo(setup, 0).error, "nothing to install to on a blank disk");
  assert.ok(newPartition(setup, 600 * 1024).error, "more than the disk holds");
  const small = newPartition(setup, 40 * 1024).setup;
  assert.match(installTo(small, 3).error ?? "", /too small/);
  assert.match(installTo(small, 1).error ?? "", /System partition/);
  assert.match(installTo(small, 0).error ?? "", /Recovery partition/);
  // Deleting the extra partitions and starting again gives the default layout.
  let again = small;
  for (let i = 0; i < 4; i += 1) again = deletePartition(again, 0).setup;
  assert.equal(again.partitions.length, 0);
  const full = newPartition(again, 512 * 1024 - 1116).setup;
  assert.equal(installTo(full, 3).error, null);
});

test("install project: installing to a small partition, or without Pro, does not complete the tasks", () => {
  const home = installTo4(createBlankPc(), "Windows 11 Home");
  assert.equal(installTasks(home).clean, false);
  assert.match(finishOobe(home.setup!, OOBE).error ?? "", /Microsoft account/);
  const state = installTo4(createBlankPc());
  assert.ok(finishOobe(state.setup!, { ...OOBE, region: "" }).error);
  assert.ok(finishOobe(state.setup!, { ...OOBE, password: "" }).error);
  assert.ok(finishOobe(state.setup!, { ...OOBE, accountName: "" }).error);
  const eastern = finishOobe(state.setup!, { ...OOBE, timeZone: "(UTC-05:00) Eastern Time (US & Canada)" });
  assert.equal(installTasks(step(state, eastern)).oobe, false);
  // The partition layout check fails when the disk was split in two.
  const split = bootFrom(createBlankPc().setup!, "usb-uefi").setup;
  let s = createBlankPc();
  s = step(s, { setup: split, error: null });
  s = step(s, chooseLanguage(s.setup!, "English (United States)", "Windows 11 Pro"));
  s = step(s, chooseInstallType(s.setup!, "custom"));
  s = step(s, newPartition(s.setup!, 100 * 1024));
  s = step(s, newPartition(s.setup!, 100 * 1024));
  s = step(s, installTo(s.setup!, 4));
  assert.equal(installTasks(s).partition, false);
});

// ---------------------------------------------------------------- IIS (module 32)

const IIS_PROJECT = ["windows-administration", "windows-server-infrastructure", "iis-administration", "host-the-company-intranet"] as const;

function iisProject() {
  const project = findSimProject(...IIS_PROJECT)!;
  return { project, state: project.machine.create() };
}

function iisRun(state: MachineState, lines: string[]) {
  let current = state;
  let last = "";
  for (const line of lines) {
    const result = ps(current, "C:\\Users\\Administrator", line);
    current = result.state;
    last = textOf(result.lines);
  }
  return { state: current, text: last };
}

const IIS_INSTALL = ["Install-WindowsFeature Web-Server -IncludeManagementTools", "Install-WindowsFeature Web-Http-Redirect"];
const IIS_SITE = [
  "New-Item -ItemType Directory -Path C:\\inetpub\\intranet -Force",
  'Set-Content -Path C:\\inetpub\\intranet\\index.html -Value "<h1>Harborline Intranet</h1>"',
  'New-Website -Name "Intranet" -PhysicalPath "C:\\inetpub\\intranet" -Port 80 -HostHeader "intranet.harborline.local"',
];
const IIS_POOL = ['New-WebAppPool -Name "IntranetPool"', "Set-ItemProperty -Path IIS:\\AppPools\\IntranetPool -Name managedRuntimeVersion -Value ''", 'Set-ItemProperty -Path IIS:\\Sites\\Intranet -Name applicationPool -Value "IntranetPool"'];
const IIS_HTTPS = [
  '$cert = Get-ChildItem Cert:\\LocalMachine\\My | Where-Object Subject -like "*intranet*" | Sort-Object NotAfter | Select-Object -Last 1',
  'New-WebBinding -Name "Intranet" -Protocol https -Port 443 -HostHeader "intranet.harborline.local" -SslFlags 1',
  '(Get-WebBinding -Name "Intranet" -Protocol https).AddSslCertificate($cert.Thumbprint, "My")',
];
const IIS_REDIRECT = [
  'Remove-WebBinding -Name "Intranet" -Protocol http -Port 80 -HostHeader "intranet.harborline.local"',
  "New-Item -ItemType Directory -Path C:\\inetpub\\redirect -Force",
  'New-Website -Name "Intranet-Redirect" -PhysicalPath "C:\\inetpub\\redirect" -Port 80 -HostHeader "intranet.harborline.local" -ApplicationPool DefaultAppPool',
  'Set-WebConfigurationProperty -Filter system.webServer/httpRedirect -PSPath "IIS:\\Sites\\Intranet-Redirect" -Name enabled -Value $true',
  'Set-WebConfigurationProperty -Filter system.webServer/httpRedirect -PSPath "IIS:\\Sites\\Intranet-Redirect" -Name destination -Value "https://intranet.harborline.local"',
];
const IIS_LOGS = ["New-Item -ItemType Directory -Path D:\\IISLogs -Force", 'Set-ItemProperty -Path IIS:\\Sites\\Intranet -Name logFile.directory -Value "D:\\IISLogs"'];
const IIS_ALL = [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, ...IIS_HTTPS, ...IIS_REDIRECT, ...IIS_LOGS];
const IIS_ATTACH = (thumbprint: string) => `(Get-WebBinding -Name Intranet -Protocol https).AddSslCertificate("${thumbprint}", "My")`;
const IIS_REDIRECT_SELF = [
  'Set-WebConfigurationProperty -Filter system.webServer/httpRedirect -PSPath "IIS:\\Sites\\Intranet" -Name enabled -Value $true',
  'Set-WebConfigurationProperty -Filter system.webServer/httpRedirect -PSPath "IIS:\\Sites\\Intranet" -Name destination -Value "https://intranet.harborline.local"',
];

test("the intranet server starts with IIS not installed and every task open", () => {
  const { project, state } = iisProject();
  assert.equal(state.hostname, "HQ-APP01");
  assert.deepEqual(softwareStates(project, state), { install: false, site: false, pool: false, https: false, redirect: false, logs: false });
  assert.match(psRun(state, "New-Website -Name x -PhysicalPath C:\\x").text, /New-Website : The term 'New-Website' is not recognized/);
  assert.match(psRun(state, "Get-Website").text, /The term 'Get-Website' is not recognized/);
  assert.match(psRun(state, "Import-Module WebAdministration").text, /was not loaded/);
});

test("IIS cmdlets do nothing special on other machines", () => {
  const state = createWindowsServer2025();
  assert.match(psRun(state, "Get-Website").text, /not recognized/);
  assert.match(psRun(state, "New-WebAppPool -Name x").text, /not recognized/);
});

test("after the install, Get-Website lists the Default Web Site", () => {
  const { state } = iisProject();
  const done = iisRun(state, [...IIS_INSTALL, "Import-Module WebAdministration"]);
  assert.equal(done.text, "");
  const listed = iisRun(done.state, ["Get-Website"]).text;
  assert.match(listed, /Default Web Site\s+1\s+Started\s+%SystemDrive%\\inetpub\\wwwroot\s+http \*:80:/);
  assert.match(iisRun(done.state, ["Get-Website | Select-Object Name, State"]).text, /Default Web Site\s+Started/);
});

test("New-Website creates a started site with its binding, and names are case-insensitive", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE]);
  assert.match(made.text, /Intranet\s+2\s+Started\s+C:\\inetpub\\intranet\s+http \*:80:intranet\.harborline\.local/);
  const bindings = iisRun(made.state, ["Get-WebBinding -Name intranet"]).text;
  assert.match(bindings, /http\s+\*:80:intranet\.harborline\.local/);
  const again = iisRun(made.state, ['New-Website -Name "INTRANET" -PhysicalPath C:\\inetpub\\intranet -Port 8080']);
  assert.match(again.text, /Cannot add duplicate collection entry of type 'site'/);
});

test("a second site with the same binding cannot start", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE]);
  const clash = iisRun(made.state, ['New-Website -Name "Clash" -PhysicalPath C:\\inetpub\\intranet -Port 80 -HostHeader "intranet.harborline.local"']);
  assert.match(clash.text, /being used by another process/);
  assert.match(iisRun(clash.state, ["Get-Website -Name Clash"]).text, /Clash\s+3\s+Stopped/);
  assert.match(iisRun(clash.state, ["Start-Website -Name Clash"]).text, /being used by another process/);
  const freed = iisRun(clash.state, ["Stop-Website -Name Intranet", "Start-Website -Name Clash", "Get-Website -Name Clash"]);
  assert.match(freed.text, /Clash\s+3\s+Started/);
  // A site with no host name on port 80 clashes with the Default Web Site's own binding.
  const open = iisRun(made.state, ['New-Website -Name "Open" -PhysicalPath C:\\inetpub\\intranet -Port 80']);
  assert.match(open.text, /being used by another process/);
});

test("New-WebBinding and Remove-WebBinding add and remove bindings, with errors for duplicates and missing ones", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE]);
  const add = 'New-WebBinding -Name Intranet -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"';
  const added = iisRun(made.state, [add, "Get-WebBinding -Name Intranet"]);
  assert.match(added.text, /\*:8080:intranet\.harborline\.local/);
  assert.match(iisRun(added.state, [add]).text, /duplicate collection entry of type 'binding'/);
  const removed = iisRun(added.state, ['Remove-WebBinding -Name Intranet -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"', "Get-WebBinding -Name Intranet"]);
  assert.doesNotMatch(removed.text, /8080/);
  assert.match(iisRun(removed.state, ["Remove-WebBinding -Name Intranet -Protocol http -Port 9999"]).text, /Cannot find the binding/);
  assert.match(iisRun(made.state, ["New-WebBinding -Name Nope -Protocol http -Port 81"]).text, /Cannot find the site 'Nope'/);
});

test("application pools: create, set the runtime, assign, list and control", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL]);
  const iis = made.state.iis!;
  assert.equal(iis.pools.find((pool) => pool.name === "IntranetPool")?.runtime, "");
  assert.equal(iis.sites.find((site) => site.name === "Intranet")?.appPool, "IntranetPool");
  assert.match(iisRun(made.state, ["Get-ChildItem IIS:\\AppPools"]).text, /IntranetPool\s+Started\s+Intranet/);
  assert.match(iisRun(made.state, ["Get-WebAppPoolState -Name IntranetPool"]).text, /Value\s+-----\s+Started/);
  const stopped = iisRun(made.state, ["Stop-WebAppPool -Name IntranetPool", "Get-WebAppPoolState -Name IntranetPool"]);
  assert.match(stopped.text, /Stopped/);
  assert.match(iisRun(stopped.state, ["Start-WebAppPool -Name IntranetPool", "Restart-WebAppPool -Name IntranetPool", "Get-WebAppPoolState -Name IntranetPool"]).text, /Started/);
  assert.match(iisRun(made.state, ["New-WebAppPool -Name intranetpool"]).text, /duplicate collection entry/);
  assert.match(iisRun(made.state, ["Get-WebAppPoolState -Name Nope"]).text, /Cannot find path 'IIS:\\AppPools\\Nope'/);
  assert.match(iisRun(made.state, ["Set-ItemProperty -Path IIS:\\AppPools\\IntranetPool -Name managedRuntimeVersion -Value v9"]).text, /not valid/);
});

test("certificates in the personal store are listed and can be used in a pipeline", () => {
  const { state } = iisProject();
  const listed = iisRun(state, ["Get-ChildItem Cert:\\LocalMachine\\My"]).text;
  assert.match(listed, /Thumbprint\s+Subject/);
  assert.match(listed, /3F9A2C71B84D05E6A1C7D2F4098B3E6A5D1C8F70\s+CN=intranet\.harborline\.local/);
  const newest = iisRun(state, ['Get-ChildItem Cert:\\LocalMachine\\My | Where-Object Subject -like "*intranet*" | Sort-Object NotAfter | Select-Object -Last 1']).text;
  assert.match(newest, /3F9A2C71B84D05E6A1C7D2F4098B3E6A5D1C8F70/);
  assert.doesNotMatch(newest, /7C41E0B5D93A28F6140BC7A9E52D8F3160B4A9C2/);
  // The lesson's script block form, with the certificate's DNS name list.
  const block = iisRun(state, ['$cert = Get-ChildItem Cert:\\LocalMachine\\My | Where-Object { $_.DnsNameList.Unicode -contains "intranet.harborline.local" } | Sort-Object NotAfter | Select-Object -Last 1', "$cert.Thumbprint"]);
  assert.equal(block.text, "3F9A2C71B84D05E6A1C7D2F4098B3E6A5D1C8F70");
});

test("a site's ID is read with (Get-Website).Id", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE]);
  assert.equal(iisRun(made.state, ['(Get-Website -Name "Intranet").Id']).text, "2");
  assert.equal(iisRun(made.state, ['(Get-Website -Name "Intranet").State']).text, "Started");
});

test("AddSslCertificate attaches a certificate by variable or by thumbprint, and rejects an unknown one", () => {
  const { state } = iisProject();
  const base = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, IIS_HTTPS[1]]);
  const attached = iisRun(base.state, [IIS_HTTPS[0], IIS_HTTPS[2]]);
  assert.equal(attached.text, "");
  assert.equal(attached.state.iis!.sites[1].bindings.find((binding) => binding.protocol === "https")?.thumbprint, "3F9A2C71B84D05E6A1C7D2F4098B3E6A5D1C8F70");
  const literal = iisRun(base.state, [IIS_ATTACH("b20d6f8a41c97e35d0a8b6c1f47293e5a80d1b64")]);
  assert.equal(literal.state.iis!.sites[1].bindings.find((binding) => binding.protocol === "https")?.thumbprint, "B20D6F8A41C97E35D0A8B6C1F47293E5A80D1B64");
  assert.match(iisRun(base.state, [IIS_ATTACH("00FF")]).text, /was not found in the computer's Personal store/);
});

test("Invoke-WebRequest reaches a site by name, and reports the failures a browser would see", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL]);
  const ok = iisRun(made.state, ["Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode"]);
  assert.match(ok.text, /200/);
  assert.match(iisRun(made.state, ["Invoke-WebRequest -Uri http://nowhere.harborline.local -UseBasicParsing"]).text, /remote name could not be resolved/);
  assert.match(iisRun(made.state, ["Invoke-WebRequest -Uri https://intranet.harborline.local -UseBasicParsing"]).text, /Unable to connect to the remote server/);
  const stopped = iisRun(made.state, ["Stop-WebAppPool -Name IntranetPool", "Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing"]);
  assert.match(stopped.text, /\(503\) Server Unavailable/);
  const empty = iisRun(made.state, ["Remove-Item C:\\inetpub\\intranet\\index.html", "Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing"]);
  assert.match(empty.text, /\(403\) Forbidden/);
  const header = iisRun(made.state, ['Invoke-WebRequest -Uri http://10.20.30.50 -Headers @{ Host = "intranet.harborline.local" } -UseBasicParsing | Select-Object StatusCode']);
  assert.match(header.text, /200/);
});

test("HTTPS only works with a certificate that names the host and has not expired", () => {
  const { state } = iisProject();
  const base = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, IIS_HTTPS[1]]);
  const request = "Invoke-WebRequest -Uri https://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode";
  assert.match(iisRun(base.state, [request]).text, /Could not establish trust relationship/);
  assert.match(iisRun(base.state, [IIS_HTTPS[0], IIS_HTTPS[2], request]).text, /200/);
  assert.match(iisRun(base.state, [IIS_ATTACH("B20D6F8A41C97E35D0A8B6C1F47293E5A80D1B64"), request]).text, /Could not establish trust relationship/);
  assert.match(iisRun(base.state, [IIS_ATTACH("7C41E0B5D93A28F6140BC7A9E52D8F3160B4A9C2"), request]).text, /Could not establish trust relationship/);
});

test("the HTTP redirect needs its role service, applies to a whole site, and loops on a site that has both bindings", () => {
  const { state } = iisProject();
  const noRedirect = iisRun(state, ["Install-WindowsFeature Web-Server", ...IIS_SITE, IIS_REDIRECT_SELF[0]]);
  assert.match(noRedirect.text, /missing a section declaration/);
  const withBoth = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, ...IIS_HTTPS, ...IIS_REDIRECT_SELF]);
  assert.match(iisRun(withBoth.state, ["Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing"]).text, /maximum redirection count has been exceeded/);
  const read = iisRun(withBoth.state, ['Get-WebConfigurationProperty -Filter system.webServer/httpRedirect -PSPath "IIS:\\Sites\\Intranet" -Name destination']);
  assert.equal(read.text, "https://intranet.harborline.local");
});

test("log settings are read and written on the site, and a bad period is refused", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE, ...IIS_LOGS, 'Set-ItemProperty -Path IIS:\\Sites\\Intranet -Name logFile.period -Value "hourly"']);
  assert.equal(made.state.iis!.sites[1].logDirectory, "D:\\IISLogs");
  assert.equal(made.state.iis!.sites[1].logPeriod, "Hourly");
  assert.equal(iisRun(made.state, ["Get-ItemProperty IIS:\\Sites\\Intranet -Name logFile.directory"]).text, "D:\\IISLogs");
  assert.match(iisRun(made.state, ['Set-ItemProperty -Path IIS:\\Sites\\Intranet -Name logFile.period -Value "Yearly"']).text, /does not fall within the expected range/);
  assert.match(iisRun(made.state, ["Set-ItemProperty -Path IIS:\\Sites\\Nope -Name logFile.period -Value Daily"]).text, /Cannot find path/);
});

test("Remove-Website and iisreset", () => {
  const { state } = iisProject();
  const made = iisRun(state, [...IIS_INSTALL, ...IIS_SITE]);
  assert.doesNotMatch(iisRun(made.state, ["Remove-Website -Name Intranet", "Get-Website"]).text, /Intranet/);
  assert.match(iisRun(made.state, ["iisreset"]).text, /Internet services successfully restarted/);
  assert.match(iisRun(state, ["iisreset"]).text, /not recognized/);
});

test("a learner completes the intranet project", () => {
  const { project, state } = iisProject();
  const done = iisRun(state, IIS_ALL);
  assert.deepEqual(softwareStates(project, done.state), { install: true, site: true, pool: true, https: true, redirect: true, logs: true });
  assert.match(iisRun(done.state, ["Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode"]).text, /200/);
  assert.match(iisRun(done.state, ["Invoke-WebRequest -Uri https://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode"]).text, /200/);
});

test("intranet project common mistakes do not pass", () => {
  const { project, state } = iisProject();
  const checks = (lines: string[]) => softwareStates(project, iisRun(state, lines).state);
  const upToHttps = [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, ...IIS_HTTPS];
  // A redirect turned on for the Intranet site itself loops, so the redirect and HTTPS tasks fail.
  const loop = checks([...upToHttps, ...IIS_REDIRECT_SELF]);
  assert.equal(loop.redirect, false);
  assert.equal(loop.https, false);
  // Leaving the HTTP binding on Intranet and creating the redirect site gives a binding conflict: the redirect site never starts.
  assert.equal(checks([...upToHttps, ...IIS_REDIRECT.slice(1)]).redirect, false);
  // HTTPS with the expired certificate, the computer's own certificate, or no certificate does not pass.
  const bare = [...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, IIS_HTTPS[1]];
  assert.equal(checks([...bare, IIS_ATTACH("7C41E0B5D93A28F6140BC7A9E52D8F3160B4A9C2")]).https, false);
  assert.equal(checks([...bare, IIS_ATTACH("B20D6F8A41C97E35D0A8B6C1F47293E5A80D1B64")]).https, false);
  assert.equal(checks(bare).https, false);
  // Reusing the default pool, sharing IntranetPool, or leaving the pool stopped fails the pool task.
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE]).pool, false);
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, "New-Website -Name Other -PhysicalPath C:\\inetpub\\intranet -Port 8081 -ApplicationPool IntranetPool"]).pool, false);
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE, ...IIS_POOL, "Stop-WebAppPool -Name IntranetPool"]).pool, false);
  // Logs: the setting without the folder, or the folder without the setting.
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE, IIS_LOGS[1]]).logs, false);
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE, IIS_LOGS[0]]).logs, false);
  // A stopped site, or a site at the wrong folder, fails the site task.
  assert.equal(checks([...IIS_INSTALL, ...IIS_SITE, "Stop-Website -Name Intranet"]).site, false);
  const wrong = checks([...IIS_INSTALL, "New-Item -ItemType Directory -Path C:\\inetpub\\wrong -Force", "New-Website -Name Intranet -PhysicalPath C:\\inetpub\\wrong -Port 80 -HostHeader intranet.harborline.local"]);
  assert.equal(wrong.site, false);
  // Installing IIS alone finishes only the install task.
  assert.deepEqual(checks(IIS_INSTALL), { install: true, site: false, pool: false, https: false, redirect: false, logs: false });
});

test("the IIS state survives a save and load", () => {
  const { project, state } = iisProject();
  const done = iisRun(state, IIS_ALL);
  const reloaded = JSON.parse(JSON.stringify(done.state)) as MachineState;
  assert.deepEqual(softwareStates(project, reloaded), { install: true, site: true, pool: true, https: true, redirect: true, logs: true });
});

// ---- module 34: Windows deployment ----------------------------------------------------------------------

function deployTasks(state: MachineState) {
  const project = findSimProject("windows-administration", "windows-server-infrastructure", "windows-deployment", "image-twenty-new-laptops");
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

function steps(state: MachineState, lines: Array<["ps" | "cmd", string]>) {
  let current = state;
  for (const [shell, line] of lines) current = run(current, shell, line).state;
  return current;
}

const WDS_SETUP: Array<["ps" | "cmd", string]> = [
  ["ps", "Install-WindowsFeature WDS -IncludeManagementTools"],
  ["cmd", 'wdsutil /Initialize-Server /RemInst:"D:\\RemoteInstall"'],
  ["ps", "Start-Service WDSServer"],
  ["cmd", "wdsutil /Set-Server /AnswerClients:All"],
  ["ps", 'Import-WdsBootImage -Path "E:\\sources\\boot.wim"'],
];
const SYSPREP: Array<["ps" | "cmd", string]> = [["cmd", "R:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize /oobe /shutdown"]];
const CAPTURE: Array<["ps" | "cmd", string]> = [["cmd", 'dism /Capture-Image /ImageFile:D:\\Images\\standard.wim /CaptureDir:R:\\ /Name:"HQ Standard" /Compress:max']];
const SERVICE: Array<["ps" | "cmd", string]> = [
  ["cmd", "mkdir C:\\Mount"],
  ["cmd", "dism /Mount-Image /ImageFile:D:\\Images\\standard.wim /Index:1 /MountDir:C:\\Mount"],
  ["cmd", "dism /Image:C:\\Mount /Add-Package /PackagePath:D:\\Updates\\windows11-kb5050009-x64.msu"],
  ["cmd", "dism /Unmount-Image /MountDir:C:\\Mount /Commit"],
];
const IMPORT: Array<["ps" | "cmd", string]> = [["ps", 'Import-WdsInstallImage -Path "D:\\Images\\standard.wim" -ImageGroup "HQ Laptops"']];
const BOOT_LAPTOP: Array<["ps" | "cmd", string]> = [["ps", "Start-VM -Name TEST-LT01"]];

test("deployment project starts with nothing done", () => {
  const state = createDeploymentServer();
  assert.equal(state.hostname, "HQ-DEP01");
  assert.deepEqual(deployTasks(state), { wds: false, boot: false, sysprep: false, capture: false, updates: false, deploy: false });
});

test("wdsutil needs the WDS role, an image store off C: and a running service", () => {
  const bare = createDeploymentServer();
  assert.match(run(bare, "cmd", 'wdsutil /Initialize-Server /RemInst:"D:\\RemoteInstall"').text, /not recognized/);
  assert.match(run(bare, "ps", 'Import-WdsBootImage -Path "E:\\sources\\boot.wim"').text, /role is not installed/);
  const installed = run(bare, "ps", "Install-WindowsFeature WDS -IncludeManagementTools").state;
  assert.match(run(installed, "cmd", 'wdsutil /Initialize-Server /RemInst:"C:\\RemoteInstall"').text, /system volume/);
  const initialized = run(installed, "cmd", 'wdsutil /Initialize-Server /RemInst:"D:\\RemoteInstall"');
  assert.match(initialized.text, /Command completed successfully/);
  assert.ok(lookup(initialized.state.fs, "D:\\RemoteInstall").node);
  assert.match(run(initialized.state, "ps", 'Import-WdsBootImage -Path "E:\\sources\\boot.wim"').text, /not running/);
  assert.match(run(initialized.state, "cmd", "wdsutil /Get-Server /Show:Config").text, /Do not respond to any client computers/);
});

test("WDS images: boot and install images go to the right cmdlet", () => {
  let state = steps(createDeploymentServer(), WDS_SETUP);
  assert.match(run(state, "ps", "Get-WdsBootImage").text, /Microsoft Windows PE \(x64\)/);
  assert.match(run(state, "ps", 'Import-WdsInstallImage -Path "E:\\sources\\boot.wim"').text, /boot image/);
  assert.match(run(state, "ps", 'Import-WdsBootImage -Path "E:\\sources\\install.wim"').text, /install image/);
  assert.match(run(state, "ps", 'Import-WdsBootImage -Path "E:\\sources\\missing.wim"').text, /could not be found/);
  state = run(state, "ps", 'Import-WdsInstallImage -Path "E:\\sources\\install.wim" -ImageGroup "Windows 11"').state;
  assert.match(run(state, "ps", "Get-WdsInstallImage").text, /Windows 11 Pro[\s\S]*Windows 11 Enterprise/);
  assert.equal(deployTasks(state).wds, true);
  assert.equal(deployTasks(state).boot, true);
});

test("WDS task needs PXE answering and a running service", () => {
  const noAnswer = steps(createDeploymentServer(), WDS_SETUP.filter((step) => !/AnswerClients/.test(step[1])));
  assert.equal(deployTasks(noAnswer).wds, false);
  const stopped = steps(createDeploymentServer(), WDS_SETUP.filter((step) => !/Start-Service/.test(step[1]) && !/Import/.test(step[1])));
  assert.equal(deployTasks(stopped).wds, false);
  assert.match(run(stopped, "cmd", "wdsutil /Set-Server /AnswerClients:Sometimes").text, /not a valid value/);
});

test("Sysprep runs on the reference disk only and needs its options", () => {
  const state = createDeploymentServer();
  assert.match(run(state, "cmd", "C:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize /oobe /shutdown").text, /production server/);
  assert.equal(deployTasks(state).sysprep, false);
  assert.match(run(state, "cmd", "R:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize").text, /mode and an exit action/);
  const done = run(state, "cmd", SYSPREP[0][1]);
  assert.match(done.text, /HQ-REF01 was generalized and shut down/);
  assert.equal(deployTasks(done.state).sysprep, true);
  const noGeneralize = steps(state, [["cmd", "R:\\Windows\\System32\\Sysprep\\sysprep.exe /oobe /shutdown"]]);
  assert.equal(deployTasks(noGeneralize).sysprep, false);
  const rebooted = steps(state, [["cmd", "R:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize /oobe /reboot"]]);
  assert.equal(deployTasks(rebooted).sysprep, false);
});

test("DISM captures an image and reads it back", () => {
  const state = steps(createDeploymentServer(), SYSPREP);
  const captured = run(state, "cmd", CAPTURE[0][1]);
  assert.match(captured.text, /The operation completed successfully/);
  assert.ok(lookup(captured.state.fs, "D:\\Images\\standard.wim").node);
  assert.match(run(captured.state, "cmd", "dism /Get-ImageInfo /ImageFile:D:\\Images\\standard.wim").text, /Name : HQ Standard/);
  assert.match(run(captured.state, "cmd", CAPTURE[0][1]).text, /The file exists/);
  assert.match(run(state, "cmd", "dism /Capture-Image /ImageFile:D:\\Images\\x.wim /CaptureDir:R:\\").text, /\/Name option is required/);
  assert.match(run(state, "cmd", "dism /Capture-Image /ImageFile:D:\\Nope\\x.wim /CaptureDir:R:\\ /Name:x").text, /cannot find the path/);
  assert.match(run(state, "cmd", "dism /Get-ImageInfo /ImageFile:D:\\Images\\none.wim").text, /cannot find the file/);
});

test("DISM servicing: changes survive only with a commit", () => {
  const base = steps(createDeploymentServer(), [...SYSPREP, ...CAPTURE]);
  const index = (state: MachineState) => state.deploy!.wims["d:\\images\\standard.wim"].images[0];
  const committed = steps(base, SERVICE);
  assert.equal(index(committed).updates.length, 1);
  const discarded = steps(base, [...SERVICE.slice(0, 3), ["cmd", "dism /Unmount-Image /MountDir:C:\\Mount /Discard"]]);
  assert.equal(index(discarded).updates.length, 0);
  assert.match(run(steps(base, SERVICE.slice(0, 3)), "cmd", "dism /Unmount-Image /MountDir:C:\\Mount").text, /\/Commit or \/Discard/);
  assert.match(run(base, "cmd", "dism /Image:C:\\Mount /Add-Package /PackagePath:D:\\Updates\\windows11-kb5050009-x64.msu").text, /not mounted/);
  const mounted = steps(base, SERVICE.slice(0, 2));
  assert.match(run(mounted, "cmd", "dism /Image:C:\\Mount /Add-Package /PackagePath:D:\\Updates\\missing.msu").text, /cannot find the path/);
  assert.match(run(mounted, "cmd", "dism /Mount-Image /ImageFile:D:\\Images\\standard.wim /Index:1 /MountDir:C:\\Mount").text, /already mounted/);
  assert.match(run(base, "cmd", "dism /Mount-Image /ImageFile:D:\\Images\\standard.wim /Index:1 /MountDir:C:\\NoSuchFolder").text, /must exist/);
  const driver = run(mounted, "cmd", "dism /Image:C:\\Mount /Add-Driver /Driver:D:\\Drivers /Recurse");
  assert.match(driver.text, /successfully installed/);
});

test("PowerShell servicing cmdlets do the same work", () => {
  const base = steps(createDeploymentServer(), [...SYSPREP, ...CAPTURE, ["cmd", "mkdir C:\\Mount"]]);
  let state = run(base, "ps", "Mount-WindowsImage -ImagePath D:\\Images\\standard.wim -Index 1 -Path C:\\Mount").state;
  state = run(state, "ps", "Add-WindowsPackage -Path C:\\Mount -PackagePath D:\\Updates\\windows11-kb5050009-x64.msu").state;
  assert.match(run(state, "ps", "Dismount-WindowsImage -Path C:\\Mount").text, /-Save/);
  state = run(state, "ps", "Dismount-WindowsImage -Path C:\\Mount -Save").state;
  assert.equal(state.deploy!.wims["d:\\images\\standard.wim"].images[0].updates.length, 1);
  assert.match(run(state, "ps", "Get-WindowsImage -ImagePath D:\\Images\\standard.wim").text, /HQ Standard/);
});

test("test laptop: PXE fails until WDS answers and has images", () => {
  const none = run(createDeploymentServer(), "ps", BOOT_LAPTOP[0][1]);
  assert.match(none.text, /PXE-E53/);
  const noAnswer = steps(createDeploymentServer(), WDS_SETUP.slice(0, 3));
  assert.match(run(noAnswer, "ps", BOOT_LAPTOP[0][1]).text, /not respond to any client/);
  const noBoot = steps(createDeploymentServer(), WDS_SETUP.slice(0, 4));
  assert.match(run(noBoot, "ps", BOOT_LAPTOP[0][1]).text, /no boot image/);
  const noInstall = steps(createDeploymentServer(), WDS_SETUP);
  assert.match(run(noInstall, "ps", BOOT_LAPTOP[0][1]).text, /no install images/);
  assert.match(run(noInstall, "ps", "Start-VM -Name OTHER-VM").text, /unable to find/);
});

test("learner completes the deployment project", () => {
  const state = steps(createDeploymentServer(), [...WDS_SETUP, ...SYSPREP, ...CAPTURE, ...SERVICE, ...IMPORT, ...BOOT_LAPTOP]);
  assert.deepEqual(deployTasks(state), { wds: true, boot: true, sysprep: true, capture: true, updates: true, deploy: true });
  const laptop = run(steps(createDeploymentServer(), [...WDS_SETUP, ...SYSPREP, ...CAPTURE, ...SERVICE, ...IMPORT]), "ps", BOOT_LAPTOP[0][1]);
  assert.match(laptop.text, /Windows installed/);
  assert.match(run(laptop.state, "ps", "Get-VM").text, /TEST-LT01\s+Running/);
});

test("deployment project: common mistakes are not accepted", () => {
  // Captured without Sysprep: the image is not generalized and the laptop is warned.
  const unsealed = steps(createDeploymentServer(), [...WDS_SETUP, ...CAPTURE, ...SERVICE, ...IMPORT]);
  assert.equal(deployTasks(unsealed).capture, false);
  const warned = run(unsealed, "ps", BOOT_LAPTOP[0][1]);
  assert.match(warned.text, /not generalized/);
  assert.equal(deployTasks(warned.state).deploy, false);
  // Sysprep, then a restart boots Windows again before capture.
  const rebooted = steps(createDeploymentServer(), [["cmd", "R:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize /oobe /reboot"], ...WDS_SETUP, ...CAPTURE, ...IMPORT]);
  assert.equal(deployTasks(rebooted).capture, false);
  // Captured the server's own disk instead of the reference computer.
  const wrongDisk = steps(createDeploymentServer(), [...WDS_SETUP, ["cmd", 'dism /Capture-Image /ImageFile:D:\\Images\\server.wim /CaptureDir:C:\\ /Name:"Server"'], ["ps", 'Import-WdsInstallImage -Path "D:\\Images\\server.wim"']]);
  assert.equal(deployTasks(wrongDisk).capture, false);
  // Unmounted with /Discard, so the update never reached the image.
  const lost = steps(createDeploymentServer(), [...WDS_SETUP, ...SYSPREP, ...CAPTURE, ...SERVICE.slice(0, 3), ["cmd", "dism /Unmount-Image /MountDir:C:\\Mount /Discard"], ...IMPORT, ...BOOT_LAPTOP]);
  assert.equal(deployTasks(lost).capture, true);
  assert.equal(deployTasks(lost).updates, false);
  assert.equal(deployTasks(lost).deploy, false);
  // Imported the image before servicing it: WDS holds the old copy.
  const stale = steps(createDeploymentServer(), [...WDS_SETUP, ...SYSPREP, ...CAPTURE, ...IMPORT, ...SERVICE, ...BOOT_LAPTOP]);
  assert.equal(deployTasks(stale).updates, false);
  // The stock install.wim alone installs, but without the standard apps and updates.
  const stock = steps(createDeploymentServer(), [...WDS_SETUP, ["ps", 'Import-WdsInstallImage -Path "E:\\sources\\install.wim"'], ...BOOT_LAPTOP]);
  assert.equal(deployTasks(stock).capture, false);
  assert.equal(deployTasks(stock).deploy, false);
});

void Promise.all(pending).then(() => {
  if (process.exitCode) process.exit(process.exitCode);
  console.log(`${passed} tests passed`);
});

const RD_PROJECT = ["windows-administration", "windows-server-infrastructure", "remote-desktop-services", "give-remote-staff-a-desktop"] as const;

function rdTasks(state: MachineState) {
  return taskStates(findSimProject(...RD_PROJECT)!, state);
}

const RD_DEPLOY = "New-RDSessionDeployment -ConnectionBroker HQ-RDS01.harborline.local -WebAccessServer HQ-RDS01.harborline.local -SessionHost HQ-RDS01.harborline.local";
const RD_COLLECTION = "New-RDSessionCollection -CollectionName RemoteDesktops -SessionHost HQ-RDS01.harborline.local -ConnectionBroker HQ-RDS01.harborline.local";
const RD_GROUP = "Set-RDSessionCollectionConfiguration -CollectionName RemoteDesktops -UserGroup HARBORLINE\\RemoteStaff";
const RD_GATEWAY = "Add-RDServer -Server HQ-GW01.harborline.local -Role RDS-GATEWAY -ConnectionBroker HQ-RDS01.harborline.local -GatewayExternalFqdn rds.harborline.com";
const RD_GWCONFIG = "Set-RDDeploymentGatewayConfiguration -GatewayMode Custom -GatewayExternalFqdn rds.harborline.com -LogonMethod Password -UseCachedCredentials $true -BypassLocal $false -Force";
const RD_CERT = "Set-RDCertificate -Role RDGateway -ImportPath C:\\Certs\\rds.harborline.com.pfx -Password (ConvertTo-SecureString 'x' -AsPlainText -Force) -ConnectionBroker HQ-RDS01.harborline.local -Force";
const RD_LICROLE = "Add-RDServer -Server HQ-RDS01.harborline.local -Role RDS-LICENSING -ConnectionBroker HQ-RDS01.harborline.local";
const RD_LICENSE = "Set-RDLicenseConfiguration -LicenseServer HQ-RDS01.harborline.local -Mode PerUser -ConnectionBroker HQ-RDS01.harborline.local -Force";
const RD_TEST = "Test-NetConnection rds.harborline.com -Port 443";
const RD_ALL = [RD_DEPLOY, RD_COLLECTION, RD_GROUP, RD_GATEWAY, RD_GWCONFIG, RD_CERT, RD_LICROLE, RD_LICENSE];

test("the RDS project starts with nothing done on HQ-RDS01", () => {
  const state = createRdsServer();
  assert.equal(state.hostname, "HQ-RDS01");
  assert.deepEqual(rdTasks(state), { deploy: false, collection: false, gateway: false, licensing: false, test: false });
  assert.equal(findSimProject(...RD_PROJECT)?.machine.id, "rds-server");
  assert.match(run(state, "ps", "Get-RDServer").text, /no Remote Desktop deployment/);
});

test("a learner who finishes the RDS project passes every task", () => {
  const done = runLines(createRdsServer(), [...RD_ALL, RD_TEST]);
  assert.deepEqual(rdTasks(done), { deploy: true, collection: true, gateway: true, licensing: true, test: true });
  assert.match(run(done, "ps", "Get-RDServer").text, /Roles\s+: \{RDS-GATEWAY\}/);
  assert.match(run(done, "ps", "Get-RDLicenseConfiguration").text, /Mode\s+: PerUser/);
  assert.match(run(done, "ps", "Get-RDDeploymentGatewayConfiguration").text, /GatewayExternalFqdn\s+: rds\.harborline\.com/);
  assert.match(run(done, "ps", "Get-RDSessionCollectionConfiguration -CollectionName RemoteDesktops -UserGroup").text, /\{HARBORLINE\\RemoteStaff\}/);
});

test("New-RDSessionDeployment needs every parameter, full names and known servers, and runs once", () => {
  const state = createRdsServer();
  assert.match(run(state, "ps", "New-RDSessionDeployment -WebAccessServer HQ-RDS01.harborline.local -SessionHost HQ-RDS01.harborline.local").text, /Missing an argument for parameter 'ConnectionBroker'/);
  assert.match(run(state, "ps", RD_DEPLOY.replace(/HQ-RDS01\.harborline\.local/g, "HQ-RDS01")).text, /fully qualified/);
  assert.match(run(state, "ps", RD_DEPLOY.replace("-SessionHost HQ-RDS01.harborline.local", "-SessionHost HQ-NOPE.harborline.local")).text, /could not be reached/);
  const deployed = run(state, "ps", RD_DEPLOY);
  assert.equal(deployed.text.trim(), "");
  assert.match(run(deployed.state, "ps", RD_DEPLOY).text, /already exists/);
  assert.match(run(deployed.state, "ps", "Get-RDServer").text, /Roles\s+: \{RDS-CONNECTION-BROKER, RDS-WEB-ACCESS, RDS-RD-SERVER\}/);
  assert.equal(rdTasks(deployed.state).deploy, true);
});

test("putting the broker or session host on the wrong server does not finish the deploy task", () => {
  const gw = runLines(createRdsServer(), [RD_DEPLOY.replace(/-SessionHost HQ-RDS01/, "-SessionHost HQ-GW01")]);
  assert.equal(rdTasks(gw).deploy, false);
  const wrongBroker = runLines(createRdsServer(), [RD_DEPLOY.replace("-ConnectionBroker HQ-RDS01", "-ConnectionBroker HQ-GW01")]);
  assert.equal(rdTasks(wrongBroker).deploy, false);
});

test("RDS cmdlets other than New-RDSessionDeployment refuse to run without a deployment", () => {
  const state = createRdsServer();
  for (const line of [RD_COLLECTION, RD_GATEWAY, RD_LICENSE, RD_CERT]) assert.match(run(state, "ps", line).text, /no Remote Desktop deployment/);
});

test("a session collection needs a session host in the deployment and starts open to Domain Users", () => {
  const deployed = runLines(createRdsServer(), [RD_DEPLOY]);
  assert.match(run(deployed, "ps", RD_COLLECTION.replace("HQ-RDS01.harborline.local -Conn", "HQ-GW01.harborline.local -Conn")).text, /not a Remote Desktop Session Host/);
  assert.match(run(deployed, "ps", "New-RDSessionCollection -CollectionName X -SessionHost HQ-RDS01.harborline.local").text, /ConnectionBroker/);
  const made = runLines(deployed, [RD_COLLECTION]);
  assert.match(run(made, "ps", RD_COLLECTION).text, /already exists/);
  assert.match(run(made, "ps", "Get-RDSessionCollection").text, /CollectionName\s+: RemoteDesktops/);
  assert.match(run(made, "ps", "Get-RDSessionCollectionConfiguration -CollectionName RemoteDesktops").text, /HARBORLINE\\Domain Users/);
  assert.equal(rdTasks(made).collection, false);
});

test("only the RemoteStaff group finishes the collection task, and the group name must be DOMAIN\\Group and exist", () => {
  const made = runLines(createRdsServer(), [RD_DEPLOY, RD_COLLECTION]);
  assert.match(run(made, "ps", RD_GROUP.replace("HARBORLINE\\RemoteStaff", "RemoteStaff")).text, /DOMAIN\\GroupName/);
  assert.match(run(made, "ps", RD_GROUP.replace("RemoteStaff", "Nobody")).text, /was not found in Active Directory/);
  assert.match(run(made, "ps", RD_GROUP.replace("RemoteDesktops", "Nope")).text, /does not exist/);
  assert.equal(rdTasks(runLines(made, [RD_GROUP.replace("RemoteStaff", "Finance")])).collection, false);
  assert.equal(rdTasks(runLines(made, [RD_GROUP.replace("RemoteStaff", "'Domain Users'")])).collection, false);
  assert.equal(rdTasks(runLines(made, [RD_GROUP])).collection, true);
  const both = runLines(made, [RD_GROUP.replace("HARBORLINE\\RemoteStaff", "HARBORLINE\\RemoteStaff,HARBORLINE\\Finance")]);
  assert.equal(rdTasks(both).collection, false);
});

test("Add-RDServer needs the external name for a gateway, a valid role and refuses duplicates", () => {
  const deployed = runLines(createRdsServer(), [RD_DEPLOY]);
  assert.match(run(deployed, "ps", RD_GATEWAY.replace(" -GatewayExternalFqdn rds.harborline.com", "")).text, /GatewayExternalFqdn parameter is required/);
  assert.match(run(deployed, "ps", "Add-RDServer -Server HQ-GW01.harborline.local -Role Bogus").text, /does not belong to the set/);
  assert.match(run(deployed, "ps", "Add-RDServer -Server HQ-GW01.harborline.local -Role RDS-RD-SERVER -GatewayExternalFqdn x.example.com").text, /RDS-GATEWAY role only/);
  assert.match(run(deployed, "ps", "Add-RDServer -Server HQ-RDS01.harborline.local -Role RDS-WEB-ACCESS").text, /already has the role/);
  const added = runLines(deployed, [RD_GATEWAY]);
  assert.match(run(added, "ps", RD_GATEWAY).text, /already has the role RDS-GATEWAY/);
  assert.match(run(added, "ps", "Get-RDServer").text, /HQ-GW01\.harborline\.local\s*\r?\n?Roles\s+: \{RDS-GATEWAY\}/);
});

test("the gateway task needs Custom mode, the public name and the external certificate", () => {
  const added = runLines(createRdsServer(), [RD_DEPLOY, RD_GATEWAY]);
  assert.equal(rdTasks(added).gateway, false);
  const configured = runLines(added, [RD_GWCONFIG]);
  assert.equal(rdTasks(configured).gateway, false);
  const internal = runLines(configured, ["Set-RDCertificate -Role RDGateway -Thumbprint A83E55D1074B9C62F0E1D7A4B35C8E9926D01F7B -Force"]);
  assert.equal(rdTasks(internal).gateway, false);
  const external = runLines(configured, ["Set-RDCertificate -Role RDGateway -Thumbprint 6b1f0c2a9d44e8a7c3150f9b72d86e4a1c0f5d33 -Force"]);
  assert.equal(rdTasks(external).gateway, true);
  assert.match(run(external, "ps", "Get-RDCertificate").text, /Role\s+: RDGateway\s*\r?\n?Level\s+: Trusted\s*\r?\n?Subject\s+: rds\.harborline\.com/);
  const wrongName = runLines(external, ["Set-RDDeploymentGatewayConfiguration -GatewayMode Custom -GatewayExternalFqdn gw.harborline.com -Force"]);
  assert.equal(rdTasks(wrongName).gateway, false);
  assert.equal(rdTasks(runLines(external, ["Set-RDDeploymentGatewayConfiguration -GatewayMode DoNotUse"])).gateway, false);
});

test("Set-RDCertificate and Set-RDDeploymentGatewayConfiguration validate their input", () => {
  const added = runLines(createRdsServer(), [RD_DEPLOY]);
  assert.match(run(added, "ps", "Set-RDCertificate -Role RDGateway -Thumbprint 6B1F0C2A9D44E8A7C3150F9B72D86E4A1C0F5D33").text, /no RD Gateway server/);
  const gateway = runLines(added, [RD_GATEWAY]);
  assert.match(run(gateway, "ps", "Set-RDCertificate -Role Bogus -Thumbprint 1").text, /does not belong to the set/);
  assert.match(run(gateway, "ps", "Set-RDCertificate -Role RDGateway -Thumbprint 0000").text, /No certificate with the thumbprint/);
  assert.match(run(gateway, "ps", "Set-RDCertificate -Role RDGateway -ImportPath C:\\Certs\\rds.harborline.com.pfx").text, /Missing an argument for parameter 'Password'/);
  assert.match(run(gateway, "ps", "Set-RDCertificate -Role RDGateway -ImportPath C:\\Certs\\other.pfx -Password x").text, /Cannot find the certificate file/);
  assert.match(run(gateway, "ps", "Set-RDCertificate -Role RDGateway").text, /Specify the certificate/);
  assert.match(run(gateway, "ps", "Set-RDDeploymentGatewayConfiguration -GatewayMode Custom").text, /GatewayExternalFqdn is required/);
  assert.match(run(gateway, "ps", "Set-RDDeploymentGatewayConfiguration -GatewayMode Bogus").text, /does not belong to the set/);
  assert.match(run(added, "ps", "Set-RDDeploymentGatewayConfiguration -GatewayMode Custom -GatewayExternalFqdn rds.harborline.com").text, /no RD Gateway server/);
});

test("licensing needs the license role first, and per-device mode does not finish the task", () => {
  const deployed = runLines(createRdsServer(), [RD_DEPLOY]);
  assert.match(run(deployed, "ps", RD_LICENSE).text, /not a Remote Desktop license server/);
  const role = runLines(deployed, [RD_LICROLE]);
  assert.match(run(role, "ps", RD_LICENSE.replace("PerUser", "Bogus")).text, /does not belong to the set/);
  assert.equal(rdTasks(runLines(role, [RD_LICENSE.replace("PerUser", "PerDevice")])).licensing, false);
  assert.equal(rdTasks(role).licensing, false);
  assert.equal(rdTasks(runLines(role, [RD_LICENSE])).licensing, true);
  assert.match(run(createRdsServer(), "ps", "Get-RDLicenseConfiguration").text, /no Remote Desktop deployment/);
});

test("Test-NetConnection to the gateway fails until the certificate and Custom mode are set, then finishes the test task", () => {
  const added = runLines(createRdsServer(), [RD_DEPLOY, RD_GATEWAY]);
  const early = run(added, "ps", RD_TEST);
  assert.match(early.text, /TcpTestSucceeded : False/);
  assert.match(early.text, /WARNING: TCP connect/);
  assert.equal(rdTasks(early.state).test, false);
  const wrongCert = run(runLines(added, [RD_GWCONFIG, "Set-RDCertificate -Role RDGateway -Thumbprint A83E55D1074B9C62F0E1D7A4B35C8E9926D01F7B"]), "ps", RD_TEST);
  assert.match(wrongCert.text, /not from a public certificate authority/);
  assert.equal(rdTasks(wrongCert.state).test, false);
  const ready = run(runLines(added, [RD_GWCONFIG, RD_CERT]), "ps", RD_TEST);
  assert.match(ready.text, /TcpTestSucceeded : True/);
  assert.equal(rdTasks(ready.state).test, true);
});

test("Test-NetConnection to other targets is left to the rest of the shell", () => {
  const state = runLines(createRdsServer(), [RD_DEPLOY, RD_GATEWAY]);
  assert.doesNotMatch(run(state, "ps", "Test-NetConnection rds.harborline.com -Port 80").text, /TcpTestSucceeded/);
  assert.equal(rdTasks(run(state, "ps", "Test-NetConnection somewhere.example.com -Port 443").state).test, false);
});

function runLinesPs(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

const UPGRADE_PROJECT = ["windows-administration", "windows-server-infrastructure", "windows-server-2025-and-modern-features", "upgrade-the-domain-to-windows-server-2025"] as const;
const UPGRADE_PROMOTE = 'Install-ADDSDomainController -DomainName harborline.local -InstallDns -SafeModeAdministratorPassword (ConvertTo-SecureString "Dsrm#2026Pass" -AsPlainText -Force) -Force';
const UPGRADE_ROLE = "Install-WindowsFeature AD-Domain-Services -IncludeManagementTools";
const UPGRADE_MOVE = "Move-ADDirectoryServerOperationMasterRole -Identity DC03 -OperationMasterRole SchemaMaster,DomainNamingMaster,PDCEmulator,RIDMaster,InfrastructureMaster -Force";
const demoteCommand = (name: string) => `Invoke-Command -ComputerName ${name} -ScriptBlock { Uninstall-ADDSDomainController -LocalAdministratorPassword (ConvertTo-SecureString "Local#2026Pass" -AsPlainText -Force) -Force }`;

function upgradeTasks(state: MachineState) {
  const project = findSimProject(...UPGRADE_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("domain upgrade project starts with two 2016 domain controllers and 2016 functional levels", () => {
  const state = createDomainUpgradeServer();
  assert.equal(findSimProject(...UPGRADE_PROJECT)?.machine.id, "domain-upgrade-server");
  assert.deepEqual(upgradeTasks(state), { promote: false, fsmo: false, retire: false, "domain-level": false, "forest-level": false, dcdiag: false });
  assert.match(run(state, "ps", "Get-ADDomain").text, /DomainMode\s+: Windows2016Domain/);
  assert.match(run(state, "ps", "Get-ADForest").text, /ForestMode\s+: Windows2016Forest/);
  assert.match(run(state, "ps", "Get-ADDomainController -Filter * | Select-Object Name,OperatingSystem").text, /DC01\s+Windows Server 2016 Standard/);
  assert.match(run(state, "cmd", "netdom query fsmo").text, /Schema master\s+dc01\.harborline\.local/);
});

test("domain upgrade: a learner replaces the 2016 domain controllers and raises the levels", () => {
  let state = runLinesPs(createDomainUpgradeServer(), [UPGRADE_ROLE, UPGRADE_PROMOTE]);
  assert.deepEqual(upgradeTasks(state), { promote: true, fsmo: false, retire: false, "domain-level": false, "forest-level": false, dcdiag: false });
  assert.match(run(state, "ps", "Get-ADDomainController -Filter * | Select-Object Name,OperatingSystem").text, /DC03\s+Windows Server 2025 Standard/);
  assert.match(run(state, "cmd", "repadmin /replsummary").text, /DC03/);
  state = run(state, "ps", UPGRADE_MOVE).state;
  assert.equal(upgradeTasks(state).fsmo, true);
  assert.match(run(state, "cmd", "netdom query fsmo").text, /PDC\s+dc03\.harborline\.local/);
  for (const name of ["DC01", "DC02"]) {
    const demoted = run(state, "ps", demoteCommand(name));
    assert.match(demoted.text, /demoted/);
    state = demoted.state;
  }
  assert.equal(upgradeTasks(state).retire, true);
  assert.equal(upgradeTasks(state)["domain-level"], false);
  state = run(state, "ps", "Set-ADDomainMode -Identity harborline.local -DomainMode Windows2025Domain -Confirm:$false").state;
  assert.match(run(state, "ps", "Get-ADDomain").text, /DomainMode\s+: Windows2025Domain/);
  assert.equal(upgradeTasks(state)["forest-level"], false);
  state = run(state, "ps", "Set-ADForestMode -Identity harborline.local -ForestMode Windows2025Forest -Confirm:$false").state;
  assert.match(run(state, "ps", "Get-ADForest").text, /ForestMode\s+: Windows2025Forest/);
  assert.match(run(state, "cmd", "dcdiag").text, /DC03 passed test Replications/);
  assert.deepEqual(upgradeTasks(state), { promote: true, fsmo: true, retire: true, "domain-level": true, "forest-level": true, dcdiag: true });
  // The state survives a reload (it is saved as JSON).
  const reloaded = acceptSaved(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(upgradeTasks(reloaded), { promote: true, fsmo: true, retire: true, "domain-level": true, "forest-level": true, dcdiag: true });
});

test("domain upgrade: raising the levels or demoting too early is refused", () => {
  const base = runLinesPs(createDomainUpgradeServer(), [UPGRADE_ROLE, UPGRADE_PROMOTE]);
  // Raising the level while 2016 domain controllers remain.
  const early = run(base, "ps", "Set-ADDomainMode -Identity harborline.local -DomainMode Windows2025Domain -Confirm:$false");
  assert.match(early.text, /older release/);
  assert.equal(upgradeTasks(early.state)["domain-level"], false);
  assert.match(run(base, "ps", "Set-ADForestMode -Identity harborline.local -ForestMode Windows2025Forest -Confirm:$false").text, /older release/);
  // Demoting the FSMO holder before the roles are moved.
  const holder = run(base, "ps", demoteCommand("DC01"));
  assert.match(holder.text, /holds the operations master roles/);
  assert.equal(upgradeTasks(holder.state).retire, false);
  // Demoting every other domain controller leaves the last one, which cannot be demoted.
  const moved = run(base, "ps", UPGRADE_MOVE).state;
  const afterTwo = runLinesPs(moved, [demoteCommand("DC01"), demoteCommand("DC02")]);
  assert.match(run(afterTwo, "ps", demoteCommand("DC03")).text, /last domain controller/);
  // A weak local password, a missing password and an unknown server are refused.
  assert.match(run(moved, "ps", demoteCommand("DC01").replace("Local#2026Pass", "password")).text, /complexity requirements/);
  assert.match(run(moved, "ps", "Invoke-Command -ComputerName DC01 -ScriptBlock { Uninstall-ADDSDomainController -Force }").text, /LocalAdministratorPassword/);
  assert.match(run(moved, "ps", demoteCommand("DC99")).text, /Connecting to remote server DC99 failed/);
  // The level cannot be set to a name that does not exist or lowered.
  assert.match(run(base, "ps", "Set-ADDomainMode -Identity harborline.local -DomainMode Windows2030Domain").text, /Cannot convert value/);
  assert.match(run(base, "ps", "Set-ADDomainMode -Identity harborline.local -DomainMode Windows2012R2Domain").text, /cannot be lowered/);
});

test("domain upgrade: promotion keeps its safeguards and demoting needs a Global Catalog elsewhere", () => {
  const noGc = runLinesPs(createDomainUpgradeServer(), [UPGRADE_ROLE, UPGRADE_PROMOTE.replace("-Force", "-NoGlobalCatalog -Force")]);
  assert.equal(upgradeTasks(noGc).promote, false);
  assert.match(run(runLinesPs(noGc, [UPGRADE_MOVE, demoteCommand("DC01")]), "ps", demoteCommand("DC02")).text, /only Global Catalog/);
  assert.match(run(createDomainUpgradeServer(), "ps", UPGRADE_PROMOTE).text, /not recognized/);
  assert.match(run(runLinesPs(createDomainUpgradeServer(), [UPGRADE_ROLE]), "ps", UPGRADE_PROMOTE.replace("Dsrm#2026Pass", "weak")).text, /complexity requirements/);
});

// ---------------------------------------------------------------- JEA project (module 21)

const JEA_PROJECT = ["windows-administration", "core-systems-administration", "powershell-engineering", "publish-a-jea-endpoint-for-the-help-desk"] as const;
const MODULE_DIR = "C:\\Program Files\\WindowsPowerShell\\Modules\\HelpDeskJEA";

function jeaRun(state: MachineState, line: string, cwd = "C:\\") {
  const result = ps(state, cwd, line);
  return { state: result.state, text: textOf(result.lines) };
}

function jeaRunAll(state: MachineState, lines: string[]) {
  let current = state;
  for (const line of lines) current = jeaRun(current, line).state;
  return current;
}

function jeaTasks(state: MachineState) {
  const project = findSimProject(...JEA_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const ROLE_TEXT =
  "@{ VisibleCmdlets = @{ Name = 'Restart-Service'; Parameters = @{ Name = 'Name'; ValidateSet = 'Spooler' } }, @{ Name = 'Unlock-ADAccount' }, @{ Name = 'Set-ADAccountPassword'; Parameters = @{ Name = 'Identity' }, @{ Name = 'NewPassword' }, @{ Name = 'Reset' } } }";
const BUILD_ROLE = [
  `New-Item -ItemType Directory -Path "${MODULE_DIR}\\RoleCapabilities" -Force`,
  `New-ModuleManifest -Path "${MODULE_DIR}\\HelpDeskJEA.psd1"`,
  `Set-Content -Path "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc" -Value "${ROLE_TEXT}"`,
];
const BUILD_CONFIG = [
  "New-PSSessionConfigurationFile -Path C:\\JEA\\HelpDesk.pssc -SessionType RestrictedRemoteServer -RunAsVirtualAccount -TranscriptDirectory C:\\JEA\\Transcripts -RoleDefinitions @{ 'CORP\\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }",
];
const REGISTER = ["Register-PSSessionConfiguration -Name HelpDesk -Path C:\\JEA\\HelpDesk.pssc"];

test("JEA project starts with an unsafe draft, no endpoint and nothing done", () => {
  const project = findSimProject(...JEA_PROJECT);
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "SRV01");
  assert.equal(Object.values(jeaTasks(state)).some(Boolean), false);
  assert.match(jeaRun(state, "Get-Content C:\\JEA\\Draft-HelpDesk.psrc").text, /Invoke-Expression/);
  assert.equal(state.jea?.accounts.find((item) => item.name === "lchen")?.locked, true);
});

test("JEA: the draft role file is not accepted, the finished one is", () => {
  const project = findSimProject(...JEA_PROJECT)!;
  const state = project.machine.create();
  const copied = jeaRunAll(state, [`New-Item -ItemType Directory -Path "${MODULE_DIR}\\RoleCapabilities" -Force`, `Copy-Item C:\\JEA\\Draft-HelpDesk.psrc "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc"`]);
  assert.equal(jeaTasks(copied).role, false);
  const built = jeaRunAll(state, BUILD_ROLE);
  assert.equal(jeaTasks(built).role, true);
  // The same role outside a module on the module path does not count.
  const loose = jeaRunAll(state, ["New-Item -ItemType Directory -Path C:\\Temp\\RoleCapabilities -Force", `Set-Content -Path C:\\Temp\\RoleCapabilities\\HelpDesk.psrc -Value "${ROLE_TEXT}"`]);
  assert.equal(jeaTasks(loose).role, false);
});

test("JEA: a role that leaves Restart-Service unrestricted or adds a shell is not safe", () => {
  const project = findSimProject(...JEA_PROJECT)!;
  const state = project.machine.create();
  const place = (text: string) => jeaRunAll(state, [`New-Item -ItemType Directory -Path "${MODULE_DIR}\\RoleCapabilities" -Force`, `Set-Content -Path "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc" -Value "${text}"`]);
  assert.equal(jeaTasks(place("@{ VisibleCmdlets = 'Restart-Service', 'Unlock-ADAccount', 'Set-ADAccountPassword' }")).role, false);
  assert.equal(jeaTasks(place(ROLE_TEXT.replace("@{ Name = 'Unlock-ADAccount' }", "@{ Name = 'Unlock-ADAccount' }, 'Start-Process'"))).role, false);
  assert.equal(jeaTasks(place(ROLE_TEXT.replace("@{ VisibleCmdlets", "@{ VisibleExternalCommands = 'C:\\\\Windows\\\\System32\\\\cmd.exe'; VisibleCmdlets"))).role, false);
  assert.equal(jeaTasks(place(ROLE_TEXT.replace("Parameters = @{ Name = 'Identity' }, @{ Name = 'NewPassword' }, @{ Name = 'Reset' }", "Parameters = @{ Name = 'Identity' }, @{ Name = 'NewPassword' }, @{ Name = 'Reset' }, @{ Name = 'Server' }"))).role, false);
});

test("JEA: New-PSRoleCapabilityFile and the session configuration file are created", () => {
  const state = findSimProject(...JEA_PROJECT)!.machine.create();
  const made = jeaRunAll(state, [`New-Item -ItemType Directory -Path "${MODULE_DIR}\\RoleCapabilities" -Force`, `New-PSRoleCapabilityFile -Path "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc"`]);
  assert.match(jeaRun(made, `Get-Content "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc"`).text, /VisibleCmdlets/);
  assert.equal(jeaTasks(made).role, false);
  assert.match(jeaRun(state, "New-PSRoleCapabilityFile -Path C:\\Nope\\x.psrc").text, /Could not find a part of the path/);
  const config = jeaRunAll(state, BUILD_CONFIG);
  assert.match(jeaRun(config, "Get-Content C:\\JEA\\HelpDesk.pssc").text, /RunAsVirtualAccount = \$true/);
  assert.equal(jeaTasks(config).config, true);
  assert.equal(jeaTasks(config).register, false);
});

test("JEA: a session configuration without a virtual account, transcripts or the right group is not accepted", () => {
  const state = findSimProject(...JEA_PROJECT)!.machine.create();
  const variants = [
    "New-PSSessionConfigurationFile -Path C:\\JEA\\a.pssc -SessionType RestrictedRemoteServer -TranscriptDirectory C:\\JEA\\Transcripts -RoleDefinitions @{ 'CORP\\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }",
    "New-PSSessionConfigurationFile -Path C:\\JEA\\a.pssc -SessionType RestrictedRemoteServer -RunAsVirtualAccount -RoleDefinitions @{ 'CORP\\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }",
    "New-PSSessionConfigurationFile -Path C:\\JEA\\a.pssc -RunAsVirtualAccount -TranscriptDirectory C:\\JEA\\Transcripts -RoleDefinitions @{ 'CORP\\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }",
    "New-PSSessionConfigurationFile -Path C:\\JEA\\a.pssc -SessionType RestrictedRemoteServer -RunAsVirtualAccount -TranscriptDirectory C:\\JEA\\Transcripts -RoleDefinitions @{ 'CORP\\Domain Users' = @{ RoleCapabilities = 'HelpDesk' } }",
    "New-PSSessionConfigurationFile -Path C:\\JEA\\a.pssc -SessionType RestrictedRemoteServer -RunAsVirtualAccount -TranscriptDirectory C:\\JEA\\Transcripts",
  ];
  for (const line of variants) assert.equal(jeaTasks(jeaRun(state, line).state).config, false, line);
});

test("JEA: registering needs a real file and refuses a duplicate name", () => {
  const state = findSimProject(...JEA_PROJECT)!.machine.create();
  assert.match(jeaRun(state, "Register-PSSessionConfiguration -Name HelpDesk -Path C:\\JEA\\missing.pssc").text, /Cannot find path/);
  const configured = jeaRunAll(state, BUILD_CONFIG);
  const registered = jeaRun(configured, REGISTER[0]);
  assert.match(registered.text, /WARNING: Register-PSSessionConfiguration may need to restart/);
  assert.equal(jeaTasks(registered.state).register, true);
  assert.match(jeaRun(registered.state, REGISTER[0]).text, /already exists/);
  assert.equal(jeaTasks(jeaRun(registered.state, `${REGISTER[0]} -Force`).state).register, true);
  assert.match(jeaRun(registered.state, "Get-PSSessionConfiguration").text, /HelpDesk/);
  assert.equal(jeaTasks(jeaRun(registered.state, "Unregister-PSSessionConfiguration -Name HelpDesk").state).register, false);
});

function readyJea() {
  return jeaRunAll(findSimProject(...JEA_PROJECT)!.machine.create(), [...BUILD_ROLE, ...BUILD_CONFIG, ...REGISTER]);
}

test("JEA: Get-PSSessionCapability lists what a help desk user would see", () => {
  const state = readyJea();
  const listed = jeaRun(state, "Get-PSSessionCapability -ConfigurationName HelpDesk -Username 'CORP\\jsmith'").text;
  assert.match(listed, /Restart-Service/);
  assert.match(listed, /Unlock-ADAccount/);
  assert.doesNotMatch(listed, /Invoke-Expression/);
  assert.equal(jeaRun(state, "Get-PSSessionCapability -ConfigurationName HelpDesk -Username 'CORP\\nobody'").text.includes("Restart-Service"), false);
  assert.match(jeaRun(state, "Get-PSSessionCapability -ConfigurationName Other -Username 'CORP\\jsmith'").text, /Cannot find a session configuration/);
});

test("JEA: connecting as the administrator is refused; the help desk user gets a restricted session", () => {
  const state = readyJea();
  assert.match(jeaRun(state, "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk").text, /Access is denied/);
  assert.match(jeaRun(state, "Enter-PSSession -ComputerName SRV01 -ConfigurationName Nope -Credential CORP\\jsmith").text, /Cannot find the Nope session configuration/);
  const entered = jeaRun(state, "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk -Credential CORP\\jsmith");
  assert.equal(entered.state.jea?.session?.user, "CORP\\jsmith");
  assert.equal(Boolean(lookup(entered.state.fs, entered.state.jea!.session!.transcript).node), true);
});

test("JEA: inside the session only the allowed commands run, with their limits", () => {
  let state = jeaRun(readyJea(), "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk -Credential CORP\\jsmith").state;
  assert.match(jeaRun(state, "cmd.exe /c whoami").text, /is not recognized/);
  assert.match(jeaRun(state, "Get-Process").text, /is not recognized/);
  assert.match(jeaRun(state, "Invoke-Expression 'dir'").text, /is not recognized/);
  assert.match(jeaRun(state, "$x = 1").text, /no-language mode/);
  assert.match(jeaRun(state, "Restart-Service -Name W32Time").text, /does not belong to the set "Spooler"/);
  assert.match(jeaRun(state, "Restart-Service -Name Spooler -Force").text, /parameter cannot be found that matches parameter name 'Force'/);
  assert.match(jeaRun(state, "Set-ADAccountPassword -Identity lchen -Reset -NewPassword x -Server DC01").text, /parameter cannot be found/);
  assert.match(jeaRun(state, "Get-Command").text, /Restart-Service/);
  assert.equal(findService(state, "Spooler")?.status, "Running");
  state = jeaRun(state, "Restart-Service -Name Spooler").state;
  assert.equal(findService(state, "Spooler")?.status, "Running");
  assert.match(jeaRun(state, "Unlock-ADAccount -Identity nobody").text, /Cannot find an object/);
  assert.equal(jeaRun(state, "Unlock-ADAccount -Identity lchen").state.jea?.accounts[0].locked, false);
  assert.equal(jeaRun(state, "Exit-PSSession").state.jea?.session, null);
  // After leaving, normal commands work again.
  const left = jeaRun(state, "Exit-PSSession").state;
  assert.match(jeaRun(left, "Get-Process").text, /ProcessName|Handles|svchost|Idle/i);
});

test("JEA: without a virtual account the spooler restart fails for the help desk user", () => {
  const base = findSimProject(...JEA_PROJECT)!.machine.create();
  const noVirtual = jeaRunAll(base, [
    ...BUILD_ROLE,
    "New-PSSessionConfigurationFile -Path C:\\JEA\\HelpDesk.pssc -SessionType RestrictedRemoteServer -TranscriptDirectory C:\\JEA\\Transcripts -RoleDefinitions @{ 'CORP\\HelpDesk' = @{ RoleCapabilities = 'HelpDesk' } }",
    ...REGISTER,
    "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk -Credential CORP\\jsmith",
  ]);
  assert.match(jeaRun(noVirtual, "Restart-Service -Name Spooler").text, /Cannot open Spooler service/);
});

test("JEA: an unsafe role lets the help desk run a shell, so the proof is not accepted", () => {
  const base = findSimProject(...JEA_PROJECT)!.machine.create();
  const unsafe = jeaRunAll(base, [
    `New-Item -ItemType Directory -Path "${MODULE_DIR}\\RoleCapabilities" -Force`,
    `Copy-Item C:\\JEA\\Draft-HelpDesk.psrc "${MODULE_DIR}\\RoleCapabilities\\HelpDesk.psrc"`,
    ...BUILD_CONFIG,
    ...REGISTER,
    "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk -Credential CORP\\jsmith",
    "cmd.exe /c whoami",
    "Exit-PSSession",
  ]);
  assert.equal(jeaTasks(unsafe).proof, false);
  assert.equal(unsafe.jea?.log[0].allowed, true);
});

test("JEA: a learner completing the project, and the state surviving a reload", () => {
  const done = jeaRunAll(readyJea(), [
    "Enter-PSSession -ComputerName SRV01 -ConfigurationName HelpDesk -Credential CORP\\jsmith",
    "Restart-Service -Name Spooler",
    "Unlock-ADAccount -Identity lchen",
    "Set-ADAccountPassword -Identity mortiz -Reset -NewPassword Welcome-2026!",
    "Get-Process",
    "Exit-PSSession",
  ]);
  assert.deepEqual(jeaTasks(done), { role: true, config: true, register: true, works: true, proof: true });
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(jeaTasks(reloaded), { role: true, config: true, register: true, works: true, proof: true });
  const transcript = Object.values(done.fs.nodes).find((node) => node.name.startsWith("PowerShell_transcript"));
  assert.match(transcript?.content ?? "", /PS>Restart-Service -Name Spooler/);
  assert.match(transcript?.content ?? "", /blocked/);
  assert.equal(acceptSaved(JSON.parse(JSON.stringify({ ...done }))) !== null, true);
});

test("JEA: testing only as the administrator does not complete the project", () => {
  const state = jeaRunAll(readyJea(), ["Restart-Service -Name Spooler", "Unlock-ADAccount -Identity lchen"]);
  assert.equal(jeaTasks(state).works, false);
  assert.equal(jeaTasks(state).proof, false);
});

const HV_PROJECT = ["windows-administration", "enterprise-infrastructure", "virtualization-fundamentals", "plan-a-move-to-virtual-servers"] as const;

function hvTasks(state: MachineState) {
  return taskStates(findSimProject(...HV_PROJECT)!, state);
}

const HV_ROLE = "Install-WindowsFeature Hyper-V -IncludeManagementTools";
const HV_PATHS = "Set-VMHost -VirtualMachinePath D:\\VMs -VirtualHardDiskPath D:\\VMs";
const HV_LAN = "New-VMSwitch -Name LAN -NetAdapterName Ethernet -AllowManagementOS $true";
const HV_MGMT = "New-VMSwitch -Name Mgmt -SwitchType Internal";
const HV_SERVERS: Array<[string, string]> = [["HQ-DC01", "4GB"], ["HQ-FS01", "8GB"], ["HQ-APP02", "16GB"], ["HQ-SQL01", "32GB"], ["HQ-PRINT01", "4GB"]];
const hvNewVm = (name: string, memory: string, extra = "-Generation 2") => `New-VM -Name ${name} -MemoryStartupBytes ${memory} ${extra} -SwitchName LAN -NewVHDPath D:\\VMs\\${name}\\${name}.vhdx -NewVHDSizeBytes 80GB`;
const HV_VMS = HV_SERVERS.map(([name, memory]) => hvNewVm(name, memory));
const HV_DATA = [
  "New-VHD -Path D:\\VMs\\HQ-FS01\\Data.vhdx -SizeBytes 2TB -Dynamic",
  "Add-VMHardDiskDrive -VMName HQ-FS01 -Path D:\\VMs\\HQ-FS01\\Data.vhdx",
  "New-VHD -Path D:\\VMs\\HQ-SQL01\\Data.vhdx -SizeBytes 1TB -Dynamic",
  "Add-VMHardDiskDrive -VMName HQ-SQL01 -Path D:\\VMs\\HQ-SQL01\\Data.vhdx",
];
const HV_POLICY = ["Set-VM -Name HQ-DC01 -CheckpointType Disabled"];
const HV_CHECKPOINT = ["Checkpoint-VM -Name HQ-APP02 -SnapshotName 'Before Friday update'"];
const HV_START = HV_SERVERS.map(([name]) => `Start-VM -Name ${name}`);
const HV_ALL = [HV_ROLE, HV_PATHS, HV_LAN, HV_MGMT, ...HV_VMS, ...HV_DATA, ...HV_POLICY, ...HV_CHECKPOINT, ...HV_START];

test("the Hyper-V project starts with nothing done on HQ-HV01 and the cmdlets missing until the role is installed", () => {
  const state = createHvHost();
  assert.equal(state.hostname, "HQ-HV01");
  assert.equal(findSimProject(...HV_PROJECT)?.machine.id, "hv-host");
  assert.deepEqual(hvTasks(state), { role: false, "host-paths": false, switches: false, vms: false, headroom: false, network: false, disks: false, policy: false, checkpoint: false, start: false });
  assert.match(run(state, "ps", "Get-VM").text, /not recognized/);
  assert.match(run(state, "ps", "Get-Volume -DriveLetter D").text, /6\s*TB|6,?144|D\b/);
  const bare = run(state, "ps", "Install-WindowsFeature Hyper-V").state;
  assert.equal(hvTasks(bare).role, false);
  assert.match(run(bare, "ps", "Get-VMHost").text, /not recognized/);
});

test("a learner who finishes the Hyper-V project passes every task", () => {
  const done = runLines(createHvHost(), HV_ALL);
  assert.deepEqual(Object.values(hvTasks(done)).every(Boolean), true, JSON.stringify(hvTasks(done)));
  assert.match(run(done, "ps", "Get-VM").text, /HQ-SQL01\s+Running\s+0\s+32768/);
  assert.match(run(done, "ps", "Get-VMSwitch").text, /LAN\s+External/);
  assert.match(run(done, "ps", "Get-VMCheckpoint -VMName HQ-APP02").text, /Before Friday update/);
  assert.match(run(done, "ps", "Get-VHD -Path D:\\VMs\\HQ-FS01\\Data.vhdx").text, /VhdType\s+: Dynamic/);
  assert.match(run(done, "ps", "Get-VMMemory -VMName HQ-SQL01 | Select-Object VMName, DynamicMemoryEnabled").text, /HQ-SQL01\s+False/);
});

test("a VM that is not Generation 2 does not pass, and the generation cannot be fixed with Set-VM", () => {
  const state = runLines(createHvHost(), [HV_ROLE, HV_PATHS, HV_LAN, ...HV_SERVERS.slice(1).map(([name, memory]) => hvNewVm(name, memory)), hvNewVm("HQ-DC01", "4GB", "")]);
  assert.match(run(state, "ps", "Get-VM").text, /HQ-DC01/);
  assert.equal(hvTasks(state).vms, false);
  const retry = runLines(state, ["Remove-VM -Name HQ-DC01 -Force", "New-VM -Name HQ-DC01 -MemoryStartupBytes 4GB -Generation 2 -SwitchName LAN -VHDPath D:\\VMs\\HQ-DC01\\HQ-DC01.vhdx"]);
  assert.equal(hvTasks(retry).vms, true);
});

test("sizing from the old hardware or giving the database dynamic memory does not pass", () => {
  const small = runLines(createHvHost(), [HV_ROLE, HV_PATHS, HV_LAN, ...HV_SERVERS.map(([name]) => hvNewVm(name, "2GB"))]);
  assert.equal(hvTasks(small).vms, false);
  const dynamic = runLines(createHvHost(), [HV_ROLE, HV_PATHS, HV_LAN, ...HV_VMS, "Set-VMMemory -VMName HQ-SQL01 -DynamicMemoryEnabled $true"]);
  assert.equal(hvTasks(dynamic).vms, false);
  const fixed = runLines(dynamic, ["Set-VMMemory -VMName HQ-SQL01 -DynamicMemoryEnabled $false"]);
  assert.equal(hvTasks(fixed).vms, true);
});

test("oversizing the VMs breaks the 30% memory headroom rule", () => {
  const big = runLines(createHvHost(), [HV_ROLE, HV_PATHS, HV_LAN, ...HV_SERVERS.map(([name, memory]) => hvNewVm(name, `${parseInt(memory, 10) * 2}GB`))]);
  assert.equal(hvTasks(big).vms, true);
  assert.equal(hvTasks(big).headroom, false);
  const right = runLines(createHvHost(), [HV_ROLE, HV_PATHS, HV_LAN, ...HV_VMS]);
  assert.equal(hvTasks(runLines(createHvHost(), [HV_ROLE, HV_LAN, ...HV_VMS])).vms, false, "VM files left on C: do not pass");
  assert.equal(hvTasks(right).headroom, true);
  assert.equal(hvTasks(runLines(createHvHost(), [HV_ROLE])).headroom, false);
});

test("New-VM validates its parameters like Hyper-V does", () => {
  const state = runLines(createHvHost(), [HV_ROLE, HV_LAN]);
  assert.match(run(state, "ps", "New-VM -MemoryStartupBytes 4GB").text, /Missing an argument for parameter 'Name'/);
  assert.match(run(state, "ps", "New-VM -Name X -SwitchName Nope").text, /unable to find a virtual switch/);
  assert.match(run(state, "ps", "New-VM -Name X -NewVHDPath D:\\VMs\\X.vhdx").text, /NewVHDSizeBytes/);
  assert.match(run(state, "ps", "New-VM -Name X -Generation 2 -NewVHDPath D:\\VMs\\X.vhd -NewVHDSizeBytes 10GB").text, /\.vhdx/);
  assert.match(run(state, "ps", "New-VM -Name X -Generation 3").text, /does not belong to the set/);
  assert.match(run(state, "ps", "New-VM -Name X -Path Z:\\VMs").text, /cannot find the path/);
  const made = run(state, "ps", "New-VM -Name X -MemoryStartupBytes 2GB");
  assert.match(made.text, /X\s+Off/);
  assert.match(run(made.state, "ps", "New-VM -Name x").text, /already exists/);
  assert.match(run(made.state, "ps", "Get-VM -Name Nope").text, /unable to find a virtual machine/);
  assert.match(run(made.state, "ps", "Get-VMProcessor -VMName X").text, /X\s+1/);
});

test("without -AllowManagementOS the LAN switch does not pass, and external switches follow the rules", () => {
  const state = runLines(createHvHost(), [HV_ROLE, "New-VMSwitch -Name LAN -NetAdapterName Ethernet", HV_MGMT]);
  assert.equal(hvTasks(state).switches, false);
  assert.match(run(state, "ps", "New-VMSwitch -Name Second -NetAdapterName Ethernet").text, /already bound/);
  const fixed = runLines(state, ["Remove-VMSwitch -Name LAN -Force", HV_LAN]);
  assert.equal(hvTasks(fixed).switches, true);
  assert.equal(hvTasks(runLines(createHvHost(), [HV_ROLE, HV_LAN])).switches, false);
  const noInternal = runLines(createHvHost(), [HV_ROLE, HV_LAN, "New-VMSwitch -Name Lab -SwitchType Private"]);
  assert.equal(hvTasks(noInternal).switches, false);
  const bad = runLines(createHvHost(), [HV_ROLE]);
  assert.match(run(bad, "ps", "New-VMSwitch -Name X -NetAdapterName Wi-Fi").text, /unable to find a physical network adapter/);
  assert.match(run(bad, "ps", "New-VMSwitch -Name X -SwitchType Internal -NetAdapterName Ethernet").text, /cannot be bound/);
  assert.match(run(bad, "ps", "New-VMSwitch -Name X").text, /Parameter set cannot be resolved/);
  assert.match(run(bad, "ps", "New-VMSwitch -Name X -SwitchType Bogus").text, /does not belong to the set/);
});

test("VMs left on a private switch or no switch do not pass the network task, and Connect-VMNetworkAdapter fixes it", () => {
  const lonely = runLines(createHvHost(), [HV_ROLE, HV_LAN, "New-VMSwitch -Name Isolated -SwitchType Private", ...HV_SERVERS.map(([name, memory]) => hvNewVm(name, memory).replace("-SwitchName LAN", "-SwitchName Isolated"))]);
  assert.equal(hvTasks(lonely).network, false);
  const moved = runLines(lonely, HV_SERVERS.map(([name]) => `Connect-VMNetworkAdapter -VMName ${name} -SwitchName LAN`));
  assert.equal(hvTasks(moved).network, true);
  assert.match(run(moved, "ps", "Get-VMNetworkAdapter -VMName HQ-DC01").text, /HQ-DC01\s+LAN/);
  assert.match(run(moved, "ps", "Connect-VMNetworkAdapter -VMName HQ-DC01 -SwitchName Nope").text, /unable to find a virtual switch/);
});

test("virtual disks: files on C:, thin over-provisioning and a missing data disk do not pass", () => {
  const base = runLines(createHvHost(), [HV_ROLE, HV_LAN, ...HV_VMS]);
  assert.equal(hvTasks(base).disks, false);
  const full = runLines(base, HV_DATA);
  assert.equal(hvTasks(full).disks, true);
  const onC = runLines(createHvHost(), [HV_ROLE, HV_LAN, ...HV_SERVERS.map(([name, memory]) => hvNewVm(name, memory).replace(/D:\\VMs/, "C:\\VMs")), ...HV_DATA]);
  assert.equal(hvTasks(onC).disks, false);
  const over = runLines(base, [HV_DATA[0].replace("2TB", "4TB"), HV_DATA[1], HV_DATA[2].replace("1TB", "2TB"), HV_DATA[3]]);
  assert.equal(hvTasks(over).disks, false);
  const small = runLines(base, [HV_DATA[0].replace("2TB", "500GB"), HV_DATA[1], HV_DATA[2], HV_DATA[3]]);
  assert.equal(hvTasks(small).disks, false);
});

test("New-VHD and Add-VMHardDiskDrive follow Hyper-V's rules", () => {
  const state = runLines(createHvHost(), [HV_ROLE, "New-VM -Name A -Generation 2", "New-VM -Name B -Generation 2"]);
  assert.match(run(state, "ps", "New-VHD -Path D:\\x.vhdx -SizeBytes 10GB").text, /Parameter set cannot be resolved/);
  assert.match(run(state, "ps", "New-VHD -Path D:\\x.vhdx -Dynamic").text, /SizeBytes/);
  assert.match(run(state, "ps", "New-VHD -Path D:\\x.vhd -SizeBytes 3TB -Dynamic").text, /2040 GB/);
  assert.match(run(state, "ps", "New-VHD -Path D:\\x.img -SizeBytes 1GB -Dynamic").text, /\.vhdx/);
  assert.match(run(state, "ps", "New-VHD -Path D:\\c.vhdx -ParentPath D:\\none.vhdx -Differencing").text, /does not exist/);
  const made = run(state, "ps", "New-VHD -Path D:\\x.vhdx -SizeBytes 10GB -Dynamic");
  assert.match(made.text, /VhdType\s+: Dynamic/);
  assert.match(run(made.state, "ps", "New-VHD -Path D:\\x.vhdx -SizeBytes 10GB -Dynamic").text, /already exists/);
  assert.match(run(made.state, "ps", "Get-VHD D:\\x.vhdx | Select-Object Path, VhdType, Size, FileSize").text, /D:\\x\.vhdx\s+Dynamic\s+10737418240\s+4194304/);
  const child = run(made.state, "ps", "New-VHD -Path D:\\child.vhdx -ParentPath D:\\x.vhdx -Differencing");
  assert.match(child.text, /Differencing/);
  const attached = runLines(made.state, ["Add-VMHardDiskDrive -VMName A -Path D:\\x.vhdx"]);
  assert.match(run(attached, "ps", "Add-VMHardDiskDrive -VMName B -Path D:\\x.vhdx").text, /already attached/);
  assert.match(run(attached, "ps", "Add-VMHardDiskDrive -VMName A -Path D:\\missing.vhdx").text, /does not exist/);
  assert.match(run(attached, "ps", "Get-VMHardDiskDrive -VMName A").text, /D:\\x\.vhdx/);
});

test("checkpoints: disabled on the DC, Standard fails the policy, extra checkpoints fail, and removal merges them", () => {
  const base = runLines(createHvHost(), [HV_ROLE, HV_LAN, HV_MGMT, ...HV_VMS]);
  assert.equal(hvTasks(base).policy, false);
  const withPolicy = runLines(base, HV_POLICY);
  assert.equal(hvTasks(withPolicy).policy, true);
  assert.match(run(withPolicy, "ps", "Checkpoint-VM -Name HQ-DC01 -SnapshotName x").text, /disabled/i);
  assert.match(run(withPolicy, "ps", "Set-VM -Name HQ-DC01 -CheckpointType Weird").text, /does not belong to the set/);
  const standard = runLines(withPolicy, ["Set-VM -Name HQ-FS01 -CheckpointType Standard"]);
  assert.equal(hvTasks(standard).policy, false);
  assert.equal(hvTasks(withPolicy).checkpoint, false);
  const one = runLines(withPolicy, HV_CHECKPOINT);
  assert.equal(hvTasks(one).checkpoint, true);
  assert.match(run(one, "ps", "Checkpoint-VM -Name HQ-APP02 -SnapshotName 'Before Friday update'").text, /already exists/);
  const extra = runLines(one, ["Checkpoint-VM -Name HQ-SQL01 -SnapshotName 'just in case'"]);
  assert.equal(hvTasks(extra).checkpoint, false);
  const two = runLines(one, ["Checkpoint-VM -Name HQ-APP02 -SnapshotName second"]);
  assert.equal(hvTasks(two).checkpoint, false);
  const removed = runLines(two, ["Remove-VMCheckpoint -VMName HQ-APP02 -Name second"]);
  assert.equal(hvTasks(removed).checkpoint, true);
  assert.match(run(removed, "ps", "Remove-VMCheckpoint -VMName HQ-APP02 -Name nothing").text, /unable to find a checkpoint/);
  const restored = run(runLines(removed, HV_START), "ps", "Restore-VMCheckpoint -VMName HQ-APP02 -Name 'Before Friday update' -Confirm:$false");
  assert.match(run(restored.state, "ps", "Get-VM -Name HQ-APP02").text, /HQ-APP02\s+Off/);
});

test("Start-VM refuses when the host runs out of memory, and Set-VM cannot change a running VM", () => {
  const huge = runLines(createHvHost(), [HV_ROLE, "New-VM -Name A -MemoryStartupBytes 100GB", "New-VM -Name B -MemoryStartupBytes 30GB", "Start-VM -Name A"]);
  assert.match(run(huge, "ps", "Start-VM -Name B").text, /Not enough memory/);
  assert.match(run(huge, "ps", "Set-VM -Name A -ProcessorCount 2").text, /must be turned off/);
  assert.match(run(huge, "ps", "Set-VMProcessor -VMName A -Count 2").text, /must be turned off/);
  const off = runLines(huge, ["Stop-VM -Name A"]);
  assert.equal(run(runLines(off, ["Set-VM -Name A -ProcessorCount 4"]), "ps", "Get-VMProcessor -VMName A").text.includes("4"), true);
  assert.match(run(off, "ps", "Set-VM -Name A -ProcessorCount 99").text, /between 1 and 32/);
  assert.match(run(huge, "ps", "Remove-VM -Name A").text, /running/);
  assert.equal(hvTasks(huge).start, false);
});

test("VM and disk files default to D: only after Set-VMHost, and the pipeline is limited to Select and Format", () => {
  const state = runLines(createHvHost(), [HV_ROLE]);
  assert.match(run(state, "ps", "Get-VMHost").text, /C:\\ProgramData\\Microsoft\\Windows\\Hyper-V/);
  assert.equal(hvTasks(state)["host-paths"], false);
  assert.match(run(state, "ps", "Set-VMHost -VirtualMachinePath Z:\\VMs").text, /cannot find the path/);
  assert.equal(hvTasks(runLines(state, ["Set-VMHost -VirtualMachinePath D:\\VMs"]))["host-paths"], false);
  const set = runLines(state, [HV_PATHS]);
  assert.equal(hvTasks(set)["host-paths"], true);
  assert.match(run(set, "ps", "New-VM -Name X").text, /X\s+Off/);
  assert.equal(set.hyperv!.host.virtualMachinePath, "D:\\VMs");
  assert.match(run(set, "ps", "Get-VMHost | Format-List *").text, /MemoryCapacity\s+: 137438953472/);
  assert.match(run(set, "ps", "Get-VMHost | Where-Object Name").text, /only Select-Object, Format-Table and Format-List/);
  assert.match(run(set, "ps", "Get-VM | Select-Object Name, ProcessorCount").text, /^\s*$|^$/m);
});

test("a Hyper-V host's state survives being saved and loaded", () => {
  const done = runLines(createHvHost(), HV_ALL);
  const again = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(hvTasks(again)).every(Boolean), true);
  assert.match(run(again, "ps", "Get-VMCheckpoint -VMName HQ-APP02").text, /Before Friday update/);
});

// ---- Make a Critical Service Highly Available (module 42) ----

const HA_PROJECT = ["windows-administration", "enterprise-infrastructure", "high-availability", "make-a-critical-service-highly-available"] as const;
const haTasks = (state: MachineState) => taskStates(findSimProject(...HA_PROJECT)!, state);
const HA_FEATURES = ["Install-WindowsFeature -Name Failover-Clustering -IncludeManagementTools", "Install-WindowsFeature -Name Failover-Clustering -IncludeManagementTools -ComputerName HQ-FS02"];
const HA_VALIDATE = "Test-Cluster -Node HQ-FS01, HQ-FS02";
const HA_CREATE = "New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.50";
const HA_WITNESS = "Set-ClusterQuorum -FileShareWitness \\\\HQ-DC01\\ClusterWitness";
const HA_HEARTBEAT = '(Get-ClusterNetwork "Cluster Network 2").Role = 1';
const HA_STORAGE = ["Get-ClusterAvailableDisk | Add-ClusterDisk", 'Add-ClusterFileServerRole -Name FS-CL -Storage "Cluster Disk 2" -StaticAddress 192.168.10.51'];
const HA_FAILOVER = ["Move-ClusterGroup -Name FS-CL -Node HQ-FS02", "Test-Path \\\\FS-CL\\Shared", "Move-ClusterGroup -Name FS-CL -Node HQ-FS01", "Suspend-ClusterNode -Name HQ-FS01 -Drain", "Resume-ClusterNode -Name HQ-FS01 -Failback Immediate"];
const HA_BUILD = [...HA_FEATURES, HA_VALIDATE, HA_CREATE, HA_WITNESS, HA_HEARTBEAT, ...HA_STORAGE];

test("the cluster project starts with nothing done and no cluster cmdlets", () => {
  const state = createClusterNode();
  assert.equal(state.hostname, "HQ-FS01");
  assert.equal(findSimProject(...HA_PROJECT)?.machine.id, "cluster-node");
  assert.deepEqual(haTasks(state), { features: false, validate: false, cluster: false, quorum: false, networks: false, role: false, failover: false });
  assert.match(run(state, "ps", "Get-Cluster").text, /not recognized/);
});

test("a learner who builds the cluster and proves failover passes every task", () => {
  const built = runLines(createClusterNode(), HA_BUILD);
  assert.equal(haTasks(built).failover, false);
  const done = runLines(built, HA_FAILOVER);
  assert.equal(Object.values(haTasks(done)).every(Boolean), true, JSON.stringify(haTasks(done)));
  assert.match(run(done, "ps", "Get-ClusterGroup -Name FS-CL").text, /FS-CL\s+HQ-FS01\s+Online/);
  assert.match(run(done, "ps", "Get-ClusterQuorum").text, /HQ-CL01\s+File Share Witness\s+NodeAndFileShareMajority/);
  assert.match(run(done, "ps", "Get-ClusterNode").text, /HQ-FS02\s+2\s+Up/);
  assert.match(run(done, "ps", "Get-ClusterNetwork").text, /Cluster Network 2\s+Up\s+\d+\s+ClusterOnly/);
  assert.match(run(done, "ps", "Get-ClusterResource | Where-Object State -ne Online").text, /^\s*$/);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.equal(Object.values(haTasks(reloaded)).every(Boolean), true);
});

test("validation needs the feature on both nodes, and a cluster built without it does not pass", () => {
  const local = runLines(createClusterNode(), [HA_FEATURES[0]]);
  assert.match(run(local, "ps", HA_VALIDATE).text, /not installed on node HQ-FS02/);
  assert.match(run(local, "ps", HA_CREATE).text, /not installed on node 'HQ-FS02'/);
  assert.equal(haTasks(runLines(local, [HA_VALIDATE])).validate, false);
  assert.match(run(createClusterNode(), "ps", "Install-WindowsFeature Failover-Clustering -ComputerName HQ-FS09").text, /network path was not found/);
  // Skipping validation: the cluster exists but the project does not count it as validated.
  const skipped = runLines(createClusterNode(), [...HA_FEATURES, HA_CREATE]);
  assert.equal(haTasks(skipped).cluster, true);
  assert.equal(haTasks(skipped).validate, false);
  const oneNode = runLines(createClusterNode(), [...HA_FEATURES, "Test-Cluster -Node HQ-FS01"]);
  assert.match(run(oneNode, "ps", "Test-Cluster -Node HQ-FS01").text, /Only one node was tested/);
  assert.equal(haTasks(oneNode).validate, false);
});

test("New-Cluster needs a free static address on the client network", () => {
  const ready = runLines(createClusterNode(), [...HA_FEATURES, HA_VALIDATE]);
  assert.match(run(ready, "ps", "New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02").text, /-StaticAddress/);
  assert.match(run(ready, "ps", "New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.21").text, /already in use/);
  assert.match(run(ready, "ps", "New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 10.0.0.5").text, /not on a cluster network/);
  const wrong = runLines(ready, ["New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.60"]);
  assert.equal(haTasks(wrong).cluster, false);
  assert.match(run(wrong, "ps", HA_CREATE).text, /already a member/);
});

test("quorum: a two-node cluster has no witness, a witness on a node is not accepted as the fix, and a cloud witness needs Azure", () => {
  const cluster = runLines(createClusterNode(), [...HA_FEATURES, HA_VALIDATE, HA_CREATE]);
  assert.match(run(cluster, "ps", "Get-ClusterQuorum").text, /NodeMajority/);
  assert.equal(haTasks(cluster).quorum, false);
  const onNode = run(cluster, "ps", "Set-ClusterQuorum -FileShareWitness \\\\HQ-FS01\\ClusterWitness");
  assert.match(onNode.text, /WARNING: HQ-FS01 is a cluster node/);
  assert.equal(haTasks(onNode.state).quorum, false);
  assert.match(run(cluster, "ps", "Set-ClusterQuorum -FileShareWitness \\\\HQ-DC09\\W").text, /network path was not found/);
  assert.match(run(cluster, "ps", 'Set-ClusterQuorum -CloudWitness -AccountName a -AccessKey b').text, /no Azure storage account/);
  assert.equal(haTasks(runLines(cluster, [HA_WITNESS])).quorum, true);
  assert.match(run(runLines(cluster, [HA_WITNESS, "Set-ClusterQuorum -NodeMajority"]), "ps", "Get-ClusterQuorum").text, /NodeMajority/);
});

test("storage: a role cannot use a Cluster Shared Volume, and the heartbeat network must not be the client network", () => {
  const cluster = runLines(createClusterNode(), [...HA_FEATURES, HA_VALIDATE, HA_CREATE]);
  assert.match(run(cluster, "ps", "Get-ClusterAvailableDisk").text, /Cluster Disk 1[\s\S]*Cluster Disk 2/);
  assert.match(run(cluster, "ps", 'Add-ClusterFileServerRole -Name FS-CL -Storage "Cluster Disk 2" -StaticAddress 192.168.10.51').text, /not found/);
  const disks = runLines(cluster, ["Get-ClusterAvailableDisk | Add-ClusterDisk"]);
  assert.match(run(disks, "ps", "Get-ClusterAvailableDisk").text, /^\s*$/);
  const csv = runLines(disks, ['Add-ClusterSharedVolume -Name "Cluster Disk 2"']);
  assert.match(run(csv, "ps", HA_STORAGE[1]).text, /Cluster Shared Volume/);
  assert.equal(haTasks(csv).role, false);
  assert.match(run(disks, "ps", 'Add-ClusterFileServerRole -Name FS-CL -Storage "Cluster Disk 2" -StaticAddress 192.168.10.50').text, /already in use/);
  const role = runLines(disks, [HA_STORAGE[1]]);
  assert.equal(haTasks(role).role, true);
  assert.match(run(role, "ps", 'Add-ClusterFileServerRole -Name OTHER -Storage "Cluster Disk 2" -StaticAddress 192.168.10.52').text, /already in use by the clustered role 'FS-CL'/);
  assert.match(run(role, "ps", "Get-ClusterResource").text, /Cluster Disk 2\s+Online\s+FS-CL\s+Physical Disk/);
  // The heartbeat network is network 2; making the client network cluster-only cuts clients off.
  assert.equal(haTasks(role).networks, false);
  const cut = runLines(role, ['(Get-ClusterNetwork "Cluster Network 1").Role = 1', HA_HEARTBEAT]);
  assert.equal(haTasks(cut).networks, false);
  assert.equal(run(cut, "ps", "Test-Path \\\\FS-CL\\Shared").text.trim(), "False");
  assert.match(run(role, "ps", '(Get-ClusterNetwork "Cluster Network 9").Role = 1').text, /not found/);
  assert.match(run(role, "ps", '(Get-ClusterNetwork "Cluster Network 2").Role = 7').text, /not a valid network role/);
});

test("failover: a move needs a node that is Up, a drain moves the roles, and a pause without a drain leaves them", () => {
  const built = runLines(createClusterNode(), HA_BUILD);
  assert.match(run(built, "ps", "Move-ClusterGroup -Name NOPE -Node HQ-FS02").text, /was not found/);
  assert.match(run(built, "ps", "Move-ClusterGroup -Name FS-CL -Node HQ-FS01").text, /already online on 'HQ-FS01'/);
  const paused = runLines(built, ["Suspend-ClusterNode -Name HQ-FS02"]);
  assert.match(run(paused, "ps", "Get-ClusterNode").text, /HQ-FS02\s+2\s+Paused/);
  assert.match(run(paused, "ps", "Move-ClusterGroup -Name FS-CL -Node HQ-FS02").text, /paused and cannot take a role/);
  assert.match(run(paused, "ps", "Suspend-ClusterNode -Name HQ-FS01 -Drain").text, /no other node is Up/);
  assert.match(run(paused, "ps", "Resume-ClusterNode -Name HQ-FS02 -Failback Sometimes").text, /does not belong to the set/);
  assert.match(run(built, "ps", "Resume-ClusterNode -Name HQ-FS01").text, /is not paused/);
  const drained = runLines(built, ["Suspend-ClusterNode -Name HQ-FS01 -Drain"]);
  assert.match(run(drained, "ps", "Get-ClusterGroup -Name FS-CL").text, /FS-CL\s+HQ-FS02\s+Online/);
  assert.match(run(drained, "ps", "Get-ClusterNode").text, /HQ-FS01\s+1\s+Paused/);
  // Draining but never resuming leaves the cluster short of capacity: not done.
  const noResume = runLines(built, ["Move-ClusterGroup -Name FS-CL -Node HQ-FS02", "Test-Path \\\\FS-CL\\Shared", "Suspend-ClusterNode -Name HQ-FS01 -Drain"]);
  assert.equal(haTasks(noResume).failover, false);
  // Moving without ever checking the client's view is not proof either.
  const noCheck = runLines(built, [HA_FAILOVER[0], HA_FAILOVER[2], HA_FAILOVER[3], HA_FAILOVER[4]]);
  assert.equal(haTasks(noCheck).failover, false);
  const noFailback = runLines(drained, ["Resume-ClusterNode -Name HQ-FS01"]);
  assert.match(run(noFailback, "ps", "Get-ClusterGroup -Name FS-CL").text, /FS-CL\s+HQ-FS02\s+Online/);
});

// ---- Connect Servers to Shared Storage (iSCSI and Multipath I/O on HQ-FS01) ----

const IS_PROJECT = ["windows-administration", "enterprise-infrastructure", "enterprise-storage", "connect-servers-to-shared-storage"] as const;

function isTasks(state: MachineState) {
  return taskStates(findSimProject(...IS_PROJECT)!, state);
}

const IS_SERVICE = ["Set-Service -Name MSiSCSI -StartupType Automatic", "Start-Service -Name MSiSCSI"];
const IS_PORTAL = "New-IscsiTargetPortal -TargetPortalAddress 10.20.50.10";
const IS_MPIO = ["Install-WindowsFeature -Name Multipath-IO", "Enable-MSDSMAutomaticClaim -BusType iSCSI", "Restart-Computer"];
const IS_POLICY = "Set-MSDSMGlobalDefaultLoadBalancePolicy -Policy RR";
const IS_TARGET = "iqn.2008-05.com.stormline:hq-san01.fileservers";
const isConnect = (initiator: string, target: string, extra = "-IsMultipathEnabled $true") =>
  `Connect-IscsiTarget -NodeAddress ${IS_TARGET} -IsPersistent $true ${extra} -InitiatorPortalAddress ${initiator} -TargetPortalAddress ${target}`;
const IS_PATHS = [isConnect("10.20.50.21", "10.20.50.10"), isConnect("10.20.51.21", "10.20.51.10")];
const IS_VOLUME = ["Set-Disk -Number 2 -IsOffline $false", "Set-Disk -Number 2 -IsReadOnly $false", "Initialize-Disk -Number 2 -PartitionStyle GPT", "New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F", "Format-Volume -DriveLetter F -FileSystem NTFS -NewFileSystemLabel SharedData -Confirm:$false"];
const IS_FAILOVER = ['Disable-NetAdapter -Name "Storage1" -Confirm:$false', 'Enable-NetAdapter -Name "Storage1"', 'Disable-NetAdapter -Name "Storage2" -Confirm:$false', 'Enable-NetAdapter -Name "Storage2"'];
const IS_ALL = [...IS_SERVICE, IS_PORTAL, ...IS_MPIO, IS_POLICY, ...IS_PATHS, ...IS_VOLUME, ...IS_FAILOVER];
const isStart = () => createIscsiFileServer();

test("the shared storage project starts with nothing connected and the iSCSI cmdlets waiting for the service", () => {
  const state = isStart();
  assert.equal(state.hostname, "HQ-FS01");
  assert.equal(findSimProject(...IS_PROJECT)?.machine.id, "iscsi-file-server");
  assert.deepEqual(isTasks(state), { service: false, portal: false, mpio: false, policy: false, paths: false, volume: false, failover: false, restored: false });
  assert.match(run(state, "ps", "Get-IscsiTarget").text, /service has not been started/);
  assert.match(run(state, "ps", "(Get-InitiatorPort).NodeAddress").text, /service has not been started/);
  assert.doesNotMatch(run(state, "ps", "Get-Disk").text, /LUN/);
  assert.match(run(state, "ps", "Get-NetAdapter").text, /Storage1[\s\S]*Up[\s\S]*Storage2/);
  assert.match(run(state, "ps", "Get-MSDSMGlobalDefaultLoadBalancePolicy").text, /not recognized/);
  assert.match(run(state, "ps", "mpclaim -s -d").text, /not recognized/);
});

test("a learner who finishes the shared storage project passes every task, and F: shows as one iSCSI disk", () => {
  const done = runLines(isStart(), IS_ALL);
  assert.deepEqual(Object.values(isTasks(done)).every(Boolean), true, JSON.stringify(isTasks(done)));
  assert.match(run(done, "ps", "Get-IscsiSession").text, /IsConnected\s+: True/);
  assert.equal(run(done, "ps", "Get-IscsiSession").text.match(/IsPersistent\s+: True/g)?.length, 2);
  assert.match(run(done, "ps", "Get-Disk | Where-Object BusType -eq 'iSCSI'").text, /2\s+STORMLINE HQ-SAN01 LUN 0.*Online.*GPT\s+iSCSI/);
  assert.doesNotMatch(run(done, "ps", "Get-Disk").text, /\n3\s+STORMLINE/);
  assert.match(run(done, "ps", "Get-Volume -DriveLetter F").text, /F\s+SharedData\s+NTFS/);
  assert.match(run(done, "ps", "mpclaim -s -d").text, /MPIO Disk0\s+Disk 2\s+RR\s+Microsoft DSM/);
  assert.match(run(done, "ps", "mpclaim -s -d 0").text, /02 Paths, Round Robin/);
  assert.match(run(done, "ps", "Get-MSDSMGlobalDefaultLoadBalancePolicy").text, /RR/);
  assert.match(run(done, "ps", "Get-IscsiSession | Format-Table TargetNodeAddress, InitiatorPortalAddress, IsConnected").text, /10\.20\.51\.21/);
});

test("the iSCSI service, the portal and the target each have to be dealt with in order", () => {
  const started = runLines(isStart(), IS_SERVICE);
  assert.equal(isTasks(started).service, true);
  assert.match(run(started, "ps", "(Get-InitiatorPort).NodeAddress").text, /iqn\.1991-05\.com\.microsoft:hq-fs01\.corp\.example/);
  assert.equal(run(started, "ps", "Get-IscsiTarget").text.trim(), "");
  assert.match(run(started, "ps", IS_PATHS[0]).text, /Add the target portal/);
  assert.match(run(started, "ps", "New-IscsiTargetPortal -TargetPortalAddress 10.20.99.10").text, /connection to the specified target has failed/);
  const manual = runLines(isStart(), ["Start-Service -Name MSiSCSI"]);
  assert.equal(isTasks(manual).service, false);
  const portal = runLines(started, [IS_PORTAL]);
  assert.equal(isTasks(portal).portal, true);
  assert.match(run(portal, "ps", "Get-IscsiTarget").text, /iqn\.2008-05\.com\.stormline:hq-san01\.fileservers/);
  assert.match(run(portal, "ps", "Get-IscsiTargetPortal").text, /TargetPortalAddress\s+: 10\.20\.50\.10/);
  const piped = run(portal, "ps", "Get-IscsiTarget | Connect-IscsiTarget -IsPersistent $true");
  assert.match(piped.text, /IsConnected\s+: True/);
  assert.match(run(piped.state, "ps", "Get-IscsiSession").text, /InitiatorNodeAddress/);
});

test("a second path needs multipath enabled on every session and its own storage card", () => {
  const base = runLines(isStart(), [...IS_SERVICE, IS_PORTAL]);
  const first = runLines(base, [IS_PATHS[0]]);
  assert.match(run(first, "ps", IS_PATHS[0]).text, /already been logged in/);
  assert.match(run(first, "ps", isConnect("10.20.51.21", "10.20.51.10", "")).text, /already been logged in.*IsMultipathEnabled/);
  assert.match(run(first, "ps", isConnect("10.20.51.21", "10.20.50.10")).text, /no route to 10\.20\.50\.10/);
  assert.match(run(first, "ps", isConnect("10.20.99.9", "10.20.50.10")).text, /does not belong to a network card/);
  const plain = runLines(base, [isConnect("10.20.50.21", "10.20.50.10", "")]);
  assert.match(run(plain, "ps", IS_PATHS[1]).text, /every session to the target must use -IsMultipathEnabled/);
  const sameCard = run(first, "ps", isConnect("10.20.50.21", "10.20.50.10"));
  assert.match(sameCard.text, /already been logged in/);
  const tasks = isTasks(runLines(first, [IS_PATHS[1]]));
  assert.equal(tasks.paths, false, "no MPIO yet");
});

test("two paths without MPIO show the LUN twice and do not pass; MPIO after a restart makes it one disk", () => {
  const twice = runLines(isStart(), [...IS_SERVICE, IS_PORTAL, ...IS_PATHS]);
  const disks = run(twice, "ps", "Get-Disk").text;
  assert.match(disks, /\n2\s+STORMLINE/);
  assert.match(disks, /\n3\s+STORMLINE/);
  assert.equal(isTasks(twice).paths, false);
  assert.equal(isTasks(twice).volume, false);
  const installed = runLines(twice, ["Install-WindowsFeature -Name Multipath-IO", "Enable-MSDSMAutomaticClaim -BusType iSCSI"]);
  assert.match(run(installed, "ps", "Get-Disk").text, /\n3\s+STORMLINE/);
  assert.equal(isTasks(installed).mpio, false, "needs a restart");
  const restarted = runLines(installed, ["Restart-Computer"]);
  assert.doesNotMatch(run(restarted, "ps", "Get-Disk").text, /\n3\s+STORMLINE/);
  assert.equal(isTasks(restarted).mpio, true);
  assert.equal(isTasks(restarted).paths, true, "persistent sessions come back after the restart");
  assert.equal(isTasks(restarted).volume, false);
});

test("MPIO needs the feature, claiming and a restart, and only accepts real policies", () => {
  const feature = runLines(isStart(), ["Install-WindowsFeature -Name Multipath-IO"]);
  assert.match(run(feature, "ps", "Get-MSDSMAutomaticClaimSettings").text, /iSCSI\s+False/);
  assert.match(run(feature, "ps", "Enable-MSDSMAutomaticClaim -BusType SAS").text, /only claims iSCSI/);
  assert.match(run(feature, "ps", "Set-MSDSMGlobalDefaultLoadBalancePolicy -Policy Fast").text, /does not belong to the set/);
  assert.equal(isTasks(runLines(feature, ["Restart-Computer"])).mpio, false, "claiming was never turned on");
  const claimed = runLines(feature, ["Enable-MSDSMAutomaticClaim -BusType iSCSI"]);
  assert.match(run(claimed, "ps", "Get-MSDSMAutomaticClaimSettings").text, /iSCSI\s+True/);
  assert.equal(isTasks(claimed).mpio, false);
  assert.equal(isTasks(runLines(claimed, ["Restart-Computer"])).mpio, true);
  assert.equal(isTasks(runLines(feature, ["Set-MSDSMGlobalDefaultLoadBalancePolicy -Policy FOO"])).policy, false);
  assert.equal(isTasks(runLines(feature, [IS_POLICY])).policy, true);
});

test("the new LUN is offline and read-only, and formatting the wrong disk or the local D: does not pass", () => {
  const paths = runLines(isStart(), [...IS_SERVICE, IS_PORTAL, ...IS_MPIO, IS_POLICY, ...IS_PATHS]);
  assert.equal(isTasks(paths).paths, true);
  assert.match(run(paths, "ps", "Get-Disk").text, /2\s+STORMLINE HQ-SAN01 LUN 0.*Offline.*RAW\s+iSCSI/);
  assert.match(run(paths, "ps", "Initialize-Disk -Number 2 -PartitionStyle GPT").text, /offline/);
  assert.match(run(paths, "ps", "Initialize-Disk -Number 1 -PartitionStyle GPT").text, /already been initialized/);
  const online = runLines(paths, ["Set-Disk -Number 2 -IsOffline $false"]);
  assert.match(run(online, "ps", "Initialize-Disk -Number 2 -PartitionStyle GPT").text, /write protected/);
  const wrong = runLines(paths, [...IS_VOLUME, "Format-Volume -DriveLetter D -FileSystem NTFS -Confirm:$false"]);
  assert.equal(isTasks(wrong).volume, false, "D: was formatted");
  assert.equal(isTasks(runLines(paths, IS_VOLUME)).volume, true);
  const mbr = runLines(paths, ["Set-Disk -Number 2 -IsOffline $false", "Set-Disk -Number 2 -IsReadOnly $false", "Initialize-Disk -Number 2 -PartitionStyle MBR", "New-Partition -DiskNumber 2 -UseMaximumSize -DriveLetter F", "Format-Volume -DriveLetter F -FileSystem NTFS -Confirm:$false"]);
  assert.equal(isTasks(mbr).volume, false, "the LUN must be GPT");
});

test("failover only counts for a card taken down while F: is in use and the other path keeps it online", () => {
  const ready = runLines(isStart(), [...IS_SERVICE, IS_PORTAL, ...IS_MPIO, IS_POLICY, ...IS_PATHS]);
  const early = runLines(ready, ['Disable-NetAdapter -Name "Storage1" -Confirm:$false', 'Enable-NetAdapter -Name "Storage1"']);
  assert.equal(isTasks(early).failover, false, "no volume yet");
  const built = runLines(ready, IS_VOLUME);
  const down = runLines(built, ['Disable-NetAdapter -Name "Storage1" -Confirm:$false']);
  assert.match(run(down, "ps", "Get-NetAdapter").text, /Storage1\s.*Disabled/);
  assert.match(run(down, "ps", "Get-IscsiSession").text, /IsConnected\s+: False/);
  assert.match(run(down, "ps", "Get-Volume -DriveLetter F").text, /F\s+SharedData\s+NTFS/);
  assert.equal(isTasks(down).failover, false, "only one card tested so far");
  assert.equal(isTasks(down).restored, false);
  assert.match(run(down, "ps", "mpclaim -s -d 0").text, /01 Paths/);
  const both = runLines(down, ['Enable-NetAdapter -Name "Storage1"', 'Disable-NetAdapter -Name "Storage2" -Confirm:$false']);
  assert.equal(isTasks(both).failover, true);
  assert.equal(isTasks(both).restored, false, "Storage2 is still down");
  assert.equal(isTasks(runLines(both, ['Enable-NetAdapter -Name "Storage2"'])).restored, true);
  assert.match(run(built, "ps", "Disable-NetAdapter -Name Ethernet").text, /keeps its office network connection/);
  assert.match(run(built, "ps", "Disable-NetAdapter -Name Nope").text, /No MSFT_NetAdapter objects/);
});

test("with both cards down the volume disappears, and bringing a card back restores it", () => {
  const built = runLines(isStart(), [...IS_SERVICE, IS_PORTAL, ...IS_MPIO, IS_POLICY, ...IS_PATHS, ...IS_VOLUME]);
  const none = runLines(built, ['Disable-NetAdapter -Name "Storage1" -Confirm:$false', 'Disable-NetAdapter -Name "Storage2" -Confirm:$false']);
  assert.match(run(none, "ps", "Get-Volume -DriveLetter F").text, /No MSFT_Volume objects found/);
  assert.doesNotMatch(run(none, "ps", "Get-Disk").text, /LUN/);
  assert.match(run(none, "ps", "mpclaim -s -d").text, /No MPIO disks/);
  const back = runLines(none, ['Enable-NetAdapter -Name "Storage2"']);
  assert.match(run(back, "ps", "Get-Volume -DriveLetter F").text, /SharedData/);
  assert.match(run(back, "ps", "Get-Disk").text, /LUN/);
});

test("sessions that are not persistent are lost at a restart, and a manual iSCSI service leaves the volume offline", () => {
  const plainPaths = [isConnect("10.20.50.21", "10.20.50.10").replace("-IsPersistent $true", "-IsPersistent $false"), isConnect("10.20.51.21", "10.20.51.10").replace("-IsPersistent $true", "-IsPersistent $false")];
  const temporary = runLines(isStart(), [...IS_SERVICE, IS_PORTAL, ...IS_MPIO, IS_POLICY, ...plainPaths, ...IS_VOLUME]);
  assert.equal(isTasks(temporary).paths, false, "not persistent");
  const lost = runLines(temporary, ["Restart-Computer"]);
  assert.equal(run(lost, "ps", "Get-IscsiSession").text.trim(), "");
  assert.doesNotMatch(run(lost, "ps", "Get-Disk").text, /LUN/);
  const full = runLines(isStart(), IS_ALL);
  const again = runLines(full, ["Restart-Computer"]);
  assert.equal(Object.values(isTasks(again)).every(Boolean), true, JSON.stringify(isTasks(again)));
  const manual = runLines(isStart(), ["Start-Service -Name MSiSCSI", IS_PORTAL, ...IS_MPIO.slice(0, 2), IS_POLICY, ...IS_PATHS]);
  const rebooted = runLines(manual, ["Restart-Computer"]);
  assert.equal(findService(rebooted, "MSiSCSI")?.status, "Stopped");
  assert.doesNotMatch(run(rebooted, "ps", "Get-Disk").text, /LUN/);
  assert.match(run(rebooted, "ps", "Get-IscsiSession").text, /service has not been started/);
  const resumed = runLines(rebooted, ["Start-Service -Name MSiSCSI"]);
  assert.match(run(resumed, "ps", "Get-Disk").text, /LUN/);
});

test("the shared storage state survives being saved and loaded", () => {
  const done = runLines(isStart(), IS_ALL);
  const again = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.equal(Object.values(isTasks(again)).every(Boolean), true, JSON.stringify(isTasks(again)));
  assert.match(run(again, "ps", "Get-IscsiSession").text, /IsPersistent\s+: True/);
  const mid = JSON.parse(JSON.stringify(runLines(isStart(), [...IS_SERVICE, IS_PORTAL]))) as MachineState;
  assert.match(run(mid, "ps", "Get-IscsiTargetPortal").text, /10\.20\.50\.10/);
});

// ---- Restore a Deleted Folder and Fix Backups (module 44) ----

const BK_PROJECT = ["windows-administration", "enterprise-infrastructure", "backup-and-recovery", "restore-a-deleted-folder-and-fix-backups"] as const;
const bkTasks = (state: MachineState) => taskStates(findSimProject(...BK_PROJECT)!, state);
const bkStart = () => createBackupServer();
const BK_INSTALL = "Install-WindowsFeature -Name Windows-Server-Backup";
const BK_RESTORE = "wbadmin start recovery -version:12/17/2026-21:00 -itemType:File -items:D:\\Finance\\Budgets -recursive -restoreAllPermissions -quiet";
const BK_POLICY = "wbadmin enable backup -addtarget:E: -include:D: -schedule:21:00 -quiet";
const BK_SHADOW = ["vssadmin resize shadowstorage /for=D: /on=D: /maxsize=20%", "vssadmin create shadow /for=D:"];
const BK_TEST = "wbadmin start recovery -version:12/17/2026-21:00 -itemType:File -items:D:\\Finance\\Budgets -recoveryTarget:D:\\Restore -recursive -restoreAllPermissions -quiet";
const BK_RECORD = 'Set-Content -Path D:\\IT\\Restore-Test.txt -Value "2026-12-17 test restore of Finance Budgets from the 12/17/2026-21:00 backup into D:\\Restore. Files and permissions correct."';
const BK_ALL = [BK_INSTALL, BK_RESTORE, BK_POLICY, ...BK_SHADOW, BK_TEST, BK_RECORD];

test("the backup project starts with Finance\\Budgets deleted, three backups on E: and nothing else done", () => {
  const state = bkStart();
  assert.equal(findSimProject(...BK_PROJECT)?.machine.id, "backup-file-server");
  assert.deepEqual(Object.values(bkTasks(state)).filter(Boolean).length, 0);
  assert.match(run(state, "ps", "Test-Path D:\\Finance\\Budgets").text, /False/);
  assert.match(run(state, "cmd", "wbadmin get versions").text, /not recognized/);
  assert.match(run(state, "ps", "Get-WBSummary").text, /not recognized/);
  assert.match(run(state, "cmd", "vssadmin list shadows").text, /No items found/);
});

test("with the feature installed, wbadmin lists the three backups and the summary shows no schedule", () => {
  const state = runLines(bkStart(), [BK_INSTALL]);
  const versions = run(state, "cmd", "wbadmin get versions").text;
  assert.equal(versions.match(/Version identifier/g)?.length, 3);
  assert.match(versions, /12\/16\/2026-21:00[\s\S]*12\/17\/2026-21:00[\s\S]*12\/18\/2026-21:00/);
  const summary = run(state, "ps", "Get-WBSummary").text;
  assert.match(summary, /NumberOfVersions\s+: 3/);
  assert.match(summary, /NextBackupTime\s+: *\n/);
  assert.match(run(state, "ps", "Get-WBBackupSet").text, /VersionId\s+: 12\/17\/2026-21:00/);
});

test("a learner who finishes the backup project passes every task", () => {
  const done = runLines(bkStart(), BK_ALL);
  assert.deepEqual(Object.values(bkTasks(done)).every(Boolean), true, JSON.stringify(bkTasks(done)));
  assert.match(run(done, "ps", "Get-Content D:\\Finance\\Budgets\\FY2026-budget.xlsx").text, /approved by finance/);
  assert.match(run(done, "cmd", "vssadmin list shadowstorage").text, /\(20%\)/);
  assert.match(run(done, "ps", "Get-WBSummary").text, /NextBackupTime\s+: \d/);
});

test("restoring from the backup taken after the deletion fails, and the older backup restores a stale file", () => {
  const ready = runLines(bkStart(), [BK_INSTALL]);
  const latest = run(ready, "cmd", BK_RESTORE.replace("12/17", "12/18"));
  assert.match(latest.text, /not found in the backup/);
  assert.match(run(latest.state, "ps", "Test-Path D:\\Finance\\Budgets").text, /False/);
  const older = runLines(ready, [BK_RESTORE.replace("12/17", "12/16")]);
  assert.equal(bkTasks(older).restore, false);
  assert.match(run(older, "ps", "Get-Content D:\\Finance\\Budgets\\FY2026-budget.xlsx").text, /first version/);
});

test("a restore without -restoreAllPermissions brings the files back but not the folder's permissions", () => {
  const done = runLines(bkStart(), [BK_INSTALL, BK_RESTORE.replace(" -restoreAllPermissions", "")]);
  const tasks = bkTasks(done);
  assert.equal(tasks.restore, true);
  assert.equal(tasks.permissions, false);
  assert.match(run(done, "ps", "(Get-Acl D:\\Finance\\Budgets).Access | Format-Table IdentityReference").text, /./);
});

test("the Windows Server Backup cmdlets build a policy the same way wbadmin does", () => {
  const lines = [BK_INSTALL, "$policy = New-WBPolicy", '$spec = New-WBFileSpec -FileSpec "D:\\"', "Add-WBFileSpec -Policy $policy -FileSpec $spec", '$target = New-WBBackupTarget -VolumePath "E:"', "Add-WBBackupTarget -Policy $policy -Target $target", 'Set-WBSchedule -Policy $policy -Schedule ([datetime]"21:00")', "Set-WBPolicy -Policy $policy"];
  const done = runLines(bkStart(), lines);
  assert.equal(bkTasks(done).policy, true);
  assert.match(run(done, "ps", "Get-WBPolicy").text, /Schedule\s+: 21:00/);
});

test("a backup policy that backs up D: onto D:, or runs at the wrong time, does not pass", () => {
  const ready = runLines(bkStart(), [BK_INSTALL]);
  assert.match(run(ready, "cmd", "wbadmin enable backup -addtarget:D: -include:D: -schedule:21:00 -quiet").text, /cannot be one of the volumes/);
  const wrong = runLines(ready, ["wbadmin enable backup -addtarget:E: -include:D: -schedule:09:00 -quiet"]);
  assert.equal(bkTasks(wrong).policy, false);
  const ok = runLines(ready, [BK_POLICY]);
  assert.equal(bkTasks(ok).policy, true);
});

test("a one-time backup adds a version, and a restore of the PowerShell kind works with a backup set", () => {
  const ready = runLines(bkStart(), [BK_INSTALL, "wbadmin start backup -backupTarget:E: -include:D: -quiet"]);
  assert.equal(run(ready, "cmd", "wbadmin get versions").text.match(/Version identifier/g)?.length, 4);
  const done = runLines(ready, ['$set = Get-WBBackupSet | Where-Object VersionId -eq "12/17/2026-21:00"', 'Start-WBFileRecovery -BackupSet $set -SourcePath "D:\\Finance\\Budgets" -TargetPath "D:\\Restore" -Recursive -RestoreAllPermissions -Option CreateCopyIfExists']);
  assert.match(run(done, "ps", "Test-Path D:\\Restore\\Budgets\\FY2026-budget.xlsx").text, /True/);
  assert.equal(bkTasks(done).test, true);
});

test("shadow copies need both storage of at least 10% and a snapshot", () => {
  const storageOnly = runLines(bkStart(), ["vssadmin resize shadowstorage /for=D: /on=D: /maxsize=5%", "vssadmin create shadow /for=D:"]);
  assert.equal(bkTasks(storageOnly).shadow, false);
  const copyOnly = runLines(bkStart(), ['(Get-WmiObject -List Win32_ShadowCopy).Create("D:\\", "ClientAccessible")']);
  assert.match(run(copyOnly, "cmd", "vssadmin list shadows").text, /Shadow Copy ID/);
  assert.match(run(bkStart(), "cmd", "vssadmin list writers").text, /Writer name/);
  assert.equal(bkTasks(runLines(bkStart(), BK_SHADOW)).shadow, true);
});

test("a test restore needs the record, and the record must name the folder and the backup", () => {
  const tested = runLines(bkStart(), [BK_INSTALL, BK_TEST]);
  assert.equal(bkTasks(tested).test, true);
  assert.equal(bkTasks(tested).record, false);
  const vague = runLines(tested, ['Set-Content -Path D:\\IT\\Restore-Test.txt -Value "Looks fine."']);
  assert.equal(bkTasks(vague).record, false);
  const noPermissions = runLines(bkStart(), [BK_INSTALL, BK_TEST.replace(" -restoreAllPermissions", ""), BK_RECORD]);
  assert.equal(bkTasks(noPermissions).test, false);
});

test("the backup state survives being saved and loaded", () => {
  const done = JSON.parse(JSON.stringify(runLines(bkStart(), BK_ALL))) as MachineState;
  assert.equal(Object.values(bkTasks(done)).every(Boolean), true, JSON.stringify(bkTasks(done)));
});

// ---- Configure and Verify Endpoint Protection (module 53) ----

const EP_PROJECT = ["windows-administration", "windows-security-administration", "endpoint-protection", "configure-and-verify-endpoint-protection"] as const;
const epTasks = (state: MachineState) => taskStates(findSimProject(...EP_PROJECT)!, state);
const epStart = () => createSqlServer();
const EP_EICAR = "'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'";
const EP_FIX = [
  "Set-MpPreference -DisableRealtimeMonitoring $false",
  "Set-MpPreference -ScanScheduleDay 1 -ScanScheduleTime 03:00:00 -ScanParameters FullScan",
  "Set-MpPreference -ExclusionPath 'D:\\SQLData'",
  "Remove-MpPreference -ExclusionExtension '.exe'",
  "Set-MpPreference -SignatureUpdateInterval 24",
  "Update-MpSignature",
];
const EP_TEST = [`Set-Content -Path C:\\Users\\Public\\Downloads\\eicar.txt -Value ${EP_EICAR}`];
const EP_SCAN = ["Start-MpScan -ScanType FullScan", "Remove-MpThreat"];
const EP_RECORD = 'Set-Content -Path C:\\IT\\Endpoint-Test.txt -Value "SQL01: the EICAR test file written to C:\\Users\\Public\\Downloads was blocked and quarantined by real-time protection. A full scan then found Wacatac in Downloads and Remove-MpThreat removed it."';
const epAll = () => setTamperProtection(runLines(epStart(), [...EP_FIX, ...EP_TEST, ...EP_SCAN, EP_RECORD]), true);

test("the endpoint project starts on SQL01 with the drifted settings and nothing done", () => {
  const state = epStart();
  assert.equal(findSimProject(...EP_PROJECT)?.machine.id, "sql-endpoint-server");
  assert.equal(Object.values(epTasks(state)).filter(Boolean).length, 0);
  const status = run(state, "ps", "Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureLastUpdated, AMRunningMode").text;
  assert.match(status, /RealTimeProtectionEnabled\s+: False/);
  assert.match(status, /AntivirusSignatureLastUpdated\s+: 12\/12\/2026 4:40:00 PM/);
  assert.match(status, /AMRunningMode\s+: Normal/);
  assert.match(run(state, "ps", "(Get-MpPreference).ExclusionPath").text, /^C:\\\nD:\\Shares$/);
  assert.match(run(state, "ps", "Get-MpPreference | Select-Object DisableRealtimeMonitoring, ScanScheduleDay").text, /DisableRealtimeMonitoring ScanScheduleDay\n-+ -+\nTrue\s+2/);
  assert.match(run(state, "ps", "Get-MpComputerStatus | Select-Object IsTamperProtected, RealTimeProtectionEnabled").text, /False\s+False/);
});

test("a learner who finishes the endpoint project passes every task", () => {
  const done = epAll();
  assert.deepEqual(Object.values(epTasks(done)).every(Boolean), true, JSON.stringify(epTasks(done)));
  assert.match(run(done, "ps", "Get-MpThreat | Select-Object ThreatName, IsActive").text, /Virus:DOS\/EICAR_Test_File\s+False/);
  assert.match(run(done, "ps", "Get-MpThreat | Select-Object ThreatName, IsActive").text, /Trojan:Win32\/Wacatac\.B!ml\s+False/);
  assert.match(run(done, "ps", "Get-MpComputerStatus | Select-Object -ExpandProperty IsTamperProtected").text, /True/);
  assert.match(run(done, "ps", "(Get-MpPreference).ScanScheduleTime").text, /03:00:00/);
});

test("with real-time protection on, writing the EICAR file is blocked and the file is quarantined", () => {
  const ready = runLines(epStart(), ["Set-MpPreference -DisableRealtimeMonitoring $false", "Set-MpPreference -ExclusionPath 'D:\\SQLData'"]);
  const result = run(ready, "ps", EP_TEST[0]);
  assert.match(result.text, /Set-Content : Operation did not complete successfully because the file contains a virus/);
  assert.match(run(result.state, "ps", "Test-Path C:\\Users\\Public\\Downloads\\eicar.txt").text, /False/);
  const threat = run(result.state, "ps", "Get-MpThreat").text;
  assert.match(threat, /ThreatName\s+: Virus:DOS\/EICAR_Test_File/);
  assert.match(threat, /IsActive\s+: False/);
  assert.match(threat, /Resources\s+: \{file:_C:\\Users\\Public\\Downloads\\eicar\.txt\}/);
  assert.match(run(result.state, "ps", "Get-MpThreatDetection | Select-Object InitialDetectionTime, ProcessName, Resources").text, /powershell\.exe/);
  const events = run(result.state, "ps", "Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117} -MaxEvents 10").text;
  assert.match(events, /1116/);
  assert.match(events, /1117/);
});

test("the common mistakes do not pass: excluding C:\\, leaving real-time off and testing without it", () => {
  // The EICAR test while C:\ is still excluded, or real-time protection is still off, is not caught.
  const excluded = runLines(epStart(), ["Set-MpPreference -DisableRealtimeMonitoring $false", ...EP_TEST]);
  assert.equal(epTasks(excluded).eicar, false);
  assert.match(run(excluded, "ps", "Test-Path C:\\Users\\Public\\Downloads\\eicar.txt").text, /True/);
  const off = runLines(epStart(), ["Set-MpPreference -ExclusionPath 'D:\\SQLData'", ...EP_TEST]);
  assert.equal(epTasks(off).eicar, false);
  // A scan with real-time off still finds the test file once the exclusions are right.
  const scanned = runLines(off, ["Start-MpScan -ScanType FullScan"]);
  assert.equal(epTasks(scanned).eicar, true);
  assert.equal(epTasks(scanned).cleanup, false);
});

test("exclusions: an extension or process exclusion, or a second path, fails the standard", () => {
  const base = runLines(epStart(), ["Set-MpPreference -ExclusionPath 'D:\\SQLData'", "Set-MpPreference -ExclusionExtension @()"]);
  assert.equal(epTasks(runLines(epStart(), ["Set-MpPreference -ExclusionPath 'D:\\SQLData'"])).exclusions, false);
  assert.equal(epTasks(runLines(epStart(), EP_FIX)).exclusions, true);
  assert.equal(epTasks(runLines(epStart(), [...EP_FIX, "Add-MpPreference -ExclusionPath 'C:\\Users'"])).exclusions, false);
  assert.equal(epTasks(runLines(epStart(), [...EP_FIX, "Add-MpPreference -ExclusionProcess 'sqlservr.exe'"])).exclusions, false);
  assert.equal(epTasks(runLines(epStart(), [...EP_FIX, "Add-MpPreference -ExclusionPath 'D:\\Shares'", "Remove-MpPreference -ExclusionPath 'D:\\Shares'"])).exclusions, true);
  assert.equal(epTasks(runLines(epStart(), [...EP_FIX, "Remove-MpPreference -ExclusionPath 'd:\\sqldata\\'"])).exclusions, false);
  assert.match(run(runLines(epStart(), EP_FIX), "ps", "(Get-MpPreference).ExclusionPath").text, /^D:\\SQLData$/);
  assert.equal(base.defender!.exclusionPath.length, 1);
});

test("the scan schedule needs a full scan on Sunday at 3 AM: the wrong day, time or type does not pass", () => {
  const set = (args: string) => epTasks(runLines(epStart(), [`Set-MpPreference ${args}`])).schedule;
  assert.equal(set("-ScanScheduleDay 1 -ScanScheduleTime 03:00:00 -ScanParameters FullScan"), true);
  assert.equal(set("-ScanScheduleDay Sunday -ScanScheduleTime 3:00 -ScanParameters 2"), true);
  assert.equal(set("-ScanScheduleDay 7 -ScanScheduleTime 03:00:00 -ScanParameters FullScan"), false);
  assert.equal(set("-ScanScheduleDay 0 -ScanScheduleTime 03:00:00 -ScanParameters QuickScan"), false);
  assert.equal(set("-ScanScheduleDay 1 -ScanScheduleTime 15:00:00 -ScanParameters FullScan"), false);
  assert.match(run(epStart(), "ps", "Set-MpPreference -ScanScheduleDay Someday").text, /Cannot process argument transformation on parameter 'ScanScheduleDay'/);
  assert.match(run(epStart(), "ps", "Set-MpPreference -ScanScheduleTime noon").text, /ScanScheduleTime/);
});

test("signatures need an update and a daily or faster check", () => {
  assert.equal(epTasks(runLines(epStart(), ["Update-MpSignature"])).signatures, false);
  assert.equal(epTasks(runLines(epStart(), ["Set-MpPreference -SignatureUpdateInterval 24"])).signatures, false);
  assert.equal(epTasks(runLines(epStart(), ["Update-MpSignature", "Set-MpPreference -SignatureUpdateInterval 48"])).signatures, false);
  const done = runLines(epStart(), ["Update-MpSignature", "Set-MpPreference -SignatureUpdateInterval 8"]);
  assert.equal(epTasks(done).signatures, true);
  assert.match(run(done, "ps", "Get-MpComputerStatus | Select-Object -ExpandProperty AntivirusSignatureAge").text, /^0$/);
  assert.match(run(epStart(), "ps", "Get-MpComputerStatus | Select-Object -ExpandProperty AntivirusSignatureAge").text, /^\d+$/);
});

test("tamper protection cannot be turned on by PowerShell, and it blocks turning protection off", () => {
  const tried = runLines(epStart(), ["Set-MpPreference -DisableTamperProtection $false", "reg add \"HKLM\\SOFTWARE\\Microsoft\\Windows Defender\\Features\" /v TamperProtection /t REG_DWORD /d 5 /f"]);
  assert.equal(epTasks(tried).tamper, false);
  assert.match(run(epStart(), "ps", "Set-MpPreference -DisableTamperProtection $false").text, /A parameter cannot be found that matches parameter name 'disabletamperprotection'/);
  // Only the Windows Security setting turns it on, and then Set-MpPreference cannot switch real-time protection off.
  const on = setTamperProtection(runLines(epStart(), ["Set-MpPreference -DisableRealtimeMonitoring $false"]), true);
  assert.equal(epTasks(on).tamper, true);
  const blocked = run(on, "ps", "Set-MpPreference -DisableRealtimeMonitoring $true");
  assert.equal(blocked.text, "");
  assert.match(run(blocked.state, "ps", "Get-MpPreference | Select-Object -ExpandProperty DisableRealtimeMonitoring").text, /False/);
  assert.match(run(blocked.state, "ps", "Get-MpComputerStatus | Select-Object IsTamperProtected, RealTimeProtectionEnabled").text, /True\s+True/);
  // With tamper protection off the same command works, which is the drift the ticket describes.
  const open = run(runLines(epStart(), ["Set-MpPreference -DisableRealtimeMonitoring $false"]), "ps", "Set-MpPreference -DisableRealtimeMonitoring $true");
  assert.equal(open.state.defender!.realTime, false);
});

test("a scan finds the threat a C:\\ exclusion was hiding, and only Remove-MpThreat cleans it", () => {
  const hidden = runLines(epStart(), ["Set-MpPreference -DisableRealtimeMonitoring $false", "Start-MpScan -ScanType FullScan"]);
  assert.match(run(hidden, "ps", "Get-MpThreat").text, /^$/);
  const fixed = runLines(epStart(), [...EP_FIX, "Start-MpScan -ScanType QuickScan"]);
  assert.match(run(fixed, "ps", "Get-MpThreat | Select-Object ThreatName, IsActive").text, /Trojan:Win32\/Wacatac\.B!ml\s+True/);
  assert.equal(epTasks(fixed).cleanup, false);
  assert.match(run(fixed, "ps", "Test-Path C:\\Users\\Public\\Downloads\\invoice_1209.exe").text, /True/);
  const removed = runLines(fixed, ["Remove-MpThreat"]);
  assert.equal(epTasks(removed).cleanup, true);
  assert.match(run(removed, "ps", "Test-Path C:\\Users\\Public\\Downloads\\invoice_1209.exe").text, /False/);
  // A custom scan of a folder does not look elsewhere.
  const custom = runLines(epStart(), [...EP_FIX, "Start-MpScan -ScanType CustomScan -ScanPath D:\\Shares"]);
  assert.match(run(custom, "ps", "Get-MpThreat").text, /^$/);
  assert.match(run(epStart(), "ps", "Start-MpScan -ScanType CustomScan").text, /-ScanPath/);
  assert.match(run(epStart(), "ps", "Start-MpScan -ScanType Weekly").text, /ScanType/);
});

test("excluding the EICAR folder to stop the alert leaves the standard failing", () => {
  const hushed = runLines(epStart(), [...EP_FIX, "Add-MpPreference -ExclusionPath 'C:\\Users\\Public\\Downloads'"]);
  assert.equal(epTasks(hushed).exclusions, false);
  const after = runLines(hushed, EP_TEST);
  assert.equal(epTasks(after).eicar, false);
});

test("the record must name the machine, the test file and the quarantine", () => {
  const tested = runLines(epStart(), [...EP_FIX, ...EP_TEST]);
  assert.equal(epTasks(tested).record, false);
  assert.equal(epTasks(runLines(tested, ['Set-Content -Path C:\\IT\\Endpoint-Test.txt -Value "All good, protection works fine on this server."'])).record, false);
  assert.equal(epTasks(runLines(tested, [EP_RECORD])).record, true);
  assert.equal(epTasks(runLines(epStart(), [EP_RECORD])).record, false);
});

test("the endpoint state survives being saved and loaded", () => {
  const done = JSON.parse(JSON.stringify(epAll())) as MachineState;
  assert.equal(Object.values(epTasks(done)).every(Boolean), true, JSON.stringify(epTasks(done)));
  const mid = JSON.parse(JSON.stringify(runLines(epStart(), EP_FIX))) as MachineState;
  assert.equal(epTasks(mid).exclusions, true);
  assert.match(run(mid, "ps", "Get-MpPreference | Select-Object -ExpandProperty ExclusionPath").text, /D:\\SQLData/);
});

test("Windows Security opens from the command line and the Start menu entry exists for the endpoint machine", () => {
  const result = ps(epStart(), "C:\\", "start windowsdefender:");
  assert.equal(result.launch?.kind, "windows-security");
  assert.equal(epStart().defender !== undefined, true);
});

// ---------------------------------------------------------------- VMware project (module 40)

const VMWARE_PROJECT = ["windows-administration", "enterprise-infrastructure", "vmware-administration", "take-over-a-vmware-environment"] as const;

function vmRun(state: MachineState, line: string) {
  const result = ps(state, "C:\\Users\\Administrator", line);
  return { state: result.state, text: textOf(result.lines) };
}

function vmRunAll(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => vmRun(current, line).state, state);
}

function vmTasks(state: MachineState) {
  const project = findSimProject(...VMWARE_PROJECT);
  assert.ok(project);
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const FIX_ESX02 = [
  "Connect-VIServer -Server 192.0.2.57",
  "Get-VMHostNetworkAdapter -VMHost esx02.example.com -Name vmk0 | Set-VMHostNetworkAdapter -IP 192.0.2.22 -SubnetMask 255.255.255.0 -Confirm:$false",
];
const OLD_SNAPSHOTS = "Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-7) } | Remove-Snapshot -Confirm:$false";
const NOTE = 'Set-Content -Path C:\\Users\\Administrator\\Desktop\\vmware-notes.txt -Value "Hosts: esx01, esx02. Datastores: DS01, DS02, DS03. Removed old snapshots, moved app01 to DS02."';

test("VMware project starts with esx02 down, DS01 nearly full and nothing done", () => {
  const state = createVmwareAdminServer();
  assert.equal(Object.values(vmTasks(state)).some(Boolean), false);
  assert.equal(vmRun(state, "Get-VMHost").text, "Get-VMHost : You are not currently connected to any servers. Please connect first using a Connect-VIServer or Connect-CIServer cmdlet.");
});

test("VMware: Connect-VIServer, Get-VMHost and Get-Datastore print PowerCLI tables", () => {
  let state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  const hosts = vmRun(state, "Get-VMHost");
  assert.match(hosts.text, /Name\s+ConnectionState\s+PowerState\s+NumCpu\s+MemoryTotalGB\s+Version/);
  assert.match(hosts.text, /esx01\.example\.com\s+Connected/);
  assert.match(hosts.text, /esx02\.example\.com\s+NotResponding/);
  const stores = vmRun(state, "Get-Datastore | Sort-Object FreeSpaceGB");
  assert.match(stores.text, /DS01\s+120\s+1000/);
  assert.ok(stores.text.indexOf("DS03") < stores.text.indexOf("DS01") && stores.text.indexOf("DS01") < stores.text.indexOf("DS02"));
  assert.match(vmRun(state, "Get-Datastore -Name DS09").text, /Datastore with name 'DS09' was not found/);
  state = vmRun(state, "Get-Cluster").state;
  assert.equal(vmTasks(state).vcenter, true);
});

test("VMware: Get-Snapshot lists age and size, Where-Object filters old ones", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  const all = vmRun(state, "Get-VM | Get-Snapshot | Select-Object VM, Name, Created, SizeGB | Sort-Object Created");
  assert.match(all.text, /sql01\s+Pre-upgrade\s+\d+\/\d+\/2026/);
  assert.match(all.text, /web01\s+Test change\s+\d+\/\d+\/2026 .*\s3\s*$/m);
  const old = vmRun(state, "Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-7) } | Select-Object VM, Name, SizeGB");
  assert.doesNotMatch(old.text, /web01/);
  assert.match(old.text, /file01/);
  assert.match(vmRun(state, "Get-Snapshot -VM nothere").text, /VM with name 'nothere' was not found/);
});

test("VMware: esx02 is fixed by giving its management adapter the address in DNS, from the host itself", () => {
  const base = createVmwareAdminServer();
  // vCenter cannot reach it, and its DNS name does not answer.
  const viaName = vmRun(base, "Connect-VIServer -Server esx02.example.com");
  assert.match(viaName.text, /did not respond/);
  const viaVcenter = vmRunAll(base, ["Connect-VIServer -Server vcenter.example.com"]);
  assert.match(vmRun(viaVcenter, "Get-VMHostNetworkAdapter -VMHost esx02.example.com").text, /not responding/);
  // Directly at the DHCP address it can be changed.
  const direct = vmRun(base, "Connect-VIServer -Server 192.0.2.57");
  assert.match(vmRun(direct.state, "Get-VMHostNetworkAdapter | Format-List").text, /DhcpEnabled\s*: True/);
  const fixed = vmRunAll(base, FIX_ESX02);
  assert.equal(vmTasks(fixed).host, true);
  const again = vmRun(vmRun(fixed, "Connect-VIServer -Server vcenter.example.com").state, "Get-VMHost");
  assert.match(again.text, /esx02\.example\.com\s+Connected/);
  // A different static address does not match DNS, so vCenter still cannot find the host.
  const wrong = vmRunAll(base, ["Connect-VIServer -Server 192.0.2.57", "Get-VMHostNetworkAdapter | Set-VMHostNetworkAdapter -IP 192.0.2.57 -SubnetMask 255.255.255.0"]);
  assert.equal(vmTasks(wrong).host, false);
  assert.match(vmRun(base, "Connect-VIServer -Server 192.0.2.57 | Set-VMHostNetworkAdapter").text, /VirtualNic/);
});

test("VMware: removing the biggest snapshot first fails on a full DS01 and changes nothing for that VM", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  const first = vmRun(state, OLD_SNAPSHOTS);
  assert.match(first.text, /Insufficient space on datastore 'DS01'.*Pre-upgrade.*142 GB needed, 120 GB free/);
  assert.equal(first.state.vsphere?.snapshots.some((snap) => snap.name === "Pre-upgrade"), true);
  assert.equal(first.state.vsphere?.snapshots.some((snap) => snap.name === "Before patching"), false);
  assert.equal(vmTasks(first.state).snapshots, false);
  const second = vmRun(first.state, OLD_SNAPSHOTS);
  assert.equal(second.text, "");
  assert.equal(vmTasks(second.state).snapshots, true);
  assert.equal(second.state.vsphere?.snapshots.length, 1);
  assert.match(vmRun(second.state, "Get-Datastore -Name DS01").text, /DS01\s+322\s+1000/);
});

test("VMware: removing everything, or nothing, does not complete the snapshot task", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  const everything = vmRunAll(state, ["Get-VM | Get-Snapshot | Where-Object Name -like 'B*' | Remove-Snapshot -Confirm:$false"]);
  assert.equal(vmTasks(everything).snapshots, false);
  const all = vmRunAll(state, ["Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-3) } | Remove-Snapshot -Confirm:$false", "Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-3) } | Remove-Snapshot -Confirm:$false"]);
  assert.equal(all.vsphere?.snapshots.length, 0);
  assert.equal(vmTasks(all).snapshots, false);
  assert.equal(vmTasks(state).snapshots, false);
});

test("VMware: variables hold objects, and Get-VM understands datastores", () => {
  let state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  state = vmRun(state, "$old = Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-7) }").state;
  assert.match(vmRun(state, "$old | Select-Object VM, Name, SizeGB").text, /sql01\s+Pre-upgrade\s+142/);
  const onStore = vmRun(state, "Get-Datastore -Name DS01 | Get-VM | Select-Object Name, UsedSpaceGB | Sort-Object UsedSpaceGB -Descending");
  assert.ok(onStore.text.indexOf("sql01") < onStore.text.indexOf("app01"));
  assert.equal(vmTasks(onStore.state).datastores, true);
  assert.match(vmRun(state, "Get-VM | Select-Object Name, Bogus").text, /cannot be found/);
  assert.match(vmRun(state, "Get-VM | Select-Object @{N='X';E={1}}").text, /not supported/);
});

test("VMware: consolidation is reported and then fixed with ConsolidateVMDisks", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  assert.equal(vmRun(state, "(Get-VM -Name file01).ExtensionData.Runtime.ConsolidationNeeded").text, "True");
  assert.equal(vmRun(state, "(Get-VM -Name app01).ExtensionData.Runtime.ConsolidationNeeded").text, "False");
  assert.equal(vmTasks(state).consolidate, false);
  const done = vmRun(state, "(Get-VM -Name file01).ExtensionData.ConsolidateVMDisks()").state;
  assert.equal(vmTasks(done).consolidate, true);
  assert.equal(vmRun(done, "(Get-VM -Name file01).ExtensionData.Runtime.ConsolidationNeeded").text, "False");
});

test("VMware: Move-VM is a Storage vMotion that needs room and leaves the VM running", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  assert.match(vmRun(state, "Move-VM -VM sql01 -Datastore DS03").text, /Insufficient space on datastore 'DS03'/);
  assert.match(vmRun(state, "Move-VM -VM app01 -Datastore DS01").text, /already on datastore/);
  assert.match(vmRun(state, "Move-VM -VM app01 -Datastore DS99").text, /Datastore with name 'DS99' was not found/);
  const moved = vmRun(state, "Move-VM -VM app01 -Datastore (Get-Datastore -Name DS02)");
  assert.match(moved.text, /app01\s+PoweredOn/);
  assert.equal(moved.state.vsphere?.vms.find((vm) => vm.name === "app01")?.datastore, "DS02");
  assert.equal(vmTasks(moved.state).move, true);
  // The snapshot size counts, so sql01 with its snapshot (472 GB) would leave DS02 under 20% free.
  const heavy = vmRun(state, "Move-VM -VM sql01 -Datastore DS02");
  assert.equal(heavy.state.vsphere?.vms.find((vm) => vm.name === "sql01")?.datastore, "DS02");
  assert.equal(vmTasks(heavy.state).move, false);
  // A powered-off VM is not "moved while running".
  assert.equal(vmTasks(vmRun(state, "Move-VM -VM web-old -Datastore DS02").state).move, false);
});

test("VMware: maintenance mode waits while VMs are running, and a host that is down cannot enter it", () => {
  const state = vmRun(createVmwareAdminServer(), "Connect-VIServer -Server vcenter.example.com").state;
  assert.match(vmRun(state, "Set-VMHost -VMHost esx01.example.com -State Maintenance").text, /still running on it \(sql01, app01, file01, web01, rpt01\)/);
  assert.match(vmRun(state, "Set-VMHost -VMHost esx02.example.com -State Maintenance").text, /not responding/);
  const fixed = vmRun(vmRunAll(createVmwareAdminServer(), FIX_ESX02), "Connect-VIServer -Server vcenter.example.com").state;
  assert.match(vmRun(fixed, "Set-VMHost -VMHost esx02.example.com -State Maintenance").text, /Maintenance/);
  assert.match(vmRun(fixed, "Move-VM -VM app01 -Destination esx02.example.com").text, /app01/);
});

test("VMware: documenting needs a real note that names the hosts, datastores and snapshots", () => {
  const state = createVmwareAdminServer();
  assert.equal(vmTasks(state).document, false);
  assert.equal(vmTasks(vmRun(state, 'Set-Content -Path C:\\Users\\Administrator\\Desktop\\a.txt -Value "esx01 esx02"').state).document, false);
  assert.equal(vmTasks(vmRun(state, NOTE).state).document, true);
  const piped = vmRun(vmRun(state, "Connect-VIServer -Server vcenter.example.com").state, "Get-VMHost | Out-File C:\\Users\\Administrator\\Desktop\\hosts.txt");
  assert.match(vmRun(piped.state, "Get-Content C:\\Users\\Administrator\\Desktop\\hosts.txt").text, /esx01\.example\.com\s+Connected/);
});

test("VMware: a learner completing the whole project finishes every task and keeps it after a reload", () => {
  const steps = [
    ...FIX_ESX02,
    "Connect-VIServer -Server vcenter.example.com",
    "Get-VMHost",
    "Get-Cluster",
    "Get-Datastore | Sort-Object FreeSpaceGB",
    "Get-Datastore -Name DS01 | Get-VM | Select-Object Name, UsedSpaceGB, ProvisionedSpaceGB",
    "Get-VM | Get-Snapshot | Select-Object VM, Name, Created, SizeGB",
    OLD_SNAPSHOTS,
    OLD_SNAPSHOTS,
    "(Get-VM -Name file01).ExtensionData.ConsolidateVMDisks()",
    "Move-VM -VM app01 -Datastore DS02",
    NOTE,
  ];
  const done = vmRunAll(createVmwareAdminServer(), steps);
  assert.deepEqual(Object.values(vmTasks(done)), Array(7).fill(true));
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(vmTasks(reloaded)), Array(7).fill(true));
  assert.match(vmRun(reloaded, "Get-VM").text, /sql01\s+PoweredOn/);
});

// ---------------------------------------------------------------- Forest recovery project (module 46)

const FOREST_PROJECT = ["windows-administration", "enterprise-infrastructure", "active-directory-forest-recovery", "recover-the-forest-after-ransomware"] as const;
const FOREST_DN = (name: string) => `CN=${name},CN=Servers,CN=Default-First-Site-Name,CN=Sites,CN=Configuration,DC=contoso,DC=com`;
const FOREST_SECRET = "(ConvertTo-SecureString -AsPlainText (New-Guid).Guid -Force)";

function forestSteps(state: MachineState, steps: { shell: "ps" | "cmd"; line: string }[]) {
  return steps.reduce((current, step) => run(current, step.shell, step.line).state, state);
}

const FOREST_ISOLATE = { shell: "ps" as const, line: "Disable-NetAdapter -Name Ethernet -Confirm:$false" };
const FOREST_RESTORE = [
  { shell: "cmd" as const, line: "wbadmin start systemstaterecovery -version:12/09/2026-02:00 -machine:DC02 -quiet" },
  { shell: "cmd" as const, line: "wbadmin start systemstaterecovery -version:12/09/2026-02:00 -machine:EMEA-DC02 -quiet" },
];
const FOREST_ROLES = [
  { shell: "ps" as const, line: "Move-ADDirectoryServerOperationMasterRole -Identity DC02 -OperationMasterRole 0,1,2,3,4 -Force" },
  { shell: "ps" as const, line: "Move-ADDirectoryServerOperationMasterRole -Identity EMEA-DC02 -OperationMasterRole 0,1,2 -Force" },
];
const FOREST_CLEAN = ["DC01", "DC03", "EMEA-DC01", "EMEA-DC03"].map((name) => ({ shell: "ps" as const, line: `Remove-ADObject -Identity "${FOREST_DN(name)}" -Recursive -Confirm:$false` }));
const FOREST_RESET = [
  { shell: "ps" as const, line: `Set-ADAccountPassword -Identity krbtgt -Reset -NewPassword ${FOREST_SECRET}` },
  { shell: "ps" as const, line: `Set-ADAccountPassword -Identity krbtgt -Reset -NewPassword ${FOREST_SECRET} -Server EMEA-DC02` },
];
const FOREST_WAIT = { shell: "ps" as const, line: "Start-Sleep -Seconds 36000" };
const FOREST_BOOK = {
  shell: "ps" as const,
  line: "Set-Content -Path C:\\Recovery\\runbook.txt -Value 'Isolated the host first. Restore of both domains took 40 minutes. Seize of the five roles took 5 minutes. krbtgt reset twice per domain took 10 hours.'",
};

function forestTasks(state: MachineState) {
  const project = findSimProject(...FOREST_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("forest recovery project is registered and starts with nothing done", () => {
  const project = findSimProject(...FOREST_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "DC02");
  assert.deepEqual(Object.values(forestTasks(state)), [false, false, false, false, false]);
  assert.match(run(state, "ps", "Get-NetAdapter").text, /Ethernet\s+Microsoft Hyper-V Network Adapter\s+5\s+Up/);
});

test("forest recovery: nothing in the directory answers before a restore", () => {
  const state = findSimProject(...FOREST_PROJECT)!.machine.create();
  assert.match(run(state, "ps", "Get-ADDomainController -Filter *").text, /Unable to find a default server with Active Directory Web Services running/);
  assert.match(run(state, "cmd", "netdom query fsmo").text, /could not be contacted/);
  assert.match(run(state, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity DC02 -OperationMasterRole 0 -Force").text, /Unable to find a default server/);
  assert.match(run(state, "ps", "Get-ADUser krbtgt -Properties PasswordLastSet").text, /Unable to find a default server/);
});

test("forest recovery: wbadmin lists the backups and rejects an unknown version", () => {
  const state = findSimProject(...FOREST_PROJECT)!.machine.create();
  const versions = run(state, "cmd", "wbadmin get versions").text;
  assert.match(versions, /Version identifier: 12\/18\/2026-02:00/);
  assert.match(versions, /Version identifier: 12\/09\/2026-02:00/);
  assert.match(versions, /Version identifier: 11\/11\/2026-02:00/);
  assert.match(run(state, "cmd", "wbadmin start systemstaterecovery -version:01/01/2020-02:00 -quiet").text, /version identifier .* is not valid/);
});

test("forest recovery: restoring on the production network or from the infected backup does not count", () => {
  const start = findSimProject(...FOREST_PROJECT)!.machine.create();
  const connected = forestSteps(start, FOREST_RESTORE);
  assert.equal(forestTasks(connected).restore, false);
  const infected = forestSteps(start, [FOREST_ISOLATE, ...FOREST_RESTORE.map((step) => ({ ...step, line: step.line.replace("12/09/2026", "12/18/2026") }))]);
  assert.equal(forestTasks(infected).restore, false);
  const half = forestSteps(start, [FOREST_ISOLATE, FOREST_RESTORE[0]]);
  assert.equal(forestTasks(half).restore, false);
  // Restoring again from a clean backup with the adapter off fixes it.
  const fixed = forestSteps(connected, [FOREST_ISOLATE, ...FOREST_RESTORE]);
  assert.equal(forestTasks(fixed).restore, true);
  // The older clean backup is also acceptable.
  const older = forestSteps(start, [FOREST_ISOLATE, ...FOREST_RESTORE.map((step) => ({ ...step, line: step.line.replace("12/09/2026-02:00", "11/11/2026-02:00") }))]);
  assert.equal(forestTasks(older).restore, true);
});

test("forest recovery: roles are seized only with -Force, only on a restored domain controller and only in the right domain", () => {
  const start = findSimProject(...FOREST_PROJECT)!.machine.create();
  const restored = forestSteps(start, [FOREST_ISOLATE, ...FOREST_RESTORE]);
  assert.match(run(restored, "cmd", "netdom query fsmo").text, /Schema master\s+DC01\.contoso\.com/);
  const transfer = run(restored, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity DC02 -OperationMasterRole 0,1,2,3,4");
  assert.match(transfer.text, /cannot be transferred\. Seize it with -Force/);
  assert.equal(forestTasks(transfer.state).roles, false);
  const child = run(restored, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity EMEA-DC02 -OperationMasterRole 3 -Force");
  assert.match(child.text, /exists only in the forest root domain/);
  const dead = run(restored, "ps", "Move-ADDirectoryServerOperationMasterRole -Identity DC01 -OperationMasterRole 0 -Force");
  assert.match(dead.text, /not a working domain controller/);
  const onlyRoot = forestSteps(restored, [FOREST_ROLES[0]]);
  assert.equal(forestTasks(onlyRoot).roles, false);
  const seized = forestSteps(restored, FOREST_ROLES);
  assert.equal(forestTasks(seized).roles, true);
  assert.match(run(seized, "cmd", "netdom query fsmo").text, /Schema master\s+DC02\.contoso\.com/);
  assert.match(run(seized, "cmd", "netdom query fsmo /domain:emea.contoso.com").text, /PDC\s+EMEA-DC02\.emea\.contoso\.com/);
});

test("forest recovery: metadata cleanup needs -Recursive, spares the restored controller and removes only the dead ones", () => {
  const restored = forestSteps(findSimProject(...FOREST_PROJECT)!.machine.create(), [FOREST_ISOLATE, ...FOREST_RESTORE]);
  assert.match(run(restored, "ps", `Remove-ADObject -Identity "${FOREST_DN("DC01")}" -Confirm:$false`).text, /only on a leaf object/);
  assert.match(run(restored, "ps", `Remove-ADObject -Identity "${FOREST_DN("DC02")}" -Recursive -Confirm:$false`).text, /still in use/);
  assert.match(run(restored, "ps", `Remove-ADObject -Identity "${FOREST_DN("DC99")}" -Recursive -Confirm:$false`).text, /Cannot find an object/);
  assert.match(run(restored, "ps", "Get-ADDomainController -Filter *").text, /DC01[\s\S]*DC02[\s\S]*DC03/);
  const three = forestSteps(restored, FOREST_CLEAN.slice(0, 3));
  assert.equal(forestTasks(three).metadata, false);
  const cleaned = forestSteps(restored, FOREST_CLEAN);
  assert.equal(forestTasks(cleaned).metadata, true);
  const listing = run(cleaned, "ps", "Get-ADDomainController -Filter * | Select-Object Name, Domain").text;
  assert.match(listing, /DC02\s+contoso\.com/);
  assert.equal(/DC01|DC03/.test(listing), false);
});

test("forest recovery: krbtgt needs two resets per domain with the ticket-lifetime wait between them", () => {
  const restored = forestSteps(findSimProject(...FOREST_PROJECT)!.machine.create(), [FOREST_ISOLATE, ...FOREST_RESTORE]);
  assert.match(run(restored, "ps", "Get-ADUser krbtgt -Properties PasswordLastSet").text, /krbtgt/);
  assert.match(run(restored, "ps", "Get-ADUser krbtgt -Server EMEA-DC02 -Properties PasswordLastSet | Select-Object Name, PasswordLastSet").text, /3\/14\/2024 9:12:08 AM/);
  assert.match(run(restored, "ps", "Set-ADAccountPassword -Identity krbtgt -Reset").text, /missing mandatory parameters: NewPassword/);
  // One reset in each domain is not enough.
  const once = forestSteps(restored, FOREST_RESET);
  assert.equal(forestTasks(once).krbtgt, false);
  assert.notEqual(run(once, "ps", "Get-ADUser krbtgt -Properties PasswordLastSet").text.includes("3/14/2024"), true);
  // Two resets in a row, no wait: done too fast.
  const rushed = forestSteps(restored, [...FOREST_RESET, ...FOREST_RESET]);
  assert.equal(forestTasks(rushed).krbtgt, false);
  // A short wait is still too soon.
  const short = forestSteps(restored, [...FOREST_RESET, { shell: "ps", line: "Start-Sleep -Seconds 600" }, ...FOREST_RESET]);
  assert.equal(forestTasks(short).krbtgt, false);
  // Only the root domain, waited properly.
  const rootOnly = forestSteps(restored, [FOREST_RESET[0], FOREST_WAIT, FOREST_RESET[0]]);
  assert.equal(forestTasks(rootOnly).krbtgt, false);
  const proper = forestSteps(restored, [...FOREST_RESET, FOREST_WAIT, ...FOREST_RESET]);
  assert.equal(forestTasks(proper).krbtgt, true);
});

test("forest recovery: the runbook must name the steps and give times", () => {
  const start = findSimProject(...FOREST_PROJECT)!.machine.create();
  assert.match(run(start, "ps", "Get-Content C:\\Recovery\\plan-draft.txt").text, /onto the production network/);
  assert.equal(forestTasks(start).runbook, false);
  const vague = forestSteps(start, [{ shell: "ps", line: "Set-Content C:\\Recovery\\runbook.txt -Value 'We recovered the forest.'" }]);
  assert.equal(forestTasks(vague).runbook, false);
  assert.equal(forestTasks(forestSteps(start, [FOREST_BOOK])).runbook, true);
});

test("forest recovery: a learner completing every part finishes the project and keeps it after a reload", () => {
  const start = findSimProject(...FOREST_PROJECT)!.machine.create();
  const done = forestSteps(start, [FOREST_ISOLATE, ...FOREST_RESTORE, ...FOREST_ROLES, ...FOREST_CLEAN, ...FOREST_RESET, FOREST_WAIT, ...FOREST_RESET, FOREST_BOOK]);
  assert.deepEqual(Object.values(forestTasks(done)), [true, true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(forestTasks(reloaded)), [true, true, true, true, true]);
  assert.match(run(reloaded, "ps", "Get-NetAdapter").text, /Disabled/);
});

// ---------------------------------------------------------------- Endpoint management project (module 49)

const CM_PROJECT = ["windows-administration", "enterprise-infrastructure", "endpoint-management", "inventory-and-update-every-endpoint"] as const;
const CM_QUERY = "select SMS_R_System.ResourceId from SMS_R_System where SMS_R_System.OperatingSystemNameandVersion like '%Workstation%'";
const CM_DP = "HQ-CM01.corp.contoso.com";

function cmSteps(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

function cmTasks(state: MachineState) {
  const project = findSimProject(...CM_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const CM_CLIENT = ["Install-CMClient -DeviceName HQ-PC031 -SiteCode HQ1 -AlwaysInstallClient $true"];
const CM_COLLECTION = [
  'New-CMDeviceCollection -Name "All Workstations" -LimitingCollectionName "All Systems" -RefreshType Periodic',
  `Add-CMDeviceCollectionQueryMembershipRule -CollectionName "All Workstations" -RuleName "Workstation OS" -QueryExpression "${CM_QUERY}"`,
  'Invoke-CMCollectionUpdate -Name "All Workstations"',
];
const CM_APP = [
  'New-CMApplication -Name "Contoso VPN Client" -Publisher "Contoso" -SoftwareVersion "5.2"',
  'Add-CMMsiDeploymentType -ApplicationName "Contoso VPN Client" -ContentLocation "\\\\HQ-CM01\\Source\\VPN\\vpnclient.msi" -InstallationBehaviorType InstallForSystem',
  `Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "${CM_DP}"`,
];
const CM_PILOT = [
  'New-CMDeviceCollection -Name "Pilot - IT PCs" -LimitingCollectionName "All Systems" -RefreshType Manual',
  'Add-CMDeviceCollectionDirectMembershipRule -CollectionName "Pilot - IT PCs" -ResourceId 16777220',
  'Invoke-CMCollectionUpdate -Name "Pilot - IT PCs"',
  'New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "Pilot - IT PCs" -DeployAction Install -DeployPurpose Required',
];
const CM_WIDE = ['New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Workstations" -DeployAction Install -DeployPurpose Required'];
const CM_BASELINE = [
  'New-CMConfigurationItem -Name "BitLocker is on" -CreationType WindowsOS',
  `Add-CMComplianceSettingScript -ConfigurationItemName "BitLocker is on" -ScriptText '(Get-BitLockerVolume -MountPoint "C:").ProtectionStatus -eq "On"' -ExpectedValue True`,
  'New-CMBaseline -Name "Workstation BitLocker"',
  'Set-CMBaseline -Name "Workstation BitLocker" -AddOSConfigurationItem "BitLocker is on"',
  'Start-CMBaselineDeployment -Name "Workstation BitLocker" -CollectionName "All Workstations"',
];

test("endpoint management project is registered and starts with nothing done", () => {
  const project = findSimProject(...CM_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "HQ-CM01");
  assert.deepEqual(Object.values(cmTasks(state)), [false, false, false, false, false]);
  assert.match(run(state, "ps", "Get-Content C:\\Reports\\first-inventory-report.txt").text, /HQ-PC031\s+No\s+Never/);
  assert.match(run(state, "ps", "Set-Location HQ1:").text, /^$/);
});

test("endpoint management: Get-CMDevice lists devices and shows which have a client", () => {
  const state = findSimProject(...CM_PROJECT)!.machine.create();
  const all = run(state, "ps", "Get-CMDevice").text;
  assert.match(all, /HQ-PC031\s+16777222\s+False/);
  assert.match(all, /HQ-PC014\s+16777220\s+5\.00\.\d+\.\d+\s+True/);
  assert.match(run(state, "ps", 'Get-CMDevice -Name "HQ-PC014" | Select-Object Name, DeviceOS').text, /Microsoft Windows NT Workstation 10\.0/);
  const installed = run(state, "ps", "Install-CMClient -DeviceName HQ-PC031 -SiteCode HQ1");
  assert.match(run(installed.state, "ps", "Get-CMDevice -Name HQ-PC031").text, /HQ-PC031\s+16777222\s+5\.00\.\d+\.\d+\s+True/);
  assert.match(run(state, "ps", "Install-CMClient -DeviceName HQ-PC999 -SiteCode HQ1").text, /not found in the site database/);
  assert.match(run(state, "ps", "Install-CMClient -DeviceName HQ-PC031 -SiteCode ABC").text, /not this site/);
  assert.equal(cmTasks(installed.state).clients, true);
});

test("endpoint management: a new collection is empty until it is updated, and a limiting collection must exist", () => {
  const state = findSimProject(...CM_PROJECT)!.machine.create();
  assert.match(run(state, "ps", 'New-CMDeviceCollection -Name "Nope" -LimitingCollectionName "Everything"').text, /limiting collection 'Everything' does not exist/);
  assert.match(run(state, "ps", 'New-CMDeviceCollection -Name "Nope"').text, /LimitingCollectionName/);
  const rule = cmSteps(state, CM_COLLECTION.slice(0, 2));
  assert.match(run(rule, "ps", 'Get-CMDeviceCollection -Name "All Workstations" | Select-Object Name, MemberCount').text, /All Workstations\s+0/);
  assert.equal(cmTasks(rule).collection, false);
  const updated = run(rule, "ps", 'Invoke-CMCollectionUpdate -Name "All Workstations"').state;
  assert.match(run(updated, "ps", 'Get-CMDeviceCollection -Name "All Workstations"').text, /All Workstations\s+HQ100001\s+All Systems\s+4/);
  assert.equal(cmTasks(updated).collection, true);
  assert.match(run(state, "ps", `Add-CMDeviceCollectionQueryMembershipRule -CollectionName "Nope" -RuleName x -QueryExpression "${CM_QUERY}"`).text, /Cannot find a device collection/);
  assert.match(run(rule, "ps", 'Add-CMDeviceCollectionQueryMembershipRule -CollectionName "All Workstations" -RuleName bad -QueryExpression "oops"').text, /not valid/);
});

test("endpoint management: a continuous collection fills itself, but direct rules for named PCs and servers do not pass", () => {
  const state = findSimProject(...CM_PROJECT)!.machine.create();
  const continuous = cmSteps(state, [CM_COLLECTION[0].replace("Periodic", "Continuous"), CM_COLLECTION[1]]);
  assert.match(run(continuous, "ps", 'Get-CMDeviceCollection -Name "All Workstations"').text, /All Workstations\s+HQ100001\s+All Systems\s+4/);
  assert.equal(cmTasks(continuous).collection, true);
  // Direct rules naming three PCs miss one.
  const direct = cmSteps(state, [
    'New-CMDeviceCollection -Name "All Workstations" -LimitingCollectionName "All Systems"',
    ...[16777220, 16777221, 16777223].map((id) => `Add-CMDeviceCollectionDirectMembershipRule -CollectionName "All Workstations" -ResourceId ${id}`),
    'Invoke-CMCollectionUpdate -Name "All Workstations"',
  ]);
  assert.equal(cmTasks(direct).collection, false);
  // Limited to the clients collection, the PC without a client is left out.
  const limited = cmSteps(state, CM_CLIENT.concat(['New-CMDeviceCollection -Name "All Workstations" -LimitingCollectionName "All Desktop and Server Clients" -RefreshType Periodic', CM_COLLECTION[1], 'Invoke-CMCollectionUpdate -Name "All Workstations"']));
  assert.equal(cmTasks(limited).collection, false);
  // A query that matches every system includes the servers.
  const everything = cmSteps(state, [CM_COLLECTION[0], CM_COLLECTION[1].replace("like '%Workstation%'", "like '%Windows%'"), CM_COLLECTION[2]]);
  assert.equal(cmTasks(everything).collection, false);
});

test("endpoint management: applications need a deployment type before content can be distributed", () => {
  const state = findSimProject(...CM_PROJECT)!.machine.create();
  assert.match(run(state, "ps", `Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "${CM_DP}"`).text, /Cannot find an application/);
  const app = run(state, "ps", CM_APP[0]).state;
  assert.match(run(app, "ps", `Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "${CM_DP}"`).text, /no deployment type/);
  assert.match(run(app, "ps", 'Add-CMMsiDeploymentType -ApplicationName "Contoso VPN Client" -ContentLocation "C:\\Temp\\vpn.msi"').text, /UNC path to an \.msi/);
  const typed = run(app, "ps", CM_APP[1]).state;
  assert.match(run(typed, "ps", 'Start-CMContentDistribution -ApplicationName "Contoso VPN Client" -DistributionPointName "HQ-OTHER"').text, /was not found/);
  assert.equal(cmTasks(typed).application, false);
  const done = cmSteps(state, CM_APP);
  assert.equal(cmTasks(done).application, true);
  assert.match(run(done, "ps", "Get-CMApplication").text, /Contoso VPN Client\s+Contoso\s+5\.2\s+1/);
});

test("endpoint management: deploying to All Systems, before content, or without a pilot does not pass", () => {
  const base = cmSteps(findSimProject(...CM_PROJECT)!.machine.create(), [...CM_CLIENT, ...CM_COLLECTION]);
  // Required to All Systems reaches the servers and the site server.
  const everyone = cmSteps(base, [...CM_APP, ...CM_PILOT, 'New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Systems" -DeployAction Install -DeployPurpose Required']);
  assert.equal(cmTasks(everyone).rollout, false);
  // Removing the bad deployment and deploying to the workstations fixes it.
  const fixed = cmSteps(everyone, ['Remove-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Systems" -Force', ...CM_WIDE]);
  assert.equal(cmTasks(fixed).rollout, true);
  // Deploying before the content is on the distribution point leaves errors on the clients.
  const early = cmSteps(base, [CM_APP[0], CM_APP[1], ...CM_PILOT, ...CM_WIDE, CM_APP[2]]);
  assert.equal(cmTasks(early).rollout, false);
  assert.match(run(early, "ps", "Get-CMApplicationDeployment").text, /All Workstations\s+Required\s+4\s+0\s+4\s+0/);
  // No pilot first.
  const noPilot = cmSteps(base, [...CM_APP, ...CM_WIDE]);
  assert.equal(cmTasks(noPilot).rollout, false);
  // The pilot after the wide deployment is the wrong order.
  const late = cmSteps(base, [...CM_APP, ...CM_WIDE, ...CM_PILOT]);
  assert.equal(cmTasks(late).rollout, false);
  // Available is not Required.
  const available = cmSteps(base, [...CM_APP, ...CM_PILOT, CM_WIDE[0].replace("Required", "Available")]);
  assert.equal(cmTasks(available).rollout, false);
  assert.match(run(base, "ps", 'New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "All Workstations" -DeployPurpose Soon').text, /Cannot find an application|DeployPurpose/);
  assert.match(run(cmSteps(base, CM_APP), "ps", 'New-CMApplicationDeployment -Name "Contoso VPN Client" -CollectionName "Nobody" -DeployPurpose Required').text, /Cannot find a device collection/);
});

test("endpoint management: the deployment view counts the PC that has no client as unknown", () => {
  const base = cmSteps(findSimProject(...CM_PROJECT)!.machine.create(), [...CM_COLLECTION, ...CM_APP, ...CM_WIDE]);
  assert.match(run(base, "ps", "Get-CMApplicationDeployment").text, /All Workstations\s+Required\s+4\s+3\s+0\s+1/);
});

test("endpoint management: the baseline must check BitLocker, reach the workstations and not remediate untested", () => {
  const base = cmSteps(findSimProject(...CM_PROJECT)!.machine.create(), [...CM_CLIENT, ...CM_COLLECTION]);
  assert.match(run(base, "ps", 'New-CMBaseline -Name "Empty"').text, /^$/);
  assert.match(run(cmSteps(base, ['New-CMBaseline -Name "Empty"']), "ps", 'Start-CMBaselineDeployment -Name "Empty" -CollectionName "All Workstations"').text, /no configuration items/);
  assert.match(run(base, "ps", 'Set-CMBaseline -Name "Nope" -AddOSConfigurationItem x').text, /Cannot find a configuration baseline/);
  const remediate = cmSteps(base, [...CM_BASELINE.slice(0, 4), `${CM_BASELINE[4]} -EnableEnforcement $true`]);
  assert.equal(cmTasks(remediate).baseline, false);
  const wrongTarget = cmSteps(base, [...CM_BASELINE.slice(0, 4), 'Start-CMBaselineDeployment -Name "Workstation BitLocker" -CollectionName "All Systems"']);
  assert.equal(cmTasks(wrongTarget).baseline, false);
  const wrongCheck = cmSteps(base, [CM_BASELINE[0], CM_BASELINE[1].replace("ProtectionStatus", "Status"), ...CM_BASELINE.slice(2)]);
  assert.equal(cmTasks(wrongCheck).baseline, false);
  const good = cmSteps(base, CM_BASELINE);
  assert.equal(cmTasks(good).baseline, true);
  assert.match(run(good, "ps", "Get-CMBaseline").text, /Workstation BitLocker\s+BitLocker is on\s+All Workstations/);
});

test("endpoint management: a learner completing every part finishes the project and keeps it after a reload", () => {
  const start = findSimProject(...CM_PROJECT)!.machine.create();
  const done = cmSteps(start, [...CM_CLIENT, ...CM_COLLECTION, ...CM_APP, ...CM_PILOT, ...CM_WIDE, ...CM_BASELINE]);
  assert.deepEqual(Object.values(cmTasks(done)), [true, true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(cmTasks(reloaded)), [true, true, true, true, true]);
  assert.match(run(reloaded, "ps", "Get-CMApplicationDeployment").text, /Pilot - IT PCs\s+Required\s+1\s+1/);
});

// ---------------------------------------------------------------- Patch management project (module 48)

const WSUS_PROJECT = ["windows-administration", "enterprise-infrastructure", "enterprise-patch-management", "patch-the-company-safely"] as const;
const WSUS_KEY = "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate";
const WSUS_AU = `${WSUS_KEY}\\AU`;
const WSUS_BASE = "OU=Workstations,OU=Harborline,DC=harborline,DC=local";

function wsusSteps(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

function wsusTasks(state: MachineState) {
  const project = findSimProject(...WSUS_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const WSUS_GROUPS = ["$wsus = Get-WsusServer -Name HQ-UPD01 -PortNumber 8530", "foreach ($name in 'Test','Pilot','Broad') { $wsus.CreateComputerTargetGroup($name) | Out-Null }"];
const WSUS_MODE = ["$cfg = $wsus.GetConfiguration()", '$cfg.TargetingMode = "Client"', "$cfg.Save()"];
const WSUS_ALL_PCS = ["IT-PC01", "IT-PC02", "WH-PC01", "WH-PC02", "WH-PC03", "OFF-PC01", "OFF-PC02", "LAP-03"];

function wsusPolicy(ring: string, ou: string, name = `WSUS ${ring}`) {
  return [
    `New-GPO -Name "${name}"`,
    `Set-GPRegistryValue -Name "${name}" -Key "${WSUS_KEY}" -ValueName WUServer -Type String -Value "http://HQ-UPD01:8530"`,
    `Set-GPRegistryValue -Name "${name}" -Key "${WSUS_KEY}" -ValueName WUStatusServer -Type String -Value "http://HQ-UPD01:8530"`,
    `Set-GPRegistryValue -Name "${name}" -Key "${WSUS_AU}" -ValueName UseWUServer -Type DWord -Value 1`,
    `Set-GPRegistryValue -Name "${name}" -Key "${WSUS_KEY}" -ValueName TargetGroupEnabled -Type DWord -Value 1`,
    `Set-GPRegistryValue -Name "${name}" -Key "${WSUS_KEY}" -ValueName TargetGroup -Type String -Value "${ring}"`,
    `New-GPLink -Name "${name}" -Target "${ou}"`,
  ];
}

const WSUS_POLICIES = [
  ...wsusPolicy("Test", `OU=IT,${WSUS_BASE}`),
  ...wsusPolicy("Pilot", `OU=Warehouse,${WSUS_BASE}`),
  ...wsusPolicy("Broad", `OU=Office,${WSUS_BASE}`),
];
const WSUS_REFRESH = WSUS_ALL_PCS.map((name) => `Invoke-GPUpdate -Computer ${name} -Force`);
const WSUS_APPROVE = (ring: string) => `Get-WsusUpdate -Classification Security -Approval Unapproved | Approve-WsusUpdate -Action Install -TargetGroupName ${ring}`;
const WSUS_APPROVALS = ["Test", "Pilot", "Broad"].map(WSUS_APPROVE);
const WSUS_REPORT = "Get-WsusComputer -All | Out-File C:\\Reports\\patch-compliance-december.txt";

const WSUS_READY = () => wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), [...WSUS_GROUPS, ...WSUS_MODE, ...WSUS_POLICIES, ...WSUS_REFRESH]);

test("patch management project is registered and starts with nothing done and no computers reporting", () => {
  const project = findSimProject(...WSUS_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "HQ-UPD01");
  assert.deepEqual(Object.values(wsusTasks(state)), [false, false, false, false]);
  const listed = run(state, "ps", "Get-WsusComputer -All").text;
  assert.match(listed, /lap-07\.harborline\.local/);
  assert.doesNotMatch(listed, /wh-pc03/);
  assert.match(run(state, "ps", "Get-Content C:\\Reports\\client-check-wh-pc03.txt").text, /no Windows Update policy applied/);
  assert.match(run(state, "ps", "Get-WsusServer").text, /TargetingMode\s+: Server/);
});

test("patch management: the groups are created through the WSUS API and cannot be created twice", () => {
  const state = findSimProject(...WSUS_PROJECT)!.machine.create();
  assert.match(run(state, "ps", "$wsus.CreateComputerTargetGroup('Test')").text, /does not hold the WSUS server/);
  assert.match(run(state, "ps", "Get-WsusServer -Name HQ-OTHER").text, /could not be reached/);
  const connected = wsusSteps(state, [WSUS_GROUPS[0]]);
  const one = run(connected, "ps", "$wsus.CreateComputerTargetGroup('Test')");
  assert.match(one.text, /Name\s+: Test/);
  assert.match(run(one.state, "ps", "$wsus.CreateComputerTargetGroup('Test')").text, /already exists/);
  const all = wsusSteps(connected, [WSUS_GROUPS[1]]);
  assert.match(run(all, "ps", "$wsus.GetComputerTargetGroups()").text, /Broad\s+0/);
  assert.equal(wsusTasks(all).rings, true);
  const partial = wsusSteps(connected, ["$wsus.CreateComputerTargetGroup('Test')", "$wsus.CreateComputerTargetGroup('Pilot')"]);
  assert.equal(wsusTasks(partial).rings, false);
});

test("patch management: client-side targeting needs the server switch, the policy, and a policy refresh on each PC", () => {
  const groups = wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), WSUS_GROUPS);
  // The policies are linked but no PC has refreshed, so none has reported.
  const linked = wsusSteps(groups, [...WSUS_MODE, ...WSUS_POLICIES]);
  assert.doesNotMatch(run(linked, "ps", "Get-WsusComputer").text, /wh-pc03/);
  assert.equal(wsusTasks(linked).clients, false);
  // Refreshed, but the server still uses the console setting (Server targeting): every PC reports and sits in Unassigned.
  const server = wsusSteps(groups, [...WSUS_POLICIES, ...WSUS_REFRESH]);
  assert.match(run(server, "ps", "Get-WsusComputer -NameIncludes WH-PC03").text, /wh-pc03\.harborline\.local\s+10\.20\.30\.\d+\s+Unassigned Computers/);
  assert.equal(wsusTasks(server).clients, false);
  // The switch saved: now they land in their rings.
  const ready = wsusSteps(server, WSUS_MODE);
  assert.match(run(ready, "ps", "Get-WsusComputer -NameIncludes WH-PC03").text, /wh-pc03\.harborline\.local\s+10\.20\.30\.\d+\s+Pilot/);
  assert.equal(wsusTasks(ready).clients, true);
  // The mode is only applied when it is saved.
  const unsaved = wsusSteps(groups, ["$cfg = $wsus.GetConfiguration()", '$cfg.TargetingMode = "Client"']);
  assert.match(run(unsaved, "ps", "Get-WsusServer").text, /TargetingMode\s+: Server/);
  assert.match(run(groups, "ps", '$cfg.TargetingMode = "Client"').text, /does not hold the WSUS configuration/);
  assert.match(run(wsusSteps(groups, ["$cfg = $wsus.GetConfiguration()"]), "ps", '$cfg.TargetingMode = "Both"').text, /Use Client or Server/);
});

test("patch management: a policy that names a group that does not exist, or leaves out targeting, does not place the PCs", () => {
  const groups = wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), [WSUS_GROUPS[0], "$wsus.CreateComputerTargetGroup('Test')", "$wsus.CreateComputerTargetGroup('Pilot')", ...WSUS_MODE]);
  const policies = wsusSteps(groups, [...wsusPolicy("Test", `OU=IT,${WSUS_BASE}`), ...wsusPolicy("Pilot", `OU=Warehouse,${WSUS_BASE}`), ...wsusPolicy("Broad", `OU=Office,${WSUS_BASE}`), ...WSUS_REFRESH]);
  // Broad was never created, so the office PCs stay unassigned.
  assert.match(run(policies, "ps", "Get-WsusComputer -NameIncludes OFF-PC01").text, /Unassigned Computers/);
  assert.equal(wsusTasks(policies).clients, false);
  // The warehouse policy without TargetGroupEnabled leaves the warehouse PCs unassigned.
  const noTarget = wsusSteps(groups, [
    ...wsusPolicy("Test", `OU=IT,${WSUS_BASE}`),
    ...wsusPolicy("Pilot", `OU=Warehouse,${WSUS_BASE}`).filter((line) => !/TargetGroupEnabled/.test(line)),
    ...WSUS_REFRESH,
  ]);
  assert.match(run(noTarget, "ps", "Get-WsusComputer -NameIncludes WH-PC03").text, /Unassigned Computers/);
  // A policy in the wrong OU puts the warehouse PCs in Test.
  const wrong = wsusSteps(WSUS_READY(), ["Remove-GPLink -Name \"WSUS Pilot\" -Target \"OU=Warehouse," + WSUS_BASE + '"', `New-GPLink -Name "WSUS Test" -Target "OU=Warehouse,${WSUS_BASE}"`, ...WSUS_REFRESH]);
  assert.equal(wsusTasks(wrong).clients, false);
});

test("patch management: the warehouse PCs in the wrong ring or a server that is never pointed at do not pass", () => {
  const groups = wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), [...WSUS_GROUPS, ...WSUS_MODE]);
  const noUse = wsusSteps(groups, [...WSUS_POLICIES.filter((line) => !/UseWUServer/.test(line)), ...WSUS_REFRESH]);
  assert.doesNotMatch(run(noUse, "ps", "Get-WsusComputer").text, /wh-pc03/);
  const other = wsusSteps(groups, [...WSUS_POLICIES.map((line) => line.replace("HQ-UPD01:8530", "OLD-WSUS:8530")), ...WSUS_REFRESH]);
  assert.equal(wsusTasks(other).clients, false);
});

test("patch management: server targeting can place PCs by hand once they report", () => {
  const groups = wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), WSUS_GROUPS);
  const reporting = wsusSteps(groups, [...WSUS_POLICIES.filter((line) => !/TargetGroup/.test(line)).filter((line, index, all) => all.findIndex((other) => other === line) === index), ...WSUS_REFRESH]);
  // Policies created for each ring all share a name pattern; keep one policy that points every PC at the server.
  assert.match(run(reporting, "ps", "Get-WsusComputer -NameIncludes WH-PC").text, /Unassigned Computers/);
  assert.match(run(reporting, "ps", "Get-WsusComputer -NameIncludes WH-PC | Add-WsusComputer -Target Nobody").text, /does not exist/);
  const placed = wsusSteps(reporting, [
    "Get-WsusComputer -NameIncludes IT-PC | Add-WsusComputer -Target Test",
    "Get-WsusComputer -NameIncludes WH-PC | Add-WsusComputer -Target Pilot",
    "Get-WsusComputer -NameIncludes OFF-PC | Add-WsusComputer -Target Broad",
    "Get-WsusComputer -NameIncludes LAP-03 | Add-WsusComputer -Target Broad",
  ]);
  assert.equal(wsusTasks(placed).clients, true);
  const client = wsusSteps(groups, [...WSUS_MODE, "Get-WsusComputer -All | Add-WsusComputer -Target Test"]);
  assert.match(run(client, "ps", "Get-WsusComputer -All | Add-WsusComputer -Target Test").text, /client-side targeting|No computers matched/);
});

test("patch management: approvals go ring by ring and the feature update, All Computers and an early Broad are rejected", () => {
  const ready = WSUS_READY();
  assert.match(run(ready, "ps", "Get-WsusUpdate").text, /KB5099001\s+Security Updates\s+Not approved\s+0\/8/);
  assert.match(run(ready, "ps", "Get-WsusUpdate -Classification Security").text, /KB5099001/);
  assert.doesNotMatch(run(ready, "ps", "Get-WsusUpdate -Classification Security").text, /KB5101234/);
  assert.match(run(ready, "ps", "Get-WsusUpdate | Approve-WsusUpdate -Action Install").text, /TargetGroupName/);
  assert.match(run(ready, "ps", "Get-WsusUpdate | Approve-WsusUpdate -TargetGroupName Test").text, /Action/);
  assert.match(run(ready, "ps", WSUS_APPROVE("Nobody")).text, /does not exist/);
  assert.match(run(ready, "ps", "Approve-WsusUpdate -Action Install -TargetGroupName Test").text, /Pipe the updates in/);
  const test = run(ready, "ps", WSUS_APPROVE("Test")).state;
  assert.match(run(test, "ps", "Get-WsusUpdate -Classification Security").text, /KB5099001\s+Security Updates\s+Test\s+2\/8/);
  assert.equal(wsusTasks(test).rollout, false);
  const done = wsusSteps(ready, WSUS_APPROVALS);
  assert.equal(wsusTasks(done).rollout, true);
  assert.match(run(done, "ps", "Get-WsusUpdate -Classification Security").text, /Test, Pilot, Broad\s+8\/8/);
  // Broad before Pilot is the wrong order.
  assert.equal(wsusTasks(wsusSteps(ready, [WSUS_APPROVE("Test"), WSUS_APPROVE("Broad"), WSUS_APPROVE("Pilot")])).rollout, false);
  // All Computers skips the testing the rings exist for.
  assert.equal(wsusTasks(wsusSteps(ready, [WSUS_APPROVE("All Computers")])).rollout, false);
  assert.equal(wsusTasks(wsusSteps(ready, [...WSUS_APPROVALS, WSUS_APPROVE("All Computers").replace("Security Updates", "Security")])).rollout, true);
  // Approving the feature update, even through its title, fails the check; declining it passes.
  const feature = wsusSteps(ready, [...WSUS_APPROVALS, "Get-WsusUpdate | Where-Object { $_.Title -like '*Feature update*' } | Approve-WsusUpdate -Action Install -TargetGroupName Test"]);
  assert.equal(wsusTasks(feature).rollout, false);
  const declined = wsusSteps(ready, [...WSUS_APPROVALS, "Get-WsusUpdate | Where-Object { $_.Title -like '*Feature update*' } | Deny-WsusUpdate"]);
  assert.equal(wsusTasks(declined).rollout, true);
  assert.match(run(declined, "ps", "Get-WsusUpdate").text, /KB5101234\s+Upgrades\s+Declined/);
});

test("patch management: approving for a ring with no machines in it does not count", () => {
  const empty = wsusSteps(findSimProject(...WSUS_PROJECT)!.machine.create(), [...WSUS_GROUPS, ...WSUS_APPROVALS]);
  assert.equal(wsusTasks(empty).rollout, false);
});

test("patch management: the report must list every computer, including the unknown one", () => {
  const ready = WSUS_READY();
  const text = run(ready, "ps", "Get-WsusComputer -All").text;
  assert.match(text, /lap-07\.harborline\.local\s+10\.20\.30\.91\s+Unassigned Computers\s+10\/14\/2026[^\n]*Unknown \(no report for 69 days\)/);
  assert.match(text, /wh-pc03[^\n]*Pilot[^\n]*Updates waiting/);
  // Only one ring leaves out the other machines, including the unknown laptop.
  const partial = run(ready, "ps", "Get-WsusComputer -ComputerTargetGroups Pilot | Out-File C:\\Reports\\pilot-only.txt").state;
  assert.equal(wsusTasks(partial).report, false);
  assert.match(run(ready, "ps", "Get-WsusComputer -ComputerTargetGroups Nope").text, /does not exist/);
  assert.match(run(ready, "ps", "Get-WsusComputer -All | Out-File").text, /FilePath/);
  assert.match(run(ready, "ps", "Get-WsusComputer -All | Out-File C:\\Missing\\x.txt").text, /Could not find a part of the path/);
  const done = run(ready, "ps", WSUS_REPORT).state;
  assert.equal(wsusTasks(done).report, true);
  assert.match(run(done, "ps", "Get-Content C:\\Reports\\patch-compliance-december.txt").text, /LAP-07|lap-07/i);
  // A report written before the PCs reported misses them.
  const early = run(findSimProject(...WSUS_PROJECT)!.machine.create(), "ps", WSUS_REPORT).state;
  assert.equal(wsusTasks(early).report, false);
  // Select and Sort work on the columns.
  const trimmed = run(ready, "ps", "Get-WsusComputer -UpdateServer $wsus -ComputerUpdateStatus FailedOrNeeded | Select-Object FullDomainName, LastReportedStatusTime | Sort-Object LastReportedStatusTime").text;
  assert.match(trimmed, /FullDomainName\s+LastReportedStatusTime/);
  assert.doesNotMatch(trimmed, /ComputerTargetGroups/);
  assert.match(run(ready, "ps", "Get-WsusComputer -All | Get-Date").text, /not supported/);
});

test("patch management: a learner completing every part finishes the project and keeps it after a reload", () => {
  const done = wsusSteps(WSUS_READY(), [...WSUS_APPROVALS, WSUS_REPORT]);
  assert.deepEqual(Object.values(wsusTasks(done)), [true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(wsusTasks(reloaded)), [true, true, true, true]);
  assert.match(run(reloaded, "ps", "Get-WsusUpdate -Classification Security").text, /Test, Pilot, Broad/);
  assert.match(run(reloaded, "ps", "Get-WsusServer").text, /TargetingMode\s+: Client/);
});

// ---------------------------------------------------------------- Windows Firewall project (module 52)

const FW_PROJECT = ["windows-administration", "windows-security-administration", "windows-firewall", "lock-down-server-network-access"] as const;
const FW_GPO = "corp.example.com\\Server Firewall Policy";

function fwSteps(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => run(current, "ps", line).state, state);
}

function fwTasks(state: MachineState) {
  const project = findSimProject(...FW_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const FW_EXPORT = ['netsh advfirewall export "C:\\Backup\\before.wfw"'];
const FW_PROFILES = ["Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True -LogBlocked True -LogMaxSizeKilobytes 16384"];
const FW_RULES = [
  'Disable-NetFirewallRule -DisplayName "Remote Desktop - User Mode (TCP-In)"',
  'Disable-NetFirewallRule -DisplayName "File and Printer Sharing (SMB-In)"',
  'New-NetFirewallRule -DisplayName "HQ-FS01 SMB from staff" -Direction Inbound -Protocol TCP -LocalPort 445 -RemoteAddress 192.168.10.0/24,192.168.30.0/24 -Action Allow -Profile Domain',
  'Remove-NetFirewallRule -DisplayName "Legacy backup agent (old product, uninstalled)"',
];
const FW_POLICY = [
  `$gpo = Open-NetGPO -PolicyStore "${FW_GPO}"`,
  'New-NetFirewallRule -DisplayName "SMB from staff" -Direction Inbound -Protocol TCP -LocalPort 445 -RemoteAddress 192.168.10.0/24,192.168.30.0/24 -Action Allow -Profile Domain -GPOSession $gpo',
  'New-NetFirewallRule -DisplayName "RDP from admin subnet" -Direction Inbound -Protocol TCP -LocalPort 3389 -RemoteAddress 192.168.20.0/24 -Action Allow -Profile Domain -GPOSession $gpo',
  "Set-NetFirewallProfile -Profile Domain -LogBlocked True -GPOSession $gpo",
  "Save-NetGPO -GPOSession $gpo",
  "gpupdate /force",
];
const FW_VERIFY = ["Get-NetFirewallRule -PolicyStore ActiveStore | Where-Object Enabled -eq True | Select-Object DisplayName, Direction, Action"];

test("firewall project is registered and starts with nothing done", () => {
  const project = findSimProject(...FW_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "HQ-FS01");
  assert.deepEqual(Object.values(fwTasks(state)), [false, false, false, false, false, false, false, false]);
  assert.match(run(state, "ps", "Get-Content C:\\IT\\pen-test-summary.txt").text, /192\.168\.40\.0\/24/);
});

test("firewall: profiles show Public off and logging off, and Set-NetFirewallProfile changes them", () => {
  const state = findSimProject(...FW_PROJECT)!.machine.create();
  assert.match(run(state, "ps", "Get-NetFirewallProfile | Select-Object Name, Enabled, LogBlocked").text, /Public\s+False\s+False/);
  assert.match(run(state, "ps", "Get-NetConnectionProfile").text, /NetworkCategory\s+: DomainAuthenticated/);
  const fixed = fwSteps(state, FW_PROFILES);
  const text = run(fixed, "ps", "Get-NetFirewallProfile | Select-Object Name, Enabled, LogBlocked, LogMaxSizeKilobytes").text;
  assert.match(text, /Public\s+True\s+True\s+16384/);
  assert.equal(fwTasks(fixed).profiles, true);
  assert.equal(fwTasks(fixed).logging, true);
  // Logging allowed traffic as well fills the disk: not accepted.
  assert.equal(fwTasks(fwSteps(fixed, ["Set-NetFirewallProfile -Profile Domain -LogAllowed True"])).logging, false);
  // Leaving one profile off is not enough.
  assert.equal(fwTasks(fwSteps(fixed, ["Set-NetFirewallProfile -Profile Public -Enabled False"])).profiles, false);
  assert.match(run(state, "ps", "Set-NetFirewallProfile -Enabled True").text, /mandatory parameters: Profile/);
});

test("firewall: rules can be listed, scoped, disabled and removed", () => {
  const state = findSimProject(...FW_PROJECT)!.machine.create();
  const listing = run(state, "ps", "Get-NetFirewallRule -Direction Inbound -Enabled True -Action Allow | Select-Object DisplayName, Profile").text;
  assert.match(listing, /Legacy backup agent \(old product, uninstalled\)\s+Domain/);
  assert.match(listing, /File and Printer Sharing \(SMB-In\)\s+Any/);
  assert.match(run(state, "ps", 'Get-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet" | Get-NetFirewallAddressFilter').text, /RemoteAddress\s+: 192\.168\.20\.0\/24/);
  assert.match(run(state, "ps", 'Get-NetFirewallRule -DisplayName "Nope"').text, /No MSFT_NetFirewallRule objects found/);
  const added = run(state, "ps", 'New-NetFirewallRule -DisplayName "Block outbound to 203.0.113.50" -Direction Outbound -RemoteAddress 203.0.113.50 -Action Block');
  assert.match(added.text, /DisplayName\s+: Block outbound to 203\.0\.113\.50/);
  assert.match(run(added.state, "ps", 'Get-NetFirewallRule -DisplayName "Block outbound*" | Get-NetFirewallAddressFilter').text, /203\.0\.113\.50/);
  assert.match(run(state, "ps", 'New-NetFirewallRule -DisplayName "x" -Direction Sideways').text, /Direction/);
  assert.match(run(state, "ps", 'New-NetFirewallRule -DisplayName "x" -Protocol ICMPv4 -LocalPort 80').text, /TCP or UDP/);
  const disabled = run(state, "ps", 'Get-NetFirewallRule -DisplayGroup "Remote Desktop" | Disable-NetFirewallRule').state;
  assert.match(run(disabled, "ps", 'Get-NetFirewallRule -DisplayName "Remote Desktop*" | Select-Object DisplayName, Enabled').text, /False/);
  const gone = run(state, "ps", 'Remove-NetFirewallRule -DisplayName "Legacy backup agent (old product, uninstalled)"').state;
  assert.doesNotMatch(run(gone, "ps", "Get-NetFirewallRule | Select-Object DisplayName").text, /Legacy backup/);
});

test("firewall: the common mistakes do not pass the checks", () => {
  const state = findSimProject(...FW_PROJECT)!.machine.create();
  // Adding the scoped SMB rule while the broad predefined one stays on still allows everyone.
  const added = fwSteps(state, [FW_RULES[2]]);
  assert.equal(fwTasks(added).smb, false);
  assert.equal(fwTasks(fwSteps(added, [FW_RULES[1]])).smb, true);
  // Scoping SMB to the wrong subnets, or to every profile, fails.
  assert.equal(fwTasks(fwSteps(state, [FW_RULES[1], FW_RULES[2].replace("192.168.30.0/24", "192.168.40.0/24")])).smb, false);
  assert.equal(fwTasks(fwSteps(state, [FW_RULES[1], FW_RULES[2].replace("-Profile Domain", "")])).smb, false);
  // Disabling every Remote Desktop rule locks the admins out.
  assert.equal(fwTasks(fwSteps(state, [FW_RULES[0]])).rdp, true);
  assert.equal(fwTasks(fwSteps(state, [FW_RULES[0], 'Disable-NetFirewallRule -DisplayName "HQ-FS01 RDP from admin subnet"'])).rdp, false);
  // Leaving the broad Remote Desktop rule on fails.
  assert.equal(fwTasks(state).rdp, false);
  // Disabling the legacy rule is not removing it.
  assert.equal(fwTasks(fwSteps(state, ['Disable-NetFirewallRule -DisplayName "Legacy backup agent (old product, uninstalled)"'])).legacy, false);
  // Exporting after a change is too late.
  const late = fwSteps(state, [FW_PROFILES[0], ...FW_EXPORT]);
  assert.equal(fwTasks(late).export, false);
  assert.equal(fwTasks(fwSteps(state, FW_EXPORT)).export, true);
});

test("firewall: a GPO is only delivered after Save-NetGPO and gpupdate, and the active store shows it", () => {
  const state = findSimProject(...FW_PROJECT)!.machine.create();
  assert.match(run(state, "ps", 'Set-NetFirewallProfile -Profile Domain -LogBlocked True -GPOSession $gpo').text, /session is not open/);
  assert.match(run(state, "ps", 'Open-NetGPO -PolicyStore "nonsense"').text, /not valid|^$/);
  const authored = fwSteps(state, FW_POLICY.slice(0, 4));
  assert.equal(fwTasks(authored).gpo, false);
  const updatedUnsaved = fwSteps(authored, ["gpupdate /force"]);
  assert.equal(fwTasks(updatedUnsaved).gpo, false);
  const saved = fwSteps(authored, ["Save-NetGPO -GPOSession $gpo"]);
  assert.equal(fwTasks(saved).gpo, false);
  const applied = fwSteps(saved, ["gpupdate /force"]);
  assert.equal(fwTasks(applied).gpo, true);
  assert.equal(fwTasks(applied).active, false);
  assert.match(run(applied, "ps", "gpupdate /force").text, /Computer Policy update has completed successfully/);
  const active = run(applied, "ps", FW_VERIFY[0]);
  assert.match(active.text, /SMB from staff\s+Inbound\s+Allow/);
  assert.match(active.text, /RDP from admin subnet\s+Inbound\s+Allow/);
  assert.equal(fwTasks(active.state).active, true);
  // The same policy with no admin rule is the listed mistake.
  const noAdmin = fwSteps(state, [FW_POLICY[0], FW_POLICY[1], FW_POLICY[3], ...FW_POLICY.slice(4)]);
  assert.equal(fwTasks(noAdmin).gpo, false);
  // A block-all rule in the GPO fails too.
  const blockAll = fwSteps(state, [...FW_POLICY.slice(0, 4), 'New-NetFirewallRule -DisplayName "Block all" -Direction Inbound -Action Block -GPOSession $gpo', ...FW_POLICY.slice(4)]);
  assert.equal(fwTasks(blockAll).gpo, false);
  // A GPO without dropped-packet logging fails.
  const noLog = fwSteps(state, [FW_POLICY[0], FW_POLICY[1], FW_POLICY[2], ...FW_POLICY.slice(4)]);
  assert.equal(fwTasks(noLog).gpo, false);
});

test("firewall: netsh export writes a file and import restores the configuration", () => {
  const state = findSimProject(...FW_PROJECT)!.machine.create();
  const exported = run(state, "ps", FW_EXPORT[0]);
  assert.match(exported.text, /Ok\./);
  assert.ok(lookup(exported.state.fs, "C:\\Backup\\before.wfw").node);
  assert.match(run(state, "ps", 'netsh advfirewall export "C:\\Nowhere\\x.wfw"').text, /cannot find the path/);
  assert.match(run(state, "ps", 'netsh advfirewall import "C:\\Backup\\missing.wfw"').text, /cannot find the file/);
  const changed = fwSteps(exported.state, [...FW_PROFILES, ...FW_RULES]);
  const restored = run(changed, "ps", 'netsh advfirewall import "C:\\Backup\\before.wfw"').state;
  assert.match(run(restored, "ps", "Get-NetFirewallProfile | Select-Object Name, Enabled").text, /Public\s+False/);
  assert.match(run(restored, "ps", "Get-NetFirewallRule | Select-Object DisplayName").text, /Legacy backup agent/);
});

test("firewall: a learner completing every part finishes the project and keeps it after a reload", () => {
  const done = fwSteps(findSimProject(...FW_PROJECT)!.machine.create(), [...FW_EXPORT, ...FW_PROFILES, ...FW_RULES, ...FW_POLICY, ...FW_VERIFY]);
  assert.deepEqual(Object.values(fwTasks(done)), [true, true, true, true, true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(fwTasks(reloaded)), [true, true, true, true, true, true, true, true]);
  assert.match(run(reloaded, "ps", "Get-NetFirewallProfile | Select-Object Name, LogBlocked").text, /Public\s+True/);
});

// ---- Harden a Server to a Baseline (module 56) ----

const HD_PROJECT = ["windows-administration", "windows-security-administration", "security-hardening", "harden-a-server-to-a-baseline"] as const;
const hdTasks = (state: MachineState) => taskStates(findSimProject(...HD_PROJECT)!, state);
const HD_AUDIT = "Set-SmbServerConfiguration -AuditSmb1Access $true -Confirm:$false";
const HD_STEPS = [
  HD_AUDIT,
  "Get-WinEvent -LogName Microsoft-Windows-SMBServer/Audit",
  "Set-SmbServerConfiguration -EnableSMB1Protocol $false -Confirm:$false",
  'Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -Name LmCompatibilityLevel -Value 5',
  'auditpol /set /subcategory:"Logon" /success:enable /failure:enable',
  "Test-ScanUpload",
];
const HD_RECORD =
  'Set-Content -Path C:\\IT\\Hardening-Record.txt -Value "HQ-FS01 baseline. Before: 0 of 4. After: 3 of 4. Exception: SMB signing not required. Reason: the floor-2 label scanner cannot sign and would stop saving scans. Owner: Priya Raman. Review: 2027-03-31."';
const hdDone = () => runLines(createHqFs01Baseline(), [...HD_STEPS, HD_RECORD]);

test("the hardening project starts on HQ-FS01 with the baseline unmet and nothing done", () => {
  const state = createHqFs01Baseline();
  assert.equal(findSimProject(...HD_PROJECT)?.machine.id, "hq-fs01-baseline");
  assert.equal(Object.values(hdTasks(state)).filter(Boolean).length, 0);
  assert.match(run(state, "ps", "Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol, EnableSMB2Protocol, RequireSecuritySignature").text, /EnableSMB1Protocol EnableSMB2Protocol RequireSecuritySignature\n-+ -+ -+\nTrue\s+True\s+False/);
  assert.match(run(state, "ps", 'Get-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -Name LmCompatibilityLevel').text, /LmCompatibilityLevel : 1/);
  assert.match(run(state, "ps", 'auditpol /get /subcategory:"Logon"').text, /Logon\s+No Auditing/);
  assert.match(run(state, "cmd", 'auditpol /get /subcategory:"Logon"').text, /Logon\s+No Auditing/);
  const score = run(state, "ps", "Get-BaselineScore").text;
  assert.match(score, /Score: 0 of 4 settings met/);
});

test("a learner who hardens HQ-FS01 and documents the signing exception passes every task", () => {
  const done = hdDone();
  assert.deepEqual(Object.values(hdTasks(done)).every(Boolean), true, JSON.stringify(hdTasks(done)));
  assert.match(run(done, "ps", "Get-BaselineScore").text, /Score: 3 of 4 settings met/);
  assert.match(run(done, "ps", "Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol").text, /False/);
  assert.match(run(done, "ps", 'auditpol /get /subcategory:"Logon"').text, /Success and Failure/);
  assert.match(run(done, "ps", "Test-ScanUpload").text, /OK\s+Test scan saved/);
});

test("hardening mistakes do not pass: requiring signing breaks the scanner, SMBv1 off before auditing, no record", () => {
  // Requiring SMB signing (the baseline wants it) stops the scanner saving scans, so the scanner task cannot pass.
  const signed = runLines(createHqFs01Baseline(), [...HD_STEPS, "Set-SmbServerConfiguration -RequireSecuritySignature $true -Confirm:$false"]);
  assert.match(run(signed, "ps", "Test-ScanUpload").text, /FAILED\s+The scanner does not support SMB signing/);
  assert.equal(hdTasks(signed).scanner, false);
  assert.match(run(signed, "ps", "Get-BaselineScore").text, /Score: 4 of 4/);
  // Disabling SMBv1 without auditing who uses it first does not count.
  const unaudited = runLines(createHqFs01Baseline(), ["Set-SmbServerConfiguration -EnableSMB1Protocol $false -Confirm:$false"]);
  assert.equal(hdTasks(unaudited).smb1, false);
  // Auditing afterwards does not fix it, but turning SMBv1 on and off again in the safe order does.
  const later = runLines(unaudited, [HD_AUDIT, "Set-SmbServerConfiguration -EnableSMB1Protocol $true -Confirm:$false", "Set-SmbServerConfiguration -EnableSMB1Protocol $false -Confirm:$false"]);
  assert.equal(hdTasks(later).smb1, true);
  // The wrong NTLM level, Success-only Logon auditing and an exception with no owner are not enough.
  const level3 = runLines(createHqFs01Baseline(), ['Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -Name LmCompatibilityLevel -Value 3']);
  assert.equal(hdTasks(level3).ntlm, false);
  const successOnly = runLines(createHqFs01Baseline(), ['auditpol /set /subcategory:"Logon" /success:enable']);
  assert.equal(hdTasks(successOnly).logon, false);
  const noOwner = runLines(createHqFs01Baseline(), [...HD_STEPS, 'Set-Content -Path C:\\IT\\Hardening-Record.txt -Value "HQ-FS01 baseline. Before: 0 of 4. After: 3 of 4. Exception: SMB signing not required because of the scanner."']);
  assert.equal(hdTasks(noOwner).record, false);
  const wrongScore = runLines(createHqFs01Baseline(), [...HD_STEPS, HD_RECORD.replace("After: 3 of 4", "After: 4 of 4")]);
  assert.equal(hdTasks(wrongScore).record, false);
  // A record written before the work is done does not pass.
  assert.equal(hdTasks(runLines(createHqFs01Baseline(), [HD_RECORD])).record, false);
});

test("the hardening commands reject bad input", () => {
  const state = createHqFs01Baseline();
  assert.match(run(state, "ps", "Set-SmbServerConfiguration -EnableSMB1Protocol maybe").text, /Cannot convert value "maybe" to type "System.Boolean"/);
  assert.match(run(state, "ps", "Set-SmbServerConfiguration -Bogus $true").text, /A parameter cannot be found that matches parameter name 'Bogus'/);
  assert.match(run(state, "ps", 'auditpol /set /subcategory:"Nope" /success:enable').text, /The parameter is incorrect/);
  assert.match(run(state, "ps", "Get-WinEvent -LogName Microsoft-Windows-SMBServer/Audit").text, /No events were found/);
  assert.match(run(state, "ps", "auditpol /get /category:*").text, /Logon\/Logoff[\s\S]*Logon\s+No Auditing/);
});

test("the hardening state survives a page reload", () => {
  const done = hdDone();
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(hdTasks(reloaded)).every(Boolean), true);
  assert.match(run(reloaded, "ps", "Get-BaselineScore").text, /Score: 3 of 4/);
});

// ---- AD CS security: close a certificate template hole ----
const CA_PROJECT = ["windows-administration", "windows-security-administration", "ad-cs-security", "close-a-certificate-template-hole"] as const;
const caStart = () => findSimProject(...CA_PROJECT)!.machine.create();
const caSteps = (state: MachineState, lines: string[]) => lines.reduce((current, line) => run(current, line.startsWith("certutil") || line.startsWith("net ") ? "cmd" : "ps", line).state, state);
const caTasks = (state: MachineState) => Object.fromEntries(findSimProject(...CA_PROJECT)!.tasks.map((task) => [task.id, task.check(state)]));
const CA_WEB = ["Set-CertTemplate -Name WebServer-Old -EnrollGroup IIS-Admins -WriteGroup 'Domain Admins','Enterprise Admins' -Eku ServerAuth -ManagerApproval $true"];
const CA_LEGACY = ["Remove-CATemplate -Name Legacy-Project -Force"];
const CA_SAN = ["certutil -setreg policy\\EditFlags -EDITF_ATTRIBUTESUBJECTALTNAME2", "net stop certsvc && net start certsvc"];
const CA_WEBENROLL = ["Uninstall-AdcsWebEnrollment", "Uninstall-WindowsFeature ADCS-Web-Enrollment"];
const CA_KDC = ["Set-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Kdc' -Name StrongCertificateBindingEnforcement -Value 1 -Type DWord"];
const CA_SCAN = ["Invoke-Locksmith -Mode 0 | Out-File C:\\Reports\\locksmith-after.txt"];

test("ad cs: the project starts with nothing done and the scan finds the holes", () => {
  const start = caStart();
  assert.deepEqual(Object.values(caTasks(start)), [false, false, false, false, false, false]);
  const text = run(start, "ps", "Invoke-Locksmith -Mode 0").text;
  assert.match(text, /Issues found: 5/);
  assert.match(text, /ESC1\s+WebServer-Old/);
  assert.match(text, /ESC1\s+Legacy-Project/);
  assert.match(text, /ESC4\s+WebServer-Old/);
  assert.match(text, /ESC6/);
  assert.match(text, /ESC8/);
  assert.match(run(start, "ps", "Invoke-Locksmith -Mode 4").text, /not part of the simulation/);
  assert.match(run(start, "ps", "Invoke-Locksmith").text, /Choose a mode/);
  assert.match(run(start, "ps", "Get-CertTemplate").text, /WebServer-Old\s+Domain Users\s+Yes\s+ServerAuth,ClientAuth/);
  assert.match(run(start, "ps", "Get-CertTemplate -Name WebServer-Old").text, /Write\s+: Domain Admins, Enterprise Admins, Domain Users/);
  assert.match(run(start, "ps", "Get-CertTemplate -Name Nope").text, /not found/);
  assert.match(run(start, "cmd", "certutil -getreg policy\\EditFlags").text, /EDITF_ATTRIBUTESUBJECTALTNAME2 -- 40000/);
  assert.match(run(start, "cmd", "certutil -getreg policy\\EditFlags").text, /15014e \(1376590\)/);
  assert.match(run(start, "ps", "Get-Content C:\\Reports\\kdc-events.txt").text, /Event 41/);
  assert.match(run(start, "ps", "Get-WindowsFeature ADCS-Web-Enrollment").text, /Installed|\[X\]/);
});

test("ad cs: the fixes work one task at a time", () => {
  const web = caSteps(caStart(), CA_WEB);
  assert.deepEqual(caTasks(web), { "web-template": true, legacy: false, esc6: false, "web-enrollment": false, "strong-mapping": false, scan: false });
  assert.match(run(web, "ps", "Invoke-Locksmith -Mode 0").text, /Issues found: 3/);
  const legacy = caSteps(caStart(), CA_LEGACY);
  assert.equal(caTasks(legacy).legacy, true);
  assert.match(run(legacy, "cmd", "certutil -catemplates").text, /WebServer-Old/);
  assert.doesNotMatch(run(legacy, "cmd", "certutil -catemplates").text, /Legacy-Project/);
  const san = caSteps(caStart(), CA_SAN);
  assert.equal(caTasks(san).esc6, true);
  assert.doesNotMatch(run(san, "cmd", "certutil -getreg policy\\EditFlags").text, /ATTRIBUTESUBJECTALTNAME2/);
  assert.equal(caTasks(caSteps(caStart(), CA_WEBENROLL))["web-enrollment"], true);
  assert.equal(caTasks(caSteps(caStart(), CA_KDC))["strong-mapping"], true);
});

test("ad cs: Remove-CATemplate asks for confirmation without -Force", () => {
  const result = ps(caStart(), "C:\\", "Remove-CATemplate -Name Legacy-Project");
  assert.ok(result.confirm);
  assert.equal(caTasks(result.state).legacy, false);
  assert.match(run(caStart(), "ps", "Remove-CATemplate -Name Nope -Force").text, /was not found/);
  assert.match(run(caSteps(caStart(), CA_LEGACY), "ps", "Remove-CATemplate -Name Legacy-Project -Force").text, /not issued/);
});

test("ad cs: the mistakes the lessons warn about do not pass", () => {
  // Leaving ClientAuth in, keeping Domain Users enrolled, or skipping approval leaves the hole.
  assert.equal(caTasks(caSteps(caStart(), ["Set-CertTemplate -Name WebServer-Old -EnrollGroup IIS-Admins -WriteGroup 'Domain Admins' -ManagerApproval $true"]))["web-template"], false);
  assert.equal(caTasks(caSteps(caStart(), ["Set-CertTemplate -Name WebServer-Old -EnrollGroup IIS-Admins,'Domain Users' -WriteGroup 'Domain Admins' -Eku ServerAuth -ManagerApproval $true"]))["web-template"], false);
  assert.equal(caTasks(caSteps(caStart(), ["Set-CertTemplate -Name WebServer-Old -EnrollGroup IIS-Admins -WriteGroup 'Domain Admins' -Eku ServerAuth"]))["web-template"], false);
  // Checking enrollment but not write permission leaves ESC4.
  assert.equal(caTasks(caSteps(caStart(), ["Set-CertTemplate -Name WebServer-Old -EnrollGroup IIS-Admins -Eku ServerAuth -ManagerApproval $true"]))["web-template"], false);
  // Unticking the name setting breaks the intranet (the IIS team types the name by hand).
  assert.equal(caTasks(caSteps(caStart(), [...CA_WEB, "Set-CertTemplate -Name WebServer-Old -SupplyInRequest $false"]))["web-template"], false);
  // Unpublishing the template the intranet needs does not pass either.
  assert.equal(caTasks(caSteps(caStart(), [...CA_WEB, "Remove-CATemplate -Name WebServer-Old -Force"]))["web-template"], false);
  // Giving Everyone write on a template is a hole of its own.
  assert.equal(caTasks(caSteps(caStart(), [...CA_WEB, "Set-CertTemplate -Name WebServer-Old -WriteGroup Everyone"]))["web-template"], false);
  assert.match(run(caStart(), "ps", "Set-CertTemplate -Name WebServer-Old -EnrollGroup Nobody").text, /was not found in the directory/);
  assert.match(run(caStart(), "ps", "Set-CertTemplate -Name WebServer-Old -Eku Nonsense").text, /Unknown EKU/);
  assert.match(run(caStart(), "ps", "Set-CertTemplate -Name WebServer-Old").text, /Nothing to change/);
  // Unpublishing User breaks the other templates people use.
  assert.equal(caTasks(caSteps(caStart(), [...CA_LEGACY, "Remove-CATemplate -Name User -Force"])).legacy, false);
  assert.equal(caTasks(caSteps(caStart(), [...CA_LEGACY, "Set-CertTemplate -Name Computer -EnrollGroup 'Domain Users'"])).legacy, false);
  // Clearing the flag without restarting the CA service changes nothing yet.
  const saved = caSteps(caStart(), [CA_SAN[0]]);
  assert.equal(caTasks(saved).esc6, false);
  assert.match(run(saved, "ps", "Invoke-Locksmith -Mode 0").text, /ESC6/);
  assert.match(run(caStart(), "cmd", "certutil -setreg policy\\EditFlags -SOMETHING").text, /parameter is incorrect/);
  assert.match(run(caStart(), "cmd", "certutil -getreg CA\\AuditFilter").text, /policy\\EditFlags only/);
  // Uninstalling only the configuration, or only the feature, is not enough.
  assert.equal(caTasks(caSteps(caStart(), [CA_WEBENROLL[0]]))["web-enrollment"], false);
  assert.equal(caTasks(caSteps(caStart(), [CA_WEBENROLL[1]]))["web-enrollment"], false);
  assert.match(run(caSteps(caStart(), [CA_WEBENROLL[0]]), "ps", CA_WEBENROLL[0]).text, /not configured/);
  // Full enforcement with two weak mappings outstanding, or doing nothing, does not pass.
  assert.equal(caTasks(caSteps(caStart(), [CA_KDC[0].replace("-Value 1", "-Value 2")]))["strong-mapping"], false);
  assert.equal(caTasks(caSteps(caStart(), [CA_KDC[0].replace("-Value 1", "-Value 0")]))["strong-mapping"], false);
  // A scan saved before the fixes, or saved after only some, does not count.
  assert.equal(caTasks(caSteps(caStart(), CA_SCAN)).scan, false);
  assert.equal(caTasks(caSteps(caStart(), [...CA_WEB, ...CA_SCAN])).scan, false);
  assert.match(run(caStart(), "ps", "Invoke-Locksmith -Mode 0 | Out-File").text, /FilePath/);
  assert.match(run(caStart(), "ps", "Invoke-Locksmith -Mode 0 | Out-File C:\\Nope\\x.txt").text, /Could not find a part/);
  assert.match(run(caStart(), "ps", "Get-CertTemplate | Sort-Object Name").text, /not supported/);
});

test("ad cs: a learner completing every part finishes the project and keeps it after a reload", () => {
  const done = caSteps(caStart(), [...CA_WEB, ...CA_LEGACY, ...CA_SAN, ...CA_WEBENROLL, ...CA_KDC, ...CA_SCAN]);
  assert.deepEqual(Object.values(caTasks(done)), [true, true, true, true, true, true]);
  assert.match(run(done, "ps", "Get-Content C:\\Reports\\locksmith-after.txt").text, /No issues found/);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(caTasks(reloaded)), [true, true, true, true, true, true]);
  assert.match(run(reloaded, "ps", "Get-CertTemplate -Name WebServer-Old").text, /Eku\s+: ServerAuth/);
  // Breaking something afterwards takes the scan task back.
  assert.equal(caTasks(caSteps(done, ["Set-CertTemplate -Name WebServer-Old -ManagerApproval $false -EnrollGroup 'Domain Users' -Eku ServerAuth,ClientAuth"])).scan, false);
});

// ---------------------------------------------------------------- account security (module 51)

const ACCT_PROJECT = ["windows-administration", "windows-security-administration", "account-security", "secure-accounts-after-an-audit"] as const;
const ACCT_PASSWORD = "Set-ADDefaultDomainPasswordPolicy -Identity harborline.local -MinPasswordLength 14 -ComplexityEnabled $true";
const ACCT_LOCKOUT = "Set-ADDefaultDomainPasswordPolicy -Identity harborline.local -LockoutThreshold 10 -LockoutDuration 00:15:00 -LockoutObservationWindow 00:15:00";
const ACCT_ADMINS = [
  "New-ADOrganizationalUnit -Name 'Admin Accounts' -Path 'DC=harborline,DC=local'",
  ...["dchen", "rortiz"].flatMap((sam) => [
    `New-ADUser -Name adm-${sam} -SamAccountName adm-${sam} -Path 'OU=Admin Accounts,DC=harborline,DC=local' -AccountPassword (ConvertTo-SecureString 'Tr1cky-Admin-Passphrase!' -AsPlainText -Force) -Enabled $true`,
    `Add-ADGroupMember -Identity 'Domain Admins' -Members adm-${sam}`,
    `Remove-ADGroupMember -Identity 'Domain Admins' -Members ${sam} -Confirm:$false`,
  ]),
];
const ACCT_GMSA = [
  "Add-KdsRootKey -EffectiveTime (Get-Date).AddHours(-10)",
  "New-ADGroup -Name BackupServers -GroupScope Global -GroupCategory Security -Path 'OU=Groups,OU=Harborline,DC=harborline,DC=local'",
  "Add-ADGroupMember -Identity BackupServers -Members 'HQ-BK01$','HQ-BK02$'",
  "New-ADServiceAccount -Name gmsa-backup -DNSHostName gmsa-backup.harborline.local -PrincipalsAllowedToRetrieveManagedPassword BackupServers",
  "Install-ADServiceAccount -Identity gmsa-backup",
];
const ACCT_RETIRE = [
  'sc.exe config BackupAgent obj= "HARBORLINE\\gmsa-backup$"',
  "Remove-ADGroupMember -Identity 'Domain Admins' -Members svc-backup -Confirm:$false",
  "Disable-ADAccount -Identity svc-backup",
];
const ACCT_PSO = [
  "New-ADFineGrainedPasswordPolicy -Name AdminPSO -Precedence 10 -MinPasswordLength 20 -ComplexityEnabled $true -PasswordHistoryCount 24 -MinPasswordAge 1.00:00:00 -MaxPasswordAge 365.00:00:00 -LockoutThreshold 10 -LockoutDuration 00:15:00 -LockoutObservationWindow 00:15:00 -ReversibleEncryptionEnabled $false",
  "Add-ADFineGrainedPasswordPolicySubject -Identity AdminPSO -Subjects 'Domain Admins'",
];
const ACCT_NOTE = 'Set-Content C:\\Reports\\changes.txt "Password minimum 14, lockout after 10 for 15 minutes. Admin accounts adm-dchen, adm-rortiz. gmsa-backup replaces svc-backup. AdminPSO 20 characters."';

function acctSteps(state: MachineState, steps: string[]) {
  let current = state;
  for (const step of steps) {
    const result = run(current, "ps", step);
    assert.doesNotMatch(result.text, /\bFAILED\b|Cannot find|already exists|Key does not exist|constraint|must be/, `${step} -> ${result.text}`);
    current = result.state;
  }
  return current;
}

function acctTasks(state: MachineState) {
  const project = findSimProject(...ACCT_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

test("account security project starts with weak policy and nothing done", () => {
  const project = findSimProject(...ACCT_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "HQ-BK01");
  assert.deepEqual(Object.values(acctTasks(state)), [false, false, false, false, false, false, false]);
  const policy = run(state, "ps", "Get-ADDefaultDomainPasswordPolicy").text;
  assert.match(policy, /MinPasswordLength\s+: 7/);
  assert.match(policy, /LockoutThreshold\s+: 0/);
  assert.match(run(state, "ps", "Search-ADAccount -LockedOut").text, /tbrooks\s+True/);
  assert.match(run(state, "ps", "Get-ADUser -Filter 'PasswordNeverExpires -eq $true' -Properties PasswordNeverExpires | Select-Object SamAccountName, Enabled").text, /svc-backup\s+True/);
});

test("account security: password and lockout policy are validated and saved", () => {
  const state = findSimProject(...ACCT_PROJECT)!.machine.create();
  assert.match(run(state, "ps", "Set-ADDefaultDomainPasswordPolicy -MinPasswordLength 14").text, /missing mandatory parameters: Identity/);
  assert.match(run(state, "ps", "Set-ADDefaultDomainPasswordPolicy -Identity other.example -MinPasswordLength 14").text, /Cannot find an object/);
  assert.match(run(state, "ps", "Set-ADDefaultDomainPasswordPolicy -Identity harborline.local -LockoutDuration 00:10:00").text, /observation window must be less than or equal/);
  const length = acctSteps(state, [ACCT_PASSWORD]);
  assert.equal(acctTasks(length).password, true);
  assert.equal(acctTasks(length).lockout, false);
  assert.match(run(length, "ps", "Get-ADDefaultDomainPasswordPolicy").text, /MinPasswordLength\s+: 14/);
  const locked = acctSteps(length, [ACCT_LOCKOUT]);
  assert.equal(acctTasks(locked).lockout, true);
  assert.match(run(locked, "ps", "Get-ADDefaultDomainPasswordPolicy").text, /LockoutDuration\s+: 00:15:00/);
  // A threshold of 0 (never lock) and a weak length do not pass.
  assert.equal(acctTasks(acctSteps(state, ["Set-ADDefaultDomainPasswordPolicy -Identity harborline.local -MinPasswordLength 10"])).password, false);
  assert.equal(acctTasks(acctSteps(state, ["Set-ADDefaultDomainPasswordPolicy -Identity harborline.local -LockoutThreshold 0 -LockoutDuration 00:15:00 -LockoutObservationWindow 00:15:00"])).lockout, false);
  // Unlocking the account does not fix the policy, and works.
  const unlocked = acctSteps(state, ["Unlock-ADAccount -Identity tbrooks"]);
  assert.doesNotMatch(run(unlocked, "ps", "Search-ADAccount -LockedOut").text, /tbrooks/);
  assert.match(run(state, "ps", "Unlock-ADAccount -Identity nobody").text, /Cannot find an object/);
});

test("account security: admins need separate accounts and the daily ones leave Domain Admins", () => {
  const state = findSimProject(...ACCT_PROJECT)!.machine.create();
  const added = acctSteps(state, ACCT_ADMINS.slice(0, 4));
  assert.equal(acctTasks(added).admins, false);
  const done = acctSteps(state, ACCT_ADMINS);
  assert.equal(acctTasks(done).admins, true);
  // Making admin accounts but leaving the daily ones as Domain Admins is the audit finding, not the fix.
  const both = acctSteps(state, [ACCT_ADMINS[0], ACCT_ADMINS[1], ACCT_ADMINS[2], ACCT_ADMINS[4], ACCT_ADMINS[5]]);
  assert.equal(acctTasks(both).admins, false);
});

test("account security: a gMSA needs a usable KDS key, its group, and the server in that group", () => {
  const state = findSimProject(...ACCT_PROJECT)!.machine.create();
  const create = "New-ADServiceAccount -Name gmsa-backup -DNSHostName gmsa-backup.harborline.local -PrincipalsAllowedToRetrieveManagedPassword BackupServers";
  const group = "New-ADGroup -Name BackupServers -GroupScope Global -GroupCategory Security -Path 'OU=Groups,OU=Harborline,DC=harborline,DC=local'";
  const withGroup = acctSteps(state, [group]);
  assert.match(run(withGroup, "ps", create).text, /Key does not exist/);
  // A key created without back-dating is not valid for ten hours.
  const fresh = run(withGroup, "ps", "Add-KdsRootKey");
  assert.match(fresh.text, /Guid/);
  assert.match(run(fresh.state, "ps", create).text, /Key does not exist/);
  const keyed = acctSteps(withGroup, [ACCT_GMSA[0]]);
  assert.match(run(keyed, "ps", "New-ADServiceAccount -Name gmsa-backup -PrincipalsAllowedToRetrieveManagedPassword BackupServers").text, /DNSHostName/);
  assert.match(run(keyed, "ps", "New-ADServiceAccount -Name gmsa-backup -DNSHostName gmsa-backup.harborline.local -PrincipalsAllowedToRetrieveManagedPassword Nope").text, /Cannot find an object/);
  const created = acctSteps(keyed, [create]);
  assert.match(run(created, "ps", "Get-ADServiceAccount gmsa-backup").text, /SamAccountName\s+: gmsa-backup\$/);
  // This server is not in the group yet: install is refused and the test says False.
  assert.match(run(created, "ps", "Install-ADServiceAccount -Identity gmsa-backup").text, /Access is denied/);
  assert.match(run(created, "ps", "Test-ADServiceAccount -Identity gmsa-backup").text, /False/);
  const member = acctSteps(created, ["Add-ADGroupMember -Identity BackupServers -Members 'HQ-BK01$','HQ-BK02$'", "Install-ADServiceAccount -Identity gmsa-backup"]);
  assert.match(run(member, "ps", "Test-ADServiceAccount -Identity gmsa-backup").text, /True/);
  assert.equal(acctTasks(member).gmsa, true);
  assert.match(run(created, "ps", "Add-ADGroupMember -Identity BackupServers -Members 'NOPE$'").text, /Cannot find an object/);
  // Only one backup server in the group is not enough for the project.
  const one = acctSteps(created, ["Add-ADGroupMember -Identity BackupServers -Members 'HQ-BK01$'", "Install-ADServiceAccount -Identity gmsa-backup"]);
  assert.equal(acctTasks(one).gmsa, false);
});

test("account security: the service moves to the gMSA and svc-backup is retired", () => {
  const state = findSimProject(...ACCT_PROJECT)!.machine.create();
  assert.match(run(state, "ps", 'sc.exe config BackupAgent obj= "HARBORLINE\\gmsa-backup$"').text, /1057/);
  assert.match(run(state, "ps", "sc.exe qc BackupAgent").text, /svc-backup/);
  const ready = acctSteps(state, ACCT_GMSA);
  const moved = acctSteps(ready, [ACCT_RETIRE[0]]);
  assert.match(run(moved, "ps", "sc.exe qc BackupAgent").text, /gmsa-backup\$/);
  // Moving the service while leaving svc-backup as a Domain Admin does not finish the task.
  assert.equal(acctTasks(moved).retire, false);
  const retired = acctSteps(moved, ACCT_RETIRE.slice(1));
  assert.equal(acctTasks(retired).retire, true);
});

test("account security: fine-grained policies resolve by precedence and only take users and groups", () => {
  let state = acctSteps(findSimProject(...ACCT_PROJECT)!.machine.create(), ACCT_ADMINS);
  assert.match(run(state, "ps", "New-ADFineGrainedPasswordPolicy -Name Weak -MinPasswordLength 20").text, /missing mandatory parameters: Precedence/);
  assert.match(run(state, "ps", "Add-ADFineGrainedPasswordPolicySubject -Identity Nope -Subjects 'Domain Admins'").text, /Cannot find an object/);
  state = acctSteps(state, [ACCT_PSO[0]]);
  assert.match(run(state, "ps", ACCT_PSO[0]).text, /already exists/);
  assert.match(run(state, "ps", "Add-ADFineGrainedPasswordPolicySubject -Identity AdminPSO -Subjects 'OU=Admin Accounts,DC=harborline,DC=local'").text, /organizational unit/);
  assert.match(run(state, "ps", "Add-ADFineGrainedPasswordPolicySubject -Identity AdminPSO -Subjects BackupServers").text, /Cannot find|global security/);
  // No subject yet: the admin falls back to the domain policy and nothing is returned.
  assert.equal(run(state, "ps", "Get-ADUserResultantPasswordPolicy -Identity adm-dchen").text.trim(), "");
  assert.equal(acctTasks(state).pso, false);
  state = acctSteps(state, [ACCT_PSO[1]]);
  assert.match(run(state, "ps", "Get-ADUserResultantPasswordPolicy -Identity adm-dchen").text, /MinPasswordLength\s+: 20/);
  assert.equal(acctTasks(state).pso, true);
  // A policy with only the length set keeps the weak defaults (no lockout) and fails.
  const lengthOnly = acctSteps(acctSteps(findSimProject(...ACCT_PROJECT)!.machine.create(), ACCT_ADMINS), ["New-ADFineGrainedPasswordPolicy -Name AdminPSO -Precedence 10 -MinPasswordLength 20", ACCT_PSO[1]]);
  assert.equal(acctTasks(lengthOnly).pso, false);
  // Direct assignment beats a group, whatever the precedence.
  const direct = acctSteps(state, ["New-ADFineGrainedPasswordPolicy -Name Weaker -Precedence 1 -MinPasswordLength 8", "Add-ADFineGrainedPasswordPolicySubject -Identity Weaker -Subjects adm-dchen"]);
  assert.match(run(direct, "ps", "Get-ADUserResultantPasswordPolicy adm-dchen").text, /Name\s+: Weaker/);
  assert.match(run(direct, "ps", "Get-ADFineGrainedPasswordPolicy -Identity AdminPSO").text, /AppliesTo\s+: \{Domain Admins\}/);
});

test("account security: a learner completing every part finishes the project and keeps it after a reload", () => {
  const done = acctSteps(findSimProject(...ACCT_PROJECT)!.machine.create(), [ACCT_PASSWORD, ACCT_LOCKOUT, ...ACCT_ADMINS, ...ACCT_GMSA, ...ACCT_RETIRE, ...ACCT_PSO, ACCT_NOTE]);
  assert.deepEqual(Object.values(acctTasks(done)), [true, true, true, true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(acctTasks(reloaded)), [true, true, true, true, true, true, true]);
  assert.match(run(reloaded, "ps", "Test-ADServiceAccount gmsa-backup").text, /True/);
  // A note that leaves out the changes is not documentation.
  const empty = acctSteps(done, ['Set-Content C:\\Reports\\changes.txt "done"']);
  assert.equal(acctTasks(empty).document, false);
});

// ---------------------------------------------------------------- AppLocker project (module 55)

const AL_PROJECT = ["windows-administration", "windows-security-administration", "application-control", "block-unapproved-software"] as const;

function alSteps(state: MachineState, lines: string[]) {
  return lines.reduce((current, line) => {
    const step = run(current, "ps", line);
    return step.state;
  }, state);
}

function alTasks(state: MachineState) {
  const project = findSimProject(...AL_PROJECT)!;
  return Object.fromEntries(project.tasks.map((task) => [task.id, task.check(state)]));
}

const AL_SERVICE = ["sc.exe config appidsvc start= auto", "Start-Service AppIDSvc"];
const AL_RULES = [
  '$info = Get-ChildItem "C:\\Program Files" -Recurse -Include *.exe | Get-AppLockerFileInformation',
  "$policy = New-AppLockerPolicy -FileInformation $info -RuleType Publisher, Hash -User Everyone -Optimize",
  "Set-AppLockerPolicy -PolicyObject $policy -Merge",
  "$msi = Get-AppLockerFileInformation -Path C:\\Software\\Contoso\\Setup.msi",
  "$msiPolicy = New-AppLockerPolicy -FileInformation $msi -RuleType Publisher, Hash -User Everyone -Optimize",
  "Set-AppLockerPolicy -PolicyObject $msiPolicy -Merge",
  "$ps = Get-AppLockerFileInformation -Path C:\\Scripts\\reconcile.ps1",
  "$psPolicy = New-AppLockerPolicy -FileInformation $ps -RuleType Hash -User Everyone",
  "Set-AppLockerPolicy -PolicyObject $psPolicy -Merge",
];
const AL_EXPORT = "Get-AppLockerPolicy -Local -Xml | Set-Content C:\\Policies\\pilot.xml";
const AL_AUDIT = [
  AL_EXPORT,
  "(Get-Content C:\\Policies\\pilot.xml) -replace 'EnforcementMode=\"NotConfigured\"','EnforcementMode=\"AuditOnly\"' | Set-Content C:\\Policies\\pilot.xml",
  "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\pilot.xml",
];
const AL_LOG = "Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8003 } -MaxEvents 50 | Select-Object TimeCreated, Message";
const AL_ENFORCE = [
  AL_EXPORT,
  ...["Exe", "Msi", "Script"].map((type) => `(Get-Content C:\\Policies\\pilot.xml) -replace 'Type="${type}" EnforcementMode="AuditOnly"','Type="${type}" EnforcementMode="Enabled"' | Set-Content C:\\Policies\\pilot.xml`),
  "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\pilot.xml",
];
const AL_BLOCKED = "Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8004 } -MaxEvents 20 | Format-List TimeCreated, Message";
const AL_REGISTER = 'Set-Content C:\\IT\\exception-register.txt "LabelPrint.exe (label tool), unsigned, hash rule. Owner: Priya Raman. Review: 2027-06-30."';

function alDone() {
  const start = findSimProject(...AL_PROJECT)!.machine.create();
  let state = alSteps(start, [...AL_SERVICE, ...AL_RULES, ...AL_AUDIT]);
  state = run(state, "ps", AL_LOG).state;
  state = alSteps(state, AL_ENFORCE);
  state = run(state, "ps", AL_BLOCKED).state;
  return alSteps(state, [AL_REGISTER]);
}

test("AppLocker project is registered, starts with nothing done and lists the pilot week", () => {
  const project = findSimProject(...AL_PROJECT)!;
  assert.ok(project);
  const state = project.machine.create();
  assert.equal(state.hostname, "PILOT-PC01");
  assert.deepEqual(Object.values(alTasks(state)), [false, false, false, false, false, false, false, false]);
  assert.match(run(state, "ps", "Get-Content C:\\IT\\pilot-notes.txt").text, /FreeZip/);
  // The service is stopped, so AppLocker records nothing yet.
  assert.match(run(state, "ps", AL_LOG).text, /No events were found/);
  assert.match(run(state, "ps", "Get-Service AppIDSvc").text, /Stopped\s+AppIDSvc/);
});

test("AppLocker: the file information and generated rules follow the signature", () => {
  let state = alSteps(findSimProject(...AL_PROJECT)!.machine.create(), AL_SERVICE);
  assert.match(run(state, "ps", "Get-Service AppIDSvc").text, /Running\s+AppIDSvc/);
  const info = run(state, "ps", "Get-AppLockerFileInformation -Path C:\\Program Files\\LabelTool\\LabelPrint.exe").text;
  assert.match(info, /Cannot find path|%PROGRAMFILES%/);
  const labelInfo = run(state, "ps", 'Get-AppLockerFileInformation -Path "C:\\Program Files\\LabelTool\\LabelPrint.exe"').text;
  assert.match(labelInfo, /%PROGRAMFILES%\\LABELTOOL\\LABELPRINT\.EXE\s+SHA256 0x/);
  state = alSteps(state, AL_RULES.slice(0, 2));
  const made = run(state, "ps", "New-AppLockerPolicy -FileInformation $info -RuleType Publisher, Hash -User Everyone -Optimize").text;
  assert.match(made, /Exe\s+Publisher\s+Allow\s+CONTOSO PAYROLL, from CONTOSO LTD/);
  assert.match(made, /Exe\s+Hash\s+Allow\s+LABELPRINT\.EXE \(Hash\)/);
  // -Optimize folds the two Contoso programs into one publisher rule.
  assert.equal((made.match(/CONTOSO PAYROLL, from CONTOSO LTD/g) ?? []).length, 1);
  // Publisher only cannot cover the unsigned tool.
  assert.match(run(state, "ps", "New-AppLockerPolicy -FileInformation $info -RuleType Publisher -User Everyone -Optimize").text, /Exe\s+Publisher\s+Allow\s+FABRIKAM CHAT/);
  assert.match(run(state, "ps", "New-AppLockerPolicy -RuleType Hash").text, /mandatory parameters: FileInformation/);
  assert.match(run(state, "ps", 'Get-ChildItem "C:\\Nowhere" -Include *.exe | Get-AppLockerFileInformation').text, /Cannot find path/);
});

test("AppLocker: Test-AppLockerPolicy tells allowed from denied, and a deny comes from rules not the mode", () => {
  const state = alSteps(findSimProject(...AL_PROJECT)!.machine.create(), [...AL_SERVICE, ...AL_RULES]);
  const out = run(state, "ps", 'Test-AppLockerPolicy -PolicyObject (Get-AppLockerPolicy -Effective) -Path "C:\\Program Files\\Chat\\Chat.exe","C:\\Users\\jose\\Downloads\\FreeZip.exe" -User Everyone').text;
  assert.match(out, /Chat\.exe\s+Allowed\s+FABRIKAM CHAT, from FABRIKAM INC/);
  assert.match(out, /FreeZip\.exe\s+DeniedByDefault/);
  assert.match(run(state, "ps", "Test-AppLockerPolicy -Path C:\\Nope.exe").text, /Cannot find path/);
  assert.match(run(state, "ps", "Get-AppLockerPolicy").text, /Local, Effective or Domain/);
});

test("AppLocker: exported policy XML round-trips and sets the enforcement mode", () => {
  let state = alSteps(findSimProject(...AL_PROJECT)!.machine.create(), [...AL_SERVICE, ...AL_RULES, AL_EXPORT]);
  const xml = run(state, "ps", "Get-Content C:\\Policies\\pilot.xml").text;
  assert.match(xml, /<RuleCollection Type="Exe" EnforcementMode="NotConfigured">/);
  assert.match(xml, /<FilePublisherCondition PublisherName="O=CONTOSO LTD, L=SEATTLE, S=WA, C=US"/);
  assert.match(xml, /<FileHashCondition>/);
  state = alSteps(state, AL_AUDIT.slice(1));
  assert.match(run(state, "ps", "Get-AppLockerPolicy -Local").text, /Exe\s+AuditOnly/);
  assert.match(run(state, "ps", "Get-AppLockerPolicy -Local").text, /Dll\s+AuditOnly/);
  // Not valid XML, or a missing file, is refused and nothing changes.
  const broken = run(state, "ps", 'Set-Content C:\\Policies\\bad.xml "not xml"').state;
  assert.match(run(broken, "ps", "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\bad.xml").text, /not a valid AppLocker policy/);
  assert.match(run(broken, "ps", "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\missing.xml").text, /Cannot find path/);
  const badMode = run(broken, "ps", "(Get-Content C:\\Policies\\pilot.xml) -replace 'AuditOnly','Enforce' | Set-Content C:\\Policies\\pilot.xml").state;
  assert.match(run(badMode, "ps", "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\pilot.xml").text, /not a valid AppLocker policy/);
  // Replacing the policy without -Merge throws away the default rules.
  const replaced = alSteps(findSimProject(...AL_PROJECT)!.machine.create(), [...AL_SERVICE, AL_RULES[0], AL_RULES[1], "Set-AppLockerPolicy -PolicyObject $policy"]);
  assert.equal(alTasks(replaced).programs, false);
});

test("AppLocker: the audit log reflects the policy, the mode and the service", () => {
  const start = findSimProject(...AL_PROJECT)!.machine.create();
  // Audit mode without the service running records nothing.
  const noService = alSteps(start, [...AL_RULES, ...AL_AUDIT]);
  assert.match(run(noService, "ps", AL_LOG).text, /No events were found/);
  // With the service and no rules, every program except the Windows folder would have been blocked.
  const bare = alSteps(start, [...AL_SERVICE, ...AL_AUDIT]);
  const noisy = run(bare, "ps", AL_LOG).text;
  assert.match(noisy, /%PROGRAMFILES%\\CONTOSO\\PAYROLL\\PAYROLL\.EXE was allowed to run but would have been prevented/);
  assert.match(noisy, /%OSDRIVE%\\USERS\\JOSE\\DOWNLOADS\\FREEZIP\.EXE was allowed to run but would have been prevented/);
  assert.equal(alTasks(run(bare, "ps", AL_LOG).state).audit, false);
  // With the rules, only FreeZip is flagged and the review counts.
  const ready = alSteps(start, [...AL_SERVICE, ...AL_RULES, ...AL_AUDIT]);
  const clean = run(ready, "ps", AL_LOG);
  assert.match(clean.text, /FREEZIP\.EXE was allowed to run but would have been prevented/);
  assert.doesNotMatch(clean.text, /PAYROLL|LABELPRINT|CHAT\.EXE/);
  assert.equal(alTasks(clean.state).audit, true);
  assert.match(run(ready, "ps", "Get-WinEvent -LogName 'Microsoft-Windows-AppLocker/MSI and Script' -MaxEvents 5").text, /TWEAK\.PS1 was allowed to run but would have been prevented/);
  assert.match(run(ready, "ps", "Get-WinEvent -LogName 'Microsoft-Windows-AppLocker/EXE and DLL' | Select-Object Id, Message").text, /8002\s+%WINDIR%\\SYSTEM32\\NOTEPAD\.EXE was allowed to run\./);
});

test("AppLocker: a learner completing every part finishes the project and it survives a reload", () => {
  const done = alDone();
  assert.deepEqual(Object.values(alTasks(done)), [true, true, true, true, true, true, true, true]);
  const text = run(done, "ps", AL_BLOCKED).text;
  assert.match(text, /FREEZIP\.EXE was prevented from running\./);
  assert.doesNotMatch(text, /PAYROLL|LABELPRINT/);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(alTasks(reloaded)), [true, true, true, true, true, true, true, true]);
});

test("AppLocker: the mistakes the lessons warn about do not pass", () => {
  const start = findSimProject(...AL_PROJECT)!.machine.create();
  const ruled = alSteps(start, [...AL_SERVICE, ...AL_RULES]);
  // Enforcing before reading the audit log does not count; going back to audit and reading it does.
  const early = alSteps(ruled, AL_ENFORCE.map((line) => line.replace("AuditOnly", "NotConfigured")));
  assert.equal(alTasks(early).enforce, false);
  // A path rule for the Downloads folder is unsafe, and it allows FreeZip.
  const path = alSteps(ruled, [
    "$d = Get-AppLockerFileInformation -Path C:\\Users\\jose\\Downloads\\FreeZip.exe",
    "$dp = New-AppLockerPolicy -FileInformation $d -RuleType Path -User Everyone",
    "Set-AppLockerPolicy -PolicyObject $dp -Merge",
  ]);
  assert.equal(alTasks(path).safe, false);
  assert.equal(alTasks(path).programs, false);
  // Hash rules for the signed software pass today but break when it updates.
  const hashes = alSteps(start, [
    ...AL_SERVICE,
    '$info = Get-ChildItem "C:\\Program Files" -Recurse -Include *.exe | Get-AppLockerFileInformation',
    "$policy = New-AppLockerPolicy -FileInformation $info -RuleType Hash -User Everyone",
    "Set-AppLockerPolicy -PolicyObject $policy -Merge",
  ]);
  assert.equal(alTasks(hashes).programs, false);
  assert.match(run(hashes, "ps", 'Test-AppLockerPolicy -Path "C:\\Program Files\\Chat\\Chat.exe"').text, /Chat\.exe\s+Allowed/);
  // The service left manual: the policy would stop working after a restart.
  const manual = alSteps(start, ["Start-Service AppIDSvc"]);
  assert.equal(alTasks(manual).appid, false);
  // Enforcing the DLL collection is not accepted.
  const dll = alSteps(ruled, [
    ...AL_AUDIT,
    AL_LOG,
    AL_EXPORT,
    "(Get-Content C:\\Policies\\pilot.xml) -replace 'EnforcementMode=\"AuditOnly\"','EnforcementMode=\"Enabled\"' | Set-Content C:\\Policies\\pilot.xml",
    "(Get-Content C:\\Policies\\pilot.xml) -replace 'Type=\"Dll\" EnforcementMode=\"NotConfigured\"','Type=\"Dll\" EnforcementMode=\"Enabled\"' | Set-Content C:\\Policies\\pilot.xml",
    "Set-AppLockerPolicy -XmlPolicy C:\\Policies\\pilot.xml",
  ]);
  assert.equal(alTasks(dll).enforce, false);
  // An exception note without an owner or a review date is not enough.
  assert.equal(alTasks(alSteps(alDone(), ['Set-Content C:\\IT\\exception-register.txt "LabelPrint.exe allowed"'])).register, false);
  // Allowing FreeZip for Jose breaks the exception check too.
  const allowFreeZip = alSteps(alDone(), [
    "$f = Get-AppLockerFileInformation -Path C:\\Users\\jose\\Downloads\\FreeZip.exe",
    "$fp = New-AppLockerPolicy -FileInformation $f -RuleType Hash -User Everyone",
    "Set-AppLockerPolicy -PolicyObject $fp -Merge",
  ]);
  assert.equal(alTasks(allowFreeZip).register, false);
});

// ---- Hybrid identity: connect on-premises AD to the cloud ----
const HY_PROJECT = ["windows-administration", "cloud-and-hybrid-administration", "hybrid-identity", "connect-on-premises-ad-to-the-cloud"] as const;
const hyStart = () => findSimProject(...HY_PROJECT)!.machine.create();
const hySteps = (state: MachineState, lines: string[]) => lines.reduce((current, line) => run(current, "ps", line).state, state);
const hyTasks = (state: MachineState) => Object.fromEntries(findSimProject(...HY_PROJECT)!.tasks.map((task) => [task.id, task.check(state)]));
const HY_STAFF = "OU=Staff,OU=Harborline,DC=harborline,DC=local";
const HY_INSTALL = `Install-EntraConnect -Settings Custom -SignInMethod PHS -OU "${HY_STAFF}" -EnableSeamlessSso $true`;
const HY_FIX = ["Set-ADUser -Identity ngomez -UserPrincipalName nina.gomez@harborline.com", "Set-ADUser -Identity dkhan2 -UserPrincipalName dkhan2@harborline.com"];

test("hybrid identity: nothing is done at the start and the module is not there before install", () => {
  const start = hyStart();
  assert.deepEqual(Object.values(hyTasks(start)), [false, false, false, false]);
  assert.match(run(start, "ps", "Import-Module ADSync").text, /ADSync' was not loaded/);
  assert.match(run(start, "ps", "Get-ADSyncScheduler").text, /not recognized/);
});

test("hybrid identity: a learner can finish the project", () => {
  let state = hySteps(hyStart(), [HY_INSTALL]);
  assert.match(run(state, "ps", "Get-ADSyncError").text, /ngomez\s+InvalidSoftMatch/);
  assert.match(run(state, "ps", "Get-ADSyncError").text, /dkhan\s+AttributeValueMustBeUnique/);
  assert.match(run(state, "ps", "Get-EntraSyncedUser").text, /Tom Brooks/);
  assert.doesNotMatch(run(state, "ps", "Get-EntraSyncedUser").text, /svc-backup|Okafor|Gomez/);
  assert.deepEqual(hyTasks(state), { scope: true, signin: true, fix: false, synced: false });
  state = hySteps(state, HY_FIX);
  assert.equal(hyTasks(state).fix, true);
  assert.equal(hyTasks(state).synced, false);
  state = hySteps(state, ["Import-Module ADSync", "Start-ADSyncSyncCycle -PolicyType Delta"]);
  assert.deepEqual(Object.values(hyTasks(state)), [true, true, true, true]);
  assert.match(run(state, "ps", "Get-ADSyncError").text, /No export errors/);
  assert.match(run(state, "ps", "Get-ADSyncAADPasswordSyncConfiguration -SourceConnector harborline.local").text, /Enabled : True/);
  assert.match(run(state, "ps", "Get-AzureADSSOStatus").text, /Enabled/);
  const reloaded = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.deepEqual(Object.values(hyTasks(reloaded)), [true, true, true, true]);
});

test("hybrid identity: the mistakes the lessons warn about do not pass", () => {
  // Express settings sync the whole domain, with no Seamless SSO.
  const express = hySteps(hyStart(), ["Install-EntraConnect -Settings Express"]);
  assert.equal(hyTasks(express).scope, false);
  assert.equal(hyTasks(express).signin, false);
  assert.match(run(express, "ps", "Get-EntraSyncedUser").text, /Okafor/);
  // Narrowing the scope later needs a full sync, and a delta does not remove the admin account.
  let fixed = hySteps(express, [HY_INSTALL, ...HY_FIX, "Start-ADSyncSyncCycle -PolicyType Delta"]);
  assert.equal(hyTasks(fixed).scope, true);
  assert.equal(hyTasks(fixed).synced, false);
  fixed = hySteps(fixed, ["Start-ADSyncSyncCycle -PolicyType Initial"]);
  assert.equal(hyTasks(fixed).synced, true);
  // Pass-through authentication is not password hash sync.
  const pta = hySteps(hyStart(), [`Install-EntraConnect -Settings Custom -SignInMethod PTA -OU "${HY_STAFF}" -EnableSeamlessSso $true`]);
  assert.equal(hyTasks(pta).signin, false);
  assert.match(run(pta, "ps", "Get-ADSyncAADPasswordSyncConfiguration -SourceConnector harborline.local").text, /Enabled : False/);
  // No Seamless SSO.
  assert.equal(hyTasks(hySteps(hyStart(), [`Install-EntraConnect -Settings Custom -SignInMethod PHS -OU "${HY_STAFF}"`])).signin, false);
  // Deleting the duplicate contractor clears the error but loses the account.
  const deleted = hySteps(hySteps(hyStart(), [HY_INSTALL, HY_FIX[0], "Remove-ADUser -Identity dkhan2 -Confirm:$false"]), ["Start-ADSyncSyncCycle -PolicyType Delta"]);
  assert.equal(hyTasks(deleted).fix, false);
  // Fixing the accounts but never syncing again leaves them out of the cloud.
  assert.equal(hyTasks(hySteps(hyStart(), [HY_INSTALL, ...HY_FIX])).synced, false);
  // Bad input is refused.
  assert.match(run(hyStart(), "ps", `Install-EntraConnect -OU "OU=Nope,DC=harborline,DC=local"`).text, /was not found/);
  assert.match(run(hySteps(hyStart(), [HY_INSTALL]), "ps", "Start-ADSyncSyncCycle").text, /PolicyType/);
});

// ---- Intune: manage laptops ----
const IN_PROJECT = ["windows-administration", "cloud-and-hybrid-administration", "microsoft-intune", "manage-laptops-with-intune"] as const;
const inStart = () => findSimProject(...IN_PROJECT)!.machine.create();
const inSteps = (state: MachineState, lines: string[]) => lines.reduce((current, line) => run(current, "ps", line).state, state);
const inTasks = (state: MachineState) => Object.fromEntries(findSimProject(...IN_PROJECT)!.tasks.map((task) => [task.id, task.check(state)]));
const IN_ENROLL = ["Import-AutopilotDevice -CsvPath C:\\Rollout\\hardware-hashes.csv", "New-AutopilotProfile -Name 'Sales and Finance laptops' -GroupName Sales-Finance-Laptops"];
const IN_PROFILE = ["New-IntuneConfigProfile -Name 'Laptop baseline' -Setting 'BitLocker=On','Firewall=On','ScreenLockMinutes=5' -AssignTo Pilot-IT", "Get-IntuneProfileStatus -Name 'Laptop baseline'"];
const IN_COMPLIANCE = ["New-IntuneCompliancePolicy -Name 'Laptop compliance' -RequireBitLocker -RequireSecureBoot -MinimumOSBuild 26100 -GraceDays 1 -AssignTo Sales-Finance-Laptops"];
const IN_ACCESS = ["New-ConditionalAccessPolicy -Name 'Compliant device for Microsoft 365' -RequireCompliantDevice -State ReportOnly -ExcludeGroup Emergency-Access", "Get-ConditionalAccessReport -Name 'Compliant device for Microsoft 365'", "Set-ConditionalAccessPolicy -Name 'Compliant device for Microsoft 365' -State On"];
const IN_APP = [
  "IntuneWinAppUtil.exe -c C:\\Source\\VPN -s setup.msi -o C:\\Output",
  "New-IntuneWin32App -Name 'Company VPN' -PackagePath C:\\Output\\setup.intunewin -InstallCommand 'msiexec /i setup.msi /qn' -UninstallCommand 'msiexec /x {8A3F5C21-7B4E-4D19-9C60-2E5A1B7F3D84} /qn' -DetectionRule MsiProductCode -ProductCode {8A3F5C21-7B4E-4D19-9C60-2E5A1B7F3D84} -Intent Required -AssignTo Pilot-IT",
];
const IN_LOST = ["Invoke-IntuneDeviceAction -DeviceName TARA-LT01 -Action Wipe", "Disable-EntraUser -UserPrincipalName tara.lee@harborline.com", "Revoke-EntraUserSession -UserPrincipalName tara.lee@harborline.com"];

test("Intune: nothing is done at the start and the cmdlets say what is missing", () => {
  const start = inStart();
  assert.equal(start.hostname, "HQ-ADM01");
  assert.deepEqual(Object.values(inTasks(start)), [false, false, false, false, false, false]);
  assert.match(run(start, "ps", "Get-IntuneDevice").text, /TARA-LT01/);
  assert.match(run(start, "ps", "Get-Content C:\\Notes\\intune-notes.txt").text, /Tara Lee/);
  assert.match(run(start, "ps", "Import-AutopilotDevice -CsvPath C:\\Nope.csv").text, /Cannot find path/);
  assert.match(run(start, "ps", "New-IntuneConfigProfile -Name x -Setting 'Wallpaper=Blue' -AssignTo Pilot-IT").text, /not in the settings catalog/);
  assert.match(run(start, "ps", "New-IntuneWin32App -Name x -PackagePath C:\\Output\\setup.intunewin -InstallCommand y").text, /Package the installer/);
  assert.match(run(start, "ps", "IntuneWinAppUtil.exe -c C:\\Source\\VPN -s nothing.msi -o C:\\Output").text, /was not found/);
});

test("Intune: a learner can finish the project", () => {
  let state = inSteps(inStart(), IN_ENROLL);
  assert.equal(inTasks(state).enroll, true);
  assert.match(run(state, "ps", "Get-IntuneGroup").text, /Sales-Finance-Laptops\s+Device\s+41/);
  state = inSteps(state, IN_PROFILE);
  assert.match(run(state, "ps", "Get-IntuneProfileStatus -Name 'Laptop baseline'").text, /IT-LT03\s+Succeeded/);
  state = inSteps(state, IN_COMPLIANCE);
  assert.match(run(state, "ps", "Get-IntuneComplianceState").text, /SF-LT01\s+InGracePeriod\s+BitLocker/);
  assert.match(run(state, "ps", "Get-IntuneComplianceState").text, /IT-LT01\s+Not evaluated/);
  state = inSteps(state, IN_ACCESS);
  assert.match(run(state, "ps", "Get-ConditionalAccessPolicy").text, /On\s+true\s+Emergency-Access/);
  state = inSteps(state, IN_APP);
  assert.match(run(state, "ps", "Get-IntuneAppStatus -Name 'Company VPN'").text, /IT-LT01\s+Installed/);
  state = inSteps(state, IN_LOST);
  assert.match(run(state, "ps", "Get-IntuneDevice -Name TARA-LT01").text, /Wipe/);
  assert.deepEqual(Object.values(inTasks(state)), [true, true, true, true, true, true]);
  const reloaded = JSON.parse(JSON.stringify(state)) as MachineState;
  assert.deepEqual(Object.values(inTasks(reloaded)), [true, true, true, true, true, true]);
});

test("Intune: the mistakes the lessons warn about do not pass", () => {
  // Registering the hashes without a deployment profile, or enrolling everyone automatically, is not the Autopilot route.
  assert.equal(inTasks(inSteps(inStart(), [IN_ENROLL[0]])).enroll, false);
  assert.equal(inTasks(inSteps(inStart(), [...IN_ENROLL, "Set-IntuneAutoEnrollment -Scope All"])).enroll, false);
  assert.equal(inTasks(inSteps(inStart(), ["Set-IntuneAutoEnrollment -Scope Pilot", ...IN_ENROLL])).enroll, true);
  // A profile on every device, or on a user group, or never read, or overlapping and conflicting, does not pass.
  assert.equal(inTasks(inSteps(inStart(), ["New-IntuneConfigProfile -Name p -Setting 'BitLocker=On','Firewall=On','ScreenLockMinutes=5' -AssignTo All-Devices", "Get-IntuneProfileStatus -Name p"])).profile, false);
  assert.equal(inTasks(inSteps(inStart(), ["New-IntuneConfigProfile -Name p -Setting 'BitLocker=On','Firewall=On','ScreenLockMinutes=5' -AssignTo Sales-Users", "Get-IntuneProfileStatus -Name p"])).profile, false);
  assert.equal(inTasks(inSteps(inStart(), [IN_PROFILE[0]])).profile, false);
  let clash = inSteps(inStart(), [...IN_PROFILE, "New-IntuneConfigProfile -Name second -Setting 'ScreenLockMinutes=15' -AssignTo Pilot-IT"]);
  assert.match(run(clash, "ps", "Get-IntuneProfileStatus -Name second").text, /Conflict\s+ScreenLockMinutes/);
  assert.equal(inTasks(clash).profile, false);
  clash = inSteps(clash, ["Remove-IntuneConfigProfile -Name second"]);
  assert.equal(inTasks(clash).profile, true);
  assert.equal(inTasks(inSteps(inStart(), ["New-IntuneConfigProfile -Name p -Setting 'BitLocker=On','Firewall=On','ScreenLockMinutes=30' -AssignTo Pilot-IT", "Get-IntuneProfileStatus -Name p"])).profile, false);
  // No grace period: unencrypted laptops are blocked at once, and the report says so.
  const noGrace = inSteps(inStart(), [...IN_ENROLL, "New-IntuneCompliancePolicy -Name c -RequireBitLocker -RequireSecureBoot -MinimumOSBuild 26100 -AssignTo Sales-Finance-Laptops", "New-ConditionalAccessPolicy -Name ca -RequireCompliantDevice -State ReportOnly -ExcludeGroup Emergency-Access"]);
  assert.equal(inTasks(noGrace).compliance, false);
  assert.match(run(noGrace, "ps", "Get-ConditionalAccessReport -Name ca").text, /would be blocked: 40/);
  assert.match(run(inSteps(inStart(), [...IN_ENROLL, ...IN_COMPLIANCE, IN_ACCESS[0]]), "ps", "Get-ConditionalAccessReport -Name 'Compliant device for Microsoft 365'").text, /grace period \(still allowed\): 40/);
  // Conditional Access switched on without report-only, before a compliance policy, or without the emergency exclusion.
  assert.equal(inTasks(inSteps(inStart(), [...IN_COMPLIANCE, "New-ConditionalAccessPolicy -Name ca -RequireCompliantDevice -State On -ExcludeGroup Emergency-Access"])).access, false);
  assert.equal(inTasks(inSteps(inStart(), ["New-ConditionalAccessPolicy -Name ca -RequireCompliantDevice -State ReportOnly -ExcludeGroup Emergency-Access", "Set-ConditionalAccessPolicy -Name ca -State On", ...IN_COMPLIANCE])).access, false);
  assert.equal(inTasks(inSteps(inStart(), [...IN_COMPLIANCE, "New-ConditionalAccessPolicy -Name ca -RequireCompliantDevice -State ReportOnly", "Set-ConditionalAccessPolicy -Name ca -State On"])).access, false);
  assert.equal(inTasks(inSteps(inStart(), IN_ACCESS)).access, false);
  // A bare install command, a wrong detection code, no uninstall command or assigning to everyone fails the app.
  const pkg = "IntuneWinAppUtil.exe -c C:\\Source\\VPN -s setup.msi -o C:\\Output";
  const code = "{8A3F5C21-7B4E-4D19-9C60-2E5A1B7F3D84}";
  const bare = inSteps(inStart(), [pkg, `New-IntuneWin32App -Name 'Company VPN' -PackagePath C:\\Output\\setup.intunewin -InstallCommand 'setup.msi /qn' -UninstallCommand 'msiexec /x ${code} /qn' -DetectionRule MsiProductCode -ProductCode ${code} -AssignTo Pilot-IT`]);
  assert.equal(inTasks(bare).app, false);
  assert.match(run(bare, "ps", "Get-IntuneAppStatus -Name 'Company VPN'").text, /Failed[\s\S]*silently as System/);
  const wrongCode = inSteps(inStart(), [pkg, `New-IntuneWin32App -Name 'Company VPN' -PackagePath C:\\Output\\setup.intunewin -InstallCommand 'msiexec /i setup.msi /qn' -UninstallCommand 'msiexec /x ${code} /qn' -DetectionRule MsiProductCode -ProductCode {00000000-0000-0000-0000-000000000000} -AssignTo Pilot-IT`]);
  assert.match(run(wrongCode, "ps", "Get-IntuneAppStatus -Name 'Company VPN'").text, /detection rule did not find/);
  assert.equal(inTasks(wrongCode).app, false);
  const everyone = inSteps(inStart(), [pkg, `New-IntuneWin32App -Name 'Company VPN' -PackagePath C:\\Output\\setup.intunewin -InstallCommand 'msiexec /i setup.msi /qn' -UninstallCommand 'msiexec /x ${code} /qn' -DetectionRule MsiProductCode -ProductCode ${code} -AssignTo All-Devices`]);
  assert.equal(inTasks(everyone).app, false);
  const noDetection = inSteps(inStart(), [pkg, "New-IntuneWin32App -Name 'Company VPN' -PackagePath C:\\Output\\setup.intunewin -InstallCommand 'msiexec /i setup.msi /qn' -AssignTo Pilot-IT"]);
  assert.match(run(noDetection, "ps", "Get-IntuneAppStatus -Name 'Company VPN'").text, /detection rule/);
  assert.equal(inTasks(noDetection).app, false);
  // A retire does not wipe, deleting the record first loses the wipe, and a wipe alone leaves the account open.
  assert.equal(inTasks(inSteps(inStart(), ["Invoke-IntuneDeviceAction -DeviceName TARA-LT01 -Action Retire", IN_LOST[1], IN_LOST[2]])).lost, false);
  const deleted = inSteps(inStart(), ["Remove-IntuneDevice -DeviceName TARA-LT01", IN_LOST[0], IN_LOST[1], IN_LOST[2]]);
  assert.match(run(deleted, "ps", "Invoke-IntuneDeviceAction -DeviceName TARA-LT01 -Action Wipe").text, /was not found/);
  assert.equal(inTasks(deleted).lost, false);
  assert.equal(inTasks(inSteps(inStart(), [IN_LOST[0]])).lost, false);
  assert.match(run(inStart(), "ps", IN_LOST[0]).text, /Status: Pending/);
  assert.equal(inTasks(inSteps(inStart(), [IN_LOST[0], IN_LOST[1]])).lost, false);
});

// ---- Enforce LDAP Signing Without an Outage (module 57) ----------------------------------------------------------

const LDS_PROJECT = ["windows-administration", "windows-security-administration", "windows-platform-security-lifecycle", "enforce-ldap-signing-without-an-outage"] as const;
const ldsStart = () => findSimProject(...LDS_PROJECT)!.machine.create();
const ldsSteps = (state: MachineState, lines: string[]) => lines.reduce((current, line) => run(current, "ps", line).state, state);
const ldsTasks = (state: MachineState) => Object.fromEntries(findSimProject(...LDS_PROJECT)!.tasks.map((task) => [task.id, task.check(state)]));
const ldsOn = (names: string, body: string) => `Invoke-Command -ComputerName ${names} -ScriptBlock { ${body} }`;
const LDS_DIAG = 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Diagnostics" /v "16 LDAP Interface Events" /t REG_DWORD /d 2 /f';
const LDS_SIGN = 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Parameters" /v LDAPServerIntegrity /t REG_DWORD /d 2 /f';
const LDS_LOG = "Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=2889} -MaxEvents 200";
const LDS_LOGGING = [ldsOn("HQ-DC01,HQ-DC02", LDS_DIAG)];
const LDS_READ = [ldsOn("HQ-DC01,HQ-DC02", LDS_LOG)];
const LDS_CLIENTS = [
  "Set-LdapClient -Account svc-hrportal -Mode LDAPS",
  "Set-LdapClient -Account svc-wiki -Mode Signing",
  "Set-LdapClient -Account scan-mfp3 -Mode Replace",
  "Set-LdapClient -Account svc-payroll -Mode LDAPS",
];
const LDS_RC4 = ["Set-ADUser -Identity svc-javaapp -KerberosEncryptionType AES128,AES256", "Set-ADUser svc-fileapp -KerberosEncryptionType AES256"];
const LDS_ENFORCE = [ldsOn("HQ-DC01,HQ-DC02", LDS_SIGN)];
const LDS_REGISTER = [
  'Set-Content C:\\Reports\\enforcement-register.txt "Change | Owner | Detection"',
  'Add-Content C:\\Reports\\enforcement-register.txt "LDAP signing | owner: AD team | event 2889"',
  'Add-Content C:\\Reports\\enforcement-register.txt "Kerberos RC4 | owner: AD team | event 4769 type 0x17"',
  'Add-Content C:\\Reports\\enforcement-register.txt "SMB 1 | owner: Server team | SMB audit log"',
  'Add-Content C:\\Reports\\enforcement-register.txt "Secure Boot certificates | owner: Endpoint team | servicing events"',
];

test("ldap signing project: starts with nothing done and shows honest evidence", () => {
  const state = ldsStart();
  assert.deepEqual(Object.values(ldsTasks(state)), [false, false, false, false, false, false]);
  assert.equal(state.hostname, "HQ-DC01");
  // Nothing is logged until the logging is turned on.
  assert.match(run(state, "ps", LDS_LOG).text, /No events were found/);
  assert.match(run(state, "ps", 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Parameters" /v LDAPServerIntegrity').text, /0x1/);
  assert.match(run(state, "ps", "Get-Content C:\\Reports\\change-request.txt").text, /Month-end payroll/);
  assert.match(run(state, "ps", ldsOn("HQ-DC09", LDS_LOG)).text, /Connecting to remote server HQ-DC09 failed/);
  assert.match(run(state, "ps", "Get-LdapClient").text, /svc-hrportal/);
});

test("ldap signing project: logging, then the log on each controller shows different clients", () => {
  const logged = ldsSteps(ldsStart(), LDS_LOGGING);
  assert.equal(ldsTasks(logged).logging, true);
  assert.equal(ldsTasks(logged).read, false);
  const dc01 = run(logged, "ps", LDS_LOG).text;
  assert.match(dc01, /svc-hrportal/);
  assert.match(dc01, /scan-mfp3/);
  assert.doesNotMatch(dc01, /svc-payroll/);
  const dc02 = run(logged, "ps", ldsOn("HQ-DC02", LDS_LOG)).text;
  assert.match(dc02, /svc-payroll/);
  assert.match(dc02, /11\/30\/2026/);
  // Reading only DC01 does not count as reading both controllers.
  assert.equal(ldsTasks(ldsSteps(logged, [LDS_LOG])).read, false);
  assert.equal(ldsTasks(ldsSteps(logged, LDS_READ)).read, true);
  // Logging on only one controller does not count.
  assert.equal(ldsTasks(ldsSteps(ldsStart(), [ldsOn("HQ-DC02", LDS_DIAG)])).logging, false);
  // The 2887 summary counts the last 24 hours only, so it hides the month-end client.
  assert.match(run(logged, "ps", ldsOn("HQ-DC02", "Get-WinEvent -FilterHashtable @{LogName='Directory Service'; Id=2887}")).text, /0 clients/);
  assert.match(run(logged, "cmd", LDS_DIAG).text, /completed successfully/);
  assert.match(run(ldsStart(), "ps", ldsOn("HQ-DC01", LDS_DIAG.replace("/d 2", "/d 9"))).text, /Invalid data/);
});

test("ldap signing project: each client needs the fix it can actually use", () => {
  const start = ldsStart();
  assert.match(run(start, "ps", "Set-LdapClient -Account scan-mfp3 -Mode Signing").text, /cannot be set to Signing/);
  assert.match(run(start, "ps", "Set-LdapClient -Account svc-hrportal -Mode Signing").text, /cannot be set to Signing/);
  assert.match(run(start, "ps", "Set-LdapClient -Account svc-wiki -Mode LDAPS").text, /cannot be set to LDAPS/);
  assert.match(run(start, "ps", "Set-LdapClient -Account nobody -Mode LDAPS").text, /No client named/);
  assert.equal(ldsTasks(ldsSteps(start, LDS_CLIENTS.slice(0, 3))).clients, false);
  const fixed = ldsSteps(start, LDS_CLIENTS);
  assert.equal(ldsTasks(fixed).clients, true);
  assert.match(run(fixed, "ps", "Get-LdapClient").text, /Replaced/);
  // Once fixed, the clients no longer appear in the log.
  const logged = ldsSteps(fixed, LDS_LOGGING);
  assert.match(run(logged, "ps", LDS_LOG).text, /No events were found/);
});

test("ldap signing project: RC4 accounts are found in event 4769 and moved to AES", () => {
  const start = ldsStart();
  const rc4 = run(start, "ps", "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4769} | Where-Object { $_.Message -match 'Ticket Encryption Type:\\s+0x17' }").text;
  assert.match(rc4, /svc-javaapp/);
  assert.match(rc4, /svc-fileapp/);
  assert.doesNotMatch(rc4, /svc-sql/);
  assert.match(run(start, "ps", "Get-ADUser svc-javaapp -Properties msDS-SupportedEncryptionTypes").text, /: 4/);
  // Setting RC4 again does not fix it, and one account is not enough.
  assert.equal(ldsTasks(ldsSteps(start, ["Set-ADUser svc-javaapp -KerberosEncryptionType RC4", LDS_RC4[1]])).rc4, false);
  assert.equal(ldsTasks(ldsSteps(start, [LDS_RC4[0]])).rc4, false);
  const fixed = ldsSteps(start, LDS_RC4);
  assert.equal(ldsTasks(fixed).rc4, true);
  assert.match(run(fixed, "ps", "Get-ADUser svc-javaapp -Properties msDS-SupportedEncryptionTypes").text, /: 24/);
  assert.match(run(start, "ps", "Set-ADUser nobody -KerberosEncryptionType AES256").text, /Cannot find an object/);
  assert.match(run(start, "ps", "Set-ADUser svc-javaapp -KerberosEncryptionType AES999").text, /Cannot convert value/);
});

test("ldap signing project: enforcing too early or on one controller causes an outage or an incomplete result", () => {
  // The Friday-evening mistake: require signing with the clients still unsigned.
  const early = ldsSteps(ldsStart(), LDS_ENFORCE);
  assert.equal(ldsTasks(early).enforce, false);
  assert.match(run(early, "ps", "Test-LdapClients").text, /FAILED\s+svc-hrportal -> HQ-DC01/);
  // Fixing them afterwards does not undo the outage that happened.
  const late = ldsSteps(early, [...LDS_LOGGING, ...LDS_READ, ...LDS_CLIENTS]);
  assert.equal(ldsTasks(late).enforce, false);
  // Fixing only what DC01 showed, then enforcing both controllers, breaks payroll on DC02.
  const dc01Only = ldsSteps(ldsStart(), [...LDS_LOGGING, ldsOn("HQ-DC01", LDS_LOG), ...LDS_CLIENTS.slice(0, 3), ...LDS_ENFORCE]);
  assert.equal(ldsTasks(dc01Only).enforce, false);
  assert.match(run(dc01Only, "ps", "Test-LdapClients").text, /FAILED\s+svc-payroll -> HQ-DC02/);
  // Enforcing DC01 alone is not enough.
  const one = ldsSteps(ldsStart(), [...LDS_LOGGING, ...LDS_READ, ...LDS_CLIENTS, ldsOn("HQ-DC01", LDS_SIGN)]);
  assert.equal(ldsTasks(one).enforce, false);
  // Fix everything but skip reading the logs: not done safely.
  assert.equal(ldsTasks(ldsSteps(ldsStart(), [...LDS_CLIENTS, ...LDS_ENFORCE])).enforce, false);
  assert.match(run(ldsStart(), "ps", ldsOn("HQ-DC01", LDS_SIGN.replace("/d 2", "/d 7"))).text, /Invalid data/);
});

test("ldap signing project: the register needs all four changes, owners and the evidence", () => {
  assert.equal(ldsTasks(ldsSteps(ldsStart(), LDS_REGISTER)).register, true);
  assert.equal(ldsTasks(ldsSteps(ldsStart(), ['Set-Content C:\\Reports\\enforcement-register.txt "LDAP signing and RC4 done"'])).register, false);
  assert.equal(ldsTasks(ldsSteps(ldsStart(), LDS_REGISTER.map((line) => line.replace(/\| owner: [A-Za-z ]+/g, "|")))).register, false);
});

test("ldap signing project: a learner who does it in the safe order finishes every task, and it survives a reload", () => {
  const done = ldsSteps(ldsStart(), [...LDS_LOGGING, ...LDS_READ, ...LDS_CLIENTS, ...LDS_RC4, ...LDS_ENFORCE, ...LDS_REGISTER]);
  assert.deepEqual(Object.values(ldsTasks(done)), [true, true, true, true, true, true]);
  assert.match(run(done, "ps", "Test-LdapClients").text, /OK\s+svc-hrportal -> HQ-DC01: LDAPS bind accepted/);
  assert.doesNotMatch(run(done, "ps", "Test-LdapClients").text, /FAILED/);
  assert.match(run(done, "ps", ldsOn("HQ-DC02", 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NTDS\\Parameters" /v LDAPServerIntegrity')).text, /0x2/);
  const reloaded = JSON.parse(JSON.stringify(done)) as MachineState;
  assert.deepEqual(Object.values(ldsTasks(reloaded)), [true, true, true, true, true, true]);
});
