import { CLOCK, lookup } from "../fs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const FOLDER = "team-project";
const DESTINATIONS = { txt: "reports", csv: "data", bak: "archive" } as const;

/** The loose files the project starts with: name -> content. */
function originalFiles() {
  const files: Record<string, string> = {};
  const two = (n: number) => String(n).padStart(2, "0");
  for (let month = 1; month <= 12; month += 1) files[`report-2026-${two(month)}.txt`] = `Monthly project report for 2026-${two(month)}.\n`;
  for (let n = 1; n <= 8; n += 1) files[`minutes-${two(n)}.txt`] = `Meeting minutes, meeting ${n}.\n`;
  for (let n = 1; n <= 40; n += 1) files[`data-${String(n).padStart(3, "0")}.csv`] = `id,value\n${n},${n * 7}\n`;
  for (let n = 1; n <= 15; n += 1) files[`old-2025-${two(n)}.bak`] = `Backup copy ${n} from 2025.\n`;
  return files;
}

const ORIGINALS = originalFiles();
const extension = (name: string) => name.slice(name.lastIndexOf(".") + 1) as keyof typeof DESTINATIONS;
const root = (state: MachineState) => `/home/${state.user}/${FOLDER}`;
const isFile = (node: FsNode | undefined): node is Extract<FsNode, { type: "file" }> => node?.type === "file";

function seed(state: MachineState) {
  const base = root(state);
  const now = CLOCK.toISOString();
  state.nodes[base] = { type: "dir", owner: state.user, group: state.user, mode: 0o755, mtime: now };
  for (const [name, content] of Object.entries(ORIGINALS)) {
    state.nodes[`${base}/${name}`] = { type: "file", owner: state.user, group: state.user, mode: 0o644, mtime: now, content };
  }
}

/** Index of the first command with this name that succeeded, or -1. */
const firstSuccess = (state: MachineState, name: string) => state.log.findIndex((entry) => entry.line.split(" ")[0] === name && entry.code === 0);

/** True when a directory outside the project holds every original file, unchanged, at any depth. */
function hasFullBackup(state: MachineState) {
  const base = root(state);
  // Folders inside the project do not count, and neither does any folder that holds the project itself.
  const dirs = Object.entries(state.nodes).filter(([path, node]) => node.type === "dir" && path !== base && !path.startsWith(`${base}/`) && !base.startsWith(`${path}/`));
  return dirs.some(([dir]) => {
    const held = new Map<string, string>();
    for (const [path, node] of Object.entries(state.nodes)) {
      if (path.startsWith(`${dir}/`) && !path.startsWith(`${base}/`) && isFile(node)) held.set(path.slice(path.lastIndexOf("/") + 1), node.content);
    }
    return Object.entries(ORIGINALS).every(([name, content]) => held.get(name) === content);
  });
}

function sortedIn(state: MachineState, name: string) {
  const folder = DESTINATIONS[extension(name)];
  const node = state.nodes[`${root(state)}/${folder}/${name}`];
  return isFile(node) && node.content === ORIGINALS[name];
}

export const organiseASharedProjectFolder: LinuxProject = {
  path: "linux-administration",
  module: "working-with-files-and-directories",
  slug: "organise-a-shared-project-folder",
  seed,
  ticket: {
    id: "REQ-3005",
    title: "Organise a Shared Project Folder",
    priority: "Normal",
    from: "Mei Tanaka, Project Manager",
    request: `The project folder (~/${FOLDER}) has hundreds of loose files. Sort them into reports, data and archive folders without deleting anything.`,
    requirements: [
      "Create the three folders",
      "Move files by extension using wildcards",
      "Keep a backup copy before changing anything",
      "Do not delete any file",
    ],
  },
  tasks: [
    {
      id: "folders",
      title: "Create the folder structure",
      lesson: 1,
      check: (state) => Object.values(DESTINATIONS).every((name) => lookup(state, `${root(state)}/${name}`)?.node.type === "dir"),
    },
    {
      id: "backup",
      title: "Back up the folder first",
      lesson: 2,
      check: (state) => {
        const copied = firstSuccess(state, "cp");
        const moved = firstSuccess(state, "mv");
        return hasFullBackup(state) && copied !== -1 && (moved === -1 || copied < moved);
      },
    },
    {
      id: "move",
      title: "Move files into place with wildcards, deleting nothing",
      lesson: 5,
      check: (state) => {
        const wildcard = state.history.some((line) => /(?:^|[;&|]\s*)mv\b[^;&|]*[*?[]/.test(line));
        const looseLeft = Object.keys(ORIGINALS).some((name) => state.nodes[`${root(state)}/${name}`]);
        return wildcard && !looseLeft && Object.keys(ORIGINALS).every((name) => sortedIn(state, name));
      },
    },
    {
      id: "verify",
      title: "Verify the file counts match",
      lesson: 4,
      check: (state) => {
        const moved = firstSuccess(state, "mv");
        return moved !== -1 && state.log.slice(moved + 1).some((entry) => entry.line.split(" ")[0] === "wc" && entry.code === 0);
      },
    },
  ],
};
