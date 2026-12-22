import { fail, ok, parse, runUname } from "./commands";
import type { Result } from "./commands";
import { CLOCK, lookup, size } from "./fs";
import { runMountCommand } from "./mounts";
import type { FsNode, MachineState } from "./types";

/**
 * Kernel crash and boot debugging on an Ubuntu server: the kernels and initramfs images in /boot (a small partition that
 * can fill up), update-initramfs and lsinitramfs, removing old kernels with apt, kdump-tools, sysctl, /proc/cmdline,
 * the previous boot's kernel log, and a reboot that picks the newest kernel and falls back to the older one when the
 * newest cannot find its root filesystem. State is plain data in `state.kb`; the images themselves are files in /boot,
 * so what the learner removes or rebuilds is what the checks see.
 */

export const KB_COMMANDS = ["lsinitramfs", "update-initramfs", "sysctl", "kdump-config", "reboot", "uname", "journalctl", "apt", "apt-get"];

export const OLD_KERNELS = ["6.8.0-31-generic", "6.8.0-35-generic", "6.8.0-38-generic", "6.8.0-40-generic"];
export const RUNNING_KERNEL = "6.8.0-45-generic";
export const NEW_KERNEL = "6.8.0-49-generic";
const ROOT_UUID = "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70";
export const BOOT_UUID = "5d8e1a2c-7b34-4f90-8c16-2a9e0b6d4f73";
export const CRASHKERNEL = "crashkernel=2G-4G:320M,4G-32G:512M,32G-64G:1024M,64G-128G:2048M,128G-:4096M";

const INITRD_BYTES = 66_000_000;
const TRUNCATED_BYTES = 1_100_000;
/** An image smaller than this cannot hold the storage drivers. */
const MIN_INITRD = 30_000_000;
const MAP_BYTES = 8_900_000;
const VMLINUZ_BYTES = 14_900_000;
const CONFIG_BYTES = 289_000;

const isRoot = (state: MachineState) => state.user === "root";
const iso = () => CLOCK.toISOString();
const kbOf = (state: MachineState) => state.kb!;

const fileNode = (bulk: number, mode = 0o600, content = ""): FsNode => ({ type: "file", owner: "root", group: "root", mode, mtime: iso(), content, bulk });
const verCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

// ---- what /boot holds ------------------------------------------------------------------------

/** Kernel versions that have a kernel file in /boot, oldest first. */
export function installedKernels(state: MachineState) {
  return Object.keys(state.nodes)
    .map((path) => /^\/boot\/vmlinuz-(.+)$/.exec(path)?.[1])
    .filter((v): v is string => !!v)
    .sort(verCompare);
}

const initrdPath = (version: string) => `/boot/initrd.img-${version}`;
export const initrdBytes = (state: MachineState, version: string) => {
  const node = state.nodes[initrdPath(version)];
  return node?.type === "file" ? size(node) : 0;
};
/** The image exists and is large enough to hold the storage drivers. */
export const initrdGood = (state: MachineState, version: string) => initrdBytes(state, version) >= MIN_INITRD;

const bootFiles = (state: MachineState) => Object.entries(state.nodes).filter(([path, node]) => path.startsWith("/boot/") && !path.startsWith("/boot/efi/") && node.type === "file");

/** Kilobytes in use and free on the /boot partition. */
export function bootSpace(state: MachineState) {
  const kb = kbOf(state);
  const used = Math.ceil(bootFiles(state).reduce((sum, [, node]) => sum + size(node), 0) / 1024) + kb.overheadKb;
  return { total: kb.bootKb, used, free: kb.bootKb - used };
}

/** The /boot row for df. */
export function bootMounts(state: MachineState) {
  if (!state.kb) return [];
  const space = bootSpace(state);
  return [{ device: "/dev/sda3", kb: space.total, used: space.used, mount: "/boot" }];
}

function addKernelFiles(state: MachineState, version: string, initrd = INITRD_BYTES) {
  state.nodes[`/boot/config-${version}`] = fileNode(CONFIG_BYTES, 0o644);
  state.nodes[`/boot/System.map-${version}`] = fileNode(MAP_BYTES, 0o600);
  state.nodes[`/boot/vmlinuz-${version}`] = fileNode(VMLINUZ_BYTES, 0o600);
  state.nodes[initrdPath(version)] = fileNode(initrd, 0o600);
}

