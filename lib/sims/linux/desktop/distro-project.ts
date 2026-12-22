/**
 * L-P1 (pilot): Linux module 1, "Pick a Distribution for a Small Office Server". The learner works at a workstation with a terminal on
 * two test machines (Ubuntu and Rocky Linux), a browser with the vendors' life cycle pages, and a text editor. Every check reads what
 * the learner did in the simulation: commands that ran on a machine, packages that are installed, pages opened, the file saved.
 */
import type { MachineState } from "../types";
import type { LabState, VmId } from "./lab";
import { VM_LABELS } from "./lab";
import { rpmInstalled } from "./rocky";
import { reportHtml } from "./report-html";

export type LabTask = { id: string; title: string; lesson: number; check: (lab: LabState) => boolean; hint: string; note?: (lab: LabState) => string | null };

export type DesktopProject = {
  path: "linux-administration";
  module: string;
  slug: string;
  ticket: { id: string; title: string; priority: string; from: string; request: string; requirements: string[] };
  tasks: LabTask[];
  report: (lab: LabState) => string;
  /** A formatted one-page report (HTML) built from the same state. */
  reportHtml: (lab: LabState) => string;
};

const READERS = new Set(["cat", "less", "more", "head", "tail", "grep", "awk", "sed"]);

/** What the learner typed on a machine. The log also holds the command sudo runs for them, just before the `sudo ...` line: skip it. */
const typed = (state: MachineState) => state.log.filter((entry, index) => state.log[index + 1]?.line !== `sudo ${entry.line}`);

/** Commands on a machine that succeeded (or failed), split into words. A leading `sudo` is kept. */
const ran = (lab: LabState, vm: VmId, ok = true) => typed(lab.machines[vm]).filter((entry) => (entry.code === 0) === ok).map((entry) => entry.line.trim().split(/\s+/));
const word = (words: string[], name: string) => words[0] === name || (words[0] === "sudo" && words[1] === name);

const readOsRelease = (lab: LabState, vm: VmId) => ran(lab, vm).some((words) => READERS.has(words[0]) && words.some((arg) => arg === "/etc/os-release" || arg === "/usr/lib/os-release")) || ran(lab, vm).some((words) => words[0] === "hostnamectl");

const ubuntuHasWebServer = (state: MachineState) => {
  const status = state.nodes["/var/lib/dpkg/status"];
  return status?.type === "file" && /Package: apache2\nStatus: install ok installed/.test(status.content);
};

const recommendation = (lab: LabState) => lab.docs["recommendation.txt"] ?? "";
const recommendLine = (lab: LabState) => recommendation(lab).split("\n").find((line) => /recommend/i.test(line)) ?? "";

