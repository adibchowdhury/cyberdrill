import { KERNEL } from "../commands";
import { HOME_FILE } from "./helpers";
import type { LinuxProject } from "./types";

const ran = (state: Parameters<LinuxProject["tasks"][number]["check"]>[0], word: string) =>
  state.log.some((entry) => entry.code === 0 && entry.line.split(" ")[0] === word);

export const gatherASystemFactSheet: LinuxProject = {
  path: "linux-administration",
  module: "the-shell-and-command-line",
  slug: "gather-a-system-fact-sheet",
  ticket: {
    id: "REQ-3003",
    title: "Gather a System Fact Sheet",
    priority: "Normal",
    from: "Jo Alvarez, Support Lead",
    request: "Give me the hostname, kernel version, uptime, logged-in user and OS release of server lab01 in one text file.",
    requirements: [
      "Use command-line tools, not a GUI",
      "Record the exact command used for each fact",
      "Save the results in one file in the home directory (sysinfo.txt)",
    ],
  },
  tasks: [
    {
      id: "identify",
      title: "Open a shell and identify who and where you are",
      lesson: 1,
      check: (state) => ran(state, "whoami") && ran(state, "hostname") && ran(state, "pwd"),
    },
    {
      id: "kernel-os",
      title: "Collect kernel and OS release details",
      lesson: 2,
      check: (state) => {
        const text = HOME_FILE(state);
        return text.includes(KERNEL) && text.includes("Ubuntu 24.04.1 LTS");
      },
    },
    {
      id: "uptime",
      title: "Check uptime and the date",
      lesson: 3,
      check: (state) => ran(state, "date") && /up 3 days,\s+(4 hours, 12 minutes|4:12)/.test(HOME_FILE(state)),
    },
    {
      id: "file",
      title: "Write the results to a file",
      lesson: 4,
      check: (state) => {
        const text = HOME_FILE(state);
        const lower = text.toLowerCase();
        return (
          text.includes(state.hostname) &&
          /\bstudent\b/.test(text) &&
          ["uname", "uptime", "hostname", "whoami"].every((word) => lower.includes(word)) &&
          (lower.includes("os-release") || lower.includes("hostnamectl"))
        );
      },
    },
  ],
};