const removeKernelFiles = (state: MachineState, version: string) => {
  for (const path of [`/boot/config-${version}`, `/boot/System.map-${version}`, `/boot/vmlinuz-${version}`, initrdPath(version)]) delete state.nodes[path];
};

function relink(state: MachineState) {
  const versions = installedKernels(state);
  const newest = versions[versions.length - 1];
  const previous = versions[versions.length - 2];
  const link = (path: string, target?: string) => {
    if (target) state.nodes[path] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: iso(), target };
    else delete state.nodes[path];
  };
  link("/boot/vmlinuz", newest && `vmlinuz-${newest}`);
  link("/boot/initrd.img", newest && `initrd.img-${newest}`);
  link("/boot/vmlinuz.old", previous && `vmlinuz-${previous}`);
  link("/boot/initrd.img.old", previous && `initrd.img-${previous}`);
}

// ---- seed ------------------------------------------------------------------------------------

const FAILED_BOOT = (state: MachineState) => `Dec 15 02:14:03 ${state.hostname} kernel: Linux version ${NEW_KERNEL} (buildd@lcy02-amd64-044) (x86_64-linux-gnu-gcc-13 (Ubuntu 13.2.0-23ubuntu4) 13.2.0) #49-Ubuntu SMP PREEMPT_DYNAMIC Mon Nov  4 02:06:24 UTC 2024 (Ubuntu 6.8.0-49.49-generic 6.8.12)
Dec 15 02:14:03 ${state.hostname} kernel: Command line: BOOT_IMAGE=/boot/vmlinuz-${NEW_KERNEL} root=UUID=${ROOT_UUID} ro quiet splash
Dec 15 02:14:04 ${state.hostname} kernel: Unpacking initramfs...
Dec 15 02:14:04 ${state.hostname} kernel: Initramfs unpacking failed: Decoding failed
Dec 15 02:14:04 ${state.hostname} kernel: Freeing initrd memory: 1072K
Dec 15 02:14:05 ${state.hostname} kernel: List of all partitions:
Dec 15 02:14:05 ${state.hostname} kernel: No filesystem could mount root, tried:
Dec 15 02:14:05 ${state.hostname} kernel: Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)
Dec 15 02:14:05 ${state.hostname} kernel: CPU: 0 PID: 1 Comm: swapper/0 Not tainted ${NEW_KERNEL} #49-Ubuntu
Dec 15 02:14:05 ${state.hostname} kernel: Call Trace:
Dec 15 02:14:05 ${state.hostname} kernel:  <TASK>
Dec 15 02:14:05 ${state.hostname} kernel:  dump_stack_lvl+0x76/0xa0
Dec 15 02:14:05 ${state.hostname} kernel:  panic+0x357/0x370
Dec 15 02:14:05 ${state.hostname} kernel:  mount_root_generic+0x1e5/0x2b0
Dec 15 02:14:05 ${state.hostname} kernel:  prepare_namespace+0x72/0x2b0
Dec 15 02:14:05 ${state.hostname} kernel:  kernel_init_freeable+0x2e0/0x330
Dec 15 02:14:05 ${state.hostname} kernel:  kernel_init+0x1b/0x1f0
Dec 15 02:14:05 ${state.hostname} kernel: ---[ end Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0) ]---
`;

const OK_BOOT = (state: MachineState, version: string) => `Dec 15 08:02:11 ${state.hostname} kernel: Linux version ${version}
Dec 15 08:02:11 ${state.hostname} kernel: Command line: BOOT_IMAGE=/boot/vmlinuz-${version} root=UUID=${ROOT_UUID} ro quiet splash
Dec 15 08:02:12 ${state.hostname} kernel: Unpacking initramfs...
Dec 15 08:02:13 ${state.hostname} kernel: virtio_blk virtio1: [vda] 83886080 512-byte logical blocks (42.9 GB/40.0 GiB)
Dec 15 08:02:14 ${state.hostname} kernel: EXT4-fs (sda2): mounted filesystem with ordered data mode. Quota mode: none.
`;

