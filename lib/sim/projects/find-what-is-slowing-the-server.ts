import { childrenOf, lookup } from "../fs";
import { slowServer, KEEP_RUNNING, RUNAWAY } from "../machines/slow-server";
import type { FsNode, MachineState } from "../types";
import type { SimProject } from "./types";

const TICKETS = "C:\\Tickets";

function running(state: MachineState, name: string) {
  return (state.processes ?? []).some((item) => item.name.toLowerCase() === name.toLowerCase());
}

function notes(state: MachineState): FsNode[] {
  const folder = lookup(state.fs, TICKETS).node;
  if (!folder || folder.type !== "directory") return [];
  return childrenOf(state.fs, folder).filter((node) => node.type === "file" && node.name.toLowerCase().endsWith(".txt"));
}

// The note has to name the process and say what it was using, and that it is a user process rather than a service.
function documents(node: FsNode) {
  const text = (node.content ?? "").toLowerCase();
  const names = text.includes("batchexport");
  const resource = /cpu|memory|disk/.test(text);
  const kind = /user process|not a service|isn't a service|is not a service|not run as a service|started by|run by|jlindqvist/.test(text);
  return names && resource && kind;
}

export const findWhatIsSlowingTheServer: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "processes-and-threads",
  slug: "find-what-is-slowing-the-server",
  machine: slowServer,
  ticket: {
    id: "INC-2009",
    priority: "High",
    from: "Sam Ortiz, Warehouse Supervisor",
    title: "The inventory server is crawling",
    request: "The inventory server has been crawling since this morning. Scanners time out. Please find what's hogging it.",
    access: { username: "Administrator", password: slowServer.administratorPassword },
    requirements: [
      "Identify the process using the most CPU, memory and disk",
      "Determine whether it's a service or a user process",
      "Resolve without rebooting the server",
      "Record the cause in the ticket (a .txt file in C:\\Tickets)",
    ],
  },
  tasks: [
    {
      id: "stop",
      title: `Stop the process that is hogging the server (${RUNAWAY.name})`,
      lessonSlug: "lesson-5",
      check: (state) => !running(state, RUNAWAY.name),
    },
    {
      id: "keep",
      title: "Leave the database, scanner service and system processes running",
      lessonSlug: "lesson-5",
      check: (state) => KEEP_RUNNING.every((name) => running(state, name)),
    },
    {
      id: "no-reboot",
      title: "Resolve it without restarting the server",
      lessonSlug: "lesson-5",
      check: (state) => (state.restarts ?? 0) === 0,
    },
    {
      id: "document",
      title: "Record the cause in a .txt file in C:\\Tickets",
      lessonSlug: "lesson-4",
      check: (state) => notes(state).some(documents),
    },
  ],
};
