import { runCommand } from "./commands";
import { INITIAL_FILES } from "./scenario";
import { ACTION_LABELS, CHECKS, OWNER_LABELS, RESULT_LABELS } from "./scenario";
import type { LinuxHardenAction, LinuxHardenProject, LinuxHardenState, LinuxHardenTool } from "./types";

const MAX_CONSOLE = 200;
const MAX_FILE = 6000;
export const LINUXHARDEN_TOOLS: LinuxHardenTool[] = ["terminal", "files", "checklist"];

/** The syntax check visudo runs on save, for the small rule grammar the lessons teach. Returns an error message or null. */
export function checkSudoers(text: string): string | null {
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(%?[A-Za-z_][A-Za-z0-9_.-]*)\s+ALL=\((ALL|root|ALL:ALL)\)\s+(NOPASSWD:\s*)?(ALL|\/[\w\-./ ]+(,\s*\/[\w\-./ ]+)*)$/);
    if (!match) return `>>> /etc/sudoers.d/webadmins: syntax error near line ${index + 1} <<<`;
  }
  return null;
}

function push(state: LinuxHardenState, lines: { kind: "input" | "output" | "error"; text: string }[]): LinuxHardenState {
  return { ...state, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
}

export function applyAction(project: LinuxHardenProject, state: LinuxHardenState, action: LinuxHardenAction): LinuxHardenState {
  switch (action.type) {
    case "tool.open":
      if (!LINUXHARDEN_TOOLS.includes(action.tool)) return state;
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      if (input.trim() === "clear") return { ...state, console: [] };
      const result = runCommand(state, input);
      const kind = result.error ? "error" : "output";
      return push(result.state, [{ kind: "input", text: input }, ...result.lines.flatMap((line) => line.split("\n")).map((text) => ({ kind: kind as "output" | "error", text }))]);
    }
    case "file.select":
      return INITIAL_FILES[action.id] === undefined ? state : { ...state, selectedFile: action.id, fileNotice: "" };
    case "file.save": {
      if (INITIAL_FILES[action.id] === undefined) return state;
      const text = action.text.slice(0, MAX_FILE).replace(/\r\n/g, "\n");
      if (action.id === "webadmins") {
        const error = checkSudoers(text);
        if (error) return { ...state, fileNotice: `visudo: ${error}. The file was not saved, so sudo keeps working.` };
      }
      if (text === state.files[action.id]) return { ...state, fileNotice: "No changes to save." };
      return { ...state, files: { ...state.files, [action.id]: text }, changes: state.changes + 1, sshVerified: action.id === "webadmins" ? state.sshVerified : false, fileNotice: action.id === "webadmins" ? "Saved. visudo found no syntax errors." : "Saved. Run sshd -t to check the syntax, then reload ssh to apply it." };
    }
    case "benchmark.set":
      return { ...state, benchmark: action.value.slice(0, 40) };
    case "check.set": {
      const def = CHECKS.find((item) => item.id === action.id);
      if (!def) return state;
      const allowed = action.field === "result" ? ["", ...Object.keys(RESULT_LABELS)] : action.field === "action" ? ["", ...Object.keys(ACTION_LABELS)] : ["", ...Object.keys(OWNER_LABELS)];
      if (!allowed.includes(action.value)) return state;
      const row = state.checklist[action.id] ?? { result: "", action: "", owner: "" };
      return { ...state, checklist: { ...state.checklist, [action.id]: { ...row, [action.field]: action.value } } };
    }
    case "rescue": {
      const next = { ...state, changes: state.changes + 1, ufw: { ...state.ufw, active: false }, perms: { ...state.perms, "/usr/bin/sudo": { ...state.perms["/usr/bin/sudo"], mode: "4755" } } };
      return push(next, [{ kind: "output", text: "[hosting console] Logged in on the console as root. Firewall disabled and the setuid bit on /usr/bin/sudo restored. Your SSH session is back." }]);
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
