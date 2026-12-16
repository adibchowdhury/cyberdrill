import { lookup, readContent } from "../fs";
import { warehousePc } from "../machines/warehouse-pc";
import { canReach, resolveName } from "../network";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const NOTES = "C:\\IT\\diagnosis.txt";

function notesOk(state: MachineState) {
  const node = lookup(state.fs, NOTES).node;
  if (!node || node.type !== "file") return false;
  const text = (readContent(node) ?? []).join("\n");
  const filled = text.split(/\r?\n/).filter((line) => line.trim()).length;
  // Each test and its result: the notes name a test, the gateway and at least three lines of findings.
  return /\b(ping|tracert|ipconfig|nslookup|netstat)\b/i.test(text) && /gateway/i.test(text) && filled >= 3;
}

export const restoreConnectivityForADepartment: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "network-troubleshooting",
  slug: "restore-connectivity-for-a-department",
  machine: warehousePc,
  ticket: {
    id: "INC-2017",
    priority: "High",
    from: "Sam Ortiz, Warehouse Supervisor",
    title: "Warehouse can't reach the file server or the internet",
    request: "The warehouse team can't reach the file server or the internet. Everyone else is fine. You are signed in to WH-PC04, one of the affected PCs. The file server is HQ-FS01 (10.0.10.20). Test layer by layer, fix the setting that is wrong, and write what you tested and found in C:\\IT\\diagnosis.txt. The packet-capture tool is not part of this simulation.",
    access: { username: "Administrator", password: warehousePc.administratorPassword },
    requirements: [
      "Find the layer where the failure is",
      "Identify the misconfigured setting",
      "Restore access to HQ-FS01 and the internet",
      "Document each test and result in C:\\IT\\diagnosis.txt",
    ],
  },
  tasks: [
    {
      id: "gateway",
      title: "Fix the default gateway (10.0.20.1)",
      lessonSlug: "lesson-3",
      check: (state) => {
        const adapter = state.adapters[0];
        return adapter.gateway === "10.0.20.1" && adapter.ipv4 === "10.0.20.57" && adapter.prefix === 24;
      },
    },
    {
      id: "fileserver",
      title: "Reach the file server HQ-FS01",
      lessonSlug: "lesson-2",
      check: (state) => canReach(state, "10.0.10.20") && resolveName(state, "hq-fs01").ok,
    },
    {
      id: "internet",
      title: "Reach the internet",
      lessonSlug: "lesson-4",
      check: (state) => canReach(state, "8.8.8.8") && resolveName(state, "www.example.com").ok,
    },
    {
      id: "notes",
      title: "Document each test and result",
      lessonSlug: "lesson-1",
      check: notesOk,
    },
  ],
};
