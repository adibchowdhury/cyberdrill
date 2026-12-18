import { CLOCK, readFile } from "../fs";
import { JOURNAL_PATH, LOGROTATE_STATE, journalLine, matchingLogs, parseLogrotate } from "../logs";
import type { JournalEntry } from "../logs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const RULE = "/etc/logrotate.d/myapp";
const APP_DIR = "/var/log/myapp";
const BIG_LOG = `${APP_DIR}/debug.log`;
const COUNTS = "failed-logins.txt";
const FINDINGS = "findings.txt";
const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

/** Source addresses that failed to log in, with how many failures fall inside the last 24 hours and before it. All are documentation addresses (RFC 5737). */
const RECENT: [string, number][] = [
  ["203.0.113.45", 47],
  ["198.51.100.23", 31],
  ["192.0.2.88", 22],
  ["203.0.113.200", 14],
  ["198.51.100.7", 9],
  ["192.0.2.140", 3],
];
/** Loud on earlier days, gone since: they would change the answer if the search were not limited to 24 hours. */
const EARLIER: [string, number][] = [
  ["192.0.2.250", 60],
  ["203.0.113.45", 25],
  ["198.51.100.99", 18],
];
const USERS = ["root", "admin", "ubuntu", "deploy", "oracle", "test", "postgres", "git"];
const REAL_USERS = new Set(["root"]);

/** The 24 hours the ticket asks about start here. Nothing in the journal falls within an hour of this moment. */
const WINDOW_START = new Date(CLOCK.getTime() - 24 * 3_600_000);

type Seeded = { journal: JournalEntry[]; auth: string[]; expected: [string, number][] };

