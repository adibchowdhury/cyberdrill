import { lookup } from "../fs";
import type { AlCollection, AlFile, AlRule, FsNode, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const CONTOSO = "O=CONTOSO LTD, L=SEATTLE, S=WA, C=US";
const FABRIKAM = "O=FABRIKAM INC, L=DENVER, S=CO, C=US";
const MICROSOFT = "O=MICROSOFT CORPORATION, L=REDMOND, S=WASHINGTON, C=US";

// A stand-in for a SHA256 file hash: stable per file and version, 64 hex characters.
function fakeHash(seed: string) {
  let a = 0x811c9dc5;
  let out = "";
  for (let round = 0; round < 8; round += 1) {
    for (const char of `${seed}#${round}`) a = Math.imul(a ^ char.charCodeAt(0), 16777619) >>> 0;
    out += a.toString(16).padStart(8, "0");
  }
  return out.toUpperCase();
}

const file = (path: string, collection: AlCollection, publisher: string | null, product: string): AlFile => ({
  path,
  collection,
  publisher,
  product,
  hash: fakeHash(`${path}@current`),
  nextHash: fakeHash(`${path}@next`),
});

export const ALLOWED_EXE = [
  "C:\\Program Files\\Contoso\\Payroll\\Payroll.exe",
  "C:\\Program Files\\Contoso\\Payroll\\Update.exe",
  "C:\\Program Files\\Chat\\Chat.exe",
  "C:\\Program Files\\LabelTool\\LabelPrint.exe",
];
export const ALLOWED_MSI = "C:\\Software\\Contoso\\Setup.msi";
export const ALLOWED_SCRIPT = "C:\\Scripts\\reconcile.ps1";
export const FREEZIP = "C:\\Users\\jose\\Downloads\\FreeZip.exe";
export const TWEAK = "C:\\Users\\jose\\Downloads\\tweak.ps1";
export const NOTEPAD = "C:\\Windows\\System32\\notepad.exe";

const FILES: AlFile[] = [
  file(ALLOWED_EXE[0], "Exe", CONTOSO, "CONTOSO PAYROLL"),
  file(ALLOWED_EXE[1], "Exe", CONTOSO, "CONTOSO PAYROLL"),
  file(ALLOWED_EXE[2], "Exe", FABRIKAM, "FABRIKAM CHAT"),
  file(ALLOWED_EXE[3], "Exe", null, "LABELPRINT"),
  file(FREEZIP, "Exe", null, "FREEZIP"),
  file(NOTEPAD, "Exe", MICROSOFT, "MICROSOFT WINDOWS OPERATING SYSTEM"),
  file(ALLOWED_MSI, "Msi", CONTOSO, "CONTOSO PAYROLL"),
  file(ALLOWED_SCRIPT, "Script", null, "RECONCILE"),
  file(TWEAK, "Script", null, "TWEAK"),
];

const USES = [
  { time: "2026-12-16 10:05:11", path: TWEAK },
  { time: "2026-12-16 09:20:44", path: ALLOWED_EXE[2] },
  { time: "2026-12-16 09:12:40", path: ALLOWED_EXE[3] },
  { time: "2026-12-16 08:55:03", path: ALLOWED_EXE[0] },
  { time: "2026-12-16 08:41:02", path: FREEZIP },
  { time: "2026-12-16 08:30:19", path: NOTEPAD },
  { time: "2026-12-15 17:02:30", path: ALLOWED_EXE[1] },
  { time: "2026-12-15 16:30:08", path: ALLOWED_SCRIPT },
  { time: "2026-12-15 10:00:51", path: ALLOWED_MSI },
];

const NOTE = `PILOT PC NOTES (PILOT-PC01, Windows 11 Enterprise)

Priya wants only approved software to run on the office PCs. The pilot group is the finance and warehouse
staff on this PC. Nothing may break the month-end close.

Approved software
  Contoso Payroll   C:\\Program Files\\Contoso\\Payroll   signed by Contoso Ltd, updates itself every month
  Label tool        C:\\Program Files\\LabelTool          NOT signed, one executable, never updated
  Team chat         C:\\Program Files\\Chat               signed by Fabrikam Inc, updates every week
  Setup.msi         C:\\Software\\Contoso                 signed by Contoso Ltd, installed by IT only
  reconcile.ps1     C:\\Scripts                           NOT signed, run by finance on the last working day

Facts about this PC
  - Standard users can write to their own profile (C:\\Users\\...) and to C:\\ProgramData, and nowhere else that matters.
    Only administrators can write to C:\\Program Files, C:\\Software and C:\\Scripts.
  - The default AppLocker rules for the Windows folder and for administrators are already in the local policy.
    The default rule for C:\\Program Files was deliberately left out: the approved programs get their own rules.
  - All collections are Not configured, and the Application Identity service is stopped.
  - The pilot week ran with logging only. Its events are in the AppLocker logs on this PC.
  - C:\\Policies is a scratch folder for exported policy files. C:\\IT\\exception-register.txt does not exist yet.

Jose has asked IT to allow FreeZip.exe from his Downloads folder.
`;

const defaultRule = (n: number, name: string, collection: AlCollection, user: string, path: string): AlRule => ({
  id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`,
  name,
  collection,
  kind: "Path",
  action: "Allow",
  user,
  path,
});

function folder(state: MachineState, path: string): FsNode {
  const parts = path.split("\\").filter(Boolean);
  let current = `${parts[0]}\\`;
  let node = lookup(state.fs, current).node!;
  for (const part of parts.slice(1)) {
    current = current.endsWith("\\") ? current + part : `${current}\\${part}`;
    const found = lookup(state.fs, current).node;
    node = found ?? child(state, node, current, "directory");
  }
  return node;
}

export function createApplockerPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "PILOT-PC01";
  state.env.COMPUTERNAME = "PILOT-PC01";
  state.osEdition = "Windows 11 Enterprise";
  state.services.push({ name: "AppIDSvc", displayName: "Application Identity", status: "Stopped", startup: "Manual" });
  state.applocker = {
    rules: [
      defaultRule(1, "(Default Rule) All files located in the Windows folder", "Exe", "Everyone", "%WINDIR%\\*"),
      defaultRule(2, "(Default Rule) All files", "Exe", "BUILTIN\\Administrators", "*"),
      defaultRule(3, "(Default Rule) All Windows Installer files in the Windows folder", "Msi", "Everyone", "%WINDIR%\\Installer\\*"),
      defaultRule(4, "(Default Rule) All Windows Installer files", "Msi", "BUILTIN\\Administrators", "*"),
      defaultRule(5, "(Default Rule) All scripts located in the Windows folder", "Script", "Everyone", "%WINDIR%\\*"),
      defaultRule(6, "(Default Rule) All scripts", "Script", "BUILTIN\\Administrators", "*"),
    ],
    modes: { Exe: "NotConfigured", Msi: "NotConfigured", Script: "NotConfigured", Dll: "NotConfigured" },
    files: FILES.map((item) => ({ ...item })),
    uses: USES.map((item) => ({ ...item })),
    approved: [...ALLOWED_EXE, ALLOWED_MSI, ALLOWED_SCRIPT, NOTEPAD],
    blockedExample: FREEZIP,
    vars: {},
    nextRule: 100,
    tested: [],
    auditReviewed: false,
    blockedSeen: false,
  };
  for (const item of FILES) {
    const slash = item.path.lastIndexOf("\\");
    const parent = folder(state, item.path.slice(0, slash));
    child(state, parent, item.path, "file", { content: `MZ simulated ${item.product}` });
  }
  const root = lookup(state.fs, "C:\\").node!;
  folder(state, "C:\\Policies");
  const it = folder(state, "C:\\IT");
  child(state, it, "C:\\IT\\pilot-notes.txt", "file", { content: NOTE });
  void root;
  return state;
}

export const applockerPc = {
  id: "applocker-pc",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createApplockerPc,
};
