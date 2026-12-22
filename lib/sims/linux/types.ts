/** Plain, serializable state of the simulated Linux server. Changed only through `engine.ts`. */
export const LINUX_STATE_VERSION = 1;

/** The default ACL of a directory: what new entries inside it start with. */
export type DefaultAcl = { user: number; group: number; other: number; users: Record<string, number>; groups: Record<string, number>; mask?: number };

/**
 * POSIX ACL entries beyond the nine mode bits. While named users or groups are listed, the group digit of the mode
 * is the mask and `groupObj` holds the permissions of the owning group itself.
 */
export type Acl = { groupObj: number; users: Record<string, number>; groups: Record<string, number>; mask: number; def?: DefaultAcl };

export type FsNode =
  | { type: "dir"; owner: string; group: string; mode: number; mtime: string; acl?: Acl }
  | { type: "file"; owner: string; group: string; mode: number; mtime: string; content: string; /** Bytes the file holds beyond its stored text, so a large log needs no large text. */ bulk?: number; /** Shared by hard links to the same file. */ inode?: number; acl?: Acl; /** Set on a block device node: its major and minor numbers, such as "8:16". */ dev?: string }
  | { type: "link"; owner: string; group: string; mode: number; mtime: string; target: string };

export type Variable = { value: string; exported: boolean };

export type CommandRecord = { line: string; code: number };

export type Ticket = { collapsed: boolean; completedAt?: string };

export type EditorSession = {
  kind: "nano" | "vim";
  /** Absolute path of the file, or "" for a buffer with no name yet. */
  path: string;
  /** The name as the learner typed it. */
  shown: string;
  lines: string[];
  /** The file text as last read or written, to tell whether the buffer is modified. */
  saved: string;
  row: number;
  col: number;
  /** The column up and down moves try to keep. */
  want: number;
  dirty: boolean;
  isNew: boolean;
  readOnly: boolean;
  mode: "edit" | "writeout" | "find" | "exitask" | "normal" | "insert" | "command" | "search" | "confirm";
  /** What the learner is typing on the prompt or command line. */
  input: string;
  /** Keys of an unfinished vim command, such as the `d` of `dd`. */
  pending: string;
  message: string;
  clip: { text: string; line: boolean };
  undo: { lines: string[]; row: number; col: number }[];
  redo: { lines: string[]; row: number; col: number }[];
  numbers: boolean;
  ignoreCase: boolean;
  search: string;
  backward: boolean;
  exitAfter?: boolean;
  /** Set by `visudo`: the file is checked as sudoers text before it is written. */
  visudo?: boolean;
  /** The user the editor writes as, when it was started through sudo. */
  asUser?: string;
  sub?: { pattern: string; replace: string; global: boolean; last: number; row: number; col: number; done: number; rows: number; lastRow: number; length?: number };
};

/** A partition. Sector numbers are 512-byte sectors counted from the start of the disk. */
export type Part = {
  n: number;
  start: number;
  end: number;
  /** The partition type: a Linux data partition or an EFI System Partition. */
  kind: "linux" | "efi";
  /** The GPT partition name. */
  name?: string;
  partuuid: string;
  fstype?: string;
  fsver?: string;
  label?: string;
  uuid?: string;
  mount?: string;
  avail?: string;
  usePct?: string;
  /** How many times a filesystem was created here. Part of what makes each new UUID different. */
  fsGen?: number;
  /** The options the filesystem is mounted with, as `mount` lists them (set while mounted). */
  opts?: string;
  /** The filesystem's own top directory, kept while it is unmounted so its owner and mode survive. */
  top?: FsNode;
  /** What the filesystem holds, by absolute path of the mount point it was last mounted on, kept while it is unmounted. */
  files?: Record<string, FsNode>;
  /** The directory the filesystem is mounted over, and what was in it, hidden until it is unmounted. */
  under?: FsNode;
  hidden?: Record<string, FsNode>;
  /** Space figures kept while unmounted. */
  idle?: { avail?: string; usePct?: string };
};