function build(): Seeded {
  let seed = 20261216;
  const next = (limit: number) => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return Math.floor((seed / 4294967296) * limit);
  };
  const at = (day: number, from: number, to: number) => new Date(Date.UTC(2026, 11, day, 0, 0, 0) + (from + next(to - from)) * 1000);
  const entries: JournalEntry[] = [];
  let session = 1400;
  const sshd = (time: Date, priority: number, message: string): JournalEntry => ({ time, unit: "ssh.service", priority, ident: "sshd", pid: session, message });
  const attempts: { ip: string; time: Date }[] = [];
  for (const [ip, count] of EARLIER) {
    for (let n = 0; n < count; n += 1) attempts.push({ ip, time: n % 2 ? at(14, 0, 86400) : at(15, 0, 5 * 3600) });
  }
  for (const [ip, count] of RECENT) {
    for (let n = 0; n < count; n += 1) attempts.push({ ip, time: at(15, 10 * 3600, 86400 - 600) });
  }
  // Recent failures that fall after midnight on the 16th.
  for (const [ip, count] of RECENT) {
    for (let n = 0; n < Math.ceil(count / 3); n += 1) attempts.push({ ip, time: at(16, 0, 8 * 3600 + 20 * 60) });
  }
  attempts.sort((a, b) => a.time.getTime() - b.time.getTime());
  const seen: Record<string, number> = {};
  for (const { ip, time } of attempts) {
    const user = USERS[next(USERS.length)];
    session = 1400 + next(2000);
    const port = 30000 + next(30000);
    seen[ip] = (seen[ip] ?? 0) + 1;
    if (REAL_USERS.has(user)) {
      entries.push(sshd(time, 5, `Failed password for ${user} from ${ip} port ${port} ssh2`));
    } else {
      entries.push(sshd(time, 6, `Invalid user ${user} from ${ip} port ${port}`));
      entries.push(sshd(new Date(time.getTime() + 1000), 5, `Failed password for invalid user ${user} from ${ip} port ${port} ssh2`));
    }
    if (next(4) === 0) entries.push(sshd(new Date(time.getTime() + 2000), 6, `Connection closed by authenticating user ${user} ${ip} port ${port} [preauth]`));
  }
  // The learner's own logins, and unrelated noise from other services.
  for (const day of [14, 15, 16]) {
    session = 1400 + next(2000);
    entries.push(sshd(at(day, 8 * 3600 + 60, 8 * 3600 + 1500), 6, `Accepted publickey for student from 192.0.2.50 port ${40000 + next(9000)} ssh2: ED25519 SHA256:Kq3v9Wm2xL0aRhYtB6nUo1PzJdE8cFsVgA4iXlNw7yM`));
  }
  for (let hour = 0; hour < 24 * 2 + 8; hour += 1) {
    const time = new Date(Date.UTC(2026, 11, 14, 0, 0, 0) + hour * 3_600_000 + 17 * 60_000);
    if (time.getTime() > CLOCK.getTime()) break;
    entries.push({ time, unit: "cron.service", priority: 6, ident: "CRON", pid: 3000 + next(900), message: "pam_unix(cron:session): session opened for user root(uid=0) by (uid=0)" });
  }
  entries.push({ time: at(15, 11 * 3600, 12 * 3600), unit: "nginx.service", priority: 3, ident: "nginx", pid: 904, message: "[error] 904#904: *312 open() \"/var/www/html/favicon.ico\" failed (2: No such file or directory)" });
  entries.push({ time: at(15, 14 * 3600, 15 * 3600), unit: "myapp.service", priority: 4, ident: "myapp", pid: 1180, message: "debug logging is on: writing 40 MiB an hour to /var/log/myapp/debug.log" });
  entries.push({ time: at(16, 3600, 7200), unit: "systemd-logind.service", priority: 6, ident: "systemd-logind", pid: 611, message: "Session 14 logged out. Waiting for processes to exit." });
  entries.push({ time: new Date(Date.UTC(2026, 11, 13, 4, 18, 30)), unit: "", priority: 6, ident: "kernel", pid: 0, message: "Linux version 6.8.0-45-generic (buildd@lcy02-amd64-103) (x86_64-linux-gnu-gcc-13 (Ubuntu 13.2.0-23ubuntu4) 13.2.0)" });
  entries.sort((a, b) => a.time.getTime() - b.time.getTime());
  const isoTime = (date: Date) => date.toISOString().replace("Z", "+00:00");
  const auth = entries
    .filter((entry) => entry.ident === "sshd" || entry.ident === "CRON")
    .map((entry) => `${isoTime(entry.time).replace(/\.\d{3}/, `.${String(100000 + (entry.pid * 37) % 899999)}`)} lab01 ${entry.ident}[${entry.pid}]: ${entry.message}`);
  const tally: Record<string, number> = {};
  for (const entry of entries) {
    const found = /^Failed password for .* from (\S+) port/.exec(entry.message);
    if (found && entry.time.getTime() >= WINDOW_START.getTime()) tally[found[1]] = (tally[found[1]] ?? 0) + 1;
  }
  const expected = Object.entries(tally).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { journal: entries, auth, expected };
}

const SEEDED = build();

/** What the ranked list of failed logins in the last 24 hours must show. */
const EXPECTED = SEEDED.expected;

const home = (state: MachineState) => `/home/${state.user}`;
const fileText = (state: MachineState, name: string) => readFile(state, `${home(state)}/${name}`) ?? "";

