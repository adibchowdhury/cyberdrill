import { hasTrace, indexRefreshed, installedVersion } from "../packages";
import { readFile } from "../fs";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

/** The packages the ticket adds: the two requested ones and the dependency apt pulls in with nginx. */
const ADDED = ["nginx", "nginx-common", "prometheus-node-exporter"];
/** The web server the image builder left behind, and the helpers installed with it. */
const LEFTOVER = ["apache2", "apache2-bin", "apache2-data", "apache2-utils"];
const LIST = "installed-packages.txt";

/** Package names and versions in the list, accepting `dpkg-query -W` and `dpkg -l` lines. */
function listed(state: MachineState) {
  const text = readFile(state, `/home/${state.user}/${LIST}`) ?? "";
  const found = new Map<string, string>();
  for (const line of text.split("\n")) {
    const words = line.trim().split(/\s+/);
    const [name, version] = words[0] === "ii" ? [words[1], words[2]] : [words[0], words[1]];
    if (name && version && /^[a-z0-9][a-z0-9+.-]+$/.test(name) && /^\d/.test(version)) found.set(name, version);
  }
  return found;
}

export const installAndMaintainTheWebStack: LinuxProject = {
  path: "linux-administration",
  module: "package-management",
  slug: "install-and-maintain-the-web-stack",
  ticket: {
    id: "REQ-3013",
    title: "Install and Maintain the Web Stack",
    priority: "Normal",
    from: "Dana Fisher, Application Owner",
    request: `lab01 is the new web server. Install nginx and the Prometheus node exporter (the monitoring agent) from the official Ubuntu repositories, and make sure the package index is fresh first. The image builder left Apache behind and nginx replaces it, so remove Apache completely, with its configuration and the helper packages nothing needs any more. Finally, save the exact versions of every package you added, one per line, in ~/${LIST}.`,
    requirements: [
      "Install from official repositories",
      "Record package versions installed",
      "Remove an unneeded package cleanly",
    ],
  },
  tasks: [
    {
      id: "index",
      title: "Refresh the package index",
      lesson: 1,
      check: (state) => indexRefreshed(state),
    },
    {
      id: "install",
      title: "Install nginx and the node exporter",
      lesson: 2,
      check: (state) => ADDED.every((name) => installedVersion(state, name) !== null),
    },
    {
      id: "remove",
      title: "Remove Apache and its leftovers, configuration included",
      lesson: 5,
      check: (state) => LEFTOVER.every((name) => !hasTrace(state, name)) && ADDED.every((name) => installedVersion(state, name) !== null),
    },
    {
      id: "record",
      title: "Save the exact version of every package you added",
      lesson: 5,
      check: (state) => {
        const found = listed(state);
        return found.size === ADDED.length && ADDED.every((name) => found.get(name) === installedVersion(state, name));
      },
    },
  ],
};
