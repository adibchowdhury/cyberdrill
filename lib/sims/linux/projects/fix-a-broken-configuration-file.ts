import { CLOCK } from "../fs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const FOLDER = "orderdesk";
const FILE = "orderdesk.conf";

const lines = (port: string) => `# OrderDesk application settings
name = orderdesk
listen_address = 0.0.0.0
port = ${port}
metrics_port = 8800
workers = 4
log_level = info
`;

const ORIGINAL = lines("8800");
const FIXED = lines("8080");

const dir = (state: MachineState) => `/home/${state.user}/${FOLDER}`;
const isFile = (node: FsNode | undefined): node is Extract<FsNode, { type: "file" }> => node?.type === "file";
const editors = new Set(["nano", "vim", "vi"]);

/** True when a command line ran one of the editors on the config file (by any path that ends in its name). */
const editedConfig = (line: string, code: number) => {
  const [name, ...args] = line.split(" ");
  return code === 0 && editors.has(name) && args.some((arg) => arg === FILE || arg.endsWith(`/${FILE}`));
};

function seed(state: MachineState) {
  const base = dir(state);
  const now = CLOCK.toISOString();
  state.nodes[base] = { type: "dir", owner: state.user, group: state.user, mode: 0o755, mtime: now };
  state.nodes[`${base}/${FILE}`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content: ORIGINAL };
  state.nodes[`${base}/README.txt`] = {
    type: "file",
    owner: state.user,
    group: state.user,
    mode: 0o644,
    mtime: now,
    content: "OrderDesk runs on port 8080 behind the company proxy. metrics_port is used by monitoring and must not change.\n",
  };
}

const readers = new Set(["cat", "grep", "diff", "less", "head", "tail"]);

export const fixABrokenConfigurationFile: LinuxProject = {
  path: "linux-administration",
  module: "editing-text-on-the-command-line",
  slug: "fix-a-broken-configuration-file",
  seed,
  ticket: {
    id: "INC-3007",
    title: "Fix a Broken Configuration File",
    priority: "Normal",
    from: "Dana Fisher, Application Owner",
    request: `OrderDesk will not answer on its usual port. The settings file (~/${FOLDER}/${FILE}) has the wrong port number: it should be 8080, and it says 8800. Fix it, and keep a copy of the original in case we need to roll back.`,
    requirements: [
      "Copy the file before editing",
      "Change only the port line (leave metrics_port alone)",
      "Confirm the saved value afterwards",
    ],
  },
  tasks: [
    {
      id: "open",
      title: "Open the file in an editor",
      lesson: 2,
      check: (state) => state.log.some((entry) => editedConfig(entry.line, entry.code)),
    },
    {
      id: "backup",
      title: "Make a backup copy of the original first",
      lesson: 5,
      check: (state) => {
        const copy = Object.entries(state.nodes).some(([path, node]) => path !== `${dir(state)}/${FILE}` && isFile(node) && node.content === ORIGINAL);
        const copied = state.log.findIndex((entry) => entry.line.split(" ")[0] === "cp" && entry.code === 0);
        const opened = state.log.findIndex((entry) => editedConfig(entry.line, entry.code));
        // An untouched copy can only come from copying before the first edit.
        return copy && copied !== -1 && (opened === -1 || copied < opened);
      },
    },
    {
      id: "change",
      title: "Change the port value to 8080 and save",
      lesson: 3,
      check: (state) => {
        const node = state.nodes[`${dir(state)}/${FILE}`];
        return isFile(node) && node.content === FIXED;
      },
    },
    {
      id: "verify",
      title: "Verify the saved value after leaving the editor",
      lesson: 4,
      check: (state) => {
        const node = state.nodes[`${dir(state)}/${FILE}`];
        if (!isFile(node) || node.content !== FIXED || state.editor) return false;
        let lastEdit = -1;
        state.log.forEach((entry, index) => {
          if (editedConfig(entry.line, entry.code)) lastEdit = index;
        });
        if (lastEdit === -1) return false;
        return state.log.slice(lastEdit + 1).some((entry) => {
          const [name, ...args] = entry.line.split(" ");
          return entry.code === 0 && readers.has(name) && args.some((arg) => arg === FILE || arg.endsWith(`/${FILE}`));
        });
      },
    },
  ],
};
