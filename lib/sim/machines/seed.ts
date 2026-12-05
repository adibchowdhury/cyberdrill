import { byteLength } from "../format";
import { aclTemplate, defaultPrincipals, inheritAces, P } from "../security";
import type { Ace, FileAttributes, FileSystem, FsNode, NodeType } from "../types";

const INSTALLED = "2026-03-15T14:22:00.000Z";
const WELCOME_AT = "2026-03-15T15:05:00.000Z";
const GIB = 1024 ** 3;
export const WELCOME_TEXT = "This server was installed by the IT team. Configure it according to your ticket.";

const HOSTS = [
  "# Copyright (c) 1993-2009 Microsoft Corp.",
  "#",
  "# This is a sample HOSTS file used by Microsoft TCP/IP for Windows.",
  "#",
  "# This file contains the mappings of IP addresses to host names. Each",
  "# entry should be kept on an individual line. The IP address should",
  "# be placed in the first column followed by the corresponding host name.",
  "# The IP address and the host name should be separated by at least one",
  "# space.",
  "#",
  "# Additionally, comments (such as these) may be inserted on individual",
  "# lines or following the machine name denoted by a '#' symbol.",
  "#",
  "# For example:",
  "#",
  "#      102.54.94.97     rhino.acme.com          # source server",
  "#       38.25.63.137     x.acme.com              # x client host",
  "",
  "# localhost name resolution is handled within DNS itself.",
  "#\t127.0.0.1       localhost",
  "#\t::1             localhost",
  "",
].join("\r\n");

const SERVICES = ["# Copyright (c) 1993-2009 Microsoft Corp.", "#", "echo                7/tcp", "echo                7/udp", "discard             9/tcp", "systat             11/tcp", "daytime            13/tcp", "ftp                21/tcp", "ssh                22/tcp", "telnet             23/tcp", "smtp               25/tcp", "domain             53/tcp", "domain             53/udp", "http               80/tcp", "kerberos          88/tcp", "https             443/tcp", "microsoft-ds      445/tcp", "rdp               3389/tcp", ""].join("\r\n");

const DESKTOP_INI = ["[.ShellClassInfo]", "LocalizedResourceName=@%SystemRoot%\\system32\\shell32.dll,-21769", "IconResource=%SystemRoot%\\system32\\imageres.dll,-183", ""].join("\r\n");

const CBS = [
  "2026-03-15 14:22:01, Info                  CBS    Starting TrustedInstaller initialization.",
  "2026-03-15 14:22:04, Info                  CBS    Session: 31146234_1234567890 initialized by Windows Update.",
  "2026-03-15 14:24:11, Info                  CBS    Exec: Processing complete. Package: Package_for_RollupFix~31bf3856ad364e35~amd64~~26100.1742.1.0",
  "2026-03-15 14:24:12, Info                  CBS    TI: Commit boundary reached. Pending operations: 0.",
  "",
].join("\r\n");

type AclName = Parameters<typeof aclTemplate>[0];

type Seed = {
  fs: FileSystem;
  add: (parent: FsNode | null, parentPath: string, name: string, type: NodeType, extra?: Partial<Omit<FsNode, "acl">> & { template?: AclName }) => FsNode;
};

function attributes(extra: Partial<FileAttributes> = {}): FileAttributes {
  return { readOnly: false, hidden: false, system: false, archive: false, ...extra };
}

function hashSize(name: string, min: number, span: number) {
  let hash = 0;
  for (const char of name) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return min + (hash % span);
}

