import { crontabJobs } from "../schedule";
import type { CronJob } from "../schedule";
import { CLOCK } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const TMP = "/var/tmp";
const LOGS = "/home/student/logs";
const SCRIPT = "/usr/local/bin/disk-report.sh";
const SPOOL = "/var/spool/cron/crontabs/student";

const OLD = { "build-cache-a.tmp": 12, "upload-4417.part": 9, "session-dump.old": 30 };
const RECENT = { "upload-5120.part": 1, "report-draft.tmp": 3 };

const BROKEN_CRONTAB = `# m h  dom mon dow   command
45 6 * * * disk-report.sh >> ${LOGS}/disk-report.log 2>&1
`;

const syslogLine = (day: number, time: string, pid: number, text: string) => `Dec ${day} ${time} lab01 ${text.replace("PID", String(pid))}\n`;

function seed(state: MachineState) {
  const now = CLOCK.getTime();
  const when = (daysAgo: number) => new Date(now - daysAgo * 86_400_000).toISOString();
  const file = (path: string, content: string, owner: string, mode: number, mtime = CLOCK.toISOString()) => {
    state.nodes[path] = { type: "file", owner, group: owner, mode, mtime, content };
  };
  for (const [name, days] of Object.entries({ ...OLD, ...RECENT })) file(`${TMP}/${name}`, `${name}: scratch data\n`, "student", 0o644, when(days));
  state.nodes[LOGS] = { type: "dir", owner: "student", group: "student", mode: 0o755, mtime: CLOCK.toISOString() };
  file(`${LOGS}/disk-report.log`, "sh: 1: disk-report.sh: not found\nsh: 1: disk-report.sh: not found\n", "student", 0o644, when(1));
  file(SCRIPT, `#!/bin/sh\n# Daily disk usage summary, written by Sam.\n/usr/bin/df -h /\n`, "student", 0o644, when(20));
  state.nodes["/var/spool/cron"] = { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: CLOCK.toISOString() };
  state.nodes["/var/spool/cron/crontabs"] = { type: "dir", owner: "root", group: "crontab", mode: 0o1730, mtime: CLOCK.toISOString() };
  state.nodes[SPOOL] = { type: "file", owner: "student", group: "crontab", mode: 0o600, mtime: when(2), content: BROKEN_CRONTAB };
  file(
    "/var/log/syslog",
    syslogLine(14, "06:45:01", 2210, "CRON[PID]: (student) CMD (disk-report.sh >> /home/student/logs/disk-report.log 2>&1)") +
      syslogLine(14, "08:17:01", 2290, "CRON[PID]: (root) CMD (   cd / && run-parts --report /etc/cron.hourly)") +
      syslogLine(15, "06:45:01", 3106, "CRON[PID]: (student) CMD (disk-report.sh >> /home/student/logs/disk-report.log 2>&1)") +
      syslogLine(16, "08:17:01", 3412, "CRON[PID]: (root) CMD (   cd / && run-parts --report /etc/cron.hourly)"),
    "root",
    0o644,
  );
}

const logged = (state: MachineState, test: (line: string, code: number) => boolean) => state.log.some((entry) => test(entry.line, entry.code));

/** True when the words, in order, contain the option and (when given) its value. */
const hasOption = (words: string[], option: string, value?: string) => words.some((w, i) => w === option && (value === undefined || words[i + 1] === value)) || (value !== undefined && words.includes(`${option}${value}`));

function logRedirect(command: string) {
  const found = /(?:>>|>)\s*(\/\S+)\s+2>&1\s*$/.exec(command) ?? /2>&1\s*(?:>>|>)\s*(\/\S+)\s*$/.exec(command);
  return found?.[1] ?? null;
}

function cleanupJob(job: CronJob) {
  const words = job.command.split(/\s+/);
  const [minute, hour, dom, month, dow] = job.fields;
  return (
    minute === "30" && hour === "2" && dom === "*" && month === "*" && dow === "*" &&
    words[0] === "/usr/bin/find" && words[1] === TMP && hasOption(words, "-type", "f") && hasOption(words, "-mtime", "+7") && words.includes("-delete") &&
    logRedirect(job.command) !== null
  );
}

