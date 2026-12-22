import { lookup } from "../fs";
import { activeRules, profileList } from "../fw";
import { firewallServer } from "../machines/firewall-server";
import type { FwRule, FwState, MachineState } from "../types";
import type { SimProject } from "./types";

const STAFF = ["192.168.10.0/24", "192.168.30.0/24"];
const ADMIN = "192.168.20.0/24";

const addresses = (rule: FwRule) => rule.remoteAddress.split(",").map((part) => part.trim()).sort();
const sameAddresses = (rule: FwRule, wanted: string[]) => {
  const have = addresses(rule);
  return have.length === wanted.length && wanted.slice().sort().every((item, index) => item === have[index]);
};
const onlyDomain = (rule: FwRule) => profileList(rule).length === 1 && profileList(rule)[0] === "Domain";

// netsh advfirewall export, run before the first change, so there is a way back.
function exportedFirst(state: MachineState) {
  const fw = state.fw;
  return Boolean(fw && fw.exports.some((item) => item.atChange === 0 && lookup(state.fs, item.path).node));
}

// All three profiles are on, so the Public profile no longer leaves the server open.
function profilesOk(state: MachineState) {
  return Boolean(state.fw && state.fw.profiles.every((profile) => profile.enabled && profile.defaultInbound === "Block"));
}

// Dropped packets are logged on every profile, and allowed traffic is not (it would fill the disk).
function loggingOk(state: MachineState) {
  return Boolean(state.fw && state.fw.profiles.every((profile) => profile.logBlocked && !profile.logAllowed));
}

// The broad predefined Remote Desktop rule is no longer enabled for Any address, and the scoped admin rule is still the way in.
function rdpOk(state: MachineState) {
  const fw = state.fw;
  if (!fw) return false;
  const broad = fw.rules.some((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Allow" && rule.localPort === "3389" && rule.remoteAddress === "Any");
  const admin = fw.rules.some((rule) => rule.enabled && rule.action === "Allow" && rule.localPort === "3389" && onlyDomain(rule) && sameAddresses(rule, [ADMIN]));
  return !broad && admin;
}

// SMB: the rule that answers every address on every profile is gone, replaced by one for the two staff subnets on Domain.
function smbOk(state: MachineState) {
  const fw = state.fw;
  if (!fw) return false;
  const inStaff = (rule: FwRule) => addresses(rule).every((item) => STAFF.includes(item));
  const open = fw.rules.some((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Allow" && rule.localPort === "445" && !(inStaff(rule) && onlyDomain(rule)));
  const scoped = fw.rules.some((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Allow" && rule.protocol === "TCP" && rule.localPort === "445" && onlyDomain(rule) && sameAddresses(rule, STAFF));
  return !open && scoped;
}

// The rule left behind by software that was uninstalled is removed, not just disabled.
function legacyOk(state: MachineState) {
  const fw = state.fw;
  return Boolean(fw && !fw.rules.some((rule) => /legacy backup agent/i.test(rule.displayName)));
}

// Nothing the server enforces is a block rule that would cut off the share or the admins, and no inbound allow rule is open to Any.
function noBlockAll(fw: FwState) {
  return !activeRules(fw).some((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Block");
}

// The policy is a saved GPO the server has pulled: the staff SMB rule, the admin RDP rule and dropped-packet logging.
function gpoOk(state: MachineState) {
  const fw = state.fw;
  const applied = fw?.applied;
  if (!fw || !applied) return false;
  const rules = applied.rules.filter((rule) => rule.enabled && rule.direction === "Inbound" && rule.action === "Allow");
  const smb = rules.some((rule) => rule.protocol === "TCP" && rule.localPort === "445" && onlyDomain(rule) && sameAddresses(rule, STAFF));
  const admin = rules.some((rule) => rule.protocol === "TCP" && rule.localPort === "3389" && onlyDomain(rule) && sameAddresses(rule, [ADMIN]));
  const openRule = rules.some((rule) => rule.remoteAddress === "Any");
  return smb && admin && !openRule && applied.logBlocked && noBlockAll(fw);
}

// The learner looked at the active store after gpupdate, which is the check lesson 5 asks for.
function verifiedOk(state: MachineState) {
  return Boolean(state.fw && state.fw.applied && state.fw.checkedActive && gpoOk(state));
}

export const lockDownServerNetworkAccess: SimProject = {
  path: "windows-administration",
  phase: "windows-security-administration",
  module: "windows-firewall",
  slug: "lock-down-server-network-access",
  machine: firewallServer,
  ticket: {
    id: "REQ-2048",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Lock Down Server Network Access",
    request:
      "The pen test says HQ-FS01 answers on ports nobody asked for. Staff need the finance share, and only the admin team should be able to remote in. Please lock the server down to what it needs, log what it drops, and make sure the same rules reach the server through Group Policy without locking the admins out.\n\nThe pen test summary and the subnet plan are in C:\\IT\\pen-test-summary.txt. Take a backup of the firewall configuration before you change anything: 'netsh advfirewall export C:\\Backup\\before.wfw'.\n\nThe simulation covers the firewall PowerShell cmdlets, Open-NetGPO and Save-NetGPO, gpupdate /force and netsh advfirewall export. The GPO is named 'corp.example.com\\Server Firewall Policy'. It has no Group Policy Management console and no second computer to test from.",
    access: { username: "Administrator", password: firewallServer.administratorPassword },
    requirements: [
      "A backup of the firewall configuration, taken before any change",
      "All three firewall profiles on",
      "Dropped packets logged on every profile (and allowed traffic not logged)",
      "Remote Desktop reachable only from the admin subnet 192.168.20.0/24",
      "SMB (TCP 445) reachable only from the staff subnets 192.168.10.0/24 and 192.168.30.0/24, on the Domain profile",
      "The rule from the uninstalled backup agent removed",
      "The same rules delivered by the Server Firewall Policy GPO, with no block rule that locks out the admins",
      "The active store checked after gpupdate",
    ],
  },
  tasks: [
    { id: "export", title: "Export the firewall configuration to C:\\Backup before changing anything", lessonSlug: "lesson-5", check: exportedFirst },
    { id: "profiles", title: "Turn all three firewall profiles on", lessonSlug: "lesson-1", check: profilesOk },
    { id: "logging", title: "Log dropped packets on every profile", lessonSlug: "lesson-1", check: loggingOk },
    { id: "rdp", title: "Allow Remote Desktop from the admin subnet only", lessonSlug: "lesson-3", check: rdpOk },
    { id: "smb", title: "Allow SMB from the two staff subnets only, on the Domain profile", lessonSlug: "lesson-3", check: smbOk },
    { id: "legacy", title: "Remove the leftover backup agent rule", lessonSlug: "lesson-2", check: legacyOk },
    { id: "gpo", title: "Deliver the rules and logging through the Server Firewall Policy GPO and run gpupdate /force", lessonSlug: "lesson-5", check: gpoOk },
    { id: "active", title: "Check the active store after gpupdate", lessonSlug: "lesson-5", check: verifiedOk },
  ],
};
