import { CLOCK, lookup } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const FOLDER = "candidates";
const RESULT = "recommendation.txt";

/** The three candidates Priya shortlisted, as the vendors' life cycle pages describe them. */
const CANDIDATES = [
  {
    file: "ubuntu-server-lts.txt",
    name: "Ubuntu Server LTS",
    text: `Ubuntu Server 24.04 LTS (Noble Numbat)
Family:            Debian
Package manager:   apt (dpkg underneath, .deb packages)
Release type:      Long-term support
Standard support:  until April 2029
Licence and cost:  Free. Paid Ubuntu Pro subscription extends support (not in budget).
`,
  },
  {
    file: "rocky-linux.txt",
    name: "Rocky Linux",
    text: `Rocky Linux 9
Family:            Red Hat (rebuild compatible with RHEL)
Package manager:   dnf (rpm underneath, .rpm packages)
Release type:      Stable, compatible with RHEL
Standard support:  until May 2032
Licence and cost:  Free. Community project, no vendor support contract.
`,
  },
  {
    file: "fedora-server.txt",
    name: "Fedora Server",
    text: `Fedora Server (current release)
Family:            Red Hat (upstream of RHEL)
Package manager:   dnf (rpm underneath, .rpm packages)
Release type:      Interim, a new release about every six months
Standard support:  about 13 months, then the release stops getting updates
Licence and cost:  Free
`,
  },
];

const NOTE = `Hi,

The old appliance that hosts our intranet site and shared files goes away next
quarter. Constraints:
  - nobody on the team knows Linux yet
  - the server must run for at least five years without a rebuild
  - no budget for expensive licences

The three candidates we shortlisted are in the candidates folder. Please check
the test machine first so we know what we are looking at, then send me your
recommendation as a file with your reasons.

Thanks, Priya
`;

const text = (state: MachineState, name: string) => {
  const found = lookup(state, `/home/${state.user}/${name}`);
  return found?.node.type === "file" ? found.node.content : "";
};

/** Every successful use of a command, as the learner typed it. */
const uses = (state: MachineState, word: string) =>
  state.log.filter((entry) => entry.code === 0 && entry.line.split(" ")[0] === word).map((entry) => entry.line.split(" ").slice(1));

const READERS = new Set(["cat", "less", "head", "tail", "grep"]);

/** True when the learner read the candidate's file (any reader, by any path that ends in its name). */
const readCandidate = (state: MachineState, file: string) =>
  state.log.some((entry) => {
    const [name, ...args] = entry.line.split(" ");
    return entry.code === 0 && READERS.has(name) && args.some((arg) => arg === file || arg.endsWith(`/${file}`) || arg === `${FOLDER}/*` || arg.endsWith(`/${FOLDER}/*`) || arg === "*.txt");
  });

/** A line of the recommendation that mentions the candidate and states facts about it. */
const describes = (report: string, name: string, needles: RegExp[]) => {
  const lines = report.split("\n");
  return lines.some((line) => line.toLowerCase().includes(name.toLowerCase()) && needles.every((needle) => needle.test(line)));
};

function seed(state: MachineState) {
  const base = `/home/${state.user}/${FOLDER}`;
  const now = CLOCK.toISOString();
  const owner = { owner: state.user, group: state.user, mtime: now };
  state.nodes[base] = { type: "dir", ...owner, mode: 0o755 };
  for (const candidate of CANDIDATES) {
    state.nodes[`${base}/${candidate.file}`] = { type: "file", ...owner, mode: 0o644, content: candidate.text };
  }
  state.nodes[`/home/${state.user}/note-from-priya.txt`] = { type: "file", ...owner, mode: 0o644, content: NOTE };
}

export const pickADistributionForASmallOfficeServer: LinuxProject = {
  path: "linux-administration",
  module: "what-linux-is-and-where-it-runs",
  slug: "pick-a-distribution-for-a-small-office-server",
  ticket: {
    id: "REQ-3001",
    title: "Pick a Distribution for a Small Office Server",
    priority: "Normal",
    from: "Priya Nair, Operations Lead",
    request:
      "We are moving a small web and file server from an old appliance to Linux. Look at the test machine and the three candidates, then recommend a distribution and release and explain the choice. Priya's note is in your home directory.",
    requirements: [
      "Check the test machine yourself: its kernel, its OS release and whether it is a virtual machine",
      "Read the three candidate files in the candidates folder",
      "Compare all three on family, package manager and support life",
      "Check each release's end-of-support date against the five years needed, recommend one, and name the package manager the team must learn",
      "Save the recommendation in one file in the home directory (recommendation.txt)",
    ],
  },
  seed,
  tasks: [
    {
      id: "kernel",
      title: "Check the test machine's kernel and whether it is a virtual machine",
      lesson: 1,
      check: (state) => uses(state, "uname").some((args) => args.some((arg) => /^-[a-z]*[ra]/.test(arg))) && uses(state, "systemd-detect-virt").length > 0,
    },
    {
      id: "family",
      title: "Find out which distribution family the test machine is in",
      lesson: 3,
      check: (state) =>
        uses(state, "cat").some((args) => args.includes("/etc/os-release")) || uses(state, "grep").some((args) => args.includes("/etc/os-release")) || uses(state, "hostnamectl").length > 0,
    },
    {
      id: "read",
      title: "Read all three candidate files",
      lesson: 4,
      check: (state) => CANDIDATES.every((candidate) => readCandidate(state, candidate.file)),
    },
    {
      id: "compare",
      title: "Compare all three candidates on family, package manager and support life",
      lesson: 3,
      check: (state) => {
        const report = text(state, RESULT);
        return (
          describes(report, "ubuntu", [/debian/i, /apt/i, /2029/]) &&
          describes(report, "rocky", [/red ?hat|rhel/i, /dnf/i, /2032/]) &&
          describes(report, "fedora", [/red ?hat|rhel/i, /dnf/i, /months/i])
        );
      },
    },
    {
      id: "recommend",
      title: "Recommend the release whose support covers five years from today, and name its package manager",
      lesson: 5,
      check: (state) => {
        const report = text(state, RESULT);
        const lines = report.split("\n");
        const at = lines.findIndex((entry) => /recommend/i.test(entry));
        if (at < 0) return false;
        // The recommendation and its reasons: the line that says "recommend" and the lines after it.
        const reasons = lines.slice(at).join("\n").toLowerCase();
        const choice = lines[at].toLowerCase();
        // Support must reach five years from the simulated date (December 2026): only Rocky Linux (May 2032) does without a paid subscription.
        return /rocky/.test(choice) && !/ubuntu|fedora/.test(choice) && /dnf/.test(reasons) && /2032/.test(reasons);
      },
    },
  ],
};