export type Disk = {
  /** Kernel name without /dev, such as "sdc". */
  name: string;
  minor: number;
  sectors: number;
  model: string;
  serial: string;
  table: "none" | "gpt" | "dos";
  /** The GPT disk GUID, or the MBR disk identifier. */
  guid: string;
  parts: Part[];
  /** How many times the partition table has been changed. Used to make new identifiers. */
  writes: number;
};

/** LVM: physical volumes, volume groups and logical volumes. Sizes are in 4 MiB physical extents. Created by a project that needs it. */
export type LvmState = {
  /** A device prepared for LVM. `pe` is how many extents it offers, `vg` the group it belongs to (none until vgextend or vgcreate). */
  pvs: { dev: string; pe: number; vg?: string; uuid: string }[];
  vgs: { name: string; uuid: string }[];
  lvs: { name: string; vg: string; extents: number; uuid: string; fstype: "ext4"; mount: string; /** Size of the filesystem, MiB. */ fsMiB: number; /** Data in the filesystem, MiB. */ usedMiB: number; /** Devices that hold this volume's extents. */ pvs: string[] }[];
};

/** An open fdisk or parted session that reads the terminal lines instead of the shell. */
export type DiskSession = {
  tool: "fdisk" | "parted";
  disk: string;
  /** fdisk only: the unwritten changes. */
  work?: { table: Disk["table"]; guid: string; parts: Part[] };
  step: "command" | "ptype" | "number" | "first" | "last" | "delete" | "confirm";
  /** Answers collected so far while fdisk asks about a new partition. */
  ask?: { number?: number; first?: number };
  /** parted only: the commands still to run after a confirmation, and whether the learner typed them one by one. */
  queue?: string[][];
  interactive?: boolean;
};

/** Services of the simulated systemd. Whether a unit is enabled is not kept here: it is a symbolic link in the file system. */
export type SystemdState = {
  /** Unit file text as systemd last loaded it, to warn when the file changed on disk. */
  loaded: Record<string, string>;
  active: Record<string, "active" | "inactive" | "failed" | "activating">;
  /** Automatic restarts since the unit was last started by hand (systemctl show -p NRestarts). */
  restarts?: Record<string, number>;
  /** A drop-in opened with `systemctl edit`, written when the editor closes. */
  edit?: { unit: string; tmp: string; target: string; existing: string };
  pids: Record<string, number>;
  failure: Record<string, { status: string; exec: string; pid: number }>;
  journal: Record<string, string[]>;
  nextPid: number;
};

/** One process in the simulated process table. */
export type Proc = {
  pid: number;
  ppid: number;
  user: string;
  nice: number;
  /** R running, S sleeping, I idle kernel thread, T stopped, Z zombie. */
  state: "R" | "S" | "I" | "T" | "Z" | "D";
  /** Extra ps STAT letters, such as "s" (session leader), "l" (threads) or "+" (foreground). */
  flags: string;
  /** CPU use in percent of one core, the way ps and top report it. */
  cpu: number;
  /** Resident and virtual memory in KiB. */
  rss: number;
  vsz: number;
  tty: string;
  start: string;
  /** CPU seconds used so far. */
  secs: number;
  cmd: string;
  /** The kernel function a sleeping process waits in (ps -o wchan). */
  wchan?: string;
  /** Signals this process handles or ignores itself (never KILL or STOP). */
  ignores?: string[];
  /** The CPU use to give back when a stopped process continues. */
  cpuWhenRunning?: number;
  /** Signals that arrived while the process was stopped. */
  pending?: string[];
};

export type Job = { id: number; pid: number; line: string; status: string; /** Tell the learner about this change before the next prompt. */ notify: boolean };