function createSeed(): Seed {
  const fs: FileSystem = { nodes: {}, index: {}, volumes: [], principals: defaultPrincipals(), recycle: [], nextId: 1 };
  function add(parent: FsNode | null, parentPath: string, name: string, type: NodeType, extra: Partial<Omit<FsNode, "acl">> & { template?: AclName } = {}) {
    const id = `n${fs.nextId}`;
    fs.nextId += 1;
    const path = parent ? (parentPath.endsWith("\\") ? `${parentPath}${name}` : `${parentPath}\\${name}`) : "C:\\";
    const owner = extra.owner ?? (extra.template === "windows" || extra.template === "programs" ? P.trustedInstaller : parent?.owner ?? P.system);
    const template: Ace[] = extra.template ? aclTemplate(extra.template) : parent ? inheritAces(parent, type === "junction" ? "directory" : type, owner) : [];
    const node: FsNode = {
      id,
      name,
      type,
      parentId: parent?.id ?? null,
      size: extra.size ?? 0,
      content: extra.content === undefined ? (type === "file" ? "" : null) : extra.content,
      created: extra.created ?? INSTALLED,
      modified: extra.modified ?? INSTALLED,
      accessed: extra.accessed ?? INSTALLED,
      attributes: extra.attributes ?? attributes({ archive: type === "file" }),
      owner,
      group: extra.group ?? "BUILTIN\\Administrators",
      acl: template,
      inherit: extra.inherit ?? !extra.template,
      target: extra.target,
      lockedBy: extra.lockedBy ?? null,
    };
    fs.nodes[id] = node;
    fs.index[path.toLowerCase()] = id;
    return node;
  }
  return { fs, add };
}

function file(seed: Seed, parent: FsNode, parentPath: string, name: string, extra: Partial<Omit<FsNode, "acl">> = {}) {
  return seed.add(parent, parentPath, name, "file", extra);
}

function folder(seed: Seed, parent: FsNode, parentPath: string, name: string, extra: Partial<Omit<FsNode, "acl">> & { template?: AclName } = {}) {
  const path = parentPath.endsWith("\\") ? `${parentPath}${name}` : `${parentPath}\\${name}`;
  return { node: seed.add(parent, parentPath, name, "directory", extra), path };
}

function binaries(seed: Seed, parent: FsNode, parentPath: string, names: string[], kind: "exe" | "dll") {
  for (const name of names) {
    const known: Record<string, number> = { "cmd.exe": 289_792, "notepad.exe": 255_488, "ipconfig.exe": 228_864, "PING.EXE": 43_520, "powershell.exe": 450_560 };
    file(seed, parent, parentPath, name, {
      content: null,
      size: known[name] ?? hashSize(name, kind === "exe" ? 80_000 : 48_000, kind === "exe" ? 700_000 : 1_800_000),
      attributes: attributes({ readOnly: true, archive: true }),
    });
  }
}

