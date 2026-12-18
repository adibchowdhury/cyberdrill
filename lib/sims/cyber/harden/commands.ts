import { AUDIT_CATEGORIES, HOST } from "./scenario";
import type { AuditSetting, Machine, Profile } from "./types";

export type CommandResult = { machine: Machine; lines: string[]; errors?: boolean; clear?: boolean; /** Reads of a setting that show its current value, for the learner's evidence. */ reads: string[] };

/** The baseline rows each kind of read shows. */
export const READ_ROWS: Record<string, string[]> = {
  admins: ["admins", "backup"],
  users: ["guest"],
  audit: ["audit-logon", "audit-process", "audit-groups"],
  accounts: ["pw-length", "lockout", "pw-age"],
  bitlocker: ["bitlocker"],
  firewall: ["firewall"],
  defender: ["defender"],
  smb: ["smb1"],
};

type Obj = Record<string, string>;

function tokens(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let quote = "";
  let started = false;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      else current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started || current) out.push(current);
      current = "";
      started = false;
    } else {
      current += char;
      started = true;
    }
  }
  if (started || current) out.push(current);
  return out;
}

function splitPipe(text: string): string[] {
  const parts: string[] = [];
  let current = "";
  let quote = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === "|") {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim());
}

function table(rows: Obj[], columns: string[]): string[] {
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)));
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index])).join(" ").trimEnd();
  return ["", line(columns), line(widths.map((width) => "-".repeat(width))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function list(rows: Obj[], columns: string[]): string[] {
  const width = Math.max(...columns.map((column) => column.length));
  const out: string[] = [""];
  rows.forEach((row, index) => {
    if (index > 0) out.push("");
    columns.forEach((column) => out.push(`${column.padEnd(width)} : ${row[column] ?? ""}`));
  });
  out.push("");
  return out;
}

/** Applies `Select-Object a, b` to a list of objects, then shows a table (four or fewer properties) or a list. */
function render(rows: Obj[], all: string[], defaults: string[], pipe: string | undefined): { lines: string[]; error?: string } {
  let columns = defaults;
  if (pipe !== undefined) {
    const parts = tokens(pipe.replace(/,/g, " "));
    if (!parts.length || !/^(select-object|select)$/i.test(parts[0])) return { lines: [], error: `${parts[0] ?? ""} : The term '${parts[0] ?? ""}' is not recognized as the name of a cmdlet, function, script file, or operable program.` };
    const wanted = parts.slice(1).filter((part) => !/^-property$/i.test(part));
    if (!wanted.length) return { lines: [], error: "Select-Object : Cannot bind parameter. Name the properties to select." };
    columns = wanted.map((name) => all.find((candidate) => candidate.toLowerCase() === name.toLowerCase()) ?? name);
  }
  return { lines: columns.length <= 4 ? table(rows, columns) : list(rows, columns) };
}

const AUDIT_LABEL: Record<AuditSetting, string> = { none: "No Auditing", success: "Success", failure: "Failure", both: "Success and Failure" };

function option(args: string[], name: string): string | undefined {
  const lower = name.toLowerCase();
  const index = args.findIndex((arg) => arg.toLowerCase() === lower);
  return index >= 0 ? args[index + 1] : undefined;
}

function has(args: string[], name: string) {
  return args.some((arg) => arg.toLowerCase() === name.toLowerCase());
}

function same(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function adminsGroup(args: string[]) {
  const group = option(args, "-Group") ?? option(args, "-Name") ?? args.find((arg) => !arg.startsWith("-"));
  return group !== undefined && same(group, "Administrators");
}

function groupMissing(group: string | undefined, command: string) {
  return `${command} : Group ${group ?? ""} was not found.`;
}

function memberName(machine: Machine, name: string) {
  const exact = machine.admins.find((member) => same(member.name, name));
  if (exact) return exact.name;
  if (!name.includes("\\")) return machine.admins.find((member) => same(member.name, `${HOST}\\${name}`))?.name ?? null;
  return null;
}

function netAccounts(machine: Machine): string[] {
  const p = machine.password;
  const row = (label: string, value: string) => `${`${label}:`.padEnd(46)}${value}`;
  return [
    row("Force user logoff how long after time expires?", "Never"),
    row("Minimum password age (days)", String(p.minAge)),
    row("Maximum password age (days)", p.maxAge === null ? "Unlimited" : String(p.maxAge)),
    row("Minimum password length", String(p.minLength)),
    row("Length of password history maintained", String(p.history)),
    row("Lockout threshold", p.lockoutThreshold === null ? "Never" : String(p.lockoutThreshold)),
    row("Lockout duration (minutes)", String(p.lockoutDuration)),
    row("Lockout observation window (minutes)", String(p.lockoutWindow)),
    row("Computer role", "WORKSTATION"),
    "The command completed successfully.",
  ];
}

function bde(machine: Machine): string[] {
  const on = machine.bitlocker.encrypted;
  const lines = [
    "BitLocker Drive Encryption: Configuration Tool version 10.0.26100",
    "Copyright (C) 2013 Microsoft Corporation. All rights reserved.",
    "",
    "Disk volumes that can be protected with",
    "BitLocker Drive Encryption:",
    "Volume C: [OSDisk]",
    "[OS Volume]",
    "",
    "    Size:                 475.69 GB",
    `    BitLocker Version:    ${on ? "2.0" : "None"}`,
    `    Conversion Status:    ${on ? "Used Space Only Encrypted" : "Fully Decrypted"}`,
    `    Percentage Encrypted: ${on ? "100.0%" : "0.0%"}`,
    `    Encryption Method:    ${on ? "XTS-AES 128" : "None"}`,
    `    Protection Status:    ${on ? "Protection On" : "Protection Off"}`,
    "    Lock Status:          Unlocked",
    "    Identification Field: None",
  ];
  if (!machine.bitlocker.protectors.length) lines.push("    Key Protectors:       None Found");
  else {
    const names = machine.bitlocker.protectors.map((id) => (id === "Tpm" ? "TPM" : "Numerical Password"));
    names.forEach((name, index) => lines.push(`    ${index === 0 ? "Key Protectors:      " : "                     "} ${name}`));
  }
  lines.push("");
  return lines;
}

function profileRows(profiles: Profile[]): Obj[] {
  return profiles.map((profile) => ({ Name: profile.name, Enabled: profile.enabled ? "True" : "False", DefaultInboundAction: profile.inbound, DefaultOutboundAction: "NotConfigured" }));
}

export function runCommand(machine: Machine, input: string): CommandResult {
  const raw = input.trim();
  const base: CommandResult = { machine, lines: [], reads: [] };
  if (!raw) return base;
  const [head, ...pipes] = splitPipe(raw);
  const all = tokens(head);
  const name = (all[0] ?? "").toLowerCase();
  const args = all.slice(1);
  const err = (text: string): CommandResult => ({ ...base, lines: [text], errors: true });
  const shown = (rows: Obj[], columns: string[], defaults: string[], read: string): CommandResult => {
    if (pipes.length > 1) return err("Only one Select-Object stage is supported in this simulation.");
    const out = render(rows, columns, defaults, pipes[0]);
    return out.error ? err(out.error) : { ...base, lines: out.lines, reads: [read] };
  };
  if (pipes.length && !["get-localuser", "get-bitlockervolume", "get-netfirewallprofile", "get-mpcomputerstatus", "get-smbserverconfiguration", "get-localgroupmember"].includes(name)) {
    return err(`${all[0]} : This command cannot be used in a pipeline in this simulation.`);
  }

  switch (name) {
    case "cls":
    case "clear":
    case "clear-host":
      return { ...base, clear: true };
    case "hostname":
      return { ...base, lines: [HOST] };
    case "whoami":
      return { ...base, lines: [`${HOST.toLowerCase()}\\itadmin`] };
    case "get-localgroupmember": {
      if (!adminsGroup(args)) return err(groupMissing(option(args, "-Group") ?? args[0], "Get-LocalGroupMember"));
      const rows = machine.admins.map((member) => ({ ObjectClass: member.kind, Name: member.name, PrincipalSource: member.source }));
      return shown(rows, ["ObjectClass", "Name", "PrincipalSource"], ["ObjectClass", "Name", "PrincipalSource"], "admins");
    }
    case "remove-localgroupmember": {
      const group = option(args, "-Group") ?? option(args, "-Name");
      if (!group || !same(group, "Administrators")) return err(groupMissing(group, "Remove-LocalGroupMember"));
      const member = option(args, "-Member");
      if (!member) return err("Remove-LocalGroupMember : Cannot process command because of one or more missing mandatory parameters: Member.");
      const exact = memberName(machine, member);
      if (!exact) return err(`Remove-LocalGroupMember : Principal ${member} was not found as a member of group Administrators.`);
      return { ...base, machine: { ...machine, admins: machine.admins.filter((item) => item.name !== exact) } };
    }
    case "get-localuser": {
      const rows = machine.users.map((user) => ({ Name: user.name, Enabled: user.enabled ? "True" : "False", LastLogon: user.lastLogon, Description: user.description }));
      return shown(rows, ["Name", "Enabled", "LastLogon", "Description"], ["Name", "Enabled", "Description"], "users");
    }
    case "disable-localuser":
    case "enable-localuser": {
      const target = option(args, "-Name") ?? args.find((arg) => !arg.startsWith("-"));
      const verb = name === "disable-localuser" ? "Disable-LocalUser" : "Enable-LocalUser";
      const user = machine.users.find((item) => target !== undefined && same(item.name, target));
      if (!target || !user) return err(`${verb} : User ${target ?? ""} was not found.`);
      return { ...base, machine: { ...machine, users: machine.users.map((item) => (item === user ? { ...item, enabled: name === "enable-localuser" } : item)) } };
    }
    case "net": {
      const sub = (args[0] ?? "").toLowerCase();
      if (sub === "localgroup") {
        const group = args[1];
        if (!group) return { ...base, lines: ["", `Aliases for \\\\${HOST}`, "", "-------------------------------------------------------------------------------", "*Administrators", "The command completed successfully.", ""] };
        if (!same(group, "Administrators")) return err(`The specified local group does not exist.`);
        const del = args.findIndex((arg) => arg.toLowerCase() === "/delete");
        if (del > 0 && args[2] && args[2] !== "/delete") {
          const exact = memberName(machine, args[2]);
          if (!exact) return err("The specified account name is not a member of the group.");
          return { ...base, machine: { ...machine, admins: machine.admins.filter((item) => item.name !== exact) }, lines: ["The command completed successfully.", ""] };
        }
        return {
          ...base,
          lines: ["Alias name     Administrators", "Comment        Administrators have complete and unrestricted access to the computer/domain", "", "Members", "", "-------------------------------------------------------------------------------", ...machine.admins.map((member) => member.name.replace(`${HOST}\\`, `${HOST}\\`)), "The command completed successfully.", ""],
          reads: ["admins"],
        };
      }
      if (sub === "accounts") return netAccountsCommand(machine, args.slice(1), base);
      return err("The syntax of this command is:\n\nNET [ ACCOUNTS | LOCALGROUP ]");
    }
    case "auditpol":
      return auditpol(machine, args, base);
    case "gpupdate":
      return { ...base, lines: ["Updating policy...", "", "Computer Policy update has completed successfully.", "User Policy update has completed successfully.", ""] };
    case "gpresult":
      return { ...base, lines: ["", "Microsoft (R) Windows (R) Operating System Group Policy Result tool v2.0", "", `RSOP data for NORTHFIELD\\itadmin on ${HOST} : Logging Mode`, "", "COMPUTER SETTINGS", "------------------", "    Applied Group Policy Objects", "    -----------------------------", "        Default Domain Policy", "        Workstation Baseline - Finance", ""] };
    case "manage-bde": {
      if (!has(args, "-status")) return err("Usage: manage-bde -status [volume]");
      const volume = args.find((arg) => /^[a-z]:$/i.test(arg));
      if (volume && !same(volume, "C:")) return err(`ERROR: An error occurred (code 0x80310000): The volume ${volume} could not be found.`);
      return { ...base, lines: bde(machine), reads: ["bitlocker"] };
    }
    case "get-bitlockervolume": {
      const on = machine.bitlocker.encrypted;
      const rows = [
        {
          ComputerName: HOST,
          MountPoint: "C:",
          VolumeType: "OperatingSystem",
          EncryptionMethod: on ? "XtsAes128" : "None",
          VolumeStatus: on ? "FullyEncrypted" : "FullyDecrypted",
          ProtectionStatus: on ? "On" : "Off",
          LockStatus: "Unlocked",
          EncryptionPercentage: on ? "100" : "0",
          KeyProtector: machine.bitlocker.protectors.length ? `{${machine.bitlocker.protectors.join(", ")}}` : "{}",
        },
      ];
      return shown(rows, Object.keys(rows[0]), ["ComputerName", "MountPoint", "VolumeType", "EncryptionMethod", "VolumeStatus", "ProtectionStatus", "LockStatus", "EncryptionPercentage", "KeyProtector"], "bitlocker");
    }
    case "enable-bitlocker": {
      const mount = option(args, "-MountPoint");
      if (!mount || !same(mount.replace(/\\$/, ""), "C:")) return err(`Enable-BitLocker : The volume ${mount ?? ""} was not found. Use -MountPoint "C:".`);
      if (!has(args, "-RecoveryPasswordProtector")) return err("Enable-BitLocker : Choose a key protector, for example -RecoveryPasswordProtector, so the volume can be unlocked if the TPM fails.");
      if (machine.bitlocker.encrypted) return err("Enable-BitLocker : This volume is already protected by BitLocker Drive Encryption.");
      return {
        ...base,
        machine: { ...machine, bitlocker: { encrypted: true, protectors: ["Tpm", "RecoveryPassword"] } },
        lines: [
          "WARNING: ACTION REQUIRED: Save this recovery password to Microsoft Entra ID, Active Directory or a safe location before you rely on BitLocker.",
          "",
          "ComputerName MountPoint VolumeType      EncryptionMethod VolumeStatus ProtectionStatus",
          `${HOST}`.padEnd(13) + "C:".padEnd(11) + "OperatingSystem".padEnd(16) + " XtsAes128".padEnd(17) + " FullyEncrypted".padEnd(13) + "On",
          "",
          "(In this simulation encryption finishes at once. On a real machine it may need a restart.)",
        ],
      };
    }
    case "get-netfirewallprofile": {
      const rows = profileRows(machine.firewall);
      const profile = option(args, "-Name");
      const picked = profile ? rows.filter((row) => profile.split(",").some((item) => same(item.trim(), row.Name))) : rows;
      return shown(picked, ["Name", "Enabled", "DefaultInboundAction", "DefaultOutboundAction"], ["Name", "Enabled", "DefaultInboundAction", "DefaultOutboundAction"], "firewall");
    }
    case "set-netfirewallprofile": {
      const names = (option(args, "-Profile") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
      if (!names.length) return err("Set-NetFirewallProfile : Name the profile or profiles to change, for example -Profile Domain,Private,Public.");
      const valid = machine.firewall.map((profile) => profile.name);
      const bad = names.find((item) => !valid.some((profile) => same(profile, item)));
      if (bad) return err(`Set-NetFirewallProfile : Cannot validate argument on parameter 'Profile'. The profile '${bad}' is not one of Domain, Private, Public.`);
      const enabled = option(args, "-Enabled");
      const inbound = option(args, "-DefaultInboundAction");
      if (enabled !== undefined && !/^(true|false|\$true|\$false)$/i.test(enabled)) return err("Set-NetFirewallProfile : Cannot bind parameter 'Enabled'. Use True or False.");
      if (inbound !== undefined && !/^(block|allow|notconfigured)$/i.test(inbound)) return err("Set-NetFirewallProfile : Cannot bind parameter 'DefaultInboundAction'. Use Block, Allow or NotConfigured.");
      if (enabled === undefined && inbound === undefined) return base;
      const firewall = machine.firewall.map((profile) => {
        if (!names.some((item) => same(item, profile.name))) return profile;
        return {
          ...profile,
          enabled: enabled === undefined ? profile.enabled : /true/i.test(enabled),
          inbound: inbound === undefined ? profile.inbound : (inbound.toLowerCase() === "block" ? "Block" : inbound.toLowerCase() === "allow" ? "Allow" : "NotConfigured") as Profile["inbound"],
        };
      });
      return { ...base, machine: { ...machine, firewall } };
    }
    case "get-mpcomputerstatus": {
      const d = machine.defender;
      const row = {
        AMServiceEnabled: d.service ? "True" : "False",
        AntivirusEnabled: d.service ? "True" : "False",
        RealTimeProtectionEnabled: d.realTime ? "True" : "False",
        IsTamperProtected: d.tamper ? "True" : "False",
        AntivirusSignatureLastUpdated: "12/17/2026 2:41:10 AM",
      };
      return shown([row], Object.keys(row), ["AMServiceEnabled", "AntivirusEnabled", "RealTimeProtectionEnabled", "IsTamperProtected", "AntivirusSignatureLastUpdated"], "defender");
    }
    case "get-smbserverconfiguration": {
      const row = { EnableSMB1Protocol: machine.smb1 ? "True" : "False", EnableSMB2Protocol: "True", RequireSecuritySignature: "False", EncryptData: "False" };
      return shown([row], Object.keys(row), Object.keys(row), "smb");
    }
    case "help":
    case "get-help":
      return { ...base, lines: ["Commands in this simulation (all from the module lessons):", "  Get-LocalGroupMember, Remove-LocalGroupMember, net localgroup", "  Get-LocalUser, Disable-LocalUser, Enable-LocalUser", "  auditpol /get /category:*, auditpol /set /subcategory:\"...\"", "  net accounts, gpupdate /force, gpresult /r", "  manage-bde -status C:, Get-BitLockerVolume, Enable-BitLocker", "  Get-NetFirewallProfile, Set-NetFirewallProfile", "  Get-MpComputerStatus, Get-SmbServerConfiguration", "  Select-Object after a Get- command (one pipe), cls"] };
    default:
      return err(`${all[0]} : The term '${all[0]}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`);
  }
}

function netAccountsCommand(machine: Machine, args: string[], base: CommandResult): CommandResult {
  if (!args.length) return { ...base, lines: ["", ...netAccounts(machine), ""], reads: ["accounts"] };
  let p = { ...machine.password };
  for (const arg of args) {
    const match = /^\/(minpwlen|maxpwage|minpwage|uniquepw|lockoutthreshold|lockoutduration|lockoutwindow):(.+)$/i.exec(arg);
    if (!match) return { ...base, lines: ["The syntax of this command is:", "", "NET ACCOUNTS [/MINPWLEN:length] [/MAXPWAGE:{days | UNLIMITED}] [/LOCKOUTTHRESHOLD:number] [/LOCKOUTDURATION:minutes] [/LOCKOUTWINDOW:minutes]"], errors: true };
    const key = match[1].toLowerCase();
    const value = match[2];
    const number = /^\d+$/.test(value) ? Number(value) : NaN;
    const bad = { ...base, lines: ["System error 87 has occurred.", "", "The parameter is incorrect."], errors: true };
    if (key === "maxpwage") {
      if (/^unlimited$/i.test(value)) p = { ...p, maxAge: null };
      else if (number >= 1 && number <= 999) p = { ...p, maxAge: number };
      else return bad;
    } else if (key === "minpwlen") {
      if (!(number >= 0 && number <= 14)) return bad;
      p = { ...p, minLength: number };
    } else if (key === "minpwage") {
      if (!(number >= 0 && number <= 998)) return bad;
      p = { ...p, minAge: number };
    } else if (key === "uniquepw") {
      if (!(number >= 0 && number <= 24)) return bad;
      p = { ...p, history: number };
    } else if (key === "lockoutthreshold") {
      if (!(number >= 0 && number <= 999)) return bad;
      p = { ...p, lockoutThreshold: number === 0 ? null : number };
    } else if (key === "lockoutduration") {
      if (!(number >= 1 && number <= 99999)) return bad;
      p = { ...p, lockoutDuration: number };
    } else {
      if (!(number >= 1 && number <= 99999)) return bad;
      p = { ...p, lockoutWindow: number };
    }
  }
  if (p.lockoutWindow > p.lockoutDuration) return { ...base, lines: ["System error 87 has occurred.", "", "The parameter is incorrect."], errors: true };
  return { ...base, machine: { ...machine, password: p }, lines: ["The command completed successfully.", ""] };
}

function auditpol(machine: Machine, args: string[], base: CommandResult): CommandResult {
  const verb = (args[0] ?? "").toLowerCase();
  const err = (text: string): CommandResult => ({ ...base, lines: [text], errors: true });
  const all = AUDIT_CATEGORIES.flatMap((item) => item.subcategories);
  const flag = (name: string) => {
    const lower = `/${name}:`;
    const found = args.find((arg) => arg.toLowerCase().startsWith(lower));
    return found ? found.slice(lower.length) : undefined;
  };
  if (verb === "/get") {
    const category = flag("category");
    const sub = flag("subcategory");
    if (category !== undefined) {
      const wanted = category === "*" ? AUDIT_CATEGORIES : AUDIT_CATEGORIES.filter((item) => same(item.category, category));
      if (!wanted.length) return err("Error 0x00000057 occurred:\nThe parameter is incorrect.");
      const lines = ["System audit policy", "Category/Subcategory                      Setting"];
      for (const item of wanted) {
        lines.push(item.category);
        for (const subcategory of item.subcategories) lines.push(`  ${subcategory.padEnd(38)}${AUDIT_LABEL[machine.audit[subcategory]]}`);
      }
      return { ...base, lines, reads: ["audit"] };
    }
    if (sub !== undefined) {
      const hit = all.find((item) => same(item, sub));
      if (!hit) return err("Error 0x00000057 occurred:\nThe parameter is incorrect.");
      const category = AUDIT_CATEGORIES.find((item) => item.subcategories.includes(hit))!.category;
      return { ...base, lines: ["System audit policy", "Category/Subcategory                      Setting", category, `  ${hit.padEnd(38)}${AUDIT_LABEL[machine.audit[hit]]}`], reads: ["audit"] };
    }
    return err("Error 0x00000057 occurred:\nThe parameter is incorrect.");
  }
  if (verb === "/set") {
    const sub = flag("subcategory");
    const hit = sub === undefined ? undefined : all.find((item) => same(item, sub));
    const success = flag("success");
    const failure = flag("failure");
    if (!hit || (success === undefined && failure === undefined) || [success, failure].some((value) => value !== undefined && !/^(enable|disable)$/i.test(value))) return err("Error 0x00000057 occurred:\nThe parameter is incorrect.");
    const current = machine.audit[hit];
    const s = success === undefined ? current === "success" || current === "both" : /^enable$/i.test(success);
    const f = failure === undefined ? current === "failure" || current === "both" : /^enable$/i.test(failure);
    const next: AuditSetting = s && f ? "both" : s ? "success" : f ? "failure" : "none";
    return { ...base, machine: { ...machine, audit: { ...machine.audit, [hit]: next } }, lines: ["The command was successfully executed."] };
  }
  return err("Usage: auditpol /get /category:* or auditpol /set /subcategory:\"Logon\" /success:enable /failure:enable");
}