export type MachineState = {
  version: number;
  hostname: string;
  user: string;
  cwd: string;
  /** The shell's umask. Missing means the default, 022. */
  umask?: number;
  /** Absolute path -> node. */
  nodes: Record<string, FsNode>;
  vars: Record<string, Variable>;
  aliases: Record<string, string>;
  /** Every line the learner entered, as bash history keeps them. */
  history: string[];
  /** Every simple command run, with its exit status. Used by project checks. */
  log: CommandRecord[];
  /** Exit status of the last command ($?). */
  status: number;
  ticket: Ticket;
  /** Services and their state. Added when the server starts. */
  systemd?: SystemdState;
  /** Shells opened with su or sudo -i, newest last, so `exit` returns to the one before. */
  shells?: { user: string; cwd: string; home: string }[];
  /** The editor the learner is inside, when one is open. */
  editor?: EditorSession;
  /** LVM layout, when the project uses it. */
  lvm?: LvmState;
  /** The disks attached to the server. Created on first use, so older saved machines still load. */
  disks?: Disk[];
  /** The fdisk or parted session the learner is inside, when one is open. */
  session?: DiskSession;
  /** The process table. It is created the first time a process command runs. */
  procs?: Proc[];
  /** Background and stopped jobs of the learner's shell. */
  jobs?: Job[];
  nextPid?: number;
  /** PID of the most recent background job ($!). */
  lastBackground?: number;
  /** Every signal that reached a process, in order. Used by project checks. */
  signals?: { pid: number; sig: string }[];
  /** Scheduled work: the `at` queue and a crontab being edited. */
  schedule?: Schedule;
  /** What each boot did with /etc/fstab, oldest first. Created by the first reboot. */
  boots?: { mounted: string[]; emergency: boolean }[];
  /** Every `mount -a`: how many boots had happened, whether it was clean, and the mount points of the fstab lines that were usable. */
  mountRuns?: { at: number; ok: boolean; targets: string[] }[];
  /** Kernel modules and hardware, when the project uses them. */
  hw?: HwState;
  /** Kernels, /boot, kdump and the previous boot, when the project uses them. */
  kb?: KernelBootState;
  /** The full root file system and the files the order importer holds open, when the project uses them. */
  dk?: DiskFullState;
  /** NFS client state, when the project uses it. */
  nfs?: NfsState;
  /** Network configuration, when the project uses it. */
  net?: NetState;
  /** The host firewall, listening ports and port tests, when the project uses them. */
  fw?: FwState;
  /** NFS exports, Samba and the two client machines, when the file-sharing project uses them. */
  share?: ShareState;
  /** The hardening project's listeners, sshd's loaded settings and the verification runs. */
  harden?: HardenState;
  /** The SSH server on web01: the settings sshd has loaded and the login tests, when the SSH project uses them. */
  sshlab?: SshLabState;
  /** The app01 remote-access project: the settings sshd has loaded, and everything the learner tried from the laptop. */
  remote?: RemoteState;
  /** The server's clock, when a project uses it. */
  time?: TimeState;
  /** Name resolution tests and cache flushes, when the DNS project uses them. */
  dns?: DnsState;
  /** The backup server and the keys made so far, when a project uses them. */
  backup?: BackupState;
  /** A software RAID 1 array, when the project uses one. */
  raid?: RaidState;
  /** Set only inside `sh -c` and scripts, so error messages read like the dash shell's. */
  shellName?: "sh";
};

/** The backup server (backup01) is a second file system; its authorized_keys file is the only record of which keys it accepts. */
export type BackupState = { remote: Record<string, FsNode>; /** Next shared inode number for hard links. */ nextInode: number; /** Keys generated so far, so each one is different. */ keys: number };

export type AtJob = { id: number; user: string; when: string; command: string; cwd: string };

export type Schedule = {
  at: AtJob[];
  nextAt: number;
  /** A crontab opened with `crontab -e`, installed when the editor closes. */
  edit?: { user: string; tmp: string };
  /** What crontab printed when the editor closed, shown with the next command's output. */
  notice?: string;
};

/** One NFS mount on the client. Whether it is hung follows from the server being down. */
export type NfsMount = { source: string; target: string; opts: string[] };

export type NfsState = {
  /** The NFS server answers on its RPC and NFS ports. */
  serverUp: boolean;
  mounts: NfsMount[];
  /** Set when a hung mount was detached, so the server can finish its check and come back. */
  released: boolean;
};

