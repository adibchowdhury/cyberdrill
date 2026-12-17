import { deployRules, hardeningIndex, lockedOut, sshDirty, sudoUsable } from "./checks";
import { DISABLEABLE, FILE_SIZES, HOST, JOURNAL, LISTENERS, SETUID_FILES, USERS, WEBADMINS, WORLD_WRITABLE_CANDIDATES } from "./scenario";
import { effectiveSsh, parseSsh } from "./ssh";
import type { LinuxHardenState } from "./types";

export type Result = { state: LinuxHardenState; lines: string[]; error?: boolean };

export const HELP = [
  "This server runs Ubuntu 24.04 LTS. You are signed in as alice, who can use sudo. Commands from the lessons work here:",
  "  getent group sudo wheel        sudo -l -U <user>              sudo grep -R \"NOPASSWD\" /etc/sudoers /etc/sudoers.d/",
  "  sudo gpasswd -d <user> sudo    sudo usermod -L <user>         sudo usermod -s /usr/sbin/nologin <user>",
  "  sudo chage -l <user>           sudo chage -E 0 <user>         sudo visudo -f /etc/sudoers.d/webadmins",
  "  sudo sshd -t                   sudo sshd -T | grep -Ei 'a|b'  sudo systemctl reload ssh",
  "  sudo journalctl -u ssh         sudo ss -tulpn                 sudo systemctl disable --now <service>",
  "  sudo ufw status verbose        sudo ufw default deny incoming sudo ufw default allow outgoing",
  "  sudo ufw allow <port>/tcp      sudo ufw enable",
  "  awk -F: '$3 == 0 {print $1}' /etc/passwd",
  "  getent passwd | awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'",
  "  find / -xdev -type f -perm -4000 2>/dev/null     find / -xdev -type f -perm -0002 2>/dev/null",
  "  ls -l <file>                   sudo chmod <mode> <file>",
  "  sudo lynis audit system        sudo grep -E \"warning|suggestion\" /var/log/lynis-report.dat | head",
  "  clear",
  "Edit SSH and sudo files in the Files tab. Output is shortened where a real tool prints pages of text.",
];

function tokenize(text: string) {
  const out: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) out.push(match[1] ?? match[2] ?? match[3]);
  return out;
}

function note(state: LinuxHardenState, flag: string) {
  return state.ran.includes(flag) ? state : { ...state, ran: [...state.ran, flag] };
}
function changed(state: LinuxHardenState) {
  return { ...state, changes: state.changes + 1 };
}

function modeString(mode: string) {
  const digits = mode.padStart(4, "0").split("").map(Number);
  const bits = (n: number, special: boolean, ch: string) => `${n & 4 ? "r" : "-"}${n & 2 ? "w" : "-"}${special ? (n & 1 ? ch : ch.toUpperCase()) : n & 1 ? "x" : "-"}`;
  return `-${bits(digits[1], (digits[0] & 4) !== 0, "s")}${bits(digits[2], (digits[0] & 2) !== 0, "s")}${bits(digits[3], (digits[0] & 1) !== 0, "t")}`;
}

function applyMode(current: string, spec: string): string | null {
  if (/^[0-7]{3,4}$/.test(spec)) return spec.padStart(4, "0");
  const parts = spec.split(",");
  let value = current.padStart(4, "0").split("").map(Number);
  for (const part of parts) {
    const match = part.match(/^([ugoa]*)([+\-=])([rwxs]+)$/);
    if (!match) return null;
    const who = match[1] || "a";
    const targets = who.includes("a") ? ["u", "g", "o"] : who.split("");
    for (const target of targets) {
      const index = target === "u" ? 1 : target === "g" ? 2 : 3;
      const bits = [...match[3]].reduce((sum, ch) => sum | (ch === "r" ? 4 : ch === "w" ? 2 : ch === "x" ? 1 : 0), 0);
      if (match[2] === "+") value[index] |= bits;
      if (match[2] === "-") value[index] &= ~bits & 7;
      if (match[2] === "=") value[index] = bits;
      if (match[3].includes("s") && (target === "u" || target === "g")) {
        const flag = target === "u" ? 4 : 2;
        if (match[2] === "+") value[0] |= flag;
        if (match[2] === "-") value[0] &= ~flag & 7;
      }
    }
  }
  value = value.map((digit) => digit & 7);
  return value.join("");
}

