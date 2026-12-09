import { reduce } from "./engine";
import { createWindowsServer2025 } from "./machines/windows-server-2025";
import { execPowerShell } from "./powershell";
import type { MachineState } from "./types";

const HOME = "C:\\Users\\Administrator";
const HEADER = ["Windows PowerShell", "Copyright (C) Microsoft Corporation. All rights reserved.", ""];

/** Demo-only window. About 60% by 55% of the 1280×800 machine, left of the ticket. */
export const DEMO_POWERSHELL = {
  title: "Windows PowerShell",
  x: 112,
  y: 56,
  width: 768,
  height: 440,
  payload: { app: "powershell" as const, cwd: HOME },
};

export const DEMO_CHAR_MS = 35;
export const DEMO_HOLD_MS = 3000;

export const DEMO_COMMANDS = [
  "Rename-Computer -NewName HQ-FS01 -Restart",
  'New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 10.0.10.20 -PrefixLength 24 -DefaultGateway 10.0.10.1',
  'Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 10.0.10.10,10.0.10.11',
  "Install-WindowsFeature -Name FS-FileServer",
  "Set-ItemProperty -Path 'HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server' -Name fDenyTSConnections -Value 0",
  'Enable-NetFirewallRule -DisplayGroup "Remote Desktop"',
] as const;

export type DemoEvent =
  | { at: number; kind: "open" }
  | { at: number; kind: "type"; text: string }
  | { at: number; kind: "enter"; command: string }
  | { at: number; kind: "toast" }
  | { at: number; kind: "loop" };

const LEAD_MS = 1100;
const OPEN_MS = 500;
const ENTER_MS = 120;

export function buildDemoTimeline(commands: readonly string[] = DEMO_COMMANDS): DemoEvent[] {
  const typing = commands.reduce((sum, command) => sum + command.length * DEMO_CHAR_MS + ENTER_MS, 0);
  const gap = Math.max(480, Math.round((25000 - LEAD_MS - OPEN_MS - typing) / commands.length));
  const events: DemoEvent[] = [{ at: LEAD_MS, kind: "open" }];
  let at = LEAD_MS + OPEN_MS;
  for (const command of commands) {
    for (let index = 1; index <= command.length; index += 1) {
      at += DEMO_CHAR_MS;
      events.push({ at, kind: "type", text: command.slice(0, index) });
    }
    at += ENTER_MS;
    events.push({ at, kind: "enter", command });
    at += gap;
  }
  events.push({ at, kind: "toast" });
  events.push({ at: at + DEMO_HOLD_MS, kind: "loop" });
  return events;
}

export function replayDemoScript(now = new Date("2026-12-08T15:00:00.000Z")): { state: MachineState; lines: string[] } {
  let state = reduce(
    createWindowsServer2025(),
    { type: "ui.open", ...DEMO_POWERSHELL },
    now.toISOString(),
  );
  const lines = [...HEADER];
  for (const command of DEMO_COMMANDS) {
    const desktop = state.desktop;
    const result = execPowerShell(state, { cwd: HOME, history: [], now }, command);
    lines.push(`PS ${HOME}> ${command}`, ...result.lines);
    state = result.restart ? { ...result.state, desktop } : result.state;
  }
  return { state, lines };
}