/** The importer's open log files (a file with no name on disk is deleted but still held) and whether it has let go of them. */
export type DiskFullState = {
  totalKb: number;
  pid: number;
  open: { path: string; bytes: number; fd: string }[];
  /** The importer was stopped or restarted, so it let go of everything it held. */
  released: boolean;
  /** The log_level in its settings file at the moment it let go. */
  levelAtRestart?: string;
  restarts: number;
};

/** The kernel the machine is running, how full /boot is, and what the boots so far did. The images themselves are files in /boot. */
export type KernelBootState = {
  running: string;
  /** Size of the /boot file system in KiB, and the part of it taken by file system structures. */
  bootKb: number;
  overheadKb: number;
  /** Every boot so far: the kernel GRUB started and whether it reached the login prompt. */
  boots: { kernel: string; ok: boolean }[];
  /** Whether the boot before the current one failed. */
  previous: "failed" | "ok";
  /** The kdump packages are installed. */
  kdump: boolean;
  /** The running kernel was booted with the crashkernel reservation. */
  crashActive?: boolean;
  /** How many times each kernel's initramfs was rebuilt by the learner. */
  rebuilt: Record<string, number>;
  /** Kernel settings that are in effect now. */
  sysctl: Record<string, string>;
};

/** The loaded kernel modules, in load order, and the kernel messages the learner's actions added. */
export type HwState = {
  loaded: string[];
  log: string[];
  /** How many times the machine has rebooted. */
  boot: number;
  /** How many times the initramfs was rebuilt. */
  initramfs?: number;
};

/** One address on the interface. A dynamic one came from DHCP. */
export type NetAddress = { cidr: string; dynamic?: boolean };
/** A route the kernel holds. The connected-subnet routes are worked out from the addresses, so they are not stored. */
export type NetRoute = { dst: string; via?: string; proto: string };

/** The live network state (what `ip` shows) and a count of what the learner applied. The saved configuration is the files under /etc/netplan. */
export type NetState = {
  iface: string;
  mac: string;
  addrs: NetAddress[];
  routes: NetRoute[];
  dns: string[];
  /** How many times the machine has rebooted. */
  boots: number;
  /** Successful `netplan try` and `netplan apply` runs. */
  tries: number;
  applies: number;
};

/** One member of the software RAID array. `number` is the kernel's member number, `role` the slot it fills (-1 for a spare). */
export type RaidMember = { dev: string; number: number; role: number; state: "active" | "faulty" | "spare" | "rebuilding" };

/** A two-disk mirror and the kernel messages about it. */
export type RaidState = {
  /** Device name without /dev, such as "md0". */
  name: string;
  uuid: string;
  /** Array name kept in the superblock, such as "lab01:0". */
  label: string;
  sizeKiB: number;
  mount: string;
  members: RaidMember[];
  events: number;
  /** Number of the next member added. */
  next: number;
  /** Length of the command log when the rebuild started, or when it finished once `done` is set. */
  rebuildFrom?: number;
  /** Length of the command log when the rebuild finished. */
  doneAt?: number;
  /** Kernel messages, oldest first. */
  log: { at: string; text: string }[];
  /** The mail address `mdadm --monitor --test` last sent a test message to. */
  alertTest?: string;
};

/** One ufw rule line. A rule with no source address has a second line for IPv6. */
export type FwRule = { action: "allow" | "deny" | "reject" | "limit"; port?: number; proto: "tcp" | "udp" | "any"; from?: string; v6: boolean; /** An outgoing rule (`ufw allow out ...`). */ out?: boolean; /** The destination address of an outgoing rule. */ to?: string };

/** The host firewall (ufw), what listens on the server, and every port test the learner ran. */
export type FwState = {
  active: boolean;
  defaultIn: "allow" | "deny" | "reject";
  defaultOut: "allow" | "deny" | "reject";
  rules: FwRule[];
  listeners: { proto: "tcp" | "udp"; addr: string; port: number; proc: string; pid: number }[];
  /** Each `ufw enable` that took effect: whether SSH from the learner's address was allowed, and whether a rollback job was scheduled. */
  enables: { safe: boolean; net: boolean }[];
  /** Each port test (nc -z): where from, which port, what happened, and the length of the command log when it ran. */
  tests: { from: string; port: number; result: "succeeded" | "refused" | "timeout"; at: number }[];
  /** How many times the machine has rebooted. */
  boots: number;
  logging: "off" | "low" | "medium" | "high";
};

