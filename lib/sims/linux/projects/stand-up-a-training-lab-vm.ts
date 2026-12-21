import { HOST_KEY_TYPES, hostKeyFiles, sha256Hex } from "../lab";
import { CLOCK, lookup, readFile } from "../fs";
import { fullyPatched } from "../packages";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const ISO = "ubuntu-24.04.1-live-server-amd64.iso";
const NOTES = "lab-notes.txt";
const GOOD_ISO = "ISO 9660 CD-ROM filesystem data 'Ubuntu-Server 24.04.1 LTS amd64' (bootable)\nSimulated installer image: the whole download.\n";
/** Sam's first download stopped early: the file is shorter and its checksum is different. */
const BAD_ISO = "ISO 9660 CD-ROM filesystem data 'Ubuntu-Server 24.04.1 LTS amd64' (bootable)\nSimulated installer image: the download stopped he";
const GOOD_SUM = sha256Hex(GOOD_ISO);
const TEMPLATE = "ubuntu-template";

const NOTE = `Sam's notes on the lab template (copied to this clone)
------------------------------------------------------
- Downloaded the 24.04.1 server ISO twice. The first copy (first-attempt) printed FAILED
  when I checked it. I think it stopped early. I did not get as far as deleting it.
- Installed from one of them anyway and logged in as root to save typing sudo.
- Ran "apt upgrade" straight away. It said nothing to upgrade (I never ran apt update).
- /run/reboot-required exists. I did not reboot.
- This VM is a clone of the template: it still has the template's SSH host keys.
`;

const ran = (state: MachineState) =>
  state.log.map((entry) => ({ words: entry.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/), code: entry.code, line: entry.line.trim() }));

const note = (state: MachineState) => readFile(state, `/home/${state.user}/${NOTES}`) ?? "";

const isoContent = (state: MachineState, dir: string) => {
  const found = lookup(state, `/home/${state.user}/Downloads/${dir}/${ISO}`);
  return found?.node.type === "file" ? found.node.content : null;
};

const keyFile = (state: MachineState, type: string) => readFile(state, `/etc/ssh/ssh_host_${type}_key`);

