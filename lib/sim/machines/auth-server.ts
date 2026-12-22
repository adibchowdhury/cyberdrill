import { lookup } from "../fs";
import type { AuthAccount, AuthEvent, AuthState, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const AUTH_SERVER_MACHINE_ID = "auth-backup-server";
export const AUTH_DOMAIN = "corp.example.com";
// The password Priya set on svc-backup when she rotated the service accounts, kept in the IT folder like a password store.
export const ROTATED_PASSWORD = "Ledger-Harbor-Quartz-4417!";
export const OLD_PASSWORD = "Backup-Winter-2025!";
const ROOT = "DC=corp,DC=example,DC=com";

const user = (sam: string, ou: string, passwordLastSet: string, password: string, memberOf = "", spns: string[] = []): AuthAccount => ({
  sam,
  kind: "user",
  dn: `CN=${sam},${ou},${ROOT}`,
  enabled: true,
  lockedOut: false,
  passwordExpired: false,
  passwordLastSet,
  password,
  memberOf,
  spns,
});
const computer = (name: string, spns: string[]): AuthAccount => ({
  sam: `${name}$`,
  kind: "computer",
  dn: `CN=${name},OU=Servers,${ROOT}`,
  enabled: true,
  lockedOut: false,
  passwordExpired: false,
  passwordLastSet: "2026-10-01T08:00:00.000Z",
  password: "",
  memberOf: "",
  spns,
});

// HQ-BK01 in the corp.example.com domain on the night shift's third failure: the Nightly-Backup task runs as
// CORP\svc-backup with a password saved on 10 December, and Priya rotated that password three days ago. The domain
// controller HQ-DC01 and the file server HQ-FS01 are not reachable as machines; their Security logs are read with
// Get-WinEvent -ComputerName. The SPNs, the clock and the account are all healthy: only the saved password is stale.
export function createAuthServer(base: Date = new Date()): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-BK01";
  state.env.COMPUTERNAME = "HQ-BK01";
  state.env.USERDOMAIN = "CORP";
  state.domain = AUTH_DOMAIN;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.10.20.15";
  adapter.dns = ["10.10.20.10"];
  adapter.suffix = AUTH_DOMAIN;
  adapter.lease = { ipv4: "10.10.20.15", prefix: 24, gateway: "10.10.20.1", dns: ["10.10.20.10"] };

  const midnight = Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate());
  const at = (daysAgo: number, time: string) => {
    const [h, m, s = "0"] = time.split(":");
    return new Date(midnight - daysAgo * 86400000 + (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000).toISOString();
  };
  const rotatedAt = at(3, "17:42:10");

  const accounts: AuthAccount[] = [
    user("Administrator", "CN=Users", at(60, "09:00"), windowsServer2025.administratorPassword),
    user("svc-backup", "OU=Service Accounts", rotatedAt, ROTATED_PASSWORD, `CN=Backup Operators,CN=Builtin,${ROOT}`),
    user("svc-sql", "OU=Service Accounts", at(40, "10:00"), "Sql-Service-2026!", "", ["MSSQLSvc/HQ-SQL01.corp.example.com:1433"]),
    user("jlee", "OU=Staff", at(20, "08:00"), "Summer-Rain-77!"),
    user("scan-ftp", "OU=Service Accounts", at(90, "08:00"), "Scanner-Upload-9!"),
    computer("HQ-DC01", ["ldap/HQ-DC01.corp.example.com", "HOST/HQ-DC01.corp.example.com", "HOST/HQ-DC01"]),
    computer("HQ-FS01", ["cifs/HQ-FS01.corp.example.com", "cifs/HQ-FS01", "HOST/HQ-FS01.corp.example.com", "HOST/HQ-FS01"]),
    computer("HQ-BK01", ["HOST/HQ-BK01.corp.example.com", "HOST/HQ-BK01"]),
  ];

  const ev: AuthEvent[] = [];
  const dc = (time: string, id: number, level: AuthEvent["level"], message: string, computerName = "HQ-DC01") => ev.push({ time, computer: computerName, id, level, message });
  const goodAt = at(3, "02:00:02");
  dc(goodAt, 4768, "Audit Success", "A Kerberos authentication ticket (TGT) was requested. Account Name: svc-backup  Client Address: 10.10.20.15  Result Code: 0x0");
  dc(goodAt, 4769, "Audit Success", "A Kerberos service ticket was requested. Account Name: svc-backup@CORP.EXAMPLE.COM  Service Name: cifs/HQ-FS01.corp.example.com  Client Address: 10.10.20.15  Failure Code: 0x0");
  dc(goodAt, 4624, "Audit Success", "An account was successfully logged on. Account Name: svc-backup  Account Domain: CORP  Logon Type: 4  Authentication Package: Kerberos  Logon Process: Kerberos  Source Network Address: 10.10.20.15", "HQ-BK01");
  dc(goodAt, 4624, "Audit Success", "An account was successfully logged on. Account Name: svc-backup  Account Domain: CORP  Logon Type: 3  Authentication Package: Kerberos  Logon Process: Kerberos  Source Network Address: 10.10.20.15", "HQ-FS01");
  dc(at(3, "02:05:40"), 4776, "Audit Success", "The computer attempted to validate the credentials for an account. Logon Account: scan-ftp  Source Workstation: SCAN01  Error Code: 0x0");
  dc(at(3, "02:05:40"), 4624, "Audit Success", "An account was successfully logged on. Account Name: scan-ftp  Account Domain: CORP  Logon Type: 3  Authentication Package: NTLM  Logon Process: NtLmSsp  Package Name (NTLM only): NTLM V2  Source Network Address: 10.10.30.77", "HQ-FS01");
  dc(at(3, "17:42:10"), 4724, "Audit Success", "An attempt was made to reset an account's password. Subject: priya.admin  Target Account: svc-backup");
  const fail = (time: string) => {
    dc(time, 4771, "Audit Failure", "Kerberos pre-authentication failed. Account Name: svc-backup  Client Address: 10.10.20.15  Failure Code: 0x18");
    dc(time, 4625, "Audit Failure", "An account failed to log on. Account Name: svc-backup  Account Domain: CORP  Logon Type: 4  Failure Reason: Unknown user name or bad password.  Status: 0xC000006D  Sub Status: 0xC000006A  Authentication Package: Kerberos  Source Network Address: 10.10.20.15", "HQ-BK01");
  };
  fail(at(2, "02:00:03"));
  fail(at(2, "02:30:03"));
  dc(at(2, "02:05:41"), 4776, "Audit Success", "The computer attempted to validate the credentials for an account. Logon Account: scan-ftp  Source Workstation: SCAN01  Error Code: 0x0");
  dc(at(2, "02:05:41"), 4624, "Audit Success", "An account was successfully logged on. Account Name: scan-ftp  Account Domain: CORP  Logon Type: 3  Authentication Package: NTLM  Logon Process: NtLmSsp  Package Name (NTLM only): NTLM V2  Source Network Address: 10.10.30.77", "HQ-FS01");
  fail(at(1, "02:00:02"));
  dc(at(1, "08:12:30"), 4771, "Audit Failure", "Kerberos pre-authentication failed. Account Name: jlee  Client Address: 10.10.30.57  Failure Code: 0x18");
  dc(at(1, "08:12:41"), 4768, "Audit Success", "A Kerberos authentication ticket (TGT) was requested. Account Name: jlee  Client Address: 10.10.30.57  Result Code: 0x0");
  dc(at(0, "00:03:12"), 4776, "Audit Success", "The computer attempted to validate the credentials for an account. Logon Account: scan-ftp  Source Workstation: SCAN01  Error Code: 0x0");
  ev.sort((a, b) => a.time.localeCompare(b.time));

  const auth: AuthState = {
    domain: AUTH_DOMAIN,
    accounts,
    hosts: [
      { name: "HQ-DC01", ip: "10.10.20.10" },
      { name: "HQ-FS01", ip: "10.10.20.20" },
      { name: "HQ-BK01", ip: "10.10.20.15" },
    ],
    events: ev,
    tickets: [
      { client: "Administrator", server: "krbtgt/CORP.EXAMPLE.COM", start: new Date(base.getTime() - 3600000).toISOString() },
      { client: "Administrator", server: "ldap/HQ-DC01.corp.example.com/corp.example.com @ CORP.EXAMPLE.COM", start: new Date(base.getTime() - 3590000).toISOString() },
    ],
    clockOffset: 0,
    taskPassword: OLD_PASSWORD,
    rotatedAt,
    seen: { dcFailures: false, fsLogons: false, account: false, spn: false, clock: false },
    lastRun: null,
  };
  state.auth = auth;

  const root = lookup(state.fs, "C:\\").node!;
  child(state, root, "C:\\Scripts", "directory");
  child(state, root, "C:\\IT", "directory");
  const script = ["@echo off", "robocopy D:\\Data \\\\HQ-FS01.corp.example.com\\Backups\\HQ-BK01 /MIR /R:2 /W:5 /LOG:C:\\Scripts\\Nightly-Backup.log", ""].join("\r\n");
  child(state, lookup(state.fs, "C:\\Scripts").node!, "C:\\Scripts\\Nightly-Backup.cmd", "file", { content: script, modified: at(10, "09:00") });
  child(state, lookup(state.fs, "C:\\IT").node!, "C:\\IT\\Dev-note.txt", "file", {
    content: "Subject: Backups failing\r\n\r\nHi,\r\nThe nightly backup from HQ-BK01 to \\\\HQ-FS01.corp.example.com\\Backups worked until Wednesday and has failed since. Priya rotated a few service account passwords on Wednesday evening as part of the security clean-up, svc-backup among them. I would like to know exactly why it fails before anyone resets anything else.\r\nThanks, Dev\r\n",
    modified: at(1, "09:30"),
  });
  child(state, lookup(state.fs, "C:\\IT").node!, "C:\\IT\\Password-Rotation.txt", "file", {
    content: `Service account password rotation (the company password store, copied here for this ticket)\r\nsvc-backup  rotated by Priya (IT Security), 17:42 three days ago\r\nCurrent password: ${ROTATED_PASSWORD}\r\nEvery job that runs as svc-backup must be updated. Do not reset the password again.\r\n`,
    modified: at(3, "17:45"),
  });

  state.tasks = [
    {
      path: "\\",
      name: "Nightly-Backup",
      description: "Copies D:\\Data to the HQ-FS01 backup share every night at 2 AM.",
      execute: "C:\\Scripts\\Nightly-Backup.cmd",
      arguments: "",
      trigger: { kind: "Daily", time: "02:00", interval: 1, days: [] },
      user: "CORP\\svc-backup",
      logon: "Password",
      runLevel: "Limited",
      lastRun: at(1, "02:00:02"),
      lastResult: 0x8007052e,
    },
  ];
  return state;
}

export const authServer = {
  id: AUTH_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: () => createAuthServer(),
};