/** The rows of a "count address" list, in the order written. */
function rows(text: string) {
  return text
    .split("\n")
    .map((row) => /^\s*(\d+)\s+(\S+)\s*$/.exec(row))
    .filter((found): found is RegExpExecArray => found !== null)
    .map((found) => [found[2], Number(found[1])] as [string, number]);
}

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  const dir = (owner = "root", group = "root", mode = 0o755): FsNode => ({ type: "dir", owner, group, mode, mtime: now });
  const file = (content: string, owner = "root", group = "root", mode = 0o644, bulk = 0): FsNode => ({ type: "file", owner, group, mode, mtime: now, content, ...(bulk ? { bulk } : {}) });
  const n = state.nodes;
  n["/var/log/journal"] = dir("root", "systemd-journal", 0o2755);
  n[`/var/log/journal/${JOURNAL_PATH.split("/")[4]}`] = dir("root", "systemd-journal", 0o2755);
  n[JOURNAL_PATH] = file(SEEDED.journal.map(journalLine).join(""), "root", "systemd-journal", 0o640, 48 * MIB);
  n["/var/log/auth.log"] = file(`${SEEDED.auth.join("\n")}\n`, "syslog", "adm", 0o640);
  n["/var/log/syslog"] = file(`${SEEDED.auth.slice(-6).join("\n")}\n`, "syslog", "adm", 0o640, 12 * MIB);
  n["/var/log/kern.log"] = file("", "syslog", "adm", 0o640, 3 * MIB);
  n["/var/log/dpkg.log"] = file("", "root", "root", 0o644, 640 * 1024);
  n["/var/log/btmp"] = file("", "root", "utmp", 0o660, 96 * 1024);
  n["/var/log/wtmp"] = file("", "root", "utmp", 0o664, 28 * 1024);
  n["/var/log/private"] = dir("root", "root", 0o700);
  n["/var/log/private/.keep"] = file("");
  n["/var/log/nginx"] = dir("root", "adm", 0o755);
  n["/var/log/nginx/access.log"] = file("", "www-data", "adm", 0o640, 38 * MIB);
  n["/var/log/nginx/error.log"] = file("", "www-data", "adm", 0o640, 220 * 1024);
  n[APP_DIR] = dir("root", "root", 0o755);
  n[BIG_LOG] = file("2026-12-16 08:29:58 DEBUG cache lookup key=session:4471 hit=true elapsed_ms=2\n", "syslog", "adm", 0o640, Math.round(2.35 * GIB));
  n[`${APP_DIR}/app.log`] = file("2026-12-16 08:29:41 INFO request handled path=/api/status status=200\n", "syslog", "adm", 0o640, 85 * MIB);
  n["/var/lib/logrotate"] = dir("root", "root", 0o755);
  n[LOGROTATE_STATE] = file('logrotate state -- version 2\n"/var/log/syslog" 2026-12-13-6:25:0\n"/var/log/auth.log" 2026-12-13-6:25:0\n');
  n["/etc/logrotate.conf"] = file("# see \"man logrotate\" for details\n\n# global options do not affect preceding include directives\n\n# rotate log files weekly\nweekly\n\n# use the adm group by default, since this is the owning group\n# of /var/log/syslog.\nsu root adm\n\n# keep 4 weeks worth of backlogs\nrotate 4\n\n# create new (empty) log files after rotating old ones\ncreate\n\n# packages drop log rotation information into this directory\ninclude /etc/logrotate.d\n");
  n["/etc/logrotate.d"] = dir();
  n["/etc/logrotate.d/rsyslog"] = file("/var/log/syslog\n/var/log/mail.log\n/var/log/kern.log\n/var/log/auth.log\n{\n\trotate 4\n\tweekly\n\tmissingok\n\tnotifempty\n\tcompress\n\tdelaycompress\n\tsharedscripts\n\tpostrotate\n\t\t/usr/lib/rsyslog/rsyslog-rotate\n\tendscript\n}\n");
  n["/etc/logrotate.d/nginx"] = file("/var/log/nginx/*.log {\n\tweekly\n\tmissingok\n\trotate 14\n\tcompress\n\tdelaycompress\n\tnotifempty\n\tcreate 0640 www-data adm\n\tsharedscripts\n}\n");
}

/** The rotation rule the learner wrote, when it is a sound rule for the application's logs. */
function rule(state: MachineState) {
  const node = state.nodes[RULE];
  if (node?.type !== "file") return null;
  const parsed = parseLogrotate(state, RULE);
  if (parsed.errors.length) return null;
  return parsed.rules.find((candidate) => candidate.paths.some((pattern) => matchingLogs(state, pattern).includes(BIG_LOG))) ?? null;
}