function sudoLines(state: LinuxHardenState, user: string): string[] {
  if (!USERS.includes(user) || user === "www-data") return [`sudo: unknown user ${user}`];
  const header = [`Matching Defaults entries for ${user} on ${HOST}:`, "    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin\\:/snap/bin, use_pty", ""];
  const rows: string[] = [];
  if (state.sudoMembers.includes(user)) rows.push("    (ALL : ALL) ALL");
  if (WEBADMINS.includes(user)) {
    const rules = deployRules(state);
    if (rules.all) rows.push(`    (ALL) ${rules.nopasswdAll ? "NOPASSWD: " : ""}ALL`);
    for (const command of rules.commands) rows.push(`    (root) ${command}`);
  }
  if (rows.length === 0) return [`User ${user} is not allowed to run sudo on ${HOST}.`];
  return [...header, `User ${user} may run the following commands on ${HOST}:`, ...rows];
}

function chageLines(state: LinuxHardenState, user: string) {
  const expires = state.expired.includes(user) ? "Jan 01, 1970" : "never";
  return [
    "Last password change\t\t\t\t\t: Sep 03, 2026",
    "Password expires\t\t\t\t\t: never",
    "Password inactive\t\t\t\t\t: never",
    `Account expires\t\t\t\t\t\t: ${expires}`,
    "Minimum number of days between password change\t\t: 0",
    "Maximum number of days between password change\t\t: 99999",
    "Number of days of warning before password expires\t: 7",
  ];
}

function ufwRules(rules: string[]) {
  const rows: string[] = [];
  const pad = (a: string, b: string, c: string) => `${a.padEnd(27)}${b.padEnd(12)}${c}`;
  for (const rule of rules) rows.push(pad(rule, "ALLOW IN", "Anywhere"));
  for (const rule of rules) rows.push(pad(`${rule} (v6)`, "ALLOW IN", "Anywhere (v6)"));
  return rows;
}

function ufwStatus(state: LinuxHardenState, verbose: boolean) {
  if (!state.ufw.active) return ["Status: inactive"];
  const table = state.ufw.rules.length ? ["", pad("To", "Action", "From"), pad("--", "------", "----"), ...ufwRules(state.ufw.rules)] : [];
  if (!verbose) return ["Status: active", ...table];
  return ["Status: active", "Logging: on (low)", `Default: ${state.ufw.incoming} (incoming), allow (outgoing), disabled (routed)`, "New profiles: skip", ...table];
}
function pad(a: string, b: string, c: string) {
  return `${a.padEnd(27)}${b.padEnd(12)}${c}`;
}

function listenerRows(state: LinuxHardenState) {
  const live = LISTENERS.filter((item) => !state.stopped.includes(item.service));
  const header = "Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process";
  const rows = live.map((item) => {
    const state_ = item.netid === "udp" ? "UNCONN" : "LISTEN";
    return `${item.netid.padEnd(5)} ${state_.padEnd(6)} 0      ${item.netid === "udp" ? "0" : "511"}    ${`${item.address}:${item.port}`.padEnd(17)} ${(item.netid === "udp" ? "0.0.0.0:*" : "0.0.0.0:*").padEnd(17)} users:(("${item.proc}",pid=${item.pid},fd=${item.port === 443 ? 7 : 6}))`;
  });
  return [header, ...rows];
}