export const distroProject: DesktopProject = {
  path: "linux-administration",
  module: "what-linux-is-and-where-it-runs",
  slug: "pick-a-distribution-for-a-small-office-server",
  ticket: {
    id: "REQ-3001",
    title: "Pick a Distribution for a Small Office Server",
    priority: "Normal",
    from: "Priya Nair, Operations Lead",
    request:
      "The old appliance that runs our intranet and shared files is being retired. Priya set up two test machines, ubuntu-lab and rocky-lab. Try the web server on both, check each vendor's support dates, then recommend one release in recommendation.txt. Her note is in Documents.",
    requirements: [
      "The server must be supported for at least five years from today (December 2026) without paying for a subscription",
      "Install the web server on both test machines the way each distribution does it",
      "Check the support dates on the vendor pages for Ubuntu, Rocky Linux and Fedora",
      "Name the package manager the team will have to learn",
    ],
  },
  tasks: [
    {
      id: "inspect",
      title: "On ubuntu-lab, check the kernel version and whether it is a virtual machine",
      lesson: 1,
      hint: "Open the Terminal on ubuntu-lab. One command prints the kernel release, and another reports the virtualization type.",
      check: (lab) => ran(lab, "ubuntu").some((words) => words[0] === "uname" && words.some((arg) => /^-[a-z]*[ra]/.test(arg) || arg === "--kernel-release" || arg === "--all")) && ran(lab, "ubuntu").some((words) => words[0] === "systemd-detect-virt"),
    },
    {
      id: "family",
      title: "On both machines, read /etc/os-release to find each one's distribution and family",
      lesson: 3,
      hint: "Each machine has its own tab in the terminal. Look at the ID and ID_LIKE lines in /etc/os-release on both.",
      check: (lab) => readOsRelease(lab, "ubuntu") && readOsRelease(lab, "rocky"),
    },
    {
      id: "ubuntu-web",
      title: "Install the web server on ubuntu-lab with apt",
      lesson: 3,
      hint: "On Debian-family systems the package manager is apt, and it needs root. Refresh the package lists first, then install the Apache package.",
      check: (lab) => ubuntuHasWebServer(lab.machines.ubuntu),
      note: (lab) => {
        const bad = ran(lab, "ubuntu", false);
        if (bad.some((words) => word(words, "dnf") || word(words, "yum") || word(words, "rpm"))) return "dnf and rpm belong to the Red Hat family. This is Ubuntu, in the Debian family: use apt.";
        if (bad.some((words) => word(words, "apt") && words.includes("httpd"))) return "httpd is the Red Hat family's name for Apache. On Ubuntu the package is called apache2.";
        if (bad.some((words) => words[0] === "apt" && words.includes("install"))) return "Changing packages needs root. Try it again with sudo.";
        if (bad.some((words) => word(words, "apt") && words.includes("install"))) return "apt cannot find the package yet. Has it refreshed its package lists with apt update?";
        return null;
      },
    },
    {
      id: "rocky-web",
      title: "Install the web server on rocky-lab with dnf",
      lesson: 3,
      hint: "Switch to the rocky-lab tab. This family uses dnf, and the Apache package has a different name there.",
      check: (lab) => rpmInstalled(lab.machines.rocky, "httpd"),
      note: (lab) => {
        const bad = ran(lab, "rocky", false);
        if (bad.some((words) => word(words, "apt") || word(words, "apt-get") || word(words, "dpkg"))) return "This machine is Rocky Linux, in the Red Hat family. It has no apt: its package manager is dnf.";
        if (bad.some((words) => word(words, "dnf") && words.includes("apache2"))) return "apache2 is the Debian family's name for Apache. On Rocky Linux the package is called httpd.";
        if (bad.some((words) => words[0] === "dnf" && words.includes("install"))) return "Changing packages needs root. Try it again with sudo.";
        return null;
      },
    },
    {
      id: "support",
      title: "Open the Ubuntu, Rocky Linux and Fedora life cycle pages in the browser and read their support dates",
      lesson: 5,
      hint: "The browser has a bookmark for each vendor's life cycle page. A release's support end date matters more than its version number.",
      check: (lab) => ["ubuntu", "rocky", "fedora"].every((id) => lab.visited.includes(id)),
    },
    {
      id: "recommend",
      title: "Save a recommendation in recommendation.txt: the release that is supported for five years, with its package manager and end date",
      lesson: 5,
      hint: "Which of the three is still supported in December 2031 without a paid subscription? Write one line that starts with \"I recommend\", with the package manager and the date, and save the file.",
      check: (lab) => {
        const choice = recommendLine(lab).toLowerCase();
        const text = recommendation(lab).toLowerCase();
        return /rocky/.test(choice) && !/ubuntu|fedora/.test(choice) && /dnf/.test(text) && /2032/.test(text);
      },
      note: (lab) => {
        const choice = recommendLine(lab).toLowerCase();
        if (!choice) return null;
        if (/ubuntu/.test(choice) && !/rocky/.test(choice)) return "Ubuntu 24.04's free support ends in April 2029, short of five years from today. Check the dates again.";
        if (/fedora/.test(choice) && !/rocky/.test(choice)) return "Fedora is an interim release with about 13 months of support. A server that must run five years cannot stay on it.";
        return null;
      },
    },
  ],
  reportHtml: (lab) => reportHtml(lab, { id: "REQ-3001", title: "Pick a Distribution for a Small Office Server", from: "Priya Nair, Operations Lead" }, ubuntuHasWebServer(lab.machines.ubuntu)),
  report: (lab) => {
    const lines: string[] = [];
    const add = (text = "") => lines.push(text);
    add("HACKLYNX SIMULATION REPORT");
    add("REQ-3001 Pick a Distribution for a Small Office Server");
    add("Requested by Priya Nair, Operations Lead");
    add("");
    add("What was done on each machine (from the simulation)");
    for (const vm of ["ubuntu", "rocky"] as VmId[]) {
      add(`  ${VM_LABELS[vm]}:`);
      const commands = typed(lab.machines[vm]).filter((entry) => entry.code === 0).map((entry) => `    $ ${entry.line}`);
      add(commands.length ? commands.join("\n") : "    (no commands run)");
    }
    add("");
    add("Before and after");
    add("  ubuntu-lab web server (apache2): not installed -> " + (ubuntuHasWebServer(lab.machines.ubuntu) ? "installed with apt" : "not installed"));
    add("  rocky-lab web server (httpd):    not installed -> " + (rpmInstalled(lab.machines.rocky, "httpd") ? "installed with dnf" : "not installed"));
    add("");
    add("Vendor pages read: " + (lab.visited.length ? lab.visited.join(", ") : "none"));
    add("");
    add("Recommendation (recommendation.txt)");
    add(recommendation(lab).trim() || "  (empty)");
    return lines.join("\n") + "\n";
  },
};