const NOTE = `Subject: app02 down since the patch window

Hi,

The patch window installed a new kernel (${NEW_KERNEL}) on app02 and the server did
not come back. The console showed a kernel panic, not a login. Someone at the
data centre picked the older ${RUNNING_KERNEL} from the GRUB menu, so it is up
again, but only on the old kernel and nobody is sure why the new one failed.

What I need:
  1. app02 booting the new kernel on its own, and a note of what went wrong.
  2. A memory dump (kdump) if it ever crashes again. The vendor said they want
     a dump, not a photo of the screen.
  3. Kernel oopses to turn into panics, so they get captured, and a 30 second
     reboot after a panic. It must survive a reboot.

app02 has 64 GB of RAM. Keep the older kernel as a fallback.
Thanks,
Dana
`;

/** Sets up app02: booted on the old kernel, with a full /boot and a truncated image for the new one. */
export function seedKernelBoot(state: MachineState) {
  state.hostname = "app02";
  const kernels = [...OLD_KERNELS, RUNNING_KERNEL, NEW_KERNEL];
  for (const version of kernels) addKernelFiles(state, version, version === NEW_KERNEL ? TRUNCATED_BYTES : INITRD_BYTES);
  relink(state);
  const dir = (path: string) => (state.nodes[path] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: iso() });
  for (const path of ["/boot", "/proc", "/proc/sys", "/proc/sys/kernel", "/etc/sysctl.d", "/etc/default", "/etc/default/grub.d", "/var/crash"]) dir(path);
  state.nodes["/etc/default/grub"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: iso(), content: 'GRUB_DEFAULT=0\nGRUB_TIMEOUT_STYLE=hidden\nGRUB_TIMEOUT=0\nGRUB_CMDLINE_LINUX_DEFAULT="quiet splash"\nGRUB_CMDLINE_LINUX=""\n' };
  state.nodes[`/home/${state.user}/ticket-note.txt`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: iso(), content: NOTE };
  const fstab = state.nodes["/etc/fstab"];
  const line = `UUID=${BOOT_UUID} /boot          ext4    defaults           0       2\n`;
  if (fstab?.type === "file") fstab.content += line;
  else state.nodes["/etc/fstab"] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: iso(), content: line };
  // A 480 MiB /boot partition on sda, taken from the end of the root partition.
  const sda = state.disks?.find((d) => d.name === "sda");
  const root = sda?.parts.find((p) => p.n === 2);
  const sectors = 480 * 2048;
  if (sda && root) {
    root.end -= sectors;
    sda.parts.push({ n: 3, start: root.end + 1, end: root.end + sectors, kind: "linux", partuuid: "2c6f8d14-9a37-4e50-b1d8-7e3a5c0f9b62", fstype: "ext4", fsver: "1.0", uuid: BOOT_UUID, mount: "/boot", avail: "2M", usePct: "100%" });
  }
  state.kb = { running: RUNNING_KERNEL, bootKb: Math.floor(480 * 1024 * 0.97), overheadKb: 0, boots: [{ kernel: NEW_KERNEL, ok: false }, { kernel: RUNNING_KERNEL, ok: true }], previous: "failed", kdump: false, rebuilt: {}, sysctl: { ...SYSCTL_DEFAULTS } };
  // The partition has 2 MiB free: the rest is the file system's own overhead.
  const files = bootFiles(state).reduce((sum, [, node]) => sum + size(node), 0);
  kbOf(state).overheadKb = kbOf(state).bootKb - 2048 - Math.ceil(files / 1024);
  writeProc(state);
}

const SYSCTL_DEFAULTS: Record<string, string> = { "kernel.panic": "0", "kernel.panic_on_oops": "0", "kernel.sysrq": "176", "vm.panic_on_oom": "0", "kernel.softlockup_panic": "0", "kernel.hung_task_panic": "0" };

// ---- /proc -----------------------------------------------------------------------------------

function cmdlineOf(state: MachineState) {
  const kb = kbOf(state);
  return `BOOT_IMAGE=/boot/vmlinuz-${kb.running} root=UUID=${ROOT_UUID} ro quiet splash${kb.crashActive ? ` ${CRASHKERNEL}` : ""}`;
}

function writeProc(state: MachineState) {
  const kb = kbOf(state);
  const put = (path: string, content: string) => (state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: iso(), content });
  put("/proc/cmdline", `${cmdlineOf(state)}\n`);
  put("/proc/sys/kernel/tainted", "0\n");
  for (const [key, value] of Object.entries(kb.sysctl)) put(`/proc/sys/${key.replace(/\./g, "/")}`, `${value}\n`);
}

// ---- sysctl ----------------------------------------------------------------------------------

