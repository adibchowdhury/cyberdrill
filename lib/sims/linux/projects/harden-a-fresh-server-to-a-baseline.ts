import { checklistOk, deployNarrowed, effectiveSettings, effectiveText, firewallOk, fullyUpgraded, hardenOf, portsOk, seedHarden, secondRootGone, sshBaselineOk, sshValid, unwantedGone } from "../harden";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[], line: string) => boolean) => state.log.some((e) => e.code === 0 && match(words(e.line), e.line));
const proved = (state: MachineState, kind: "ssh" | "ports" | "firewall") => hardenOf(state).proofs.some((p) => p.kind === kind && p.ok);

export const hardenAFreshServerToABaseline: LinuxProject = {
  path: "linux-administration",
  module: "linux-security-fundamentals",
  slug: "harden-a-fresh-server-to-a-baseline",
  ticket: {
    id: "REQ-3035",
    title: "Harden a Fresh Server to a Baseline",
    priority: "High",
    from: "Rosa Delgado, Security Analyst",
    request:
      "Apply our baseline to web02 before it goes live and show what you changed. web02 serves the company site over HTTPS and needs SSH for administrators. It needs nothing else. Rosa's note (rosa-note.txt in your home folder) has the baseline and where the checklist goes.",
    requirements: [
      "Survey first: what listens (sudo ss -tulpn), which accounts have UID 0, and who has sudo",
      "Update the system, remove the second UID 0 account and narrow the deploy sudo rule",
      "Make sshd really use no root login, no passwords and AllowGroups sshusers: check the drop-in order with sshd -T, test with sshd -t, then reload ssh",
      "Stop and disable what the server does not need, sockets included, without touching the web server, SSH or the database",
      "Turn on ufw with SSH allowed first, then 80 and 443, and nothing else",
      "Verify with sshd -T, ss -tulpn and ufw status, and write an honest checklist to ~/baseline-checklist.txt",
    ],
  },
  seed: seedHarden,
  tasks: [
    {
      id: "survey-ports",
      title: "Survey what listens and who owns it: sudo ss -tulpn (what is on 0.0.0.0 and what is on 127.0.0.1 only?)",
      lesson: 2,
      check: (state) => ran(state, (w) => w[0] === "ss" && w.some((a) => /^-[a-z]*t[a-z]*/.test(a))),
    },
    {
      id: "survey-accounts",
      title: "Review the accounts: awk -F: '$3 == 0 {print $1}' /etc/passwd, sudo grep -rE -v '^\\s*(#|$)' /etc/sudoers.d/ and getent group sudo",
      lesson: 2,
      check: (state) =>
        ran(state, (w, line) => w[0] === "awk" && line.includes("/etc/passwd") && line.includes("$3")) &&
        ran(state, (w, line) => ["grep", "cat"].includes(w[0]) && line.includes("sudoers")) &&
        ran(state, (w) => w[0] === "getent" && w[1] === "group" && w.includes("sudo")),
    },
    {
      id: "update",
      title: "Update the system first: sudo apt update, then sudo apt upgrade -y (openssh-server has a security update waiting)",
      lesson: 5,
      check: (state) => ran(state, (w) => ["apt", "apt-get"].includes(w[0]) && w[1] === "update") && fullyUpgraded(state),
    },
    {
      id: "uid0",
      title: "Only root may have UID 0: deal with the second account (sudo userdel backup2, or lock and re-number it) and confirm with the awk command",
      lesson: 2,
      check: (state) => secondRootGone(state),
    },
    {
      id: "sudo",
      title: "Replace deploy's blanket ALL=(ALL) NOPASSWD: ALL: edit /etc/sudoers.d/90-deploy with sudo visudo -f (or remove it). Keep ravi and dana in the sudo group",
      lesson: 2,
      check: (state) => deployNarrowed(state),
    },
    {
      id: "ssh-settings",
      title: "Make the SSH settings really apply: sudo sshd -T still shows passwordauthentication yes because the first value read wins. Fix the file order, then confirm permitrootlogin no, passwordauthentication no and allowgroups sshusers",
      lesson: 4,
      check: (state) => sshValid(state) && sshBaselineOk(effectiveSettings(state)),
    },
    {
      id: "ssh-reload",
      title: "Test the files, then load them: sudo sshd -t && sudo systemctl reload ssh (an unchecked reload on a broken file can lock you out)",
      lesson: 4,
      check: (state) => ran(state, (w) => w[0] === "sshd" && w.includes("-t")) && hardenOf(state).sshLoaded === effectiveText(state) && sshBaselineOk(effectiveSettings(state)),
    },
    {
      id: "services",
      title: "Stop and disable telnet (inetutils-inetd), smbd, avahi-daemon and cups, with the avahi-daemon.socket and cups.socket that would start them again: sudo systemctl disable --now ... (nginx, ssh and postgresql stay up)",
      lesson: 3,
      check: (state) => unwantedGone(state) && portsOk(state),
    },
    {
      id: "firewall",
      title: "Turn on the firewall without cutting yourself off: sudo ufw allow OpenSSH, sudo ufw allow 80/tcp, sudo ufw allow 443/tcp, then sudo ufw --force enable (or echo y | sudo ufw enable). Default incoming stays deny",
      lesson: 5,
      check: (state) => firewallOk(state),
    },
    {
      id: "verify",
      title: "Verify, do not assume: after the fixes, run sudo sshd -T, sudo ss -tulpn and sudo ufw status verbose, and read each result",
      lesson: 5,
      check: (state) => proved(state, "ssh") && proved(state, "ports") && proved(state, "firewall") && secondRootGone(state) && deployNarrowed(state),
    },
    {
      id: "checklist",
      title: "Write ~/baseline-checklist.txt with a [PASS], [FAIL] or [N/A] line for each check (SSH, ports, firewall, accounts and sudo, and automatic updates, which are not set up and the owner has not decided, so record a failure)",
      lesson: 4,
      check: (state) => checklistOk(state),
    },
  ],
};
