import { linkUp, cableFault } from "../sim";
import { parseIp } from "../../addressing";
import type { BuilderState } from "../types";
import type { BuilderProject } from "../projects/types";

/**
 * Guidance for the "Map How Data Moves in an Office" pilot: a hint for the first task still open (shown by the
 * lynx once the learner has been stuck a while) and gentle notes on mistakes the lessons warn about. Everything is
 * read from the simulation state.
 */

const HINTS: Record<string, string> = {
  add: "Use the device buttons in the task card on the left. You need a PC for Marta's desk and a switch to join it to the office.",
  cable:
    "Pick a cable, then drag from the PC to the switch and choose the ports. A PC to a switch is two different kinds of device. Then run a cable from the switch to R1's GigabitEthernet0/0, the port that faces the office.",
  address: "Choose IP settings in the task card, for the PC. The office is 10.1.1.0/24 and the router, R1, is the way out of it: that is the default gateway.",
  gateway: "Open the PC's command prompt and ping the gateway. If it fails, check that both links are green and the gateway is spelled right.",
  mail: "Ping the mail service from the PC. If the gateway answers but the mail service does not, think about which device the PC hands the packet to.",
};

export function hintFor(project: BuilderProject, state: BuilderState): string | null {
  const open = project.tasks.find((task) => !task.check(state));
  return open ? (HINTS[open.id] ?? null) : null;
}

/** Short, kind notes about what is wrong right now. Empty when nothing the lessons warn about is visible. */
export function notesFor(state: BuilderState): string[] {
  const notes: string[] = [];
  for (const cable of state.cables) {
    const a = state.devices.find((item) => item.id === cable.a.device);
    const b = state.devices.find((item) => item.id === cable.b.device);
    if (!a || !b || (a.fixed && b.fixed)) continue;
    const fault = cableFault(state, cable);
    if (fault) notes.push(`${a.name} to ${b.name}: ${fault}`);
    else if (!linkUp(state, cable.a)) notes.push(`${a.name} to ${b.name}: the link is down. Both ends need to be up before anything crosses it.`);
  }
  const net = parseIp("10.1.1.0")!;
  for (const pc of state.devices.filter((item) => item.kind === "pc" && !item.fixed)) {
    const nic = pc.ifaces.Ethernet0;
    if (!nic?.ip) continue;
    const ip = parseIp(nic.ip);
    if (ip === null) {
      notes.push(`${pc.name}: ${nic.ip} is not a valid IPv4 address.`);
      continue;
    }
    if (nic.mask && nic.mask !== "255.255.255.0") notes.push(`${pc.name}: the office uses mask 255.255.255.0.`);
    else if (ip - net <= 0 || ip - net >= 255) notes.push(`${pc.name}: that address is not on the office network 10.1.1.0/24.`);
    else if (pc.gateway && pc.gateway !== "10.1.1.1") notes.push(`${pc.name}: ${pc.gateway} is not the router. A packet for another network is handed to the default gateway, R1 at 10.1.1.1.`);
    else if (!pc.gateway) notes.push(`${pc.name}: no default gateway yet, so it can reach its own network but nothing beyond it.`);
  }
  return notes;
}

export type Step = "device" | "cable" | "address" | "console";

/** The task the learner is on: the first one not yet true. Null once every task is done. */
export function currentTask(project: BuilderProject, state: BuilderState) {
  return project.tasks.find((task) => !task.check(state)) ?? null;
}

const STEP_FOR: Record<string, Step> = { add: "device", cable: "cable", address: "address", gateway: "console", mail: "console" };

/** The one part of the scene that responds to the current task. Everything is open again once the ticket is complete. */
export function stepFor(project: BuilderProject, state: BuilderState): Step | "all" {
  const current = currentTask(project, state);
  return current ? (STEP_FOR[current.id] ?? "all") : "all";
}

/** Whether the learner may do this now. Changing the network is only allowed while the current task needs it. */
export function allows(project: BuilderProject, state: BuilderState, step: Step) {
  const now = stepFor(project, state);
  return now === "all" || now === step;
}

export const FINISH_CURRENT = "Finish the current task first.";
