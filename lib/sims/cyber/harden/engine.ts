import { READ_ROWS, runCommand } from "./commands";
import { EXPECTED_COUNTS, EXCEPTION_OWNERS, RECOVERY_KEY_OPTIONS, ROWS, ALLOWED_ADMINS, HOST } from "./scenario";
import type { HardenAction, HardenProject, HardenState, HardenTool, Machine, Verdict } from "./types";

const MAX_CONSOLE = 200;
const MAX_INPUT = 300;
export const HARDEN_TOOLS: HardenTool[] = ["console", "baseline", "record"];
const VERDICTS: Verdict[] = ["", "pass", "fixed", "exception"];

export function isHardenTool(value: string): value is HardenTool {
  return (HARDEN_TOOLS as string[]).includes(value);
}

/** After a read, a row counts as verified only if the value just read meets the baseline. */
function refreshVerified(verified: string[], reads: string[], machine: Machine): string[] {
  let next = verified;
  for (const read of reads) {
    for (const id of READ_ROWS[read] ?? []) {
      const row = ROWS.find((item) => item.id === id);
      if (!row) continue;
      const without = next.filter((item) => item !== id);
      next = row.met(machine) ? [...without, id] : without;
    }
  }
  return next;
}

/** Any change to the machine makes earlier reads out of date for the rows it touched. */
function dropChanged(verified: string[], before: Machine, after: Machine): string[] {
  return verified.filter((id) => {
    const row = ROWS.find((item) => item.id === id);
    return row ? row.met(before) === row.met(after) : false;
  });
}

export function applyAction(project: HardenProject, state: HardenState, action: HardenAction): HardenState {
  switch (action.type) {
    case "tool.open":
      if (!isHardenTool(action.tool)) return state;
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "console.run": {
      const input = action.input.slice(0, MAX_INPUT);
      if (!input.trim()) return state;
      const result = runCommand(state.machine, input);
      if (result.clear) return { ...state, console: [] };
      const lines = [{ kind: "input" as const, text: input }, ...result.lines.map((text) => ({ kind: result.errors ? ("error" as const) : ("output" as const), text }))];
      const verified = refreshVerified(dropChanged(state.verified, state.machine, result.machine), result.reads, result.machine);
      return { ...state, machine: result.machine, verified, console: [...state.console, ...lines].slice(-MAX_CONSOLE) };
    }
    case "console.clear":
      return { ...state, console: [] };
    case "record.verdict":
      if (!ROWS.some((row) => row.id === action.row) || !VERDICTS.includes(action.value)) return state;
      return { ...state, record: { ...state.record, [action.row]: { ...(state.record[action.row] ?? { verdict: "", reason: "" }), verdict: action.value } } };
    case "record.reason": {
      const row = ROWS.find((item) => item.id === action.row);
      if (!row || (action.value !== "" && !row.reasons.some((reason) => reason.id === action.value))) return state;
      return { ...state, record: { ...state.record, [action.row]: { ...(state.record[action.row] ?? { verdict: "", reason: "" }), reason: action.value } } };
    }
    case "recovery.set":
      if (action.value !== "" && !RECOVERY_KEY_OPTIONS.some((item) => item.id === action.value)) return state;
      return { ...state, recoveryKey: action.value };
    case "owner.set":
      if (action.value !== "" && !EXCEPTION_OWNERS.includes(action.value)) return state;
      return { ...state, exceptionOwner: action.value };
    case "summary.set":
      if (!(action.field in state.summary)) return state;
      return { ...state, summary: { ...state.summary, [action.field]: action.value.replace(/[^\d]/g, "").slice(0, 3) } };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** The local Administrators group holds exactly the approved accounts. */
export function adminsAreApproved(machine: Machine) {
  const names = machine.admins.map((member) => member.name.toLowerCase()).sort();
  const allowed = ALLOWED_ADMINS.map((name) => name.toLowerCase()).sort();
  return names.length === allowed.length && names.every((name, index) => name === allowed[index]);
}

export function rowMet(machine: Machine, id: string) {
  return ROWS.find((row) => row.id === id)?.met(machine) ?? false;
}

/** Task 4: every baseline row has the right verdict, a valid reason and evidence read from the machine. */
export function recordIsComplete(state: HardenState) {
  return ROWS.every((row) => {
    const entry = state.record[row.id];
    if (!entry || entry.verdict !== row.verdict || !row.reasons.find((reason) => reason.id === entry.reason)?.valid) return false;
    return state.verified.includes(row.id) && row.met(state.machine);
  });
}

export function summaryIsRight(state: HardenState) {
  const s = state.summary;
  return Number(s.checked) === EXPECTED_COUNTS.checked && Number(s.passed) === EXPECTED_COUNTS.passed && Number(s.fixed) === EXPECTED_COUNTS.fixed && Number(s.exceptions) === EXPECTED_COUNTS.exceptions && s.checked !== "" && s.passed !== "" && s.fixed !== "" && s.exceptions !== "";
}

export const WORKSTATION = HOST;