function lynisReport(state: LinuxHardenState): { screen: string[]; data: string[] } {
  const ssh = state.sshLoaded;
  const details: string[] = [];
  if (ssh.maxauthtries !== undefined && Number(ssh.maxauthtries) > 3) details.push(`MaxAuthTries (set ${ssh.maxauthtries} to 3)`);
  if (ssh.permitrootlogin !== "no") details.push(`PermitRootLogin (set ${ssh.permitrootlogin.toUpperCase()} to NO)`);
  if (ssh.x11forwarding === "yes") details.push("X11Forwarding (set YES to NO)");
  const data = [...details.map((detail) => `suggestion[]=SSH-7408|Consider hardening SSH configuration|${detail}|-|`), "suggestion[]=PKGS-7394|Install package apt-show-versions for patch management|-|-|"];
  const index = hardeningIndex(state);
  const bar = "#".repeat(Math.round(index / 5)).padEnd(20, " ");
  const screen = [
    "[ Lynis 3.0.9 ]",
    "",
    "  Performing security auditing tests... (output shortened by the simulator)",
    "",
    "================================================================================",
    "  Lynis security scan details:",
    "",
    `  Hardening index : ${index} [${bar}]`,
    "  Tests performed : 241",
    "  Plugins enabled : 0",
    "",
    `  Suggestions (${data.length}):`,
    "  ----------------------------",
    ...(details.length ? ["  * Consider hardening SSH configuration [SSH-7408]", ...details.map((detail) => `    - Details  : ${detail}`), "      https://cisofy.com/lynis/controls/SSH-7408/"] : []),
    "  * Install package apt-show-versions for patch management [PKGS-7394]",
    "      https://cisofy.com/lynis/controls/PKGS-7394/",
    "",
    "  Report written to /var/log/lynis-report.dat",
    "================================================================================",
  ];
  return { screen, data };
}

function applyPipe(lines: string[], stages: string[]): string[] | null {
  let out = lines;
  for (const stage of stages) {
    const words = tokenize(stage);
    if (words[0] === "head") {
      out = out.slice(0, 10);
    } else if (words[0] === "grep") {
      const flags = words.filter((word) => /^-[A-Za-z]+$/.test(word)).join("");
      const pattern = words.filter((word) => !/^-[A-Za-z]+$/.test(word))[1];
      if (!pattern) return null;
      let expression: RegExp;
      try {
        expression = new RegExp(flags.includes("E") ? pattern : pattern.replace(/\|/g, "\\|"), flags.includes("i") ? "i" : "");
      } catch {
        return null;
      }
      out = out.filter((line) => expression.test(line));
    } else {
      return null;
    }
  }
  return out;
}

const NEEDS_ROOT = ["gpasswd", "usermod", "visudo", "sshd", "systemctl", "ss", "ufw", "lynis", "journalctl", "chmod"];