export const standUpATrainingLabVm: LinuxProject = {
  path: "linux-administration",
  module: "build-a-linux-lab",
  slug: "stand-up-a-training-lab-vm",
  ticket: {
    id: "REQ-3002",
    title: "Stand Up a Training Lab VM",
    priority: "Normal",
    from: "Tom Reyes, Service Desk Lead",
    request:
      "New hires each get a disposable Ubuntu Server lab VM. Sam started the build and left notes in ~/sam-build-notes.txt; this VM is a clone of his template. Finish it properly so it is ready for the clean-install snapshot: confirm what it is, settle which downloaded ISO is the good one and remove the bad one, write the build note, patch it and reboot, create a named administrator account for the new hire (priya, with sudo), check SSH, and give this clone its own identity. Hostname lab-02. Write the build note to ~/lab-notes.txt.",
    requirements: [
      "Use command-line tools only",
      "Keep only an installer image whose checksum passes",
      "A named administrator account, not a shared one and not root",
      "Update the package list before upgrading, and reboot after the upgrade",
      "The clone must not share the template's hostname or SSH host keys",
      "The build note records the OS release, the IP address, the account used and the snapshot name clean-install",
    ],
  },
  tasks: [
    {
      id: "vm",
      title: "Confirm this is a virtual machine and check its CPUs and disk",
      lesson: 1,
      check: (state) => {
        const log = ran(state).filter((entry) => entry.code === 0);
        return ["systemd-detect-virt", "nproc", "df"].every((word) => log.some((entry) => entry.words[0] === word));
      },
    },
    {
      id: "image",
      title: "Check both downloads with sha256sum, then keep only the one that passes",
      lesson: 2,
      check: (state) => {
        const checks = ran(state).filter((entry) => entry.words[0] === "sha256sum" && entry.words.some((w) => w === "-c" || w === "--check"));
        const badGone = isoContent(state, "first-attempt") === null;
        const goodKept = isoContent(state, "second-attempt") === GOOD_ISO;
        return checks.some((entry) => entry.code === 1) && checks.some((entry) => entry.code === 0) && badGone && goodKept;
      },
    },
    {
      id: "note",
      title: "Write the build note with the OS release, IP address, account and snapshot name",
      lesson: 3,
      check: (state) => {
        const text = note(state);
        const log = ran(state).filter((entry) => entry.code === 0);
        const sawRelease = log.some((entry) => entry.words[0] === "hostnamectl" || (entry.words[0] === "cat" && entry.words.includes("/etc/os-release")));
        const sawAddress = log.some((entry) => entry.words[0] === "ip");
        return sawRelease && sawAddress && /24\.04/.test(text) && text.includes("192.0.2.10") && /\bstudent\b/.test(text) && text.includes("clean-install");
      },
    },
    {
      id: "patch",
      title: "Refresh the package list and install every update",
      lesson: 4,
      check: (state) => fullyPatched(state),
    },
    {
      id: "reboot",
      title: "Reboot after the upgrade so the update takes effect",
      lesson: 4,
      check: (state) => {
        const log = ran(state);
        const lastUpgrade = log.map((entry, i) => ({ entry, i })).filter(({ entry }) => entry.code === 0 && /^(apt|apt-get)$/.test(entry.words[0]) && entry.words.some((w) => ["upgrade", "full-upgrade", "dist-upgrade"].includes(w))).map(({ i }) => i).pop();
        const lastReboot = log.map((entry, i) => ({ entry, i })).filter(({ entry }) => entry.code === 0 && entry.words[0] === "reboot").map(({ i }) => i).pop();
        return fullyPatched(state) && lastUpgrade !== undefined && lastReboot !== undefined && lastReboot > lastUpgrade && !lookup(state, "/run/reboot-required");
      },
    },
    {
      id: "admin",
      title: "Create the named administrator account priya with sudo rights",
      lesson: 4,
      check: (state) => {
        const passwd = readFile(state, "/etc/passwd") ?? "";
        const group = (readFile(state, "/etc/group") ?? "").split("\n").find((line) => line.startsWith("sudo:")) ?? "";
        return /^priya:/m.test(passwd) && group.split(":")[3]?.split(",").includes("priya") === true && !!lookup(state, "/home/priya");
      },
    },
    {
      id: "ssh",
      title: "Check that the SSH service is running",
      lesson: 4,
      check: (state) => ran(state).some((entry) => entry.code === 0 && entry.words[0] === "systemctl" && entry.words[1] === "status" && /^(ssh|sshd)(\.service)?$/.test(entry.words[2] ?? "")),
    },
    {
      id: "identity",
      title: "Give the clone its own hostname (lab-02) and fresh SSH host keys",
      lesson: 5,
      check: (state) => {
        if (state.hostname !== "lab-02") return false;
        return HOST_KEY_TYPES.every((type) => {
          const now = keyFile(state, type);
          return now !== null && now !== hostKeyFiles(type, "lab01", TEMPLATE).priv && lookup(state, `/etc/ssh/ssh_host_${type}_key.pub`) !== null;
        });
      },
    },
  ],
  seed(state) {
    const now = CLOCK.toISOString();
    const user = state.user;
    const home = `/home/${user}`;
    const dir = (path: string, owner = user, mode = 0o755) => {
      state.nodes[path] = { type: "dir", owner, group: owner, mode, mtime: now };
    };
    const file = (path: string, content: string, owner = user, mode = 0o644, bulk?: number) => {
      state.nodes[path] = { type: "file", owner, group: owner, mode, mtime: now, content, ...(bulk ? { bulk } : {}) };
    };
    dir(`${home}/Downloads`);
    dir(`${home}/Downloads/first-attempt`);
    dir(`${home}/Downloads/second-attempt`);
    const sums = `${GOOD_SUM} *${ISO}\n`;
    file(`${home}/Downloads/first-attempt/${ISO}`, BAD_ISO, user, 0o644, 1_412_000_000);
    file(`${home}/Downloads/first-attempt/SHA256SUMS`, sums);
    file(`${home}/Downloads/first-attempt/SHA256SUMS.gpg`, "-----BEGIN PGP SIGNATURE-----\n(simulated signature)\n-----END PGP SIGNATURE-----\n");
    file(`${home}/Downloads/second-attempt/${ISO}`, GOOD_ISO, user, 0o644, 2_700_000_000);
    file(`${home}/Downloads/second-attempt/SHA256SUMS`, sums);
    file(`${home}/Downloads/second-attempt/SHA256SUMS.gpg`, "-----BEGIN PGP SIGNATURE-----\n(simulated signature)\n-----END PGP SIGNATURE-----\n");
    file(`${home}/sam-build-notes.txt`, NOTE);
    // A kernel update was waiting when the template was built, and /var/run points at /run as on a real Ubuntu server.
    file("/run/reboot-required", "*** System restart required ***\n", "root");
    file("/run/reboot-required.pkgs", "linux-image-6.8.0-52-generic\n", "root");
    if (!state.nodes["/var/run"] && state.nodes["/var"]) state.nodes["/var/run"] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: now, target: "/run" };
    // The clone still carries the template's SSH host keys.
    for (const type of HOST_KEY_TYPES) {
      const keys = hostKeyFiles(type, "lab01", TEMPLATE);
      file(`/etc/ssh/ssh_host_${type}_key`, keys.priv, "root", 0o600);
      file(`/etc/ssh/ssh_host_${type}_key.pub`, keys.pub, "root", 0o644);
    }
  },
};
