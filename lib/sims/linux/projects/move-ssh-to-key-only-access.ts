import { readFile } from "../fs";
import { effectiveSettings, effectiveText, sshValid } from "../harden";
import { attempt, seedSshLab, sshLabOf } from "../sshlab";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const NOTES_FILE = "CHG-3029-notes.txt";

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[], line: string) => boolean) =>
  state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line), e.line)).map(({ i }) => i);
const first = (state: MachineState, match: (w: string[], line: string) => boolean) => ran(state, match)[0] ?? Infinity;
const last = (state: MachineState, match: (w: string[], line: string) => boolean) => Math.max(-1, ...ran(state, match));

/** A command that writes under /etc/ssh: an editor, tee, a redirect, sed -i, cp or mv into it, rm. */
const SSH_PATH = /\/etc\/ssh\//;
const editsConfig = (_w: string[], line: string) => {
  if (!SSH_PATH.test(line)) return false;
  if (/\b(tee|nano|vim?|vi|rm|truncate|ed|ln)\b/.test(line) || />>?\s*\/etc\/ssh\//.test(line) || /\bsed\s+(-\S+\s+)*-\S*i/.test(line)) return true;
  return /\b(cp|mv)\b/.test(line) && SSH_PATH.test(line.trim().split(/\s+/).pop() ?? "");
};
const changesPerms = (w: string[], line: string) => ["chmod", "chown", "chgrp", "setfacl"].includes(w[0]) && /sam|~|\.ssh|authorized/.test(line);
const changes = (w: string[], line: string) => editsConfig(w, line) || changesPerms(w, line);
const firstChange = (state: MachineState) => first(state, changes);

const reads = (file: RegExp) => (w: string[], line: string) => !changes(w, line) && ["cat", "less", "more", "head", "tail", "grep", "egrep", "ls", "stat", "awk", "sed", "zgrep", "journalctl"].includes(w[0]) && file.test(line);
const sshdT = (w: string[]) => w[0] === "sshd" && w.includes("-T");
const sshdt = (w: string[]) => w[0] === "sshd" && w.includes("-t");
const reload = (w: string[]) => w[0] === "systemctl" && ["reload", "restart"].includes(w[1]) && w.slice(2).some((u) => /^ssh(d)?(\.service)?$/.test(u));
const permLook = (w: string[], line: string) => ["ls", "stat", "namei", "getfacl"].includes(w[0]) && /\/home\/sam|~sam|sam\b/.test(line) && /\.ssh|authorized_keys|\/home\/sam/.test(line);

const cfgOf = (text: string) => Object.fromEntries(text.split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)])) as Record<string, string>;
const hardened = (c: Record<string, string>) =>
  c.passwordauthentication === "no" && c.kbdinteractiveauthentication === "no" && c.permitrootlogin === "no" && c.pubkeyauthentication === "yes" && c.strictmodes === "yes";
const hardenedOnDisk = (state: MachineState) => sshValid(state) && hardened(effectiveSettings(state));
/** The running sshd has loaded exactly what the files say now, and it is the hardened set. */
const loadedHardened = (state: MachineState) => hardenedOnDisk(state) && sshLabOf(state).loaded === effectiveText(state);

const KEY_OK = (state: MachineState, user: string) => attempt(state, user, { pubkey: true, password: false }).result === "ok";
const lastReload = (state: MachineState) => last(state, reload);
const lastEdit = (state: MachineState) => last(state, editsConfig);