function reportJob(job: CronJob) {
  const words = job.command.split(/\s+/);
  return job.fields[0] === "45" && job.fields[1] === "6" && job.fields.slice(2).every((f) => f === "*") && words[0] === SCRIPT && logRedirect(job.command) !== null;
}

const reproduced = (state: MachineState) => logged(state, (line, code) => /^env\s+-i\b/.test(line) && /\bsh\s+-c\b/.test(line) && line.includes("disk-report.sh") && !line.includes(SCRIPT) && code !== 0);

export const automateANightlyCleanupAndReport: LinuxProject = {
  path: "linux-administration",
  module: "scheduling-tasks",
  slug: "automate-a-nightly-cleanup-and-report",
  seed,
  ticket: {
    id: "REQ-3017",
    title: "Automate a Nightly Cleanup and Report",
    priority: "Normal",
    from: "Sam Okafor, Senior Sysadmin",
    request: `Temporary files pile up in ${TMP}. Every night at 02:30, delete files older than seven days and keep a log of what ran, in ${LOGS}. Sam's daily disk report (${SCRIPT}, 06:45) has never produced output: find out why and fix it. Test everything by hand first, use absolute paths, and leave the files newer than seven days alone.`,
    requirements: [
      "Use cron with absolute paths",
      "Log output to a file",
      "Verify the job fires at the right time",
    ],
  },
  tasks: [
    {
      id: "preview",
      title: `Preview which files in ${TMP} are older than seven days before deleting anything`,
      lesson: 1,
      check: (state) => logged(state, (line, code) => code === 0 && /^find\s/.test(line) && line.includes(TMP) && /-mtime\s+\+7\b/.test(line) && !/-delete|-exec/.test(line)),
    },
    {
      id: "manual",
      title: "Run the cleanup by hand: the old files go, the recent ones stay",
      lesson: 1,
      check: (state) => Object.keys(OLD).every((name) => !state.nodes[`${TMP}/${name}`]) && Object.keys(RECENT).every((name) => !!state.nodes[`${TMP}/${name}`]) && !!state.nodes[TMP],
    },
    {
      id: "cron",
      title: "Schedule the cleanup in your crontab for 02:30 every day, with absolute paths and output logged",
      lesson: 2,
      check: (state) => crontabJobs(state, "student").some(cleanupJob),
    },
    {
      id: "at",
      title: "Queue a one-off disk usage check with at, writing its output to a file, and list the queue",
      lesson: 3,
      check: (state) => {
        const queued = (state.schedule?.at ?? []).some((job) => job.user === "student" && new Date(job.when).getTime() > CLOCK.getTime() && /\/usr\/bin\/df\b/.test(job.command) && />\s*\/\S+/.test(job.command));
        return queued && logged(state, (line, code) => code === 0 && line === "atq");
      },
    },
    {
      id: "reproduce",
      title: "Find out what cron said about the disk report, then reproduce the failure in cron's bare environment",
      lesson: 5,
      check: (state) => logged(state, (line, code) => code === 0 && /^(grep|cat|tail|less|head)\b/.test(line) && /syslog|disk-report\.log/.test(line)) && reproduced(state),
    },
    {
      id: "fix",
      title: "Fix the disk report job: call the script by its full path and make it executable",
      lesson: 5,
      check: (state) => {
        const script = state.nodes[SCRIPT];
        const jobs = crontabJobs(state, "student");
        return script?.type === "file" && (script.mode & 0o100) !== 0 && jobs.some(reportJob) && !jobs.some((job) => /(^|\s)disk-report\.sh/.test(job.command) && job.command.split(/\s+/)[0] !== SCRIPT);
      },
    },
    {
      id: "verify",
      title: "Verify the fixed report in cron's environment, and that your crontab still holds both jobs",
      lesson: 5,
      check: (state) => {
        const worked = logged(state, (line, code) => code === 0 && /^env\s+-i\b/.test(line) && /\bsh\s+-c\b/.test(line) && line.includes(SCRIPT));
        const jobs = crontabJobs(state, "student");
        return worked && jobs.some(cleanupJob) && jobs.some(reportJob);
      },
    },
  ],
};
