/** Plain, serializable state of the simulated Linux server. Changed only through `engine.ts`. */
export const LINUX_STATE_VERSION = 1;

export type FsNode =
  | { type: "dir"; owner: string; group: string; mode: number; mtime: string }
  | { type: "file"; owner: string; group: string; mode: number; mtime: string; content: string; /** Shared by hard links to the same file. */ inode?: number }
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

/** One process in the simulated process table. */
export type Proc = {
  pid: number;
  ppid: number;
  user: string;
  nice: number;
  /** R running, S sleeping, I idle kernel thread, T stopped, Z zombie. */
  state: "R" | "S" | "I" | "T" | "Z";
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
  /** The process table. It is created the first time a process command runs. */
  procs?: Proc[];
  /** Background and stopped jobs of the learner's shell. */
  jobs?: Job[];
  nextPid?: number;
  /** PID of the most recent background job ($!). */
  lastBackground?: number;
  /** Every signal that reached a process, in order. Used by project checks. */
  signals?: { pid: number; sig: string }[];
};