export const moveSshToKeyOnlyAccess: LinuxProject = {
  path: "linux-administration",
  module: "ssh-keys-and-hardening",
  slug: "move-ssh-to-key-only-access",
  ticket: {
    id: "CHG-3029",
    title: "Move SSH to Key-Only Access",
    priority: "High",
    from: "Rosa Delgado, Security Analyst",
    request:
      "Password logins to SSH on web01 are being attacked. Turn off password login and direct root login, keep both admins (Priya and Sam) able to connect with their keys, and do not lock anyone out. Prove each step. ssh tests here play the admin's laptop: ssh priya@web01 uses Priya's key, ssh sam@web01 uses Sam's. Rosa's note is in your home folder.",
    requirements: [
      "Read the evidence first: the attack in the auth log, the effective sshd settings and what overrides them",
      "Find out why Sam's key is refused and fix it the way sshd expects, without turning StrictModes off",
      "Show both admins can log in with a key before passwords are turned off",
      "Turn off passwords (including keyboard-interactive) and root login where the setting really takes effect, check the syntax, then reload",
      "Prove it from a second session: keys work for both admins, passwords and root are refused",
      "Record what you found and changed in ~/CHG-3029-notes.txt",
    ],
  },
  seed: seedSshLab,
  tasks: [
    {
      id: "attack",
      title: "Read the evidence: the failed logins in the auth log (sudo grep Failed /var/log/auth.log, or journalctl -u ssh) before changing anything",
      lesson: 5,
      check: (state) => first(state, (w, line) => reads(/auth\.log|journalctl/)(w, line) && /Failed|auth\.log|-u ssh/.test(line)) < firstChange(state),
    },
    {
      id: "baseline",
      title: "See the settings sshd really uses, before the change: sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'",
      lesson: 4,
      check: (state) => first(state, sshdT) < firstChange(state),
    },
    {
      id: "override",
      title: "Find what overrides the main file: ls /etc/ssh/sshd_config.d and cat the drop-in that turns passwords on (the first value wins)",
      lesson: 4,
      check: (state) => {
        const change = firstChange(state);
        return first(state, reads(/sshd_config\.d\/?\s*$|sshd_config\.d\/?\s/)) < change && first(state, reads(/50-cloud-init\.conf/)) < change;
      },
    },
    {
      id: "reproduce",
      title: "Reproduce Sam's problem: ssh -v -o PreferredAuthentications=publickey sam@web01 (the key is offered but not accepted), before any fix",
      lesson: 2,
      check: (state) => {
        const fix = first(state, changesPerms);
        return sshLabOf(state).tests.some((t) => t.user === "sam" && t.pubkey && t.result !== "ok" && t.at < fix);
      },
    },
    {
      id: "perms",
      title: "Find the cause in the permissions: ls -ld /home/sam /home/sam/.ssh /home/sam/.ssh/authorized_keys (or namei -l), and the refusal line in the auth log",
      lesson: 2,
      check: (state) => first(state, permLook) < first(state, changesPerms) && first(state, reads(/auth\.log|journalctl/)) < first(state, changesPerms),
    },
    {
      id: "fixkey",
      title: "Fix Sam's key the way sshd expects: no group or other write on /home/sam, ~/.ssh at 700 and authorized_keys at 600 (leave the key line and StrictModes alone)",
      lesson: 2,
      check: (state) => {
        const home = state.nodes["/home/sam"];
        const dir = state.nodes["/home/sam/.ssh"];
        const file = state.nodes["/home/sam/.ssh/authorized_keys"];
        const keyKept = (readFile(state, "/home/sam/.ssh/authorized_keys") ?? "").includes("ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAISam0Laptop");
        return !!home && !!dir && !!file && (home.mode & 0o022) === 0 && (dir.mode & 0o077) === 0 && (file.mode & 0o177) === 0 && home.owner === "sam" && dir.owner === "sam" && file.owner === "sam" && keyKept && cfgOf(effectiveText(state)).strictmodes !== "no";
      },
    },
    {
      id: "keysfirst",
      title: "Prove both admins can log in with a key while passwords are still on: ssh -o PreferredAuthentications=publickey priya@web01 and sam@web01 both succeed",
      lesson: 2,
      check: (state) => {
        const tests = sshLabOf(state).tests;
        const original = (t: { cfg: string }) => cfgOf(t.cfg).passwordauthentication === "yes";
        return ["priya", "sam"].every((u) => tests.some((t) => t.user === u && t.pubkey && !t.password && t.result === "ok" && original(t)));
      },
    },
    {
      id: "harden",
      title: "Turn passwords off where it takes effect: PasswordAuthentication no, KbdInteractiveAuthentication no and PermitRootLogin no, in a drop-in read before 50-cloud-init.conf (such as 10-hardening.conf). sshd -T must show them",
      lesson: 4,
      check: (state) => hardenedOnDisk(state) && Object.keys(state.nodes).some((p) => /\/etc\/ssh\/sshd_config\.d\/.*\.conf$/.test(p)),
    },
    {
      id: "syntax",
      title: "Check the syntax before reloading: sudo sshd -t (no output means the file is valid)",
      lesson: 4,
      check: (state) => hardenedOnDisk(state) && ran(state, sshdt).some((i) => i > lastEdit(state)),
    },
    {
      id: "reload",
      title: "Reload the ssh service so the running sshd picks it up: sudo systemctl reload ssh (existing sessions stay connected)",
      lesson: 4,
      check: (state) => loadedHardened(state) && lastReload(state) > lastEdit(state),
    },
    {
      id: "effective",
      title: "Prove the running settings from the server: sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive' now shows no, no and no",
      lesson: 4,
      check: (state) => loadedHardened(state) && sshLabOf(state).proofs.some((p) => p.at > lastReload(state) && hardened(cfgOf(p.text))),
    },
    {
      id: "second",
      title: "Open a second session and prove nobody is locked out: key login still works for both priya and sam after the reload",
      lesson: 4,
      check: (state) => {
        const tests = sshLabOf(state).tests;
        return loadedHardened(state) && ["priya", "sam"].every((u) => tests.some((t) => t.user === u && t.pubkey && t.result === "ok" && t.at > lastReload(state)) && KEY_OK(state, u));
      },
    },
    {
      id: "refused",
      title: "Prove the doors are shut: a password-only login is refused with Permission denied (publickey) and so is root (ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no priya@web01, and ssh root@web01)",
      lesson: 4,
      check: (state) => {
        const tests = sshLabOf(state).tests.filter((t) => t.at > lastReload(state) && t.result === "denied");
        return loadedHardened(state) && tests.some((t) => t.password && !t.pubkey && t.user !== "root") && tests.some((t) => t.user === "root");
      },
    },
    {
      id: "notes",
      title: `Record it in ~/${NOTES_FILE}: the password setting in 50-cloud-init.conf won over the main file, Sam's /home/sam and authorized_keys permissions stopped StrictModes accepting the key, and what you changed`,
      lesson: 4,
      check: (state) => {
        const text = (readFile(state, `/home/${state.user}/${NOTES_FILE}`) ?? "").toLowerCase();
        return text.includes("50-cloud-init") && text.includes("sam") && (text.includes("strictmodes") || text.includes("permission")) && text.includes("reload");
      },
    },
  ],
};
