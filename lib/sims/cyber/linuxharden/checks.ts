import { effectiveSsh } from "./ssh";
import type { LinuxHardenState } from "./types";

const NAMED_ADMINS = ["alice", "bob"];

export function runningSsh(state: LinuxHardenState) {
  return state.sshLoaded;
}

/** The effective rules the webadmins file gives the deploy account: "all" or a list of commands. */
export function deployRules(state: LinuxHardenState): { all: boolean; commands: string[]; nopasswdAll: boolean } {
  const commands: string[] = [];
  let all = false;
  let nopasswdAll = false;
  for (const raw of state.files.webadmins.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^%webadmins\s+ALL=\((?:ALL|root|ALL:ALL)\)\s+(NOPASSWD:\s*)?(.+)$/);
    if (!match) continue;
    const rule = match[2].trim();
    if (rule === "ALL") {
      all = true;
      if (match[1]) nopasswdAll = true;
    } else {
      commands.push(...rule.split(",").map((part) => part.trim()));
    }
  }
  return { all, commands, nopasswdAll };
}

/** The setuid bit on sudo is what lets a normal user run it as root. */
export function sudoUsable(state: LinuxHardenState) {
  const mode = state.perms["/usr/bin/sudo"]?.mode ?? "";
  return mode.length === 4 && (Number(mode[0]) & 4) === 4;
}

export function rulePort(rule: string) {
  return rule.split("/")[0];
}

export function lockedOut(state: LinuxHardenState) {
  const ufw = state.ufw;
  return ufw.active && ufw.incoming === "deny" && !ufw.rules.some((rule) => rulePort(rule) === "22");
}

export function accountDisabled(state: LinuxHardenState, user: string) {
  return state.locked.includes(user) || state.expired.includes(user);
}

function otherBits(mode: string) {
  return Number(mode.slice(-1));
}

/** Truth of each checklist item on the server as it is now. SSH is judged on what the running daemon uses. */
export function evaluateChecks(state: LinuxHardenState): Record<string, boolean> {
  const ssh = state.sshLoaded;
  const rules = deployRules(state);
  const ufw = state.ufw;
  const ports = ufw.rules.map(rulePort);
  const extra = ufw.rules.filter((rule) => !["22", "443"].includes(rulePort(rule)) || /\/udp$/.test(rule));
  const envMode = state.perms["/var/www/shop/.env"]?.mode ?? "0666";
  return {
    "ssh-root": ssh.permitrootlogin === "no",
    "ssh-password": ssh.passwordauthentication === "no",
    "ssh-tries": Number(ssh.maxauthtries) >= 1 && Number(ssh.maxauthtries) <= 4,
    "ssh-x11": ssh.x11forwarding === "no",
    "sudo-named": NAMED_ADMINS.every((user) => state.sudoMembers.includes(user)) && state.sudoMembers.every((user) => NAMED_ADMINS.includes(user)) && !rules.all && !rules.nopasswdAll,
    "stale-account": !state.sudoMembers.includes("olduser") && accountDisabled(state, "olduser"),
    ports: ufw.active && ufw.incoming === "deny" && ports.includes("22") && ports.includes("443") && extra.length === 0,
    "env-perms": otherBits(envMode) === 0,
    shadow: otherBits(state.perms["/etc/shadow"]?.mode ?? "0640") === 0,
    updates: false,
  };
}

/** True when the effective files on disk differ from what the running daemon loaded. */
export function sshDirty(state: LinuxHardenState) {
  const disk = effectiveSsh(state.files);
  const loaded = state.sshLoaded;
  return Object.keys({ ...disk, ...loaded }).some((key) => disk[key] !== loaded[key]);
}

export function hardeningIndex(state: LinuxHardenState) {
  const checks = evaluateChecks(state);
  return 48 + 5 * Object.values(checks).filter(Boolean).length;
}
