/** Plain, serializable state of the simulated Linux server. Changed only through `engine.ts`. */
export const LINUX_STATE_VERSION = 1;

export type FsNode =
  | { type: "dir"; owner: string; group: string; mode: number; mtime: string }
  | { type: "file"; owner: string; group: string; mode: number; mtime: string; content: string; /** Shared by hard links to the same file. */ inode?: number; /** Set on a block device node: its major and minor numbers, such as "8:16". */ dev?: string }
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

export type MachineState = {
  version: number;
  hostname: string;
  user: string;
  cwd: string;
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
  /** The editor the learner is inside, when one is open. */
  editor?: EditorSession;
  /** The disks attached to the server. Created on first use, so older saved machines still load. */
  disks?: Disk[];
  /** The fdisk or parted session the learner is inside, when one is open. */
  session?: DiskSession;
};
