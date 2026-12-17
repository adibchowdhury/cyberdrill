/** Plain, serializable state of the simulated Linux server. Changed only through `engine.ts`. */
export const LINUX_STATE_VERSION = 1;

export type FsNode =
  | { type: "dir"; owner: string; group: string; mode: number; mtime: string }
  | { type: "file"; owner: string; group: string; mode: number; mtime: string; content: string; /** Shared by hard links to the same file. */ inode?: number }
  | { type: "link"; owner: string; group: string; mode: number; mtime: string; target: string };

export type Variable = { value: string; exported: boolean };

export type CommandRecord = { line: string; code: number };

export type Ticket = { collapsed: boolean; completedAt?: string };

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
};
