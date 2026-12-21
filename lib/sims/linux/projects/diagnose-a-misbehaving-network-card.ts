import { CLOCK } from "../fs";
import { blacklisted, loadedAtBootByName, modulesAtBoot, seedModuleFiles, settleHardware } from "../hardware";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const NOTE = `Subject: new network card not showing up

Hi,
We fitted the second network card in lab01 this morning (the Intel one in
the slot next to the onboard port) and plugged it into the switch. The link
light is on but the server shows no new interface. Please find out why and
get it working, and make sure it is still there after the next reboot, because
we reboot for patching on Sunday.

Careful with the blacklist file: Priya added it last year for a different
problem and I do not know what else it covers.
Thanks, Tom
`;

const BLACKLIST = `# Local module blacklist
# pcspkr: the PC speaker beeps in the server room
blacklist pcspkr
# igc: link flaps on the old lab switch (INC-2140), blocked until the switch was replaced
blacklist igc
`;

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  seedModuleFiles(state);
  state.nodes["/etc/modprobe.d/local-blacklist.conf"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: now, content: BLACKLIST };
  state.nodes["/home/student/tom-note.txt"] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: NOTE };
  settleHardware(state);
}

const words = (line: string) => line.trim().split(/\s+/);
/** The commands that ran and succeeded, as words. A sudo prefix is logged as its own entry, so the command itself is matched. */
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.map((e, i) => ({ i, e })).filter(({ e }) => e.code === 0 && match(words(e.line)));

/** A command that changes the machine for this ticket: loading, removing or writing configuration. */
const changes = (w: string[]) => ["modprobe", "insmod", "rmmod", "tee", "rm", "sed", "mv", "cp", "reboot", "nano", "vim", "vi"].includes(w[0]) || w.some((a) => a === ">" || a === ">>");

const sawDriver = (w: string[]) => w[0] === "lspci" && w.some((a) => /^-[a-zA-Z]*k/.test(a));
const sawKernelLog = (w: string[]) => w[0] === "dmesg" || (w[0] === "journalctl" && w.some((a) => a === "-k" || a === "--dmesg"));

const loaded = (state: MachineState) => state.hw?.loaded.includes("igc") ?? false;
const keepsOtherBlacklist = (state: MachineState) => blacklisted(state).has("pcspkr");
const willLoadAtBoot = (state: MachineState) => modulesAtBoot(state).includes("igc");

export const diagnoseAMisbehavingNetworkCard: LinuxProject = {
  path: "linux-administration",
  module: "kernel-modules-and-hardware",
  slug: "diagnose-a-misbehaving-network-card",
  ticket: {
    id: "INC-3023",
    title: "Diagnose a Misbehaving Network Card",
    priority: "Normal",
    from: "Tom Reyes, Service Desk Lead",
    request:
      "The new network card on lab01 is not detected: the link light is on, but there is no new interface. Find out why, get the card working, and make sure it still works after the next reboot. Tom's note is in ~/tom-note.txt. Do not remove blacklist lines that have nothing to do with this card.",
    requirements: [
      "Confirm the system can see the card, and whether a driver is bound to it, before you change anything",
      "Read the kernel log and name the driver module the card needs",
      "Load the module so the interface appears, using a tool that also loads what it depends on",
      "Make the card come up at every boot, without breaking the rest of the blacklist",
      "Prove it: the driver in use, the interface and the kernel log",
    ],
  },
  seed,
  tasks: [
    {
      id: "diagnose",
      title: "Before changing anything, list the PCI devices with their drivers (lspci -k) and read the kernel log (dmesg)",
      lesson: 3,
      check: (state) => {
        const first = ran(state, changes)[0]?.i ?? Infinity;
        const before = (match: (w: string[]) => boolean) => ran(state, match).some(({ i }) => i < first);
        return before(sawDriver) && before(sawKernelLog);
      },
    },
    {
      id: "module",
      title: "Find out which module drives the card: look at the module's description and ids with modinfo, and check whether it is loaded with lsmod",
      lesson: 2,
      check: (state) => ran(state, (w) => w[0] === "modinfo" && w.includes("igc")).length > 0 && ran(state, (w) => w[0] === "lsmod").length > 0,
    },
    {
      id: "load",
      title: "Load the module by hand with modprobe, so its dependencies come with it",
      lesson: 2,
      check: (state) => loaded(state) && ran(state, (w) => w[0] === "modprobe" && !w.includes("-r") && w.includes("igc")).length > 0,
    },
    {
      id: "persist",
      title: "Make it load at every boot: list the module in /etc/modules-load.d (or remove its blacklist line), and keep the pcspkr blacklist",
      lesson: 2,
      check: (state) => willLoadAtBoot(state) && keepsOtherBlacklist(state) && (loadedAtBootByName(state).includes("igc") || !blacklisted(state).has("igc")),
    },
    {
      id: "verify",
      title: "Check the result: the driver in use for the card (lspci -k), the new interface (ip link) and the link-up line in the kernel log",
      lesson: 5,
      check: (state) => {
        if (!loaded(state)) return false;
        const lastLoad = ran(state, (w) => w[0] === "modprobe" && !w.includes("-r") && w.includes("igc")).pop()?.i ?? -1;
        if (lastLoad < 0) return false;
        const after = (match: (w: string[]) => boolean) => ran(state, match).some(({ i }) => i > lastLoad);
        return after(sawDriver) && after((w) => w[0] === "ip" && w.some((a) => a === "link" || a === "l" || a === "a" || a === "addr")) && after(sawKernelLog);
      },
    },
  ],
};
