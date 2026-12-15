import { newWorkstation } from "../machines/new-workstation";
import type { MachineState } from "../types";
import { CRASH_KEY, dumpType, effectOn, machinePath, pageFileManaged, pathHas, snapinsOf, VISUAL_EFFECTS, visualSetting } from "../workstation";
import type { SimProject } from "./types";

const REQUIRED_SNAPINS = ["Services", "Event Viewer", "Disk Management"];

function savedConsoles(state: MachineState) {
  return Object.values(state.fs.nodes).filter((node) => node.type === "file" && node.name.toLowerCase().endsWith(".msc"));
}

export const configureAWorkstationToStandard: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-configuration",
  slug: "configure-a-workstation-to-standard",
  machine: newWorkstation,
  ticket: {
    id: "REQ-2004",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Configure Lena's new PC",
    request: "Lena's new PC needs our standard workstation configuration before she starts Monday.",
    access: { username: "Administrator", password: newWorkstation.administratorPassword },
    requirements: [
      "Add C:\\Tools to the system PATH",
      "Set performance options to 'Adjust for best performance' visual effects off except smooth fonts",
      "Page file managed by Windows",
      "Admin console saved with Services, Event Viewer and Disk Management",
      "Startup and Recovery: write a small memory dump",
    ],
  },
  tasks: [
    {
      id: "path",
      title: "Add C:\\Tools to the system PATH",
      lessonSlug: "lesson-4",
      check: (state) => pathHas(machinePath(state), "C:\\Tools") && pathHas(machinePath(state), "C:\\Windows\\system32"),
    },
    {
      id: "performance",
      title: "Adjust visual effects for best performance, keeping smooth fonts",
      lessonSlug: "lesson-5",
      check: (state) => visualSetting(state) === 3 && VISUAL_EFFECTS.every((effect) => effectOn(state, effect) === (effect.id === "smooth-fonts")),
    },
    {
      id: "pagefile",
      title: "Let Windows manage the page file",
      lessonSlug: "lesson-5",
      check: (state) => pageFileManaged(state),
    },
    {
      id: "console",
      title: "Save an admin console with Services, Event Viewer and Disk Management",
      lessonSlug: "lesson-2",
      check: (state) => savedConsoles(state).some((node) => {
        const names = snapinsOf(node.content).map((name) => name.toLowerCase());
        return REQUIRED_SNAPINS.every((name) => names.includes(name.toLowerCase()));
      }),
    },
    {
      id: "dump",
      title: "Write a small memory dump on a system failure",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(state.registry[CRASH_KEY]) && dumpType(state) === 3,
    },
  ],
};
