import { childrenOf, lookup } from "../fs";
import { DATA_FOLDERS, storageServer } from "../machines/storage-server";
import type { FsNode, MachineState } from "../types";
import type { SimProject } from "./types";

const NEW_DISKS = [2, 3];

function newDisks(state: MachineState) {
  return (state.storage?.disks ?? []).filter((disk) => NEW_DISKS.includes(disk.number));
}

function allFiles(state: MachineState, letter: string): FsNode[] {
  const root = lookup(state.fs, `${letter}:\\`).node;
  if (!root) return [];
  const walk = (node: FsNode): FsNode[] => (node.type === "file" ? [node] : node.type === "directory" ? childrenOf(state.fs, node).flatMap(walk) : []);
  return walk(root);
}

function mirrorDiskForE(state: MachineState) {
  const storage = state.storage;
  const disk = storage?.disks.find((item) => item.virtualOf && item.partitions.some((partition) => partition.letter?.toUpperCase() === "E" && partition.formatted));
  const virtual = storage?.virtualDisks.find((item) => item.diskNumber === disk?.number);
  return virtual ?? null;
}

function dataIntact(state: MachineState) {
  const files = [...allFiles(state, "D"), ...allFiles(state, "E")];
  return DATA_FOLDERS.every((folder) => folder.files.every((seed) => files.some((file) => file.name.toLowerCase() === seed.name.toLowerCase() && file.size === seed.size && file.content === seed.content)));
}

export const addStorageToAServer: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "storage-management",
  slug: "add-storage-to-a-server",
  machine: storageServer,
  ticket: {
    id: "INC-2007",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "HQ-FS01 data volume is at 96%",
    request: "HQ-FS01's data volume is at 96%. Two new disks are attached. Give it more space and make the new storage survive a disk failure.",
    access: { username: "Administrator", password: storageServer.administratorPassword },
    requirements: [
      "Bring both new disks online and initialize them as GPT",
      "Create a mirrored storage space from the two disks",
      "Create volume E: (NTFS, label Data2)",
      "Extend D: if adjacent space allows, otherwise move a folder to E:",
      "No data loss",
    ],
  },
  tasks: [
    {
      id: "online",
      title: "Bring both new disks online",
      lessonSlug: "lesson-1",
      check: (state) => newDisks(state).length === 2 && newDisks(state).every((disk) => disk.online && !disk.readOnly),
    },
    {
      id: "gpt",
      title: "Initialize both new disks as GPT",
      lessonSlug: "lesson-2",
      check: (state) => newDisks(state).length === 2 && newDisks(state).every((disk) => disk.style === "GPT"),
    },
    {
      id: "space",
      title: "Create a mirrored storage space from the two disks",
      lessonSlug: "lesson-6",
      check: (state) => {
        const storage = state.storage;
        if (!storage) return false;
        return storage.pools.some(
          (pool) => pool.diskNumbers.length === 2 && NEW_DISKS.every((number) => pool.diskNumbers.includes(number)) && storage.virtualDisks.some((virtual) => virtual.pool === pool.name && virtual.resiliency === "Mirror"),
        );
      },
    },
    {
      id: "volume",
      title: "Create volume E: (NTFS, label Data2) on the mirror",
      lessonSlug: "lesson-3",
      check: (state) => {
        const volume = state.fs.volumes.find((item) => item.letter.toUpperCase() === "E");
        return Boolean(volume && volume.fileSystem === "NTFS" && volume.label === "Data2" && mirrorDiskForE(state)?.resiliency === "Mirror");
      },
    },
    {
      id: "space-freed",
      title: "Relieve D: by moving a folder to E: (D: under 85% full)",
      lessonSlug: "lesson-3",
      check: (state) => {
        const d = state.fs.volumes.find((item) => item.letter.toUpperCase() === "D");
        const e = state.fs.volumes.find((item) => item.letter.toUpperCase() === "E");
        return Boolean(d && e && e.used > 0 && d.used / d.total < 0.85);
      },
    },
    {
      id: "no-data-loss",
      title: "Keep every file (nothing lost in the move)",
      lessonSlug: "lesson-4",
      check: (state) => state.fs.volumes.some((item) => item.letter.toUpperCase() === "E") && dataIntact(state),
    },
  ],
};
