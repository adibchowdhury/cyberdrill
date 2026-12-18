import { runFind } from "../commands";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const MAP_FILE = "directory-map.txt";
const TOP_LEVEL = ["/etc", "/var", "/home", "/usr", "/tmp", "/opt"];
const WEB_ROOT = "/var/www/html";
const SSHD_CONFIG = "/etc/ssh/sshd_config";

/** Contents of ~/directory-map.txt, or an empty string when it does not exist. */
function mapText(state: MachineState) {
  const found = lookup(state, `/home/${state.user}/${MAP_FILE}`);
  return found?.node.type === "file" ? found.node.content : "";
}

/** Every successful use of a command, as the learner typed it after alias expansion. */
const uses = (state: MachineState, word: string) =>
  state.log.filter((entry) => entry.line.split(" ")[0] === word && entry.code === 0).map((entry) => entry.line.split(" ").slice(1));

/** True when a `find` the learner ran printed `wanted`. The search is replayed on the current machine. */
function foundWith(state: MachineState, wanted: string) {
  return state.log
    .filter((entry) => entry.line.split(" ")[0] === "find" && entry.code <= 1)
    .some((entry) => runFind(state, entry.line.split(" ").slice(1)).out.split("\n").includes(wanted));
}

/** A path the map names that really exists under `dir`. */
function hasExample(state: MachineState, text: string, dir: string) {
  const paths = text.match(/\/[A-Za-z0-9._+/-]+/g) ?? [];
  return paths.some((p) => p.startsWith(`${dir}/`) && lookup(state, p.replace(/\/$/, "")) !== null);
}

export const mapTheServerDirectoryLayout: LinuxProject = {
  path: "linux-administration",
  module: "navigating-the-filesystem",
  slug: "map-the-server-directory-layout",
  ticket: {
    id: "REQ-3004",
    title: "Map the Server Directory Layout",
    priority: "Normal",
    from: "Sam Okafor, Senior Sysadmin",
    request: "Document where configuration, logs, user data and installed programs live on our standard server, and where the web root is.",
    requirements: [
      "Cover /etc, /var, /home, /usr, /tmp and /opt",
      "Show an example file for each",
      "Locate the web root without being told its path",
      "Save the map in one file in the home directory (directory-map.txt)",
    ],
  },
  tasks: [
    {
      id: "map",
      title: "Describe the purpose of each top-level directory",
      lesson: 1,
      check: (state) => {
        const text = mapText(state);
        const lines = text.split("\n");
        return TOP_LEVEL.every(
          (dir) =>
            // A line that names the directory and says something about it, not a bare path.
            lines.some((line) => new RegExp(`(^|[\\s(])${dir}(?![\\w/-])`).test(line) && line.split(/\s+/).filter(Boolean).length >= 5) &&
            hasExample(state, text, dir),
        );
      },
    },
    {
      id: "paths",
      title: "Navigate with absolute and relative paths",
      lesson: 2,
      check: (state) => {
        const moves = uses(state, "cd").map((args) => args[0] ?? "~");
        const absolute = moves.some((target) => target.startsWith("/"));
        const relative = moves.some((target) => target !== "-" && !target.startsWith("/") && !target.startsWith("~"));
        return absolute && relative;
      },
    },
    {
      id: "find",
      title: "Find the web root and a config file with find",
      lesson: 4,
      check: (state) => foundWith(state, WEB_ROOT) && foundWith(state, SSHD_CONFIG) && mapText(state).includes(WEB_ROOT),
    },
    {
      id: "link",
      title: "Create a link to the log directory in the home directory",
      lesson: 5,
      check: (state) => {
        const home = `/home/${state.user}`;
        return Object.entries(state.nodes).some(
          ([path, node]) => node.type === "link" && path.startsWith(`${home}/`) && !path.slice(home.length + 1).includes("/") && lookup(state, path)?.path === "/var/log",
        );
      },
    },
  ],
};
