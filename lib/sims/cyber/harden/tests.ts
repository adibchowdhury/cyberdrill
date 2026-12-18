import assert from "node:assert/strict";
import { adminsAreApproved, applyAction } from "./engine";
import { runCommand } from "./commands";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findHardenProject } from "../projects";
import { BACKUP_ACCOUNT, EXCEPTION_OWNERS, EXPECTED_COUNTS, ROWS } from "./scenario";
import type { HardenAction, HardenState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL harden project: ${name}`);
    throw error;
  }
}

const project = findHardenProject("cybersecurity", "endpoint-and-host-security", "hardening-windows", "harden-a-windows-workstation");
assert.ok(project, "module 11 project is registered");

const cmd = (input: string): HardenAction => ({ type: "console.run", input });
function run(actions: HardenAction[], from: HardenState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: HardenState) => project!.tasks.map((task) => task.check(state));
const text = (state: HardenState) => state.console.map((line) => line.text).join("\n");

const adminsTask = [
  cmd('Remove-LocalGroupMember -Group "Administrators" -Member "NORTHFIELD\\rgomez"'),
  cmd('Remove-LocalGroupMember -Group "Administrators" -Member "NORTHFIELD\\jsmith"'),
  cmd('Remove-LocalGroupMember -Group "Administrators" -Member "NORTHFIELD\\finance-temp"'),
  cmd('Disable-LocalUser -Name "Guest"'),
];
const policyTask = [
  cmd('auditpol /set /subcategory:"Logon" /success:enable /failure:enable'),
  cmd('auditpol /set /subcategory:"Process Creation" /success:enable'),
  cmd("net accounts /minpwlen:14 /maxpwage:unlimited /lockoutthreshold:10 /lockoutduration:30 /lockoutwindow:30"),
];
const protectTask = [
  cmd('Enable-BitLocker -MountPoint "C:" -RecoveryPasswordProtector'),
  cmd("Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True -DefaultInboundAction Block"),
  { type: "recovery.set", value: "entra" } as HardenAction,
];
const reads = [
  cmd('Get-LocalGroupMember -Group "Administrators"'),
  cmd("Get-LocalUser"),
  cmd("auditpol /get /category:*"),
  cmd("net accounts"),
  cmd("manage-bde -status C:"),
  cmd("Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction"),
  cmd("Get-MpComputerStatus | Select-Object AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected"),
  cmd("Get-SmbServerConfiguration | Select-Object EnableSMB1Protocol"),
];
const recordTask: HardenAction[] = [
  ...ROWS.flatMap((row) => [
    { type: "record.verdict", row: row.id, value: row.verdict } as HardenAction,
    { type: "record.reason", row: row.id, value: row.reasons.find((reason) => reason.valid)!.id } as HardenAction,
  ]),
  { type: "summary.set", field: "checked", value: String(EXPECTED_COUNTS.checked) },
  { type: "summary.set", field: "passed", value: String(EXPECTED_COUNTS.passed) },
  { type: "summary.set", field: "fixed", value: String(EXPECTED_COUNTS.fixed) },
  { type: "summary.set", field: "exceptions", value: String(EXPECTED_COUNTS.exceptions) },
  { type: "owner.set", value: EXCEPTION_OWNERS[0] },
];
const everything = [...adminsTask, ...policyTask, ...protectTask, ...reads, ...recordTask];

test("scenario is consistent: rows are unique and counts add up", () => {
  assert.equal(new Set(ROWS.map((row) => row.id)).size, ROWS.length);
  assert.equal(EXPECTED_COUNTS.passed + EXPECTED_COUNTS.fixed + EXPECTED_COUNTS.exceptions, EXPECTED_COUNTS.checked);
  for (const row of ROWS) assert.equal(row.reasons.filter((reason) => reason.valid).length, 1, row.id);
  const start = project.initial().machine;
  for (const row of ROWS) assert.equal(row.met(start), row.verdict !== "fixed", `${row.id} starts ${row.verdict === "fixed" ? "failing" : "meeting"} the baseline`);
});

test("a new learner has finished nothing", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false]);
});

test("Get-LocalGroupMember lists the group and Select-Object limits columns", () => {
  const state = run([cmd('Get-LocalGroupMember -Group "Administrators"')]);
  assert.match(text(state), /NORTHFIELD\\rgomez/);
  assert.match(text(state), /PrincipalSource/);
  const picked = run([cmd("Get-LocalUser | Select-Object Name, Enabled")]);
  assert.match(text(picked), /Guest\s+True/);
  assert.doesNotMatch(text(picked), /Description/);
});

test("removing the extra administrators completes task 1", () => {
  const state = run(adminsTask);
  assert.deepEqual(done(state), [true, false, false, false]);
  assert.ok(state.machine.admins.some((member) => member.name === BACKUP_ACCOUNT), "the backup service account is kept");
});

test("removing the backup service account breaks task 1 (an account something depends on)", () => {
  const state = run([...adminsTask, cmd(`Remove-LocalGroupMember -Group "Administrators" -Member "${BACKUP_ACCOUNT}"`)]);
  assert.equal(done(state)[0], false);
  assert.equal(adminsAreApproved(state.machine), false);
});

test("leaving Guest enabled keeps task 1 open", () => {
  assert.equal(done(run(adminsTask.slice(0, 3)))[0], false);
});

test("removing a member that is not there is an error and changes nothing", () => {
  const state = run([cmd('Remove-LocalGroupMember -Group "Administrators" -Member "NORTHFIELD\\nobody"')]);
  assert.match(text(state), /was not found as a member/);
  assert.deepEqual(state.machine, project.initial().machine);
});

test("net localgroup shows and edits the same group", () => {
  const state = run([cmd("net localgroup Administrators NORTHFIELD\\jsmith /delete"), cmd("net localgroup Administrators")]);
  assert.ok(!state.machine.admins.some((member) => member.name.endsWith("jsmith")));
  assert.match(text(state), /rgomez/);
});

test("auditpol sets Success and Failure and shows it", () => {
  const state = run([cmd('auditpol /set /subcategory:"Logon" /success:enable /failure:enable'), cmd('auditpol /get /subcategory:"Logon"')]);
  assert.match(text(state), /Logon\s+Success and Failure/);
  assert.equal(state.machine.audit.Logon, "both");
});

test("auditpol /set with one flag keeps the other, and bad names are errors", () => {
  const state = run([cmd('auditpol /set /subcategory:"Logon" /failure:enable')]);
  assert.equal(state.machine.audit.Logon, "both");
  const bad = run([cmd('auditpol /set /subcategory:"Nonsense" /success:enable')]);
  assert.match(text(bad), /parameter is incorrect/);
  assert.equal(bad.console.at(-1)?.kind, "error");
});

test("net accounts reports the policy and sets it", () => {
  const before = run([cmd("net accounts")]);
  assert.match(text(before), /Minimum password length:\s+8/);
  assert.match(text(before), /Lockout threshold:\s+Never/);
  const after = run([cmd("net accounts /minpwlen:14 /lockoutthreshold:10"), cmd("net accounts")]);
  assert.match(text(after), /Minimum password length:\s+14/);
  assert.match(text(after), /Lockout threshold:\s+10/);
});

test("net accounts rejects values the real command rejects", () => {
  for (const bad of ["/minpwlen:30", "/lockoutthreshold:abc", "/lockoutwindow:90 /lockoutduration:30", "/maxpwage:0"]) {
    const state = run([cmd(`net accounts ${bad}`)]);
    assert.match(text(state), /System error 87|syntax/, bad);
    assert.deepEqual(state.machine.password, project.initial().machine.password, bad);
  }
});

test("completing the policy needs every setting, and a lockout threshold of 3 is too low", () => {
  const state = run([...policyTask]);
  assert.equal(done(state)[1], true);
  const tooLow = run([...policyTask, cmd("net accounts /lockoutthreshold:3")]);
  assert.equal(done(tooLow)[1], false);
  const rotation = run([...policyTask, cmd("net accounts /maxpwage:30")]);
  assert.equal(done(rotation)[1], false, "forced rotation fails the baseline");
  const noProcess = run([policyTask[0], policyTask[2]]);
  assert.equal(done(noProcess)[1], false);
  const groupOff = run([...policyTask, cmd('auditpol /set /subcategory:"Security Group Management" /success:disable')]);
  assert.equal(done(groupOff)[1], false, "turning off an audit that was already right fails");
});

test("BitLocker: status before and after, and the recovery password is shown", () => {
  const before = run([cmd("manage-bde -status C:")]);
  assert.match(text(before), /Fully Decrypted/);
  assert.match(text(before), /Protection Off/);
  const after = run([cmd('Enable-BitLocker -MountPoint "C:" -RecoveryPasswordProtector'), cmd("manage-bde -status C:"), cmd("Get-BitLockerVolume")]);
  assert.match(text(after), /Protection On/);
  assert.match(text(after), /Numerical Password/);
  assert.match(text(after), /FullyEncrypted/);
});

test("Enable-BitLocker needs a protector, a real volume, and is refused twice", () => {
  assert.match(text(run([cmd('Enable-BitLocker -MountPoint "C:"')])), /Choose a key protector/);
  assert.match(text(run([cmd('Enable-BitLocker -MountPoint "D:" -RecoveryPasswordProtector')])), /was not found/);
  const twice = run([cmd('Enable-BitLocker -MountPoint "C:" -RecoveryPasswordProtector'), cmd('Enable-BitLocker -MountPoint "C:" -RecoveryPasswordProtector')]);
  assert.match(text(twice), /already protected/);
});

test("the firewall: Public starts off, and enabling it with Block completes task 3", () => {
  const before = run([cmd("Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction")]);
  assert.match(text(before), /Public\s+False\s+Allow/);
  assert.equal(done(run(protectTask))[2], true);
  const enabledOnly = run([protectTask[0], cmd("Set-NetFirewallProfile -Profile Public -Enabled True"), protectTask[2]]);
  assert.equal(done(enabledOnly)[2], false, "Public still allows inbound");
  assert.match(text(run([cmd("Set-NetFirewallProfile -Profile Guest -Enabled True")])), /not one of Domain, Private, Public/);
});

test("BitLocker without a saved recovery key does not finish task 3", () => {
  assert.equal(done(run(protectTask.slice(0, 2)))[2], false);
  assert.equal(done(run([...protectTask.slice(0, 2), { type: "recovery.set", value: "desktop" }]))[2], false);
  assert.equal(done(run([...protectTask.slice(0, 2), { type: "recovery.set", value: "none" }]))[2], false);
  assert.equal(done(run([...protectTask.slice(0, 2), { type: "recovery.set", value: "vault" }]))[2], true);
});

test("Defender and SMB reads show the real values", () => {
  const state = run(reads.slice(6));
  assert.match(text(state), /IsTamperProtected\s*\r?\n?/);
  assert.match(text(state), /True\s+True\s+True/);
  assert.match(text(state), /EnableSMB1Protocol\s*\n-+\s*\nFalse/);
});

test("reading a value that fails the baseline gives no evidence", () => {
  const state = run(reads);
  assert.ok(!state.verified.includes("admins"), "admins read while the extras are still there");
  assert.ok(state.verified.includes("defender") && state.verified.includes("smb1") && state.verified.includes("audit-groups"));
});

test("a change after a read removes that evidence, so the learner must read again", () => {
  const state = run([...adminsTask, ...reads.slice(0, 2)]);
  assert.ok(state.verified.includes("admins") && state.verified.includes("guest"));
  const changed = run([cmd(`net localgroup Administrators "NORTHFIELD\\Domain Admins" /delete`)], state);
  assert.ok(!changed.verified.includes("admins"));
});

test("the whole project passes only when every task is done", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true]);
  const submitted = run([{ type: "ticket.submit", at: "2026-12-17T10:00:00Z" }], state);
  assert.equal(submitted.completedAt, "2026-12-17T10:00:00Z");
  const early = run([{ type: "ticket.submit", at: "2026-12-17T10:00:00Z" }], run(adminsTask));
  assert.equal(early.completedAt, null);
});

test("the record fails without evidence, or when a verdict is wrong", () => {
  const noReads = run([...adminsTask, ...policyTask, ...protectTask, ...recordTask]);
  assert.equal(done(noReads)[3], false, "marked as checked without reading the machine");
  const state = run(everything);
  const wrongVerdict = run([{ type: "record.verdict", row: "audit-groups", value: "fixed" }], state);
  assert.equal(done(wrongVerdict)[3], false, "a setting that was already right is not 'fixed'");
  const notException = run([{ type: "record.verdict", row: "backup", value: "fixed" }], state);
  assert.equal(done(notException)[3], false);
  const wrongReason = run([{ type: "record.reason", row: "guest", value: "licence" }], state);
  assert.equal(done(wrongReason)[3], false);
  const noReason = run([{ type: "record.reason", row: "guest", value: "" }], state);
  assert.equal(done(noReason)[3], false);
});

test("the summary counts and the exception owner must be right", () => {
  const state = run(everything);
  assert.equal(done(run([{ type: "summary.set", field: "fixed", value: "8" }], state))[3], false);
  assert.equal(done(run([{ type: "summary.set", field: "checked", value: "" }], state))[3], false);
  assert.equal(done(run([{ type: "owner.set", value: "Nobody" }], state))[3], false);
  assert.equal(done(run([{ type: "owner.set", value: "Someone else" }], state))[3], true, "an unknown owner is ignored");
  assert.equal(run([{ type: "summary.set", field: "fixed", value: "9x" }]).summary.fixed, "9", "only digits are kept");
});

test("record actions ignore unknown rows, verdicts and reasons", () => {
  const start = project.initial();
  assert.deepEqual(run([{ type: "record.verdict", row: "nope", value: "pass" }]), start);
  assert.deepEqual(run([{ type: "record.verdict", row: "guest", value: "maybe" as never }]), start);
  assert.deepEqual(run([{ type: "record.reason", row: "guest", value: "nope" }]), start);
  assert.deepEqual(run([{ type: "recovery.set", value: "nope" }]), start);
  assert.deepEqual(run([{ type: "tool.open", tool: "nope" as never }]), start);
});

test("unknown commands and pipes are errors, cls clears the console", () => {
  const state = run([cmd("Invoke-Whatever"), cmd("Get-LocalUser | Format-Table")]);
  assert.match(text(state), /is not recognized/);
  assert.ok(state.console.some((line) => line.kind === "error"));
  assert.deepEqual(run([cmd("hostname"), cmd("cls")]).console, []);
  assert.equal(runCommand(project.initial().machine, "hostname").lines[0], "FIN-WS07");
});

test("the console keeps at most 200 lines", () => {
  const state = run(Array.from({ length: 150 }, () => cmd("Get-LocalUser")));
  assert.ok(state.console.length <= 200);
});

test("state survives a reload and rejects damaged or foreign data", () => {
  const store = createMemoryStore();
  const state = run([...adminsTask, ...policyTask, { type: "tool.open", tool: "record" }]);
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), state);
  assert.equal(done(store.load(project.slug)!)[0], true);
  assert.equal(acceptSaved({ ...state, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...state, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...state, machine: null }, project.slug), null);
  assert.equal(acceptSaved({ ...state, record: "x" }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber hardening project: ${passed} tests passed`);
