import { NEW_KERNEL, OLD_KERNELS, RUNNING_KERNEL, bootSpace, initrdGood, installedKernels, seedKernelBoot, sysctlFiles } from "../kernelboot";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

/** Commands that ran without error, as typed, split into words, without a leading sudo. */
const ran = (state: MachineState) => state.log.map((item, index) => ({ index, code: item.code, words: item.line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/) })).filter((item) => item.code === 0);

const lastReboot = (state: MachineState) => {
  const reboots = ran(state).filter((item) => item.words[0] === "reboot");
  return reboots.length ? reboots[reboots.length - 1].index : -1;
};

/** A kernel is still there to boot: its kernel file and a full-size image. */
const bootable = (state: MachineState, version: string) => !!state.nodes[`/boot/vmlinuz-${version}`] && initrdGood(state, version);

export const captureEvidenceFromAServerThatWillNotBootAfterPatching: LinuxProject = {
  path: "linux-administration",
  module: "kernel-crash-and-boot-debugging",
  slug: "capture-evidence-from-a-server-that-will-not-boot-after-patching",
  ticket: {
    id: "INC-3224",
    title: "Server Will Not Boot After Patching",
    priority: "Critical",
    from: "Dana Fisher, Application Owner",
    request: `app02 panicked on boot after last night's kernel update to ${NEW_KERNEL}. A technician picked ${RUNNING_KERNEL} from the GRUB menu, so the server is up again on the old kernel. Find out why the new kernel failed from its own boot messages, fix it, and prove the new kernel boots. Then set up what the vendor will ask for if it happens again: a memory dump (kdump), and kernel oopses that turn into panics. Dana's note is in ~/ticket-note.txt.`,
    requirements: [
      "Read the failed boot's kernel messages",
      "Keep both the running kernel and the new one: remove only kernels nobody needs",
      "Rebuild the new kernel's initramfs by naming its version, and leave the working image alone",
      "Reboot and prove app02 starts the new kernel with kdump ready",
    ],
  },
  tasks: [
    {
      id: "evidence",
      title: "Read the kernel messages of the boot that failed (journalctl -k -b -1) and find the line that says why it stopped",
      lesson: 1,
      check: (state) => ran(state).some(({ words }) => words[0] === "journalctl" && words.some((w) => w === "-k" || w === "--dmesg" || /^-[a-zA-Z]*k/.test(w)) && words.join(" ").match(/-[a-zA-Z]*b\s*-1|-b-1|--boot[= ]-1/) !== null),
    },
    {
      id: "space",
      title: "Check /boot: how full it is (df -h /boot) and what each kernel's image weighs (ls -l /boot)",
      lesson: 3,
      check: (state) =>
        ran(state).some(({ words }) => words[0] === "df" && words.includes("/boot")) && ran(state).some(({ words }) => ["ls", "du"].includes(words[0]) && words.some((w) => w === "/boot" || w === "/boot/" || w.startsWith("/boot/"))),
    },
    {
      id: "room",
      title: "Make room on /boot by removing old kernels with apt, keeping the running kernel and the new one (at least 70 MB free)",
      lesson: 3,
      check: (state) => bootSpace(state).free >= 70_000 && [RUNNING_KERNEL, NEW_KERNEL].every((v) => !!state.nodes[`/boot/vmlinuz-${v}`] && !!state.nodes[`/boot/config-${v}`]) && installedKernels(state).some((v) => OLD_KERNELS.indexOf(v) < 0),
    },
    {
      id: "rebuild",
      title: `Rebuild the initramfs for ${NEW_KERNEL}, naming it with -k (not the running kernel's image)`,
      lesson: 3,
      check: (state) => initrdGood(state, NEW_KERNEL) && (state.kb?.rebuilt[NEW_KERNEL] ?? 0) > 0 && (state.kb?.rebuilt[RUNNING_KERNEL] ?? 0) === 0 && bootable(state, RUNNING_KERNEL),
    },
    {
      id: "verify",
      title: "Check the new image holds the storage driver (lsinitramfs on it, looking for virtio_blk) before you reboot",
      lesson: 3,
      check: (state) => {
        const rebuiltAt = ran(state).find(({ words }) => words[0] === "update-initramfs" && words.some((w) => w === NEW_KERNEL || w.endsWith(NEW_KERNEL)));
        return !!rebuiltAt && initrdGood(state, NEW_KERNEL) && ran(state).some((item) => item.index > rebuiltAt.index && item.words[0] === "lsinitramfs" && item.words.some((w) => w.includes(NEW_KERNEL)));
      },
    },
    {
      id: "sysctl",
      title: "Turn oopses into panics and reboot 30 seconds after a panic (kernel.panic_on_oops=1, kernel.panic=30), saved so it survives a reboot",
      lesson: 1,
      check: (state) => {
        const saved = sysctlFiles(state);
        return saved["kernel.panic_on_oops"] === "1" && saved["kernel.panic"] === "30" && state.kb?.sysctl["kernel.panic_on_oops"] === "1" && state.kb?.sysctl["kernel.panic"] === "30";
      },
    },
    {
      id: "kdump",
      title: "Install the kdump tools (linux-crashdump) so the next crash writes a memory dump",
      lesson: 2,
      check: (state) => !!state.kb?.kdump && !!state.nodes["/etc/default/grub.d/kdump-tools.cfg"],
    },
    {
      id: "reboot",
      title: `Reboot: app02 must start ${NEW_KERNEL} by itself, with the crashkernel reservation active and kdump-config show saying ready to kdump (confirm with uname -r and cat /proc/cmdline)`,
      lesson: 5,
      check: (state) => {
        const kb = state.kb;
        if (!kb || kb.running !== NEW_KERNEL || !kb.crashActive) return false;
        const last = kb.boots[kb.boots.length - 1];
        const after = lastReboot(state);
        const saw = (cmd: string, test: (words: string[]) => boolean) => ran(state).some((item) => item.index > after && item.words[0] === cmd && test(item.words));
        return (
          last.ok && last.kernel === NEW_KERNEL && kb.sysctl["kernel.panic_on_oops"] === "1" && kb.sysctl["kernel.panic"] === "30" && bootable(state, RUNNING_KERNEL) &&
          saw("kdump-config", (w) => w.includes("show") || w.includes("status")) && saw("cat", (w) => w.includes("/proc/cmdline")) && saw("uname", (w) => w.some((a) => /^-[a-z]*r|--kernel-release/.test(a)))
        );
      },
    },
  ],
  seed: seedKernelBoot,
};