export function seedFileSystem() {
  const seed = createSeed();
  const root = seed.add(null, "", "", "directory", { template: "root", owner: P.system, attributes: attributes() });
  seed.fs.volumes.push({ letter: "C", fileSystem: "NTFS", label: "", total: 126 * GIB, used: 0, rootId: root.id });
  const rootPath = "C:\\";

  seed.add(root, rootPath, "Documents and Settings", "junction", {
    template: "junction",
    owner: P.system,
    target: "C:\\Users",
    attributes: attributes({ hidden: true, system: true }),
  });
  const recycle = folder(seed, root, rootPath, "$Recycle.Bin", { template: "recycle", owner: P.system, attributes: attributes({ hidden: true, system: true }) });
  folder(seed, recycle.node, recycle.path, "S-1-5-21-4188928123-1409120464-1882741108-500", { attributes: attributes({ hidden: true, system: true }) });
  folder(seed, root, rootPath, "PerfLogs");
  const programs = folder(seed, root, rootPath, "Program Files", { template: "programs", owner: P.trustedInstaller });
  const programs86 = folder(seed, root, rootPath, "Program Files (x86)", { template: "programs", owner: P.trustedInstaller });
  const programData = folder(seed, root, rootPath, "ProgramData", { template: "root", owner: P.system, attributes: attributes({ hidden: true }) });
  const recovery = folder(seed, root, rootPath, "Recovery", { template: "system", owner: P.system, attributes: attributes({ hidden: true, system: true }) });
  folder(seed, root, rootPath, "System Volume Information", { template: "system", owner: P.system, attributes: attributes({ hidden: true, system: true }) });
  const users = folder(seed, root, rootPath, "Users", { owner: P.system });
  const windows = folder(seed, root, rootPath, "Windows", { template: "windows", owner: P.trustedInstaller });

  file(seed, root, rootPath, "pagefile.sys", { content: null, size: Math.round(1.5 * GIB), attributes: attributes({ hidden: true, system: true }), lockedBy: "System", owner: P.system });
  file(seed, root, rootPath, "DumpStack.log.tmp", { content: "Dump stack log placeholder.\r\n", attributes: attributes({ hidden: true, system: true, archive: true }), owner: P.system });

  const system32 = folder(seed, windows.node, windows.path, "System32");
  binaries(seed, system32.node, system32.path, "attrib.exe,bcdedit.exe,chkdsk.exe,choice.exe,cipher.exe,cmd.exe,comp.exe,compact.exe,control.exe,convert.exe,cscript.exe,dism.exe,diskpart.exe,driverquery.exe,eventcreate.exe,eventvwr.exe,expand.exe,extrac32.exe,fc.exe,find.exe,findstr.exe,finger.exe,fltmc.exe,forfiles.exe,format.com,fsutil.exe,ftp.exe,getmac.exe,gpresult.exe,gpupdate.exe,help.exe,hostname.exe,icacls.exe,ipconfig.exe,lodctr.exe,logman.exe,mmc.exe,mode.com,more.com,mountvol.exe,net.exe,netsh.exe,netstat.exe,notepad.exe,nslookup.exe,openfiles.exe,PING.EXE,powercfg.exe,qprocess.exe,query.exe,quser.exe,reg.exe,regedt32.exe,replace.exe,robocopy.exe,route.exe,sc.exe,schtasks.exe,sdbinst.exe,secedit.exe,sfc.exe,shutdown.exe,sort.exe,subst.exe,systeminfo.exe,takeown.exe,taskkill.exe,tasklist.exe,timeout.exe,tracerpt.exe,tree.com,tzutil.exe,unlodctr.exe,wevtutil.exe,where.exe,whoami.exe,winrs.exe,winver.exe,wmic.exe,write.exe,xcopy.exe".split(","), "exe");
  binaries(seed, system32.node, system32.path, "advapi32.dll,bcrypt.dll,cfgmgr32.dll,combase.dll,crypt32.dll,dbghelp.dll,dnsapi.dll,gdi32.dll,kernel32.dll,kernelbase.dll,mpr.dll,msvcrt.dll,netapi32.dll,ntdll.dll,ole32.dll,oleaut32.dll,pdh.dll,powrprof.dll,psapi.dll,rpcrt4.dll,sechost.dll,setupapi.dll,shell32.dll,shlwapi.dll,user32.dll,userenv.dll,version.dll,wevtapi.dll,winhttp.dll,wintrust.dll,ws2_32.dll,wtsapi32.dll".split(","), "dll");
  const knownDll: Record<string, number> = { "ntdll.dll": 2_048_512, "kernel32.dll": 760_320 };
  for (const [name, size] of Object.entries(knownDll)) {
    const node = seed.fs.nodes[seed.fs.index[`${system32.path}\\${name}`.toLowerCase()]];
    if (node) node.size = size;
  }

  const ps = folder(seed, system32.node, system32.path, "WindowsPowerShell");
  const ps1 = folder(seed, ps.node, ps.path, "v1.0");
  binaries(seed, ps1.node, ps1.path, ["powershell.exe", "powershell.exe.config", "PSEvents.dll", "pwrshsip.dll"], "dll");
  const psExe = seed.fs.nodes[seed.fs.index[`${ps1.path}\\powershell.exe`.toLowerCase()]];
  if (psExe) {
    psExe.size = 450_560;
    psExe.attributes.readOnly = true;
  }

  const drivers = folder(seed, system32.node, system32.path, "drivers");
  const etc = folder(seed, drivers.node, drivers.path, "etc");
  file(seed, etc.node, etc.path, "hosts", { content: HOSTS, size: byteLength(HOSTS) });
  file(seed, etc.node, etc.path, "services", { content: SERVICES, size: byteLength(SERVICES) });
  file(seed, etc.node, etc.path, "protocol", { content: "# Copyright (c) 1993-2009 Microsoft Corp.\r\nip 0 IP\r\nicmp 1 ICMP\r\ntcp 6 TCP\r\nudp 17 UDP\r\n", size: 96 });
  file(seed, etc.node, etc.path, "networks", { content: "# Copyright (c) 1993-2009 Microsoft Corp.\r\nloopback 127\r\n", size: 64 });
  file(seed, etc.node, etc.path, "lmhosts.sam", { content: "# Copyright (c) 1993-2009 Microsoft Corp.\r\n# This is a sample LMHOSTS file.\r\n", size: 72 });

  const config = folder(seed, system32.node, system32.path, "config");
  for (const hive of ["SYSTEM", "SOFTWARE", "SAM", "SECURITY", "DEFAULT"]) {
    file(seed, config.node, config.path, hive, { content: null, size: hashSize(hive, 8_388_608, 40_000_000), attributes: attributes({ hidden: true, system: true }), lockedBy: "System" });
  }
  const logs = folder(seed, system32.node, system32.path, "winevt");
  const evtx = folder(seed, logs.node, logs.path, "Logs");
  for (const [name, size] of [["Application.evtx", 1_056_768], ["Security.evtx", 20_971_520], ["System.evtx", 1_056_768], ["Setup.evtx", 69_632], ["Windows PowerShell.evtx", 1_048_576]] as const) {
    file(seed, evtx.node, evtx.path, name, { content: null, size, lockedBy: "EventLog", attributes: attributes({ archive: true }) });
  }
  const spool = folder(seed, system32.node, system32.path, "spool");
  folder(seed, spool.node, spool.path, "PRINTERS");
  const driversCat = folder(seed, system32.node, system32.path, "DriverStore");
  folder(seed, driversCat.node, driversCat.path, "FileRepository");

  const syswow = folder(seed, windows.node, windows.path, "SysWOW64");
  binaries(seed, syswow.node, syswow.path, "cmd.exe,notepad.exe,advapi32.dll,kernel32.dll,ntdll.dll,user32.dll,ole32.dll,shell32.dll,msvcrt.dll,sechost.dll".split(","), "dll");
  const temp = folder(seed, windows.node, windows.path, "Temp");
  file(seed, temp.node, temp.path, "CBS_scratch.tmp", { content: "", size: 0, attributes: attributes({ hidden: true, archive: true }) });
  const winLogs = folder(seed, windows.node, windows.path, "Logs");
  const cbs = folder(seed, winLogs.node, winLogs.path, "CBS");
  file(seed, cbs.node, cbs.path, "CBS.log", { content: CBS, size: byteLength(CBS), attributes: attributes({ archive: true }) });
  file(seed, cbs.node, cbs.path, "FilterList.log", { content: "2026-03-15 14:22:08, Info CBS Filter list loaded.\r\n", size: 52 });
  const fonts = folder(seed, windows.node, windows.path, "Fonts");
  for (const name of "arial.ttf,arialbd.ttf,calibri.ttf,calibrib.ttf,consola.ttf,cour.ttf,georgia.ttf,impact.ttf,segoeui.ttf,segoeuib.ttf,tahoma.ttf,times.ttf,trebuc.ttf,verdana.ttf,webdings.ttf,wingding.ttf,comic.ttf,constan.ttf,corbel.ttf,candara.ttf,ebrima.ttf,gadugi.ttf,leelawui.ttf,malgun.ttf,micross.ttf,msyh.ttf,simsun.ttf,symbol.ttf".split(",")) {
    file(seed, fonts.node, fonts.path, name, { content: null, size: hashSize(name, 80_000, 1_200_000), attributes: attributes({ readOnly: true, archive: true }) });
  }
  const inf = folder(seed, windows.node, windows.path, "INF");
  for (const name of "disk.inf,keyboard.inf,monitor.inf,mshdc.inf,netrt640x64.inf,usbstor.inf,volume.inf,wnetvsc.inf,wvmbus.inf,cpu.inf,machine.inf,input.inf,display.inf,hidserv.inf,usbport.inf,msports.inf,netavpna.inf,wfplwfs.inf".split(",")) {
    const text = `; ${name}\r\n[Version]\r\nSignature="$WINDOWS NT$"\r\nClass=System\r\n`;
    file(seed, inf.node, inf.path, name, { content: text, size: byteLength(text) });
  }
  const servicing = folder(seed, windows.node, windows.path, "servicing");
  folder(seed, servicing.node, servicing.path, "Packages");
  folder(seed, servicing.node, servicing.path, "Sessions");
  const winsxs = folder(seed, windows.node, windows.path, "WinSxS");
  const backup = folder(seed, winsxs.node, winsxs.path, "Backup");
  file(seed, backup.node, backup.path, "Store.bin", { content: null, size: 1, attributes: attributes({ archive: true }) });
  const manifests = folder(seed, winsxs.node, winsxs.path, "Manifests");
  for (let index = 0; index < 24; index += 1) {
    const name = `amd64_microsoft-windows-server-${index}_31bf3856ad364e35_10.0.26100.1742_none_${(0xa100 + index).toString(16)}`;
    const component = folder(seed, winsxs.node, winsxs.path, name);
    file(seed, component.node, component.path, `${name}.manifest`, { content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<assembly xmlns="urn:schemas-microsoft-com:asm.v3" manifestVersion="1.0"/>\r\n`, size: 128 });
    file(seed, component.node, component.path, "rgn", { content: null, size: hashSize(name, 12_000, 400_000) });
    file(seed, manifests.node, manifests.path, `${name}.manifest`, { content: null, size: 4_096 + index * 128 });
  }
  for (const name of ["explorer.exe", "notepad.exe", "regedit.exe", "bfsvc.exe", "wininit.exe", "winlogon.exe"]) {
    file(seed, windows.node, windows.path, name, { content: null, size: hashSize(name, 200_000, 2_500_000), attributes: attributes({ readOnly: true, archive: true }) });
  }
  file(seed, windows.node, windows.path, "WindowsUpdate.log", { content: "2026-03-15 14:30:00 Windows Update initialized.\r\n", size: 52 });

  const common = folder(seed, programs.node, programs.path, "Common Files");
  folder(seed, common.node, common.path, "microsoft shared");
  folder(seed, common.node, common.path, "System");
  const ie = folder(seed, programs.node, programs.path, "Internet Explorer");
  file(seed, ie.node, ie.path, "iexplore.exe", { content: null, size: 821_248, attributes: attributes({ readOnly: true, archive: true }) });
  const defender = folder(seed, programs.node, programs.path, "Windows Defender");
  file(seed, defender.node, defender.path, "MsMpEng.exe", { content: null, size: 109_568, attributes: attributes({ readOnly: true, archive: true }) });
  file(seed, defender.node, defender.path, "MpCmdRun.exe", { content: null, size: 548_864, attributes: attributes({ readOnly: true, archive: true }) });
  const psw = folder(seed, programs.node, programs.path, "WindowsPowerShell");
  folder(seed, psw.node, psw.path, "Modules");
  const common86 = folder(seed, programs86.node, programs86.path, "Common Files");
  folder(seed, common86.node, common86.path, "System");
  folder(seed, programs86.node, programs86.path, "Internet Explorer");

  const microsoft = folder(seed, programData.node, programData.path, "Microsoft");
  const winData = folder(seed, microsoft.node, microsoft.path, "Windows");
  const start = folder(seed, winData.node, winData.path, "Start Menu");
  const startPrograms = folder(seed, start.node, start.path, "Programs");
  for (const name of ["Server Manager.lnk", "Windows PowerShell.lnk", "Command Prompt.lnk", "File Explorer.lnk", "Notepad.lnk", "Task Manager.lnk", "Control Panel.lnk", "Windows Defender.lnk"]) {
    file(seed, startPrograms.node, startPrograms.path, name, { content: null, size: hashSize(name, 700, 1_800), attributes: attributes({ archive: true }) });
  }
  file(seed, startPrograms.node, startPrograms.path, "desktop.ini", { content: DESKTOP_INI, size: byteLength(DESKTOP_INI), attributes: attributes({ hidden: true, system: true, archive: true }) });
  file(seed, recovery.node, recovery.path, "ReAgent.xml", { content: "<Recovery version=\"1.0\"/>\r\n", size: 28, attributes: attributes({ hidden: true, system: true, archive: true }) });

  const administrator = folder(seed, users.node, users.path, "Administrator", { template: "profile", owner: P.administrator });
  const profileFolders = ["Desktop", "Documents", "Downloads", "Pictures", "Music", "Videos", "Favorites", "Links", "Saved Games", "Searches", "Contacts"];
  for (const name of profileFolders) {
    const made = folder(seed, administrator.node, administrator.path, name);
    file(seed, made.node, made.path, "desktop.ini", { content: DESKTOP_INI, size: byteLength(DESKTOP_INI), attributes: attributes({ hidden: true, system: true, archive: true }) });
  }
  const desktop = seed.fs.nodes[seed.fs.index["c:\\users\\administrator\\desktop"]];
  file(seed, desktop, "C:\\Users\\Administrator\\Desktop", "Welcome.txt", {
    content: WELCOME_TEXT,
    size: byteLength(WELCOME_TEXT),
    created: WELCOME_AT,
    modified: WELCOME_AT,
    accessed: WELCOME_AT,
    attributes: attributes({ archive: true }),
  });
  const appData = folder(seed, administrator.node, administrator.path, "AppData", { attributes: attributes({ hidden: true }) });
  const local = folder(seed, appData.node, appData.path, "Local");
  folder(seed, local.node, local.path, "Temp");
  folder(seed, appData.node, appData.path, "Roaming");
  const localLow = folder(seed, appData.node, appData.path, "LocalLow");
  file(seed, administrator.node, administrator.path, "NTUSER.DAT", {
    content: null,
    size: 5_242_880,
    attributes: attributes({ hidden: true, archive: true }),
    lockedBy: "System",
  });
  file(seed, administrator.node, administrator.path, "ntuser.ini", { content: "[Shell]\r\n", size: 9, attributes: attributes({ hidden: true, archive: true }) });
  void localLow;

  const pub = folder(seed, users.node, users.path, "Public", { template: "public", owner: P.system });
  for (const name of ["Desktop", "Documents", "Downloads", "Pictures", "Music", "Videos"]) {
    const made = folder(seed, pub.node, pub.path, name);
    file(seed, made.node, made.path, "desktop.ini", { content: DESKTOP_INI, size: byteLength(DESKTOP_INI), attributes: attributes({ hidden: true, system: true, archive: true }) });
  }
  folder(seed, users.node, users.path, "Default", { template: "profile", owner: P.system, attributes: attributes({ hidden: true }) });

  let used = 0;
  for (const node of Object.values(seed.fs.nodes)) if (node.type === "file") used += node.size;
  const target = 22 * GIB;
  const store = seed.fs.nodes[seed.fs.index["c:\\windows\\winsxs\\backup\\store.bin"]];
  if (store && target > used) {
    store.size += target - used;
    used = target;
  }
  seed.fs.volumes[0].used = used;
  return seed.fs;
}