export function runCommand(start: LinuxHardenState, input: string): Result {
  let state = start;
  const text = input.trim().replace(/\s+/g, " ").replace(/ 2>\/dev\/null/g, "");
  if (!text) return { state, lines: [] };
  const fail = (message: string): Result => ({ state, lines: [message], error: true });

  if (lockedOut(state)) return { state, lines: ["Connection to web01 closed by remote host.", "The firewall now blocks SSH. Use the hosting console (Reconnect) to get back in."], error: true };

  const stages = text.split(/ \| /);
  const main = stages[0];
  const pipes = stages.slice(1);
  let words = tokenize(main);
  let sudo = false;
  if (words[0] === "sudo") {
    if (!sudoUsable(state)) {
      return fail("sudo: effective uid is not 0, is /usr/bin/sudo on a file system with the 'nosuid' option set or an NFS file system without root privileges?");
    }
    sudo = true;
    words = words.slice(1);
  }
  const cmd = words[0] ?? "";
  const args = words.slice(1);

  if (NEEDS_ROOT.includes(cmd) && !sudo) {
    if (cmd === "ufw") return fail("ERROR: You need to be root to run this script");
    if (cmd === "journalctl") return fail("Hint: You are currently not seeing messages from other users and the system.");
    if (cmd === "systemctl" && ["status"].includes(args[0])) {
      /* status works without root */
    } else if (cmd === "chmod") {
      return fail(`chmod: changing permissions of '${args[1] ?? ""}': Operation not permitted`);
    } else {
      return fail(`${cmd}: Permission denied`);
    }
  }

  const finish = (lines: string[], next: LinuxHardenState = state, error = false): Result => {
    if (pipes.length) {
      const filtered = applyPipe(lines, pipes);
      if (filtered === null) return { state: next, lines: [`${pipes[0]}: unsupported pipe in this simulator (use grep or head)`], error: true };
      return { state: next, lines: filtered, error };
    }
    return { state: next, lines, error };
  };

  switch (cmd) {
    case "getent": {
      if (args[0] === "group") {
        const lines: string[] = [];
        for (const name of args.slice(1)) {
          if (name === "sudo") lines.push(`sudo:x:27:${state.sudoMembers.join(",")}`);
          if (name === "webadmins") lines.push(`webadmins:x:1002:${WEBADMINS.join(",")}`);
        }
        if (args.includes("sudo")) state = note(state, "sudo-group");
        return finish(lines.length ? lines : [], state, lines.length === 0);
      }
      if (args[0] === "passwd" && pipes.length === 1 && pipes[0].replace(/\s+/g, " ") === "awk -F: '$7 !~ /(nologin|false)$/ {print $1, $7}'") {
        state = note(state, "login-shells");
        const lines = ["root /bin/bash", ...USERS.filter((user) => user !== "www-data").filter((user) => !(state.shells[user] ?? "").match(/nologin|false$/)).map((user) => `${user} ${state.shells[user] ?? "/bin/bash"}`)];
        return { state, lines };
      }
      return fail("getent: only 'getent group <name>' and the lesson's login-shell pipeline are available here");
    }
    case "awk": {
      if (words.join(" ") === "awk -F: $3 == 0 {print $1} /etc/passwd") {
        return { state: note(state, "uid0"), lines: ["root"] };
      }
      return fail("awk: this simulator runs only the awk commands from the lessons");
    }
    case "grep": {
      if (sudo && args[0] === "-R" && args[1] === "NOPASSWD" && args.includes("/etc/sudoers")) {
        const lines: string[] = [];
        state.files.webadmins.split("\n").forEach((line) => {
          if (line.includes("NOPASSWD")) lines.push(`/etc/sudoers.d/webadmins:${line}`);
        });
        return finish(lines, note(state, "nopasswd-grep"));
      }
      if (sudo && args.includes("/var/log/lynis-report.dat")) {
        if (state.auditedAt === null) return fail("grep: /var/log/lynis-report.dat: No such file or directory");
        const report = lynisReport({ ...state });
        return finish(report.data, note(state, "lynis-grep"));
      }
      return fail("grep: only the lesson's grep commands are available here");
    }
    case "gpasswd": {
      if (args[0] !== "-d" || args.length !== 3) return fail("Usage: gpasswd -d <user> <group>");
      const [, user, group] = args;
      if (group !== "sudo") return fail(`gpasswd: group '${group}' does not exist in /etc/group`);
      if (!USERS.includes(user)) return fail(`gpasswd: user '${user}' does not exist`);
      if (!state.sudoMembers.includes(user)) return fail(`gpasswd: user '${user}' is not a member of 'sudo'`);
      state = changed({ ...state, sudoMembers: state.sudoMembers.filter((name) => name !== user) });
      return { state, lines: [`Removing user ${user} from group sudo`] };
    }
    case "usermod": {
      if (args[0] === "-L" && args.length === 2) {
        if (!USERS.includes(args[1])) return fail(`usermod: user '${args[1]}' does not exist`);
        if (!state.locked.includes(args[1])) state = changed({ ...state, locked: [...state.locked, args[1]] });
        return { state, lines: [] };
      }
      if (args[0] === "-s" && args.length === 3) {
        if (!USERS.includes(args[2])) return fail(`usermod: user '${args[2]}' does not exist`);
        if (!/^\/(usr\/)?(sbin|bin)\//.test(args[1])) return fail(`usermod: invalid shell '${args[1]}'`);
        state = changed({ ...state, shells: { ...state.shells, [args[2]]: args[1] } });
        return { state, lines: [] };
      }
      return fail("Usage: usermod -L <user>   or   usermod -s <shell> <user>");
    }
    case "chage": {
      if (args[0] === "-l" && args.length === 2) {
        if (!USERS.includes(args[1])) return fail(`chage: user '${args[1]}' does not exist in /etc/passwd`);
        if (!sudo && args[1] !== "alice") return fail("chage: permission denied");
        return { state: note(state, "chage"), lines: chageLines(state, args[1]) };
      }
      if (args[0] === "-E" && args.length === 3) {
        if (!sudo) return fail("chage: permission denied");
        if (!USERS.includes(args[2])) return fail(`chage: user '${args[2]}' does not exist in /etc/passwd`);
        if (args[1] !== "0") return fail("chage: this simulator accepts only -E 0, which expires the account at once");
        if (!state.expired.includes(args[2])) state = changed({ ...state, expired: [...state.expired, args[2]] });
        return { state, lines: [] };
      }
      return fail("Usage: chage -l <user>   or   chage -E 0 <user>");
    }
    case "visudo": {
      if (args[0] === "-f" && args[1] === "/etc/sudoers.d/webadmins") {
        return { state: { ...state, tool: "files", selectedFile: "webadmins", viewed: state.viewed.includes("files") ? state.viewed : [...state.viewed, "files"] }, lines: ["visudo opens the file in an editor. In this simulator, edit /etc/sudoers.d/webadmins in the Files tab: saving runs the same syntax check."] };
      }
      return fail("visudo: only 'visudo -f /etc/sudoers.d/webadmins' is available here");
    }
    case "sshd": {
      if (args[0] === "-t") {
        const errors = parseSsh(state.files).errors;
        return { state: note(state, "sshd-t"), lines: errors.map((error) => error.replace(/ line (\d+)/, " line $1")), error: errors.length > 0 };
      }
      if (args[0] === "-T") {
        const errors = parseSsh(state.files).errors;
        if (errors.length) return fail(errors[0]);
        const settings = effectiveSsh(state.files);
        const lines = Object.keys(settings).sort().map((key) => `${key} ${key === "loglevel" ? settings[key] : settings[key]}`);
        return finish(lines, note({ ...state, sshVerified: true }, "sshd-T"));
      }
      return fail("usage: sshd -t   or   sshd -T");
    }
    case "systemctl": {
      const [action, ...rest] = args;
      const unit = rest.filter((item) => !item.startsWith("--")).at(-1) ?? "";
      if ((action === "reload" || action === "restart") && (unit === "ssh" || unit === "sshd")) {
        const errors = parseSsh(state.files).errors;
        if (errors.length) return fail(`Job for ssh.service failed because the control process exited with error code.\nSee "systemctl status ssh.service" and "journalctl -xeu ssh.service" for details.`);
        const settings = effectiveSsh(state.files);
        const unsafe = settings.passwordauthentication === "no" && !state.ran.includes("journal");
        const wasDirty = sshDirty(state);
        state = { ...state, sshLoaded: settings, unsafeSshReload: unsafe, ran: state.ran };
        if (wasDirty) state = changed(state);
        return { state, lines: [] };
      }
      if (action === "status" && (unit === "ssh" || unit === "sshd")) {
        return { state, lines: ["● ssh.service - OpenBSD Secure Shell server", "     Loaded: loaded (/usr/lib/systemd/system/ssh.service; enabled; preset: enabled)", `     Active: active (running) since Wed 2026-12-16 21:04:10 UTC; 10h ago`, "   Main PID: 812 (sshd)"] };
      }
      if (action === "disable" || action === "stop") {
        if (!DISABLEABLE.includes(unit)) return fail(unit === "ssh" || unit === "nginx" ? `${unit}.service is needed on this server; leave it running.` : `Failed to ${action} ${unit}.service: Unit ${unit}.service not loaded.`);
        if (action === "disable" && !rest.includes("--now")) return { state, lines: [`Removed "/etc/systemd/system/multi-user.target.wants/${unit}.service".`, "The service keeps running until it is stopped. Use --now to stop it as well."] };
        if (!state.stopped.includes(unit)) state = changed({ ...state, stopped: [...state.stopped, unit] });
        return { state, lines: action === "disable" ? [`Removed "/etc/systemd/system/multi-user.target.wants/${unit}.service".`] : [] };
      }
      return fail("systemctl: only reload/restart ssh, status ssh, and stop or disable --now for rpcbind and avahi-daemon are available here");
    }
    case "journalctl": {
      if (args[0] === "-u" && (args[1] === "ssh" || args[1] === "sshd")) return finish(JOURNAL, note(state, "journal"));
      return fail("journalctl: only 'journalctl -u ssh' is available here");
    }
    case "ss": {
      if (args.join("") !== "-tulpn") return fail("ss: only 'ss -tulpn' is available here");
      return finish(listenerRows(state), note(state, "ss"));
    }
    case "ufw": return ufw(state, args, pipes, finish, fail);
    case "find": {
      const joined = words.join(" ");
      if (joined === "find / -xdev -type f -perm -4000") {
        const files = SETUID_FILES.filter((file) => (Number(state.perms[file]?.mode[0] ?? 0) & 4) === 4);
        return finish(files, note(state, "find-suid"));
      }
      if (joined === "find / -xdev -type f -perm -0002") {
        const files = WORLD_WRITABLE_CANDIDATES.filter((file) => (Number(state.perms[file].mode.slice(-1)) & 2) === 2);
        return finish(files, note(state, "find-ww"));
      }
      return fail("find: only the two permission searches from lesson 1 are available here");
    }
    case "ls": {
      const file = args.find((arg) => !arg.startsWith("-"));
      if (args[0] !== "-l" || !file) return fail("Usage: ls -l <file>");
      const perms = state.perms[file];
      if (!perms) return fail(`ls: cannot access '${file}': No such file or directory`);
      return finish([`${modeString(perms.mode)} 1 ${perms.owner} ${perms.group} ${FILE_SIZES[file]} ${file}`], file === "/etc/shadow" ? note(state, "ls-shadow") : state);
    }
    case "chmod": {
      if (args.length !== 2) return fail("Usage: chmod <mode> <file>");
      const perms = state.perms[args[1]];
      if (!perms) return fail(`chmod: cannot access '${args[1]}': No such file or directory`);
      const mode = applyMode(perms.mode, args[0]);
      if (!mode) return fail(`chmod: invalid mode: '${args[0]}'`);
      state = changed({ ...state, perms: { ...state.perms, [args[1]]: { ...perms, mode } } });
      return { state, lines: [] };
    }
    case "lynis": {
      if (args.join(" ") !== "audit system") return fail("Usage: lynis audit system");
      return { state: note({ ...state, auditedAt: state.changes }, "lynis"), lines: lynisReport(state).screen };
    }
    case "-l": {
      if (!sudo || args[0] !== "-U" || args.length !== 2) return fail("usage: sudo -l -U <user>");
      const lines = sudoLines(state, args[1]);
      return finish(lines, note(state, "sudo-l"), lines[0].startsWith("sudo: unknown user"));
    }
    case "clear":
      return { state, lines: [] };
    case "help":
      return { state, lines: HELP };
    default:
      return fail(`${cmd}: command not found. Type help to see the commands this simulator knows.`);
  }
}

function ufw(
  state: LinuxHardenState,
  args: string[],
  pipes: string[],
  finish: (lines: string[], next?: LinuxHardenState, error?: boolean) => Result,
  fail: (message: string) => Result,
): Result {
  void pipes;
  const [action, ...rest] = args;
  if (action === "status") return finish(ufwStatus(state, rest[0] === "verbose"), rest[0] === "verbose" ? note(state, "ufw-status") : state);
  if (action === "default") {
    const [policy, direction] = rest;
    if (!["allow", "deny"].includes(policy) || !["incoming", "outgoing"].includes(direction)) return fail("ERROR: Wrong number of arguments");
    const lines = [`Default ${direction} policy changed to '${policy}'`, "(be sure to update your rules accordingly)"];
    if (direction === "incoming") state = changed({ ...state, ufw: { ...state.ufw, incoming: policy as "allow" | "deny" } });
    const next = lockedOut(state) ? [...lines, "Connection to web01 closed by remote host."] : lines;
    return { state, lines: next };
  }
  if (action === "allow") {
    const named: Record<string, string> = { ssh: "22/tcp", https: "443/tcp", http: "80/tcp" };
    const spec = named[rest[0] ?? ""] ?? rest[0] ?? "";
    if (rest.length !== 1 || !/^\d{1,5}(\/(tcp|udp))?$/.test(spec) || Number(spec.split("/")[0]) < 1 || Number(spec.split("/")[0]) > 65535) return fail("ERROR: Bad port");
    if (state.ufw.rules.includes(spec)) return { state, lines: ["Skipping adding existing rule", "Skipping adding existing rule (v6)"] };
    state = changed({ ...state, ufw: { ...state.ufw, rules: [...state.ufw.rules, spec] } });
    return { state, lines: ["Rule added", "Rule added (v6)"] };
  }
  if (action === "enable") {
    if (state.ufw.active) return { state, lines: ["Firewall is active and enabled on system startup"] };
    state = changed({ ...state, ufw: { ...state.ufw, active: true } });
    const lines = ["Command may disrupt existing ssh connections. Proceed with operation (y|n)? y", "Firewall is active and enabled on system startup"];
    return { state, lines: lockedOut(state) ? [...lines, "Connection to web01 closed by remote host."] : lines };
  }
  return fail("ufw: only status, default, allow and enable are available here");
}

