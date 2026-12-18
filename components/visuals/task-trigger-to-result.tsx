"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 11: a trigger fires, Task Scheduler runs the action, and the run's result is recorded in the task history.
const nodes: MapNode[] = [
  { id: "clock", glyph: "controller", label: "Schedule trigger", detail: "daily at 2:00 AM", wide: { x: 110, y: 90 }, narrow: { x: 90, y: 60 } },
  { id: "startup", glyph: "host", label: "Startup trigger", detail: "at system start", wide: { x: 110, y: 275 }, narrow: { x: 250, y: 60 } },
  { id: "sched", glyph: "server", label: "Task Scheduler", detail: "Schedule service", wide: { x: 370, y: 180 }, narrow: { x: 170, y: 210 } },
  { id: "ps", glyph: "host", label: "powershell.exe", detail: "runs Cleanup.ps1", wide: { x: 620, y: 90 }, narrow: { x: 170, y: 345 } },
  { id: "result", glyph: "patchpanel", label: "Task history", detail: "Last Run Result 0x0", wide: { x: 620, y: 275 }, narrow: { x: 170, y: 435 } },
];

const links: MapLink[] = [
  { from: "clock", to: "sched" },
  { from: "startup", to: "sched" },
  { from: "sched", to: "ps" },
  { from: "ps", to: "result" },
  { from: "sched", to: "result" },
];

const zones: MapZone[] = [
  { label: "Triggers", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 128 } },
  { label: "Task Scheduler", tone: "wan", wide: { x: 270, y: 14, w: 200, h: 332 }, narrow: { x: 8, y: 152, w: 324, h: 120 } },
  { label: "The run", tone: "internet", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 288, w: 324, h: 224 } },
];

const flows: MapFlow[] = [
  { path: ["clock", "sched"], color: COLORS.blue, label: "Trigger fires", at: 0, speed: 150 },
  { path: ["startup", "sched"], color: COLORS.blue, label: "Trigger fires", at: 0.8, speed: 150, quiet: true },
  { path: ["sched", "ps"], color: COLORS.green, label: "Start the action", at: 4, speed: 150 },
  { path: ["ps", "result"], color: COLORS.amber, label: "Exit code returned", at: 8, speed: 150 },
  { path: ["sched", "result"], color: COLORS.cyan, label: "Run recorded", at: 8.6, speed: 150, quiet: true },
];

const tags: MapTag[] = [
  { node: "ps", text: "Running", place: "right", color: COLORS.green, from: 6, to: 8, shift: { x: -70, y: -34 }, narrowShift: { x: -50, y: -4 } },
  { node: "result", text: "0x0 = success", place: "above", color: COLORS.amber, from: 11, to: 15, narrowShift: { x: 90, y: 24 } },
];

export function TaskTriggerToResult() {
  return (
    <NetworkMap
      title="A scheduled task, from trigger to result"
      description="A schedule trigger and a startup trigger each fire and tell Task Scheduler to run a task. Task Scheduler starts the action, powershell.exe running a script, and the script's exit code is recorded in the task history as the Last Run Result, where 0x0 means success."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
