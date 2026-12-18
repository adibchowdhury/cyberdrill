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
  /** Scheduled work: the `at` queue and a crontab being edited. */
  schedule?: Schedule;
  /** Set only inside `sh -c` and scripts, so error messages read like the dash shell's. */
  shellName?: "sh";
};

export type AtJob = { id: number; user: string; when: string; command: string; cwd: string };

export type Schedule = {
  at: AtJob[];
  nextAt: number;
  /** A crontab opened with `crontab -e`, installed when the editor closes. */
  edit?: { user: string; tmp: string };
  /** What crontab printed when the editor closed, shown with the next command's output. */
  notice?: string;
};