/** Settings in /etc/sysctl.conf and /etc/sysctl.d/*.conf, in the order the system reads them. */
export function sysctlFiles(state: MachineState) {
  const paths = Object.keys(state.nodes).filter((path) => /^\/etc\/sysctl\.d\/[^/]+\.conf$/.test(path)).sort();
  if (state.nodes["/etc/sysctl.conf"]) paths.push("/etc/sysctl.conf");
  const found: Record<string, string> = {};
  for (const path of paths) {
    const node = state.nodes[path];
    if (node?.type !== "file") continue;
    for (const raw of node.content.split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#") || line.startsWith(";")) continue;
      const match = /^([A-Za-z0-9_.\-/]+)\s*=\s*(.*)$/.exec(line);
      if (match) found[match[1].replace(/\//g, ".")] = match[2].trim();
    }
  }
  return found;
}

function runSysctl(state: MachineState, args: string[]): Result {
  const kb = kbOf(state);
  const { flags, operands } = parse(args);
  const known = (key: string) => key in kb.sysctl;
  const missing = (key: string) => `sysctl: cannot stat /proc/sys/${key.replace(/\./g, "/")}: No such file or directory\n`;
  if (flags.has("system") || flags.has("p")) {
    if (!isRoot(state)) return fail("sysctl: permission denied on key 'kernel.panic'\n", 255);
    const applied = sysctlFiles(state);
    let out = "";
    for (const [key, value] of Object.entries(applied)) {
      if (!known(key)) continue;
      kb.sysctl[key] = value;
      out += `${key} = ${value}\n`;
    }
    writeProc(state);
    return ok(out);
  }
  if (flags.has("a") || flags.has("all")) return ok(Object.entries(kb.sysctl).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key} = ${value}`).join("\n") + "\n");
  if (!operands.length) return fail("sysctl: no variables specified\nTry `sysctl --help' for more information.\n", 255);
  let out = "";
  let err = "";
  let code = 0;
  const writing = flags.has("w") || flags.has("write") || operands.some((item) => item.includes("="));
  for (const item of operands) {
    const [key, ...rest] = item.split("=");
    const name = key.replace(/\//g, ".");
    if (!known(name)) {
      err += missing(name);
      code = 255;
      continue;
    }
    if (rest.length) {
      if (!isRoot(state)) {
        err += `sysctl: permission denied on key "${name}"\n`;
        code = 255;
        continue;
      }
      kb.sysctl[name] = rest.join("=");
      out += `${name} = ${kb.sysctl[name]}\n`;
    } else if (writing && flags.has("w")) {
      err += `sysctl: "${name}" must be of the form name=value\n`;
      code = 255;
    } else out += flags.has("n") ? `${kb.sysctl[name]}\n` : `${name} = ${kb.sysctl[name]}\n`;
  }
  writeProc(state);
  return { out, err, code };
}

// ---- initramfs -------------------------------------------------------------------------------

function runUpdateInitramfs(state: MachineState, args: string[]): Result {
  const kb = kbOf(state);
  if (!isRoot(state)) return fail("update-initramfs: You need to be root to run this program.\n", 1);
  const mode = args.find((a) => ["-u", "-c", "-d"].includes(a) || /^-[a-z]*[ucd]/.test(a));
  const kAt = args.findIndex((a) => a === "-k" || a === "--k");
  let target: string | undefined;
  if (kAt >= 0) target = args[kAt + 1];
  else for (const a of args) if (a.startsWith("-k") && a.length > 2) target = a.slice(2);
  if (!mode || !/[ucd]/.test(mode.replace(/^-+/, ""))) return fail("update-initramfs: Missing mode: use -u, -c or -d\nUsage: update-initramfs [OPTION]...\n", 1);
  if (kAt >= 0 && !target) return fail("update-initramfs: option requires an argument -- 'k'\n", 1);
  const versions = target === "all" ? installedKernels(state) : [target ?? kb.running];
  let out = "";
  let code = 0;
  let err = "";
  for (const version of versions) {
    if (!state.nodes[`/boot/vmlinuz-${version}`]) {
      err += `update-initramfs: Unable to find /boot/vmlinuz-${version}\n`;
      code = 1;
      continue;
    }
    if (mode.includes("d")) {
      delete state.nodes[initrdPath(version)];
      out += `update-initramfs: Deleting ${initrdPath(version)}\n`;
      continue;
    }
    const have = initrdBytes(state, version);
    const needKb = Math.ceil((INITRD_BYTES - have) / 1024);
    out += `update-initramfs: Generating ${initrdPath(version)}\n`;
    if (needKb > bootSpace(state).free) {
      err += `gzip: stdout: No space left on device\nE: mkinitramfs failure cpio 141 gzip 1\nupdate-initramfs: failed for ${initrdPath(version)} with 1.\n`;
      code = 1;
      continue;
    }
    state.nodes[initrdPath(version)] = fileNode(INITRD_BYTES, 0o600);
    kb.rebuilt[version] = (kb.rebuilt[version] ?? 0) + 1;
  }
  relink(state);
  return { out, err, code };
}

const EARLY = ["kernel", "kernel/x86", "kernel/x86/microcode", "kernel/x86/microcode/AuthenticAMD.bin", "kernel/x86/microcode/GenuineIntel.bin"];

function initrdListing(version: string) {
  const mod = `usr/lib/modules/${version}`;
  return [
    ...EARLY,
    "usr/bin/busybox",
    "usr/bin/kmod",
    "usr/lib/modules",
    mod,
    `${mod}/kernel/fs/ext4/ext4.ko.zst`,
    `${mod}/kernel/fs/jbd2/jbd2.ko.zst`,
    `${mod}/kernel/lib/crc16.ko.zst`,
    `${mod}/kernel/drivers/block/virtio_blk.ko.zst`,
    `${mod}/kernel/drivers/scsi/virtio_scsi.ko.zst`,
    `${mod}/kernel/drivers/virtio/virtio_pci.ko.zst`,
    `${mod}/kernel/drivers/virtio/virtio_pci_legacy_dev.ko.zst`,
    `${mod}/kernel/drivers/virtio/virtio_pci_modern_dev.ko.zst`,
    `${mod}/kernel/drivers/md/dm-mod.ko.zst`,
    `${mod}/kernel/drivers/nvme/host/nvme.ko.zst`,
    `${mod}/kernel/drivers/nvme/host/nvme-core.ko.zst`,
    `${mod}/modules.dep`,
    "scripts/init-top/udev",
    "scripts/local-top/lvm2",
    "init",
  ];
}

function runLsinitramfs(state: MachineState, args: string[]): Result {
  const { flags, operands } = parse(args);
  for (const flag of flags) if (!["l", "v"].includes(flag)) return fail(`lsinitramfs: invalid option -- '${flag}'\nUsage: lsinitramfs [-l] [-v] <initramfs-image>\n`, 1);
  if (operands.length !== 1) return fail("Usage: lsinitramfs [-l] [-v] <initramfs-image>\n", 1);
  const found = lookup(state, operands[0].startsWith("/") ? operands[0] : `${state.cwd}/${operands[0]}`);
  const image = found && found.node.type === "link" ? lookup(state, `/boot/${found.node.target}`) : found;
  if (!image || image.node.type !== "file") return fail(`lsinitramfs: ${operands[0]}: No such file or directory\n`, 1);
  const version = /initrd\.img-(.+)$/.exec(image.path)?.[1];
  if (!version) return fail(`lsinitramfs: ${operands[0]}: not an initramfs image\n`, 1);
  const long = flags.has("l");
  const row = (name: string) => (long ? `-rw-r--r--   1 root     root        12288 Nov  4  2024 ${name}\n` : `${name}\n`);
  if (!initrdGood(state, version)) return { out: EARLY.map(row).join(""), err: "zstd: /dev/stdin: unexpected end of file\n", code: 1 };
  return ok(initrdListing(version).map(row).join(""));
}

// ---- apt: kernels and kdump ------------------------------------------------------------------

const lockError = (): Result => ({ out: "", err: "E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n", code: 100 });
const READING = "Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\n";
const KERNEL_PACKAGE = /^linux-(image|modules|modules-extra|headers)-(\d+\.\d+\.\d+-\d+-generic)$/;

function grubRegenerate(state: MachineState) {
  const versions = installedKernels(state).reverse();
  let out = "Sourcing file `/etc/default/grub'\nGenerating grub configuration file ...\n";
  for (const version of versions) out += `Found linux image: /boot/vmlinuz-${version}\nFound initrd image: /boot/initrd.img-${version}\n`;
  return out + "Warning: os-prober will not be executed to detect other bootable partitions.\nSystems on them will not be added to the GRUB boot configuration.\nCheck GRUB_DISABLE_OS_PROBER documentation entry.\nDone\n";
}

function removeKernels(state: MachineState, versions: string[], purge: boolean, yes: boolean): Result {
  const kb = kbOf(state);
  if (versions.includes(kb.running)) {
    return {
      out: `${READING}The following packages will be REMOVED:\n  linux-image-${kb.running}*\n0 upgraded, 0 newly installed, 1 to remove and 0 not upgraded.\nRemoving linux-image-${kb.running} (${kb.running.replace(/-generic$/, "").replace(/-(\d+)$/, ".$1")}) ...\n`,
      err: `The kernel you are running (${kb.running}) is being removed. Aborting the removal of the running kernel.\ndpkg: error processing package linux-image-${kb.running} (--${purge ? "purge" : "remove"}):\n installed linux-image-${kb.running} package pre-removal script subprocess returned error exit status 1\nE: Sub-process /usr/bin/dpkg returned an error code (1)\n`,
      code: 100,
    };
  }
  let out = `${READING}The following packages will be REMOVED:\n${versions.map((v) => `  linux-image-${v}${purge ? "*" : ""} linux-modules-${v}${purge ? "*" : ""}`).join("\n")}\n0 upgraded, 0 newly installed, ${versions.length * 2} to remove and 0 not upgraded.\n`;
  if (!yes) out += "Do you want to continue? [Y/n] \n";
  out += "(Reading database ... 182456 files and directories currently installed.)\n";
  for (const version of versions) {
    const release = version.replace(/-generic$/, "").replace(/-(\d+)$/, ".$1");
    out += `Removing linux-image-${version} (${release}) ...\n`;
    removeKernelFiles(state, version);
    out += `/etc/kernel/postrm.d/initramfs-tools:\nupdate-initramfs: Deleting ${initrdPath(version)}\n/etc/kernel/postrm.d/zz-update-grub:\n`;
    out += `Removing linux-modules-${version} (${release}) ...\n`;
    if (purge) out += `Purging configuration files for linux-image-${version} (${release}) ...\n`;
  }
  relink(state);
  out += grubRegenerate(state);
  return ok(out);
}

function installCrashdump(state: MachineState, yes: boolean): Result {
  const kb = kbOf(state);
  if (kb.kdump) return ok(`${READING}linux-crashdump is already the newest version (1:1.5.9).\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n`);
  const put = (path: string, content: string) => (state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o644, mtime: iso(), content });
  put("/etc/default/kdump-tools", '# kdump-tools configuration\nUSE_KDUMP=1\nKDUMP_COREDIR="/var/crash"\n');
  put("/etc/default/grub.d/kdump-tools.cfg", `GRUB_CMDLINE_LINUX_DEFAULT="$GRUB_CMDLINE_LINUX_DEFAULT ${CRASHKERNEL}"\n`);
  kb.kdump = true;
  let out = `${READING}The following additional packages will be installed:\n  crash kdump-tools kexec-tools makedumpfile\nThe following NEW packages will be installed:\n  crash kdump-tools kexec-tools linux-crashdump makedumpfile\n0 upgraded, 5 newly installed, 0 to remove and 0 not upgraded.\nNeed to get 2,318 kB of archives.\nAfter this operation, 7,894 kB of additional disk space will be used.\n`;
  if (!yes) out += "Do you want to continue? [Y/n] \n";
  out += "Setting up kexec-tools (1:2.0.27-1ubuntu1) ...\nSetting up makedumpfile (1:1.7.4-1build1) ...\nSetting up kdump-tools (1:1.10.2) ...\n";
  out += `Creating config file /etc/default/kdump-tools with new version\nupdate-initramfs: Generating /var/lib/kdump/initrd.img-${kb.running}\n`;
  out += "Setting up crash (8.0.4-1) ...\nSetting up linux-crashdump (6.8.0-45.45) ...\n";
  out += "Processing triggers for man-db (2.12.0-4build2) ...\n";
  out += "The crashkernel parameter is added to the GRUB configuration, but the memory is reserved only at the next boot.\n";
  out += grubRegenerate(state);
  return ok(out);
}

function runAptKernel(state: MachineState, args: string[]): Result | null {
  const verbAt = args.findIndex((a) => !a.startsWith("-"));
  if (verbAt < 0) return null;
  const verb = args[verbAt];
  const operands = args.filter((a, i) => i > verbAt && !a.startsWith("-"));
  const flags = args.filter((a) => a.startsWith("-"));
  const yes = flags.some((f) => f === "-y" || f === "--yes" || f === "--assume-yes" || /^-[a-zA-Z]*y/.test(f));
  const simulate = flags.some((f) => f === "-s" || f === "--simulate" || f === "--dry-run");
  if ((verb === "remove" || verb === "purge") && operands.length && operands.every((o) => KERNEL_PACKAGE.test(o))) {
    if (simulate) return null;
    if (!isRoot(state)) return lockError();
    const versions = [...new Set(operands.map((o) => KERNEL_PACKAGE.exec(o)![2]))];
    const missing = versions.filter((v) => !state.nodes[`/boot/vmlinuz-${v}`]);
    if (missing.length === versions.length) return { out: `${READING}Package '${operands[0]}' is not installed, so not removed\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n`, err: "", code: 0 };
    return removeKernels(state, versions.filter((v) => !missing.includes(v)), verb === "purge" || flags.includes("--purge"), yes);
  }
  if (verb === "autoremove" || verb === "autopurge") {
    if (simulate) return null;
    const kb = kbOf(state);
    const versions = installedKernels(state);
    const newest = versions[versions.length - 1];
    const old = versions.filter((v) => v !== kb.running && v !== newest);
    if (!old.length) return null;
    if (!isRoot(state)) return lockError();
    return removeKernels(state, old, verb === "autopurge" || flags.includes("--purge"), yes);
  }
  if (verb === "install" && operands.some((o) => ["linux-crashdump", "kdump-tools"].includes(o))) {
    if (simulate) return null;
    if (!isRoot(state)) return lockError();
    return installCrashdump(state, yes);
  }
  return null;
}

// ---- kdump-config ----------------------------------------------------------------------------

function runKdumpConfig(state: MachineState, args: string[]): Result {
  const kb = kbOf(state);
  if (!kb.kdump) return fail("Command 'kdump-config' not found, but can be installed with:\nsudo apt install kdump-tools\n", 127);
  const verb = args.find((a) => !a.startsWith("-"));
  if (!verb || !["show", "status", "test"].includes(verb)) return fail("Usage: /usr/sbin/kdump-config {help|test|show|status|load|unload|savecore|propagate|symlinks [kernel_version]}\n", 1);
  if (!isRoot(state)) return fail("kdump-config: need to be root to run this command\n", 1);
  const ready = !!kb.crashActive;
  if (verb === "status") return ok(`current state   : ${ready ? "ready to kdump" : "Not ready to kdump"}\n`);
  return ok(
    `DUMP_MODE:\t\tkdump\nUSE_KDUMP:\t\t1\nKDUMP_COREDIR:\t\t/var/crash\ncrashkernel addr: ${ready ? "0x72000000" : ""}\n   /var/lib/kdump/vmlinuz: symbolic link to /boot/vmlinuz-${kb.running}\nkdump initrd: \n   /var/lib/kdump/initrd.img: symbolic link to /var/lib/kdump/initrd.img-${kb.running}\ncurrent state:    ${ready ? "ready to kdump" : "Not ready to kdump"}\n\nkexec command:\n  ${ready ? `/sbin/kexec -p -s --command-line="BOOT_IMAGE=/boot/vmlinuz-${kb.running} root=UUID=${ROOT_UUID} ro quiet splash reset_devices systemd.unit=kdump-tools-dump.service nr_cpus=1 irqpoll nousb ata_piix.prefer_ms_hyperv=0" --initrd=/var/lib/kdump/initrd.img /var/lib/kdump/vmlinuz` : "no kexec command recorded"}\n`,
  );
}

// ---- journal, uname --------------------------------------------------------------------------

function previousBootLog(state: MachineState, args: string[]): Result | null {
  const text = args.join(" ");
  if (!/(^|\s)-[a-zA-Z]*b\s*-1(\s|$)|-b-1|--boot[= ]-1(\s|$)/.test(text)) return null;
  const longOk = ["boot", "dmesg", "priority", "no-pager", "quiet", "catalog", "reverse", "pager-end"];
  if (args.some((a) => a.startsWith("--") && !longOk.includes(a.slice(2).split("=")[0]))) return null;
  if (args.some((a) => /^-[a-zA-Z]+$/.test(a) && /[^kbxeqrp]/.test(a.slice(1)))) return null;
  const kb = kbOf(state);
  if (!isRoot(state)) return { out: "", err: "Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n-- No entries --\n", code: 0 };
  const log = kb.previous === "failed" ? FAILED_BOOT(state) : OK_BOOT(state, kb.boots[kb.boots.length - 2]?.kernel ?? RUNNING_KERNEL);
  const priority = /-p\s*(err|3)|--priority[= ](err|3)/.test(text);
  const lines = log.split("\n").filter(Boolean);
  const shown = priority ? lines.filter((l) => /Initramfs unpacking failed|Kernel panic|No filesystem could mount|end Kernel panic/.test(l)) : lines;
  return ok(`-- Boot ${kb.previous === "failed" ? "7e3a0c" : "b41f9d"}... --\n${shown.join("\n")}\n`);
}

function unameOf(state: MachineState, result: Result) {
  const kb = kbOf(state);
  const version = kb.running === NEW_KERNEL ? "#49-Ubuntu SMP PREEMPT_DYNAMIC Mon Nov  4 02:06:24 UTC 2024" : "#45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024";
  return { ...result, out: result.out.replace("#45-Ubuntu SMP PREEMPT_DYNAMIC Fri Aug 30 12:02:04 UTC 2024", version).replace(RUNNING_KERNEL, kb.running) };
}

// ---- reboot ----------------------------------------------------------------------------------

function runKernelReboot(state: MachineState): Result {
  const kb = kbOf(state);
  if (!isRoot(state)) return fail("Call to Reboot failed: Interactive authentication required.\n", 1);
  const base = runMountCommand(state, "reboot", []);
  if (!base || base.code !== 0) return base ?? fail("reboot failed\n", 1);
  const hostname = state.hostname;
  let out = `Broadcast message from root@${hostname}: The system will reboot now!\n\n`;
  const versions = installedKernels(state);
  const newest = versions[versions.length - 1];
  const good = versions.filter((v) => initrdGood(state, v));
  let started = newest;
  if (newest && !initrdGood(state, newest)) {
    kb.boots.push({ kernel: newest, ok: false });
    kb.previous = "failed";
    out += `GRUB: booting Ubuntu, with Linux ${newest}\n[    1.204518] Initramfs unpacking failed: Decoding failed\n[    1.912040] Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)\n[    1.912842] ---[ end Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0) ]---\n`;
    started = good[good.length - 1];
    if (!started) {
      out += "No kernel with a working initramfs is left to boot. The machine stays at the GRUB menu.\n";
      kb.running = "";
      return { out, err: "", code: 0 };
    }
    out += `The data centre technician power-cycled the server and chose "Ubuntu, with Linux ${started}" from the GRUB menu.\n`;
  } else {
    kb.previous = "ok";
    out += `GRUB: booting Ubuntu, with Linux ${started}\n`;
  }
  kb.boots.push({ kernel: started!, ok: true });
  kb.running = started!;
  // The crashkernel parameter in /etc/default/grub.d reaches the kernel line once the kernel is booted after it was added.
  kb.crashActive = kb.kdump && !!state.nodes["/etc/default/grub.d/kdump-tools.cfg"];
  // sysctl settings apply at boot from /etc/sysctl.d.
  kb.sysctl = { ...SYSCTL_DEFAULTS };
  for (const [key, value] of Object.entries(sysctlFiles(state))) if (key in kb.sysctl) kb.sysctl[key] = value;
  writeProc(state);
  out += `${hostname} is back up on ${started}.\n`;
  return ok(out);
}

// ---- dispatch --------------------------------------------------------------------------------

/** Runs a command the kernel and boot simulation owns, or returns null to let the normal command run. */
export function runKernelBoot(state: MachineState, name: string, args: string[]): Result | null {
  if (!state.kb) return null;
  switch (name) {
    case "lsinitramfs":
      return runLsinitramfs(state, args);
    case "update-initramfs":
      return runUpdateInitramfs(state, args);
    case "sysctl":
      return runSysctl(state, args);
    case "kdump-config":
      return runKdumpConfig(state, args);
    case "reboot":
      return runKernelReboot(state);
    case "uname":
      return unameOf(state, runUname(state, args));
    case "journalctl":
      return previousBootLog(state, args);
    case "apt":
    case "apt-get":
      return runAptKernel(state, args);
    default:
      return null;
  }
}

