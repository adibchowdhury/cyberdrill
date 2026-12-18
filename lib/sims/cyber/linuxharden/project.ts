import { deployRules, evaluateChecks, lockedOut, sshDirty, sudoUsable } from "./checks";
import { CHECKS, EXCEPTION_OWNER, INITIAL_FILES, INITIAL_PERMS, RIGHT_BENCHMARK, SUDO_MEMBERS } from "./scenario";
import { effectiveSsh } from "./ssh";
import { LINUXHARDEN_STATE_VERSION } from "./types";
import type { LinuxHardenProject, LinuxHardenState } from "./types";

function initial(): LinuxHardenState {
  return {
    version: LINUXHARDEN_STATE_VERSION,
    project: "secure-a-new-linux-server",
    tool: "terminal",
    viewed: ["terminal"],
    console: [],
    ran: [],
    files: { ...INITIAL_FILES },
    selectedFile: "sshd_config",
    fileNotice: "",
    sshLoaded: effectiveSsh(INITIAL_FILES),
    sshVerified: false,
    unsafeSshReload: false,
    sudoMembers: [...SUDO_MEMBERS],
    locked: [],
    expired: [],
    shells: { alice: "/bin/bash", bob: "/bin/bash", deploy: "/bin/bash", olduser: "/bin/bash" },
    ufw: { active: false, incoming: "allow", rules: [] },
    stopped: [],
    perms: JSON.parse(JSON.stringify(INITIAL_PERMS)),
    changes: 0,
    auditedAt: null,
    benchmark: "",
    checklist: {},
    completedAt: null,
  };
}

const RESTART_NGINX = "/usr/bin/systemctl restart nginx";

/** What the checklist row for one check must say, given the server as it is now. */
export function expectedRow(id: string, truth: boolean) {
  const def = CHECKS.find((item) => item.id === id)!;
  if (!def.fixable) return { result: "fail", action: "exception", owner: EXCEPTION_OWNER };
  return { result: truth ? "pass" : "fail", action: def.initiallyFails ? "remediated" : "none", owner: "" };
}

export function checklistCorrect(state: LinuxHardenState) {
  const truth = evaluateChecks(state);
  return CHECKS.every((def) => {
    const row = state.checklist[def.id];
    if (!row) return false;
    const want = expectedRow(def.id, truth[def.id]);
    return row.result === want.result && row.action === want.action && (want.owner === "" || row.owner === want.owner);
  });
}

export const secureANewLinuxServer: LinuxHardenProject = {
  kind: "linuxharden",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "hardening-linux",
  slug: "secure-a-new-linux-server",
  ticket: {
    id: "CHG-4012",
    priority: "High",
    from: "Tomas Novak - Web Team Lead",
    title: "Secure a New Linux Server",
    request: "The web server (web01, Ubuntu 24.04 LTS) goes live tomorrow. Harden it and show the checklist you used. Alice, Bob and the deploy account must keep working.",
    requirements: ["Disable password SSH login", "Limit sudo to named admins", "Allow only the ports the site needs (22 and 443)"],
  },
  tasks: [
    {
      id: "sudo",
      title: "List users and sudo rights, then limit sudo to named admins",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => {
        const truth = evaluateChecks(state);
        const rules = deployRules(state);
        return state.ran.includes("sudo-group") && state.ran.includes("nopasswd-grep") && truth["sudo-named"] && truth["stale-account"] && rules.commands.includes(RESTART_NGINX) && sudoUsable(state);
      },
    },
    {
      id: "ssh",
      title: "Review and tighten the SSH config",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => {
        const truth = evaluateChecks(state);
        const ssh = state.sshLoaded;
        const allow = ssh.allowusers ? ssh.allowusers.split(/\s+/) : null;
        return (
          truth["ssh-root"] &&
          truth["ssh-password"] &&
          truth["ssh-tries"] &&
          truth["ssh-x11"] &&
          ssh.pubkeyauthentication === "yes" &&
          (allow === null || ["alice", "bob", "deploy"].every((user) => allow.includes(user))) &&
          !sshDirty(state) &&
          state.sshVerified &&
          state.ran.includes("sshd-t") &&
          !state.unsafeSshReload
        );
      },
    },
    {
      id: "ports",
      title: "Open only ports 22 and 443",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => evaluateChecks(state).ports && state.ran.includes("ss") && state.ran.includes("ufw-status") && !lockedOut(state),
    },
    {
      id: "benchmark",
      title: "Run a benchmark check and record the result",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const truth = evaluateChecks(state);
        return (
          state.auditedAt !== null &&
          state.auditedAt === state.changes &&
          state.benchmark === RIGHT_BENCHMARK &&
          CHECKS.filter((def) => def.fixable).every((def) => truth[def.id]) &&
          state.ran.includes("find-ww") &&
          checklistCorrect(state)
        );
      },
    },
  ],
  initial,
};
