import { APP_LOG, DATA_FILE, DEBUG_LOG, IMPORTER_CONF, IMPORTER_UNIT, USAGE_LOG, rootUsePct, seedDiskFull } from "../diskfull";
import { JOURNAL_PATH } from "../logs";
import { size } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

/** Commands that ran without error, as typed, split into words, without a leading sudo. */
const ran = (state: MachineState) => state.log.map((item, index) => ({ index, code: item.code, line: item.line, words: item.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/) })).filter((item) => item.code === 0);

const journalBytes = (state: MachineState) => {
  const node = state.nodes[JOURNAL_PATH];
  return node && node.type === "file" ? size(node) : 0;
};
const debugBytes = (state: MachineState) => {
  const node = state.nodes[DEBUG_LOG];
  return node && node.type === "file" ? size(node) : -1;
};

/** The index of the last command that freed space, so the final df has to come after it. */
const lastFree = (state: MachineState) => Math.max(-1, ...ran(state).filter((item) => /^(systemctl|journalctl|apt|apt-get|truncate|rm|logrotate)$/.test(item.words[0])).map((item) => item.index));

export const findWhatFilledTheDisk: LinuxProject = {
  path: "linux-administration",
  module: "storage-monitoring-and-capacity",
  slug: "find-what-filled-the-disk",
  ticket: {
    id: "INC-3025",
    title: "Find What Filled the Disk",
    priority: "Critical",
    from: "Jo Alvarez, Support Lead",
    request:
      "app03 is failing with 'No space left on device': the order importer and the web app both stopped about an hour ago. Free space safely without deleting anything the app needs, find out what caused it, and make sure it does not happen again. Jo's note is in ~/ticket-note.txt. Use sudo for anything that needs root.",
    requirements: [
      "Measure blocks and inodes, then drill down to the biggest directory and find the gap between df and du",
      "Free space safely: let go of the deleted-but-open file, vacuum the journal, clear the package cache, empty the huge log in place",
      "Stop it coming back: turn debug logging off and keep a daily record of how full / is",
      "Prove it: / below 50 percent, the importer running, and the order database untouched",
    ],
  },
  tasks: [
    {
      id: "measure",
      title: "Measure the full file system: blocks with df -h / and inodes with df -i /",
      lesson: 3,
      check: (state) => ran(state).some(({ words }) => words[0] === "df" && words.some((w) => /^-[a-zA-Z]*h/.test(w)) && !words.some((w) => /^-[a-zA-Z]*i/.test(w))) && ran(state).some(({ words }) => words[0] === "df" && words.some((w) => /^-[a-zA-Z]*i/.test(w) || w === "--inodes")),
    },
    {
      id: "drill",
      title: "Drill down with du -x (--max-depth=1) from / to the directory that is using the space: stay on one file system and follow the biggest entry",
      lesson: 2,
      check: (state) => {
        const steps = ran(state).filter(({ words }) => words[0] === "du" && words.some((w) => /^-[a-zA-Z]*x/.test(w) || w === "--one-file-system") && words.some((w) => w.startsWith("--max-depth") || /^-d\d?$/.test(w)));
        const dirs = steps.flatMap(({ words }) => words.filter((w) => w.startsWith("/")));
        return dirs.includes("/") && dirs.some((d) => d === "/var" || d === "/var/") && dirs.some((d) => d.replace(/\/$/, "") === "/var/log");
      },
    },
    {
      id: "gap",
      title: "Explain why df says the disk is fuller than du: list files that are deleted but still held open (lsof +L1, as root)",
      lesson: 1,
      check: (state) => ran(state).some(({ words }) => words[0] === "lsof" && words.includes("+L1")) && ran(state).some(({ line }) => /^sudo\s/.test(line.trim()) && /lsof/.test(line)),
    },
    {
      id: "release",
      title: "Make the importer let go of the deleted import.log by restarting its service (order-importer), and check it is running again",
      lesson: 2,
      check: (state) => !!state.dk?.released && state.systemd?.active[IMPORTER_UNIT] === "active" && (state.dk?.restarts ?? 0) > 0,
    },
    {
      id: "journal",
      title: "Trim the systemd journal safely with journalctl --vacuum-size or --vacuum-time, to 500 MB or less",
      lesson: 2,
      check: (state) => journalBytes(state) > 0 && journalBytes(state) <= 500 * 1024 * 1024 && ran(state).some(({ words }) => words[0] === "journalctl" && words.some((w) => w.startsWith("--vacuum"))),
    },
    {
      id: "cache",
      title: "Clear the downloaded package files with apt clean",
      lesson: 2,
      check: (state) => ran(state).some(({ words }) => (words[0] === "apt" || words[0] === "apt-get") && words[1] === "clean") && !Object.keys(state.nodes).some((path) => /^\/var\/cache\/apt\/archives\/.+\.deb$/.test(path)),
    },
    {
      id: "debug",
      title: "Empty the 27 GB debug.log in place (truncate -s 0), keeping the file: the importer writes to it, so do not delete it",
      lesson: 2,
      check: (state) => debugBytes(state) >= 0 && debugBytes(state) < 100 * 1024 * 1024 && ran(state).some(({ words }) => words[0] === "truncate"),
    },
    {
      id: "level",
      title: `Turn off debug logging in ${IMPORTER_CONF} (log_level = info) and restart the importer so it takes effect`,
      lesson: 2,
      check: (state) => {
        const conf = state.nodes[IMPORTER_CONF];
        const level = conf?.type === "file" ? /^\s*log_level\s*=\s*(\S+)/m.exec(conf.content)?.[1] : undefined;
        return !!level && level !== "debug" && state.dk?.levelAtRestart === level && state.systemd?.active[IMPORTER_UNIT] === "active";
      },
    },
    {
      id: "record",
      title: `Start a daily record of how full / is: append today's date and the Used column of df to ${USAGE_LOG} (echo "$(date +%F) $(df --output=used / | tail -1)" | sudo tee -a ${USAGE_LOG})`,
      lesson: 5,
      check: (state) => {
        const node = state.nodes[USAGE_LOG];
        return node?.type === "file" && /^\d{4}-\d{2}-\d{2} +\d+\s*$/m.test(node.content);
      },
    },
    {
      id: "verify",
      title: "Prove the fix: run df -h / after the last cleanup and confirm / is below 50 percent, with the importer running and the order database and app.log still there",
      lesson: 1,
      check: (state) => {
        const after = lastFree(state);
        const data = state.nodes[DATA_FILE];
        return (
          rootUsePct(state) < 50 &&
          state.systemd?.active[IMPORTER_UNIT] === "active" &&
          data?.type === "file" && size(data) >= 3_000_000_000 &&
          state.nodes[APP_LOG]?.type === "file" &&
          ran(state).some((item) => item.index > after && item.words[0] === "df" && item.words.some((w) => /^-[a-zA-Z]*h/.test(w)))
        );
      },
    },
  ],
  seed: seedDiskFull,
};