export const investigateFailedLoginsAndControlLogGrowth: LinuxProject = {
  path: "linux-administration",
  module: "logging-and-log-management",
  slug: "investigate-failed-logins-and-control-log-growth",
  seed,
  ticket: {
    id: "INC-3016",
    title: "Investigate Failed Logins and Control Log Growth",
    priority: "High",
    from: "Rosa Delgado, Security Analyst",
    request: "Show failed SSH logins from the past 24 hours and fix the log directory that is filling the disk.",
    requirements: [
      "Use journalctl or the auth log",
      `Rank the source addresses by failed attempts in ${COUNTS} in your home directory`,
      `Name the log file that is filling the disk in ${FINDINGS}`,
      `Add a rotation rule with compression in ${RULE} for that log`,
    ],
  },
  tasks: [
    {
      id: "search",
      title: "Search for failed SSH logins in the last 24 hours (the SSH unit on Ubuntu is ssh)",
      lesson: 2,
      check: (state) =>
        state.log.some((entry) => entry.code === 0 && /^journalctl\b/.test(entry.line) && /(^|\s)(-u\s*|--unit[= ])'?"?ssh(\.service)?\b/.test(entry.line) && /--since|-S/.test(entry.line)) ||
        state.log.some((entry) => entry.code === 0 && /^(grep|egrep)\b/.test(entry.line) && /failed password/i.test(entry.line) && entry.line.includes("/var/log/auth.log")),
    },
    {
      id: "count",
      title: `Count the failed attempts per source address and save the ranking to ${COUNTS}`,
      lesson: 2,
      check: (state) => {
        const written = rows(fileText(state, COUNTS));
        const same = written.length === EXPECTED.length && written.every(([ip, count], index) => ip === EXPECTED[index][0] && count === EXPECTED[index][1]);
        return same && state.history.some((line) => /\buniq\b/.test(line) && /-\w*c/.test(line) && /(journalctl|auth\.log)/.test(line) && line.includes(COUNTS));
      },
    },
    {
      id: "largest",
      title: `Find the largest log files with du and sort, and record the culprit in ${FINDINGS}`,
      lesson: 4,
      check: (state) =>
        // Without sudo du still lists everything it may read, but exits 1 for the folder it may not enter, so any exit status counts.
        state.log.some((entry) => /^du\b/.test(entry.line) && entry.line.includes("/var/log") && entry.code <= 1) &&
        state.history.some((line) => /\bdu\b/.test(line) && /\|\s*sort\s+-\w*h/.test(line)) &&
        fileText(state, FINDINGS).includes(BIG_LOG),
    },
    {
      id: "rule",
      title: `Write a logrotate rule for the application logs in ${RULE}, with compression and a limit on how many copies are kept`,
      lesson: 4,
      check: (state) => {
        const found = rule(state);
        return found !== null && found.compress && found.rotate >= 1 && found.rotate <= 12 && (found.every !== null || found.size !== null) && !found.copytruncate;
      },
    },
    {
      id: "test",
      title: "Test the rule with logrotate -d before applying it",
      lesson: 4,
      check: (state) => state.log.some((entry) => entry.code === 0 && /^logrotate\b/.test(entry.line) && /(^|\s)(-\w*d\w*|--debug)(\s|$)/.test(entry.line) && entry.line.includes("myapp")) && rule(state) !== null,
    },
    {
      id: "rotate",
      title: "Force one rotation and confirm the big log is now small",
      lesson: 4,
      check: (state) => {
        const current = state.nodes[BIG_LOG];
        const kept = state.nodes[`${BIG_LOG}.1`] ?? state.nodes[`${BIG_LOG}.1.gz`];
        const forced = state.log.some((entry) => entry.code === 0 && /^logrotate\b/.test(entry.line) && /(^|\s)(-\w*f\w*|--force)(\s|$)/.test(entry.line));
        return forced && rule(state) !== null && current?.type === "file" && (current.bulk ?? 0) === 0 && current.content.length < 1000 && kept?.type === "file" && (kept.bulk ?? 0) > 100 * MIB;
      },
    },
  ],
};

/** Exported for tests: the right answers and the files the project starts with. */
export const FAILED_LOGINS = { RULE, APP_DIR, BIG_LOG, COUNTS, FINDINGS, EXPECTED, WINDOW_START, SEEDED };
