import { runAz, splitRedirect } from "./az";
import type { CommandResult } from "./az";
import { runPowerShell } from "./powershell";
import { runAws, runRootConsole } from "./aws";
import { runSsh, runSshKeygen, runTestNetConnection } from "./net";
import { isHybridCmdlet, runHybrid } from "./hybrid";
import { runOp } from "./ops";
import { runScript, runSelectString } from "./workload";
import { splitOutsideQuotes, tokenize } from "./shell";
import type { CloudAction, CloudState, ShellKind } from "./types";

const HISTORY_LIMIT = 200;

export function prompt(shell: ShellKind) {
  return shell === "bash" ? "alex@laptop:~$" : "PS C:\\Users\\alex>";
}

function bashBuiltin(state: CloudState, line: string): CommandResult | null {
  const { words } = tokenize(line);
  const [name, ...rest] = words;
  if (name === "ls") {
    return { state, output: Object.keys(state.files).sort().join("\n"), ok: true };
  }
  if (name === "cat") {
    const file = rest[0];
    if (!file || !(file in state.files)) return { state, output: `cat: ${file ?? ""}: No such file or directory`, ok: false };
    return { state, output: state.files[file].replace(/\n$/, ""), ok: true };
  }
  if (name === "pwd") return { state, output: "/home/alex", ok: true };
  if (name === "help") return { state, output: "This terminal understands: az (login, account, group, resource, network, vm, storage, role, policy, monitor, consumption, tag, lock), aws (iam, sts), root-console, ls, cat <file>, ssh-keygen, ssh, clear. PowerShell also has Test-NetConnection.\nTip: add --help to an az command.", ok: true };
  return null;
}

export function runShell(state: CloudState, shell: ShellKind, line: string): CommandResult {
  const text = line.trim();
  if (!text) return { state, output: "", ok: true };
  const first = text.split(/\s+/)[0];
  if (first === "az") {
    const { command, redirect } = splitRedirect(text);
    return runAz(state, command, redirect);
  }
  if (first === "aws") return runAws(state, text);
  if (first === "root-console") return runRootConsole(state, text);
  if (shell === "bash" && first === "ssh-keygen") return runSshKeygen(state, text);
  if (shell === "bash" && first === "ssh") return runSsh(state, text);
  if (shell === "powershell" && /^(Test-NetConnection|tnc)$/i.test(first)) return runTestNetConnection(state, text);
  if (shell === "powershell" && state.hybrid && isHybridCmdlet(first)) return runHybrid(state, text);
  if (shell === "powershell" && /^Select-String$/i.test(first) && splitOutsideQuotes(text, "|").length === 1) return runSelectString(state, text);
  if (shell === "powershell" && /^\.[\\/][^\s]+\.ps1$/i.test(text)) return runScript(state, text.replace(/^\.[\\/]/, ""));
  if (shell === "bash") {
    const builtin = bashBuiltin(state, text);
    if (builtin) return builtin;
    return { state, output: `bash: ${first}: command not found`, ok: false };
  }
  if (/^(ls|dir|cat|type)$/i.test(first)) {
    const swapped = first.toLowerCase() === "ls" || first.toLowerCase() === "dir" ? "Get-ChildItem" : "Get-Content";
    return runPowerShell(state, `${swapped}${text.slice(first.length)}`);
  }
  return runPowerShell(state, text);
}

/** Apply one action to the machine state. Never mutates its input. */
export function applyAction(state: CloudState, action: CloudAction): CloudState {
  switch (action.type) {
    case "shell.run": {
      if (action.line.trim() === "clear" || action.line.trim().toLowerCase() === "clear-host") {
        return { ...state, history: state.history.filter((entry) => entry.shell !== action.shell) };
      }
      const result = runShell(state, action.shell, action.line);
      const entry = { shell: action.shell, input: action.line, output: result.output, ok: result.ok };
      return { ...result.state, history: [...result.state.history, entry].slice(-HISTORY_LIMIT) };
    }
    case "file.save":
      return { ...state, files: { ...state.files, [action.name]: action.content } };
    case "portal.export": {
      const rows = state.resources.map((item) => [item.name, item.type, item.resourceGroup, item.location, state.subscriptions.find((sub) => sub.id === item.subscriptionId)?.name ?? ""]);
      const csv = [["NAME", "TYPE", "RESOURCE GROUP", "LOCATION", "SUBSCRIPTION"], ...rows].map((cells) => cells.map((cell) => `"${cell}"`).join(",")).join("\n") + "\n";
      return {
        ...state,
        files: { ...state.files, "Downloads/resources.csv": csv },
        notifications: [...state.notifications, "Export to CSV finished: resources.csv was saved to your Downloads folder."].slice(-20),
      };
    }
    case "notifications.clear":
      return { ...state, notifications: [] };
    case "portal.op": {
      const result = runOp(state, action.op, action.params);
      if (result.ok) return result.state;
      const message = `Failed: ${result.error.split("\n")[0]}`;
      return { ...state, notifications: [...state.notifications, message].slice(-20) };
    }
  }
}

export function normalizeFileName(name: string) {
  return name.replace(/^\.[\\/]/, "");
}

