import assert from "node:assert/strict";
import { checkSudoers, applyAction } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findLinuxHardenProject } from "../projects";
import { evaluateChecks, lockedOut } from "./checks";
import { effectiveSsh, parseSsh } from "./ssh";
import { INITIAL_FILES, RIGHT_BENCHMARK } from "./scenario";
import type { LinuxHardenAction, LinuxHardenState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL linux hardening project: ${name}`);
    throw error;
  }
}

const project = findLinuxHardenProject("cybersecurity", "endpoint-and-host-security", "hardening-linux", "secure-a-new-linux-server");
assert.ok(project, "module 12 project is registered");

function run(actions: LinuxHardenAction[], from: LinuxHardenState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const cmd = (...inputs: string[]): LinuxHardenAction[] => inputs.map((input) => ({ type: "console.run", input }));
const done = (state: LinuxHardenState) => project!.tasks.map((task) => task.check(state));
const output = (state: LinuxHardenState) => state.console.map((line) => line.text).join("\n");

const GOOD_SSH = `Include /etc/ssh/sshd_config.d/*.conf

PermitRootLogin no
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM yes
X11Forwarding no
MaxAuthTries 3
AcceptEnv LANG LC_*
Subsystem sftp /usr/lib/openssh/sftp-server
`;
const GOOD_DROPIN = "PasswordAuthentication no\n";
const GOOD_SUDO = "%webadmins ALL=(root) NOPASSWD: /usr/bin/systemctl restart nginx\n";

const sudoWork: LinuxHardenAction[] = [
  ...cmd("getent group sudo wheel", 'sudo grep -R "NOPASSWD" /etc/sudoers /etc/sudoers.d/', "sudo -l -U deploy"),
  { type: "file.save", id: "webadmins", text: GOOD_SUDO },
  ...cmd("sudo gpasswd -d olduser sudo", "sudo usermod -L olduser"),
];
const sshWork: LinuxHardenAction[] = [
  ...cmd("sudo journalctl -u ssh"),
  { type: "file.save", id: "sshd_config", text: GOOD_SSH },
  { type: "file.save", id: "cloud-init", text: GOOD_DROPIN },
  ...cmd("sudo sshd -t", "sudo systemctl reload ssh", "sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin|maxauthtries'"),
];
const portWork: LinuxHardenAction[] = cmd("sudo ss -tulpn", "sudo ufw default deny incoming", "sudo ufw default allow outgoing", "sudo ufw allow 22/tcp", "sudo ufw allow 443/tcp", "sudo ufw enable", "sudo ufw status verbose");
const permWork: LinuxHardenAction[] = cmd("find / -xdev -type f -perm -0002", "sudo chmod 640 /var/www/shop/.env");
const checklist = (state: LinuxHardenState): LinuxHardenAction[] => {
  const truth = evaluateChecks(state);
  const rows: LinuxHardenAction[] = [];
  const set = (id: string, result: string, action: string, owner = "") => rows.push({ type: "check.set", id, field: "result", value: result }, { type: "check.set", id, field: "action", value: action }, { type: "check.set", id, field: "owner", value: owner });
  for (const id of ["ssh-root", "ssh-password", "ssh-tries", "ssh-x11", "sudo-named", "stale-account", "ports", "env-perms"]) set(id, truth[id] ? "pass" : "fail", "remediated");
  set("shadow", "pass", "none");
  set("updates", "fail", "exception", "web-team");
  return rows;
};
const audit: LinuxHardenAction[] = [...cmd("sudo lynis audit system"), { type: "benchmark.set", value: RIGHT_BENCHMARK }];

function full() {
  const worked = run([...sudoWork, ...sshWork, ...portWork, ...permWork]);
  return run([...audit, ...checklist(worked)], worked);
}

test("the server starts with every lesson weakness in place", () => {
  const state = project.initial();
  const truth = evaluateChecks(state);
  for (const id of ["ssh-root", "ssh-password", "ssh-tries", "ssh-x11", "sudo-named", "stale-account", "ports", "env-perms", "updates"]) assert.equal(truth[id], false, id);
  assert.equal(truth.shadow, true);
  assert.deepEqual(done(state), [false, false, false, false]);
});

test("the effective SSH configuration follows the first value that wins, through Include", () => {
  const edited = { ...INITIAL_FILES, sshd_config: GOOD_SSH };
  assert.equal(effectiveSsh(edited).passwordauthentication, "yes", "the drop-in still turns passwords on");
  assert.equal(effectiveSsh({ ...edited, "cloud-init": "" }).passwordauthentication, "no");
  assert.equal(effectiveSsh({ ...edited, "cloud-init": GOOD_DROPIN }).passwordauthentication, "no");
  assert.deepEqual(parseSsh({ ...INITIAL_FILES, sshd_config: "PasswordAuthenticaton no\nPermitRootLogin maybe\nMaxAuthTries x\n" }).errors.length, 3);
});

test("a learner completing the project passes every task and can submit", () => {
  const state = full();
  assert.deepEqual(done(state), [true, true, true, true], JSON.stringify(done(state)));
  assert.equal(applyAction(project, state, { type: "ticket.submit", at: "2026-12-17T08:00:00Z" }).completedAt, "2026-12-17T08:00:00Z");
});

test("submitting before every task passes does nothing", () => {
  assert.equal(applyAction(project, run(sudoWork), { type: "ticket.submit", at: "x" }).completedAt, null);
});

test("sudo: reading the rules is needed, and the fix keeps deploy able to restart nginx", () => {
  assert.deepEqual(done(run(sudoWork))[0], true);
  assert.equal(done(run(sudoWork.slice(3)))[0], false, "never looked at the group or the NOPASSWD rules");
  const noRule = run(sudoWork.map((action) => (action.type === "file.save" ? { ...action, text: "# nothing\n" } : action)));
  assert.equal(done(noRule)[0], false, "deploy can no longer restart nginx");
  const stillAll = run(sudoWork.map((action) => (action.type === "file.save" ? { ...action, text: "%webadmins ALL=(ALL) ALL\n" } : action)));
  assert.equal(done(stillAll)[0], false, "ALL for the group is still too much");
});

test("sudo: removing a named admin or leaving the stale account fails", () => {
  assert.equal(done(run([...sudoWork, ...cmd("sudo gpasswd -d bob sudo")]))[0], false);
  assert.equal(done(run(sudoWork.filter((a) => !(a.type === "console.run" && a.input.includes("usermod")))))[0], false, "olduser not locked");
  assert.equal(done(run(sudoWork.filter((a) => !(a.type === "console.run" && a.input.includes("gpasswd")))))[0], false, "olduser still has sudo");
  const expired = run([...sudoWork.filter((a) => !(a.type === "console.run" && a.input.includes("usermod"))), ...cmd("sudo chage -E 0 olduser")]);
  assert.equal(done(expired)[0], true, "expiring the account is another valid way to disable it");
});

test("sudo: output looks like the real tools", () => {
  const state = run(cmd("getent group sudo wheel", "sudo -l -U deploy", "sudo -l -U olduser", "sudo gpasswd -d carol sudo", "sudo gpasswd -d alice wheel", "sudo chage -l olduser"));
  const text = output(state);
  assert.ok(text.includes("sudo:x:27:alice,bob,olduser"));
  assert.ok(text.includes("(ALL) NOPASSWD: ALL"));
  assert.ok(text.includes("User olduser may run the following commands on web01:") && text.includes("(ALL : ALL) ALL"));
  assert.ok(text.includes("gpasswd: user 'carol' does not exist"));
  assert.ok(text.includes("Account expires\t\t\t\t\t\t: never"));
});

test("sudoers saves are syntax checked like visudo, and a bad file is not saved", () => {
  assert.equal(checkSudoers(GOOD_SUDO), null);
  assert.ok(checkSudoers("%webadmins ALL=(ALL) NOPASSWD ALL\n"));
  assert.ok(checkSudoers("this is not a rule\n"));
  const state = run([{ type: "file.save", id: "webadmins", text: "%webadmins ALL = broken\n" }]);
  assert.equal(state.files.webadmins, INITIAL_FILES.webadmins);
  assert.ok(state.fileNotice.includes("syntax error near line 1"));
  assert.equal(state.changes, 0);
});

test("ssh: editing only the main file leaves the include in charge", () => {
  const state = run([...cmd("sudo journalctl -u ssh"), { type: "file.save", id: "sshd_config", text: GOOD_SSH }, ...cmd("sudo sshd -t", "sudo systemctl reload ssh", "sudo sshd -T | grep -i passwordauthentication")]);
  assert.ok(output(state).includes("passwordauthentication yes"));
  assert.equal(done(state)[1], false);
});

test("ssh: saved but not reloaded changes are not in force", () => {
  const state = run([...cmd("sudo journalctl -u ssh"), { type: "file.save", id: "sshd_config", text: GOOD_SSH }, { type: "file.save", id: "cloud-init", text: GOOD_DROPIN }, ...cmd("sudo sshd -t", "sudo sshd -T")]);
  assert.equal(done(state)[1], false);
  assert.equal(done(run(cmd("sudo systemctl reload ssh"), state))[1], true);
  assert.equal(done(run(cmd("sudo systemctl reload ssh"), run([{ type: "file.save", id: "sshd_config", text: `${GOOD_SSH}# edited again\n` }], state)))[1], false, "an edit after the last sshd -T needs reading again");
});

test("ssh: a typo is caught by sshd -t and stops the reload", () => {
  const state = run([{ type: "file.save", id: "sshd_config", text: "PasswordAuthenticaton no\n" }, ...cmd("sudo sshd -t", "sudo systemctl reload ssh")]);
  assert.ok(output(state).includes("/etc/ssh/sshd_config line 1: Bad configuration option: PasswordAuthenticaton"));
  assert.ok(output(state).includes("Job for ssh.service failed"));
  assert.equal(state.sshLoaded.passwordauthentication, "yes", "the daemon keeps the old settings");
});

test("ssh: switching passwords off before looking for working key logins is flagged", () => {
  const rushed = sshWork.slice(1);
  const state = run(rushed);
  assert.equal(state.unsafeSshReload, true);
  assert.equal(done(state)[1], false);
  const recovered = run([...cmd("sudo journalctl -u ssh", "sudo systemctl reload ssh", "sudo sshd -T")], state);
  assert.equal(recovered.unsafeSshReload, false);
  assert.equal(done(recovered)[1], true);
});

test("ssh: a login allow-list that locks out the admins fails", () => {
  const withAllow = (users: string) => run([...sshWork.slice(0, 1), { type: "file.save", id: "sshd_config", text: `${GOOD_SSH}AllowUsers ${users}\n` }, ...sshWork.slice(2)]);
  assert.equal(done(withAllow("alice bob deploy"))[1], true);
  assert.equal(done(withAllow("alice"))[1], false);
});

test("ssh: MaxAuthTries above four or X11 forwarding left on fails", () => {
  const edit = (from: string, to: string) => run(sshWork.map((a) => (a.type === "file.save" && a.id === "sshd_config" ? { ...a, text: GOOD_SSH.replace(from, to) } : a)));
  assert.equal(done(edit("MaxAuthTries 3", "MaxAuthTries 6"))[1], false);
  assert.equal(done(edit("X11Forwarding no", "X11Forwarding yes"))[1], false);
  assert.equal(done(edit("MaxAuthTries 3", "MaxAuthTries 4"))[1], true);
  assert.equal(done(edit("PermitRootLogin no", "PermitRootLogin prohibit-password"))[1], false);
});

test("sshd -T lists effective settings in lower case and hides what grep filters out", () => {
  const text = output(run(cmd("sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin|maxauthtries'")));
  assert.ok(text.includes("permitrootlogin yes") && text.includes("maxauthtries 6") && text.includes("passwordauthentication yes"));
  assert.ok(!text.includes("x11forwarding"));
});

test("firewall: the right policy passes and shows like ufw", () => {
  const state = run(portWork);
  assert.equal(done(state)[2], true);
  const text = output(state);
  assert.ok(text.includes("Default: deny (incoming), allow (outgoing), disabled (routed)"));
  assert.ok(text.includes("443/tcp (v6)"));
  assert.ok(text.includes("Rule added (v6)"));
  assert.ok(text.includes("Default incoming policy changed to 'deny'"));
});

test("firewall: enabling default deny without allowing SSH cuts the learner off", () => {
  const state = run(cmd("sudo ufw default deny incoming", "sudo ufw enable"));
  assert.equal(lockedOut(state), true);
  assert.ok(output(state).includes("Connection to web01 closed by remote host."));
  const after = run(cmd("sudo ufw allow 22/tcp"), state);
  assert.ok(output(after).endsWith("The firewall now blocks SSH. Use the hosting console (Reconnect) to get back in."));
  const back = run([{ type: "rescue" }, ...cmd("sudo ufw allow 22/tcp", "sudo ufw allow 443/tcp", "sudo ufw default deny incoming", "sudo ufw enable")], state);
  assert.equal(lockedOut(back), false);
});

test("firewall: extra open ports, a missing 443, an inactive firewall or no ss fail", () => {
  assert.equal(done(run([...portWork, ...cmd("sudo ufw allow 80/tcp")]))[2], false);
  assert.equal(done(run(portWork.filter((a) => !(a.type === "console.run" && a.input.includes("443/tcp")))))[2], false);
  assert.equal(done(run(portWork.filter((a) => !(a.type === "console.run" && a.input === "sudo ufw enable"))))[2], false);
  assert.equal(done(run(portWork.filter((a) => !(a.type === "console.run" && a.input === "sudo ss -tulpn"))))[2], false);
  assert.equal(done(run([...portWork, ...cmd("sudo ufw allow 3306/tcp")]))[2], false);
  assert.equal(done(run(portWork.map((a) => (a.type === "console.run" && a.input.includes("allow 22/tcp") ? { ...a, input: "sudo ufw allow ssh" } : a))))[2], true, "ufw allow ssh is port 22/tcp");
});

test("firewall: ss lists the listeners, and stopping rpcbind removes it", () => {
  const before = output(run(cmd("sudo ss -tulpn")));
  assert.ok(before.includes('users:(("rpcbind",pid=640') && before.includes("0.0.0.0:5353") && before.includes("0.0.0.0:443"));
  const after = output(run(cmd("sudo systemctl disable --now rpcbind", "sudo ss -tulpn")));
  assert.ok(!after.includes('"rpcbind"'));
  assert.ok(output(run(cmd("sudo systemctl stop nginx"))).includes("needed on this server"));
});

test("permissions: setuid and world-writable searches, chmod and the mistakes", () => {
  const start = output(run(cmd("find / -xdev -type f -perm -0002 2>/dev/null", "find / -xdev -type f -perm -4000 2>/dev/null", "ls -l /var/www/shop/.env", "ls -l /etc/shadow")));
  assert.ok(start.includes("/var/www/shop/.env") && start.includes("/usr/bin/sudo"));
  assert.ok(start.includes("-rw-rw-rw- 1 www-data www-data") && start.includes("-rw-r----- 1 root shadow"));
  const fixed = run(permWork);
  assert.equal(evaluateChecks(fixed)["env-perms"], true);
  assert.equal(evaluateChecks(run(cmd("sudo chmod 777 /var/www/shop/.env")))["env-perms"], false, "chmod 777 is the wrong fix");
  assert.equal(evaluateChecks(run(cmd("sudo chmod o-rw /var/www/shop/.env")))["env-perms"], true);
  assert.equal(evaluateChecks(run(cmd("sudo chmod o+r /etc/shadow")))["shadow"], false);
  assert.ok(output(run(cmd("chmod 640 /var/www/shop/.env"))).includes("Operation not permitted"));
  assert.ok(output(run(cmd("sudo chmod 640 /nope"))).includes("No such file or directory"));
  assert.ok(output(run(cmd("ls -l /usr/bin/sudo"))).includes("-rwsr-xr-x 1 root root"));
});

test("permissions: removing setuid from sudo breaks sudo until the hosting console is used", () => {
  const state = run(cmd("sudo chmod u-s /usr/bin/sudo", "sudo ufw status"));
  assert.ok(output(state).includes("sudo: effective uid is not 0"));
  assert.equal(done(run(sudoWork, state))[0], false);
  const back = run([{ type: "rescue" }, ...cmd("sudo ufw status")], state);
  assert.ok(output(back).includes("Status: inactive"));
  const audited = run(cmd("sudo lynis audit system"), project.initial());
  assert.notEqual(applyAction(project, audited, { type: "rescue" }).changes, audited.auditedAt, "using the rescue console makes an earlier audit out of date");
});

test("benchmark: the audit must follow the last change, with the right benchmark and an honest checklist", () => {
  const state = full();
  assert.equal(done(state)[3], true);
  assert.equal(done(run(cmd("sudo chmod 600 /etc/shadow"), state))[3], false, "a change after the audit makes the report out of date");
  assert.equal(done(run([{ type: "benchmark.set", value: "rhel-9" }], state))[3], false, "wrong distribution");
  assert.equal(done(run([{ type: "check.set", id: "ssh-password", field: "result", value: "fail" }], state))[3], false, "a wrong result");
  assert.equal(done(run([{ type: "check.set", id: "updates", field: "action", value: "remediated" }], state))[3], false, "claiming a fix that was not made");
  assert.equal(done(run([{ type: "check.set", id: "updates", field: "owner", value: "nobody" }], state))[3], false, "an exception needs the web team as owner");
  assert.equal(done(run([{ type: "check.set", id: "shadow", field: "action", value: "remediated" }], state))[3], false, "a check that was already right needed no change");
  const unfinished = run([...audit, ...checklist(run([...sudoWork, ...sshWork, ...permWork]))], run([...sudoWork, ...sshWork, ...permWork]));
  assert.equal(done(unfinished)[3], false, "ports were never fixed");
});

test("lynis shows a hardening index that rises and finds only what it checks", () => {
  const before = output(run(cmd("sudo lynis audit system")));
  const after = output(run([...sshWork, ...portWork, ...permWork, ...sudoWork, ...cmd("sudo lynis audit system")]));
  const index = (text: string) => Number(text.match(/Hardening index : (\d+)/)![1]);
  assert.ok(index(after) > index(before));
  assert.ok(before.includes("MaxAuthTries (set 6 to 3)") && before.includes("PermitRootLogin (set YES to NO)") && before.includes("X11Forwarding (set YES to NO)"));
  assert.ok(!before.includes("PasswordAuthentication"), "the scanner does not flag password login, so the learner must know to");
  assert.ok(output(run(cmd("sudo grep -E \"warning|suggestion\" /var/log/lynis-report.dat | head"))).includes("No such file or directory"));
  assert.ok(output(run(cmd("sudo lynis audit system", "sudo grep -E \"warning|suggestion\" /var/log/lynis-report.dat | head"))).includes("suggestion[]=SSH-7408|Consider hardening SSH configuration|PermitRootLogin (set YES to NO)"));
});

test("console: account listings, unknown commands, pipes and history limits", () => {
  const text = output(run(cmd("awk -F: '$3 == 0 {print $1}' /etc/passwd", "getent passwd | awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'", "ls", "ufw status", "sudo systemctl status ssh | head")));
  assert.ok(text.includes("root\n") && text.includes("olduser /bin/bash"));
  assert.ok(text.includes("Usage: ls -l <file>"));
  assert.ok(text.includes("ERROR: You need to be root to run this script"));
  assert.ok(text.includes("● ssh.service"));
  assert.ok(output(run(cmd("sudo usermod -s /usr/sbin/nologin olduser", "getent passwd | awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'"))).split("\n").every((line) => line !== "olduser /bin/bash"));
  assert.ok(output(run(cmd("sudo journalctl -u ssh | grep -i failed"))).split("\n").filter((line) => line.includes("Failed password")).length === 4);
  assert.deepEqual(run([...cmd("help"), ...cmd("clear")]).console, []);
  let state = project.initial();
  for (let index = 0; index < 100; index += 1) state = applyAction(project, state, { type: "console.run", input: "help" });
  assert.ok(state.console.length <= 200);
  assert.equal(applyAction(project, state, { type: "console.run", input: "   " }), state);
});

test("visudo opens the sudoers file in the Files tab", () => {
  const state = run(cmd("sudo visudo -f /etc/sudoers.d/webadmins"));
  assert.equal(state.tool, "files");
  assert.equal(state.selectedFile, "webadmins");
});

test("unknown tools, files, checks and values are ignored", () => {
  const start = project.initial();
  assert.equal(applyAction(project, start, { type: "tool.open", tool: "nope" as never }), start);
  assert.equal(applyAction(project, start, { type: "file.select", id: "passwd" as never }), start);
  assert.equal(applyAction(project, start, { type: "check.set", id: "nope", field: "result", value: "pass" }), start);
  assert.equal(applyAction(project, start, { type: "check.set", id: "ssh-root", field: "result", value: "maybe" }), start);
});

test("state survives a reload and stays serializable", () => {
  const state = full();
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, ufw: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
});

test("reset returns the project to its start", () => {
  assert.deepEqual(run([...sudoWork, { type: "reset" }]), project.initial());
});

console.log(`linux hardening project: ${passed} tests passed`);
