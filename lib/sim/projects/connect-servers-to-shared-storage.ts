import { iscsiFileServer } from "../machines/iscsi-file-server";
import { connectedSessions, lunDiskCount, lunDisks, mpioInstalled, serviceRunning } from "../iscsi";
import { findService } from "../services";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const PATHS = [
  { card: "Storage1", initiator: "10.20.50.21", target: "10.20.50.10" },
  { card: "Storage2", initiator: "10.20.51.21", target: "10.20.51.10" },
];

function serviceOk(state: MachineState) {
  const service = findService(state, "MSiSCSI");
  return Boolean(service) && service!.status === "Running" && service!.startup === "Automatic";
}

function portalOk(state: MachineState) {
  return Boolean(state.iscsi?.portals.includes("10.20.50.10"));
}

// The Multipath I/O feature is installed, iSCSI claiming is on, and the server has restarted so it is in effect.
function mpioOk(state: MachineState) {
  return mpioInstalled(state) && Boolean(state.iscsi?.mpio.claimIscsi) && Boolean(state.iscsi?.mpio.active);
}

function policyOk(state: MachineState) {
  return state.iscsi?.mpio.policy === "RR";
}

// One persistent, multipath-enabled session from each storage card to the portal on its own network, both connected,
// and Windows sees the LUN once.
function pathsOk(state: MachineState) {
  const iscsi = state.iscsi;
  if (!iscsi || !mpioOk(state)) return false;
  const live = connectedSessions(state);
  const every = PATHS.every((path) => live.some((session) => session.initiatorPortal === path.initiator && session.targetPortal === path.target && session.persistent && session.multipath));
  return every && lunDiskCount(state) === 1;
}

// The LUN is online and writable, initialized as GPT, and holds F: formatted as NTFS; the local data disk is untouched.
function volumeOk(state: MachineState) {
  const lun = lunDisks(state).find((disk) => disk.number === state.iscsi?.lunDisk);
  const local = state.storage?.disks.find((disk) => disk.number === 1);
  const volume = state.fs.volumes.find((item) => item.letter.toUpperCase() === "F");
  if (!lun || !local || !volume) return false;
  const partition = lun.partitions.find((item) => item.letter?.toUpperCase() === "F");
  const localData = state.fs.volumes.find((item) => item.letter.toUpperCase() === "D");
  const localIntact = Boolean(localData && localData.used > 0) && local.partitions.length === 1 && local.partitions[0].letter === "D" && local.partitions[0].formatted && local.style === "GPT";
  return lun.online && !lun.readOnly && lun.style === "GPT" && Boolean(partition?.formatted) && volume.fileSystem === "NTFS" && localIntact && lunDiskCount(state) === 1;
}

// Each storage card was taken down while the volume was in use and stayed online on the other path.
function failoverOk(state: MachineState) {
  const tested = state.iscsi?.failedOver ?? [];
  return PATHS.every((path) => tested.includes(path.card));
}

// Afterwards both cards are back up and both paths are connected again.
function restoredOk(state: MachineState) {
  return failoverOk(state) && PATHS.every((path) => state.adapters.some((adapter) => adapter.alias === path.card && !adapter.disabled)) && pathsOk(state) && serviceRunning(state);
}

export const connectServersToSharedStorage: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "enterprise-storage",
  slug: "connect-servers-to-shared-storage",
  machine: iscsiFileServer,
  ticket: {
    id: "REQ-2039",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Connect Servers to Shared Storage",
    request:
      "The new storage array is racked and the storage team has presented one 500 GB LUN to HQ-FS01 and allowed its iSCSI name. HQ-FS01 has two storage network cards on separate switches: Storage1 (10.20.50.21) reaches the array at 10.20.50.10, and Storage2 (10.20.51.21) reaches it at 10.20.51.10. Connect HQ-FS01 to the array with redundant paths over both cards, spread the traffic with Round Robin, and make the LUN the F: volume. Everything must survive a restart. Then prove it: take each storage card down in turn and show that F: stays online on the other path, and bring both back. Do not touch the local D: disk.\n\n(HQ-FS02 gets the same steps on its own LUN; the simulation covers HQ-FS01. It simulates the array, so there is no iSCSI Initiator app, CHAP or array console.)",
    access: { username: "Administrator", password: iscsiFileServer.administratorPassword },
    requirements: [
      "iSCSI service running and set to start automatically; target portal 10.20.50.10 added",
      "Multipath I/O installed, iSCSI disks claimed automatically, server restarted, Round Robin as the default policy",
      "Two persistent, multipath-enabled sessions, one per storage card, each to the array portal on its own network",
      "The LUN appears as one disk, brought online, initialized as GPT and formatted NTFS as F:",
      "Each storage card taken down in turn with F: staying online, then both paths connected again",
    ],
  },
  tasks: [
    { id: "service", title: "Start the iSCSI service and set it to start automatically", lessonSlug: "lesson-2", check: serviceOk },
    { id: "portal", title: "Add the array's target portal 10.20.50.10", lessonSlug: "lesson-2", check: portalOk },
    { id: "mpio", title: "Install Multipath I/O, claim iSCSI disks automatically and restart", lessonSlug: "lesson-3", check: mpioOk },
    { id: "policy", title: "Set the default load-balancing policy to Round Robin", lessonSlug: "lesson-3", check: policyOk },
    { id: "paths", title: "Connect persistent multipath sessions from Storage1 and Storage2, so Windows sees the LUN once", lessonSlug: "lesson-3", check: pathsOk },
    { id: "volume", title: "Bring the LUN online, initialize it as GPT and format it NTFS as F:, leaving D: alone", lessonSlug: "lesson-4", check: volumeOk },
    { id: "failover", title: "Take each storage card down in turn and keep F: online on the other path", lessonSlug: "lesson-5", check: failoverOk },
    { id: "restored", title: "Bring both storage cards back and confirm both paths are connected", lessonSlug: "lesson-5", check: restoredOk },
  ],
};
