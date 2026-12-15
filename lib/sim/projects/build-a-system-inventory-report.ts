import { lookup } from "../fs";
import { createInventoryServer, inventoryServer } from "../machines/inventory-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const INVENTORY = "C:\\Reports\\inventory.csv";
const UPDATES = "C:\\Reports\\updates.csv";
const GB = 1024 ** 3;

function csvOf(state: MachineState, path: string) {
  const node = lookup(state.fs, path).node;
  if (!node || node.type !== "file" || !node.content) return null;
  const lines = node.content.replace(/\r\n/g, "\n").split("\n").filter((line) => line.trim().length > 0);
  const cells = (line: string) => [...line.matchAll(/"((?:[^"]|"")*)"|([^,]+)|(?<=,)(?=,)/g)].map((match) => (match[1] ?? match[2] ?? "").replace(/""/g, '"'));
  const typeLine = lines[0]?.startsWith("#TYPE") ?? false;
  const body = typeLine ? lines.slice(1) : lines;
  if (body.length === 0) return { typeLine, header: [] as string[], rows: [] as Record<string, string>[] };
  const header = cells(body[0]);
  const rows = body.slice(1).map((line) => Object.fromEntries(cells(line).map((value, index) => [header[index], value])));
  return { typeLine, header, rows };
}

const sameColumns = (header: string[], wanted: string[]) => header.length === wanted.length && wanted.every((name, index) => header[index] === name);

export const buildASystemInventoryReport: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "powershell-fundamentals",
  slug: "build-a-system-inventory-report",
  machine: inventoryServer,
  ticket: {
    id: "REQ-2005",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Inventory of server HQ-FS01",
    request: "I need a quick inventory of server HQ-FS01: name, OS version, disk space and installed updates, as a CSV I can open in Excel.",
    access: { username: "Administrator", password: inventoryServer.administratorPassword },
    requirements: [
      "CSV saved to C:\\Reports\\inventory.csv",
      "Columns: ComputerName, OSVersion, Drive, FreeGB, TotalGB",
      "Second CSV C:\\Reports\\updates.csv with HotFixID and InstalledOn",
      "Built with PowerShell only",
    ],
  },
  tasks: [
    {
      id: "inventory-columns",
      title: "Export C:\\Reports\\inventory.csv with the five requested columns",
      lessonSlug: "lesson-5",
      check: (state) => {
        const csv = csvOf(state, INVENTORY);
        return Boolean(csv && sameColumns(csv.header, ["ComputerName", "OSVersion", "Drive", "FreeGB", "TotalGB"]));
      },
    },
    {
      id: "inventory-rows",
      title: "Report each fixed drive, with sizes in GB",
      lessonSlug: "lesson-3",
      check: (state) => {
        const csv = csvOf(state, INVENTORY);
        if (!csv || !sameColumns(csv.header, ["ComputerName", "OSVersion", "Drive", "FreeGB", "TotalGB"])) return false;
        const volumes = createInventoryServer().fs.volumes;
        if (csv.rows.length !== volumes.length) return false;
        return volumes.every((volume) => {
          const row = csv.rows.find((item) => item.Drive.replace(/:$/, "").toUpperCase() === volume.letter);
          if (!row) return false;
          return (
            row.ComputerName.toUpperCase() === "HQ-FS01" &&
            row.OSVersion.startsWith("10.0.26100") &&
            Math.abs(Number(row.TotalGB) - volume.total / GB) <= 0.02 &&
            Math.abs(Number(row.FreeGB) - (volume.total - volume.used) / GB) <= 0.05
          );
        });
      },
    },
    {
      id: "updates",
      title: "Export C:\\Reports\\updates.csv with every installed update",
      lessonSlug: "lesson-2",
      check: (state) => {
        const csv = csvOf(state, UPDATES);
        if (!csv || !sameColumns(csv.header, ["HotFixID", "InstalledOn"])) return false;
        const wanted = createInventoryServer().hotfixes ?? [];
        return csv.rows.length === wanted.length && wanted.every((fix) => csv.rows.some((row) => row.HotFixID === fix.id && row.InstalledOn.trim().length > 0));
      },
    },
    {
      id: "no-type-line",
      title: "Leave the #TYPE line out of both files so Excel opens them cleanly",
      lessonSlug: "lesson-5",
      check: (state) => {
        const files = [csvOf(state, INVENTORY), csvOf(state, UPDATES)];
        return files.every((csv) => csv !== null && !csv.typeLine);
      },
    },
  ],
};