/** The clock of the server, as a time project needs it. Plain data: the offset is how many seconds the clock is ahead of true time. */
export type TimeState = {
  offset: number;
  /** Each `chronyc makestep`: the length of the command log when it ran, and whether chrony could reach a source and so really stepped the clock. */
  steps: { at: number; ok: boolean }[];
};

/** The file server's shares: what nfs-server and smbd have loaded (not just what the files say), Samba's own password list, and the client machines. */
export type ShareState = {
  /** The text of /etc/exports as of the last time the server applied it (exportfs -ra, or the service starting). */
  applied: string;
  /** The text of smb.conf as smbd loaded it when it last started, restarted or reloaded. */
  smbLoaded: string;
  /** The text of smb.conf the last time testparm loaded it with no errors. */
  checked: string;
  /** Samba users and their Samba passwords (a separate database from the Linux logins). */
  smbUsers: Record<string, string>;
  /** What reports01 has mounted at /mnt/hr, if anything. */
  clientMount: { source: string; opts: string[] } | null;
  /** reports01's /etc/fstab. */
  fstab: string;
  /** Every connection test the learner ran from a client: where from, what happened, and the length of the command log when it ran. */
  probes: { kind: "port" | "smb"; from: string; port?: number; user?: string; share?: string; result: string; at: number }[];
};

/** Name resolution tests: each connection test (nc -z) to a name, and the length of the command log at each `resolvectl flush-caches`. */
export type DnsState = {
  probes: { host: string; ip: string; port: number; ok: boolean; at: number }[];
  flushes: number[];
};

/** Hardening a web server: what listens and which units own it, the SSH settings sshd loaded at its last reload, and each verification run the learner made. */
export type HardenState = {
  sshLoaded: string;
  rows: { proto: "tcp" | "udp"; addr: string; port: number; proc: string; pid: number; service: string; socket?: string }[];
  /** Each verification command run (sshd -T, ss -tulpn, ufw status): whether the state it showed met the baseline, and the length of the command log. */
  proofs: { kind: "ssh" | "ports" | "firewall"; ok: boolean; at: number }[];
};

/** The SSH project: sshd's loaded settings (the text `sshd -T` printed at the last reload), every `ssh` login test, and every `sshd -T` run. `at` is the length of the command log when it ran. */
export type SshLabState = {
  loaded: string;
  tests: { user: string; pubkey: boolean; password: boolean; result: "ok" | "denied" | "prompt"; cfg: string; at: number }[];
  proofs: { text: string; at: number }[];
};

/** The app01 remote-access project. `ssh`, `scp` and `rsync` play Priya's laptop; the console is app01 itself. */
export type RemoteState = {
  /** The settings the running sshd loaded at its last start or reload, as `sshd -T` prints them. Empty until it first runs. */
  loaded: string;
  /** Each ssh connection attempt: how it ended, and the length of the command log when it ran. */
  tests: { user: string; port: number; result: "ok" | "timeout" | "refused" | "changed" | "unverified" | "denied"; at: number; strictNo?: boolean }[];
  /** Each time a new host key was accepted into known_hosts, and how: typed yes, typed the fingerprint, or an option. */
  trusts: { how: "yes" | "fingerprint" | "option"; at: number }[];
  /** Each scp or rsync that reached app01. */
  copies: { kind: "scp" | "rsync"; dry: boolean; delete: boolean; to: string; at: number }[];
  /** Each ssh -L forward that was set up. */
  forwards: { bind: string; port: number; host: string; hostPort: number; at: number }[];
  /** Each curl: the address and whether it got the dashboard. */
  curls: { url: string; ok: boolean; at: number }[];
};
