import { createUser, readDb, writeDb } from "../accounts";
import { addService } from "../admin";
import { CLOCK } from "../fs";
import { AUTH_LOG, DEFAULT_SUDOERS, decide, dropIns, parseSudoers } from "../sudoers";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const GROUP = "support";
const MEMBERS = ["dana", "omar"] as const;
const OUTSIDER = "guest";
const SERVICE = "nginx";

/** What the support group must be able to run as root, and what it must not. */
const ALLOWED = ["/usr/bin/systemctl restart nginx", "/usr/bin/journalctl -u nginx --no-pager"];
const REFUSED = [
  "/usr/bin/systemctl restart ssh",
  "/usr/bin/systemctl stop nginx",
  "/usr/bin/systemctl edit nginx",
  "/usr/bin/journalctl -u ssh --no-pager",
  "/usr/bin/cat /etc/shadow",
  "/usr/bin/less /var/log/syslog",
  "/usr/bin/bash",
  "/usr/bin/vim /etc/hosts",
  "/usr/bin/find /etc -exec sh ;",
  "/usr/bin/id",
];

function seed(state: MachineState) {
  const db = readDb(state);
  db.group.push({ name: GROUP, gid: 2003, members: [...MEMBERS] });
  writeDb(state, db);
  const people: [string, string, string[]][] = [
    ["dana", "Dana Whitfield", [GROUP]],
    ["omar", "Omar Haddad", [GROUP]],
    [OUTSIDER, "Guest Account", []],
  ];
  for (const [name, comment, groups] of people) createUser(state, { name, comment, shell: "/bin/bash", createHome: true, groups });
  const now = CLOCK.toISOString();
  state.nodes["/etc/nginx"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: now };
  state.nodes["/etc/nginx/nginx.conf"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: "user www-data;\nworker_processes auto;\npid /run/nginx.pid;\n\nevents {\n\tworker_connections 768;\n}\n\nhttp {\n\tinclude /etc/nginx/mime.types;\n\taccess_log /var/log/nginx/access.log;\n\terror_log /var/log/nginx/error.log;\n}\n" };
  state.nodes["/usr/sbin/nginx"] = { type: "file", owner: "root", group: "root", mode: 0o755, mtime: now, content: "\u007fELF" };
  addService(state, SERVICE, "A high performance web server and a reverse proxy server", "nginx: master process /usr/sbin/nginx -g daemon on; master_process on;", 1206);
}

const authLog = (state: MachineState) => {
  const node = state.nodes[AUTH_LOG];
  return node?.type === "file" ? node.content.split("\n") : [];
};

/** A command the learner ran that succeeded, matched by its text. */
const ran = (state: MachineState, test: RegExp) => state.log.some((entry) => entry.code === 0 && test.test(entry.line));

function reviewed(state: MachineState) {
  return ran(state, /^sudo\s+-l\b/) || ran(state, /^sudo\s+(cat|grep|less)\b.*sudoers/) || ran(state, /^sudo\s+visudo\s+-c\b/);
}

/** The delegation rule: drop-in file, mode 0440, the group may run exactly the named commands, nothing else changed. */
function ruleWritten(state: MachineState) {
  const main = state.nodes["/etc/sudoers"];
  if (main?.type !== "file" || main.content !== DEFAULT_SUDOERS) return false;
  const files = dropIns(state).filter((path) => path !== "/etc/sudoers.d/README");
  if (!files.length) return false;
  const parsed = parseSudoers(state);
  if (parsed.errors.length) return false;
  for (const path of files) {
    const node = state.nodes[path];
    if (node?.type !== "file" || node.owner !== "root" || (node.mode & 0o777) !== 0o440) return false;
  }
  return MEMBERS.every((name) => ALLOWED.every((line) => decide(state, parsed, name, "root", line).allowed) && REFUSED.every((line) => !decide(state, parsed, name, "root", line).allowed)) &&
    REFUSED.concat(ALLOWED).every((line) => !decide(state, parsed, OUTSIDER, "root", line).allowed);
}

/** The log shows a support member's allowed command and a refused one, so both were really tried as that user. */
const tried = (state: MachineState) => {
  const lines = authLog(state);
  const names = MEMBERS.join("|");
  const allowed = lines.some((l) => new RegExp(`sudo:\\s+(${names}) : TTY=\\S+ ; PWD=\\S+ ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx$`).test(l));
  const refused = lines.some((l) => new RegExp(`sudo:\\s+(${names}) : command not allowed ;`).test(l));
  return allowed && refused && !!state.services?.["nginx.service"]?.events.some((e) => e.includes("Started nginx.service"));
};

function logsRead(state: MachineState) {
  const denied = state.log.findIndex((entry) => entry.code !== 0 && /^sudo\s/.test(entry.line));
  if (denied === -1) return false;
  if (!authLog(state).some((l) => /sudo:\s+\w+ : command not allowed ;/.test(l))) return false;
  return state.log.some((entry, index) => index > denied && entry.code === 0 && /(auth\.log|journalctl)/.test(entry.line) && /(auth\.log|_COMM=sudo)/.test(entry.line));
}

export const delegateLimitedAdminRightsToSupportStaff: LinuxProject = {
  path: "linux-administration",
  module: "sudo-and-privilege-management",
  slug: "delegate-limited-admin-rights-to-support-staff",
  seed,
  ticket: {
    id: "REQ-3012",
    title: "Delegate Limited Admin Rights to Support Staff",
    priority: "Normal",
    from: "Sam Okafor, Senior Sysadmin",
    request: `The help desk needs to restart one service without full root. Let the ${GROUP} group (Dana and Omar) restart the ${SERVICE} web service and read its logs with sudo, but nothing else as root. Use a drop-in file in /etc/sudoers.d edited with visudo and leave /etc/sudoers itself alone. ${OUTSIDER} is not on the team and must get nothing. Test as a support member, and confirm in the log that a refused command is recorded.`,
    requirements: [
      "Use a file in /etc/sudoers.d edited with visudo",
      "Allow only the named commands",
      "Confirm a denied command is logged",
    ],
  },
  tasks: [
    { id: "review", title: "Review how sudo is currently set up", lesson: 3, check: reviewed },
    { id: "rule", title: "Write a limited sudoers rule in /etc/sudoers.d for the support group", lesson: 4, check: ruleWritten },
    { id: "test", title: "Test as a support member: the web service restart works and another command is refused", lesson: 4, check: tried },
    { id: "logs", title: "Find the refused attempt in the authentication log", lesson: 5, check: logsRead },
  ],
};
