import { ACCOUNTS, AUDIENCES, CALL_LOG, CHAT_REPLIES, DIAL_PLAN, INSIDER_OPTIONS, NOTIFY_TARGETS, PEOPLE, PRESSURES, REPLIES, TECHNIQUES } from "./scenario";
import type { CallLogRow } from "./scenario";
import type { HelpdeskAction, HelpdeskProject, HelpdeskState, HelpdeskTool, IncidentNote } from "./types";

const MAX_TEXT = 2000;
const MAX_EVENTS = 300;
const MAX_CHAT = 40;
const MAX_PHONE = 40;
export const HELPDESK_TOOLS: HelpdeskTool[] = ["notes", "directory", "phone", "chat", "accounts", "calllog", "report", "findings"];
export const NOTE_FIELDS: (keyof IncidentNote)[] = ["contact", "claimed", "request", "action", "outcome", "followUp", "verifier"];

export function isHelpdeskTool(value: string): value is HelpdeskTool {
  return (HELPDESK_TOOLS as string[]).includes(value);
}

/** Digits only, so "+1 (202) 555-0188" and "2025550188" are the same number. */
export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function dialNumber(input: string) {
  const digits = digitsOnly(input);
  if (!digits) return null;
  return DIAL_PLAN.find((entry) => entry.match.includes(digits)) ?? null;
}

export function searchCallLog(query: string): CallLogRow[] {
  const text = query.trim().toLowerCase();
  if (text.length < 3) return [];
  const digits = digitsOnly(text);
  return CALL_LOG.filter((row) => {
    const haystack = `${row.time} ${row.presented} ${row.origin} ${row.to} ${row.note}`.toLowerCase();
    return haystack.includes(text) || (digits.length >= 3 && digitsOnly(haystack).includes(digits));
  });
}

export function addEvent(state: HelpdeskState, event: string): HelpdeskState {
  return { ...state, events: [...state.events, event].slice(-MAX_EVENTS) };
}

export function hasEvent(state: HelpdeskState, event: string) {
  return state.events.includes(event);
}

/** Position of the first time an event happened, or -1. Used to check that one step came before another. */
export function firstAt(state: HelpdeskState, event: string) {
  return state.events.indexOf(event);
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function patchAccount(state: HelpdeskState, id: string, patch: Partial<HelpdeskState["accounts"][string]>) {
  return { ...state, accounts: { ...state.accounts, [id]: { ...state.accounts[id], ...patch } } };
}

export function applyAction(project: HelpdeskProject, state: HelpdeskState, action: HelpdeskAction): HelpdeskState {
  switch (action.type) {
    case "tool.open":
      return isHelpdeskTool(action.tool) ? { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] } : state;
    case "directory.view": {
      if (!PEOPLE.some((person) => person.id === action.id)) return state;
      return addEvent({ ...state, directory: action.id }, `dir:${action.id}`);
    }
    case "phone.dial": {
      const number = action.number.slice(0, 40);
      const entry = dialNumber(number);
      const line = entry
        ? { dialed: number, label: entry.label, result: entry.result }
        : { dialed: number, label: number || "(empty)", result: digitsOnly(number) ? "This number is not in service in the simulation." : "Type a number or extension to dial." };
      if (!digitsOnly(number)) return state;
      return addEvent({ ...state, phone: [...state.phone, line].slice(-MAX_PHONE) }, `dial:${entry ? entry.id : "unknown"}`);
    }
    case "chat.send": {
      const text = action.text.trim().slice(0, 600);
      if (!text || !(action.to in CHAT_REPLIES)) return state;
      return addEvent({ ...state, chat: [...state.chat, { to: action.to, text, reply: CHAT_REPLIES[action.to] }].slice(-MAX_CHAT) }, `chat:${action.to}`);
    }
    case "account.select":
      return ACCOUNTS.some((account) => account.id === action.id) ? { ...state, accountId: action.id } : state;
    case "account.lock":
      return state.accounts[action.id] && !state.accounts[action.id].locked ? addEvent(patchAccount(state, action.id, { locked: true }), `lock:${action.id}`) : state;
    case "account.revoke":
      return state.accounts[action.id] && !state.accounts[action.id].revoked ? addEvent(patchAccount(state, action.id, { revoked: true }), `revoke:${action.id}`) : state;
    case "device.remove": {
      const account = ACCOUNTS.find((item) => item.id === action.id);
      if (!account || !account.devices.some((device) => device.id === action.device) || state.accounts[action.id].removed.includes(action.device)) return state;
      return addEvent(patchAccount(state, action.id, { removed: [...state.accounts[action.id].removed, action.device] }), `device:${action.id}:${action.device}`);
    }
    case "password.reset": {
      if (!state.accounts[action.id] || !["registered", "phone"].includes(action.via)) return state;
      return addEvent(patchAccount(state, action.id, { reset: action.via as "registered" | "phone" }), `reset:${action.id}:${action.via}`);
    }
    case "calllog.search": {
      const query = action.query.slice(0, 80);
      const rows = searchCallLog(query);
      const found = rows.some((row) => row.origin.includes("0143"));
      return addEvent({ ...state, logQuery: query }, rows.length === 0 ? "calllog:none" : found ? "calllog:hit" : "calllog:other");
    }
    case "note.set":
      return (NOTE_FIELDS as string[]).includes(action.field) ? { ...state, note: { ...state.note, [action.field]: action.value.slice(0, MAX_TEXT) } } : state;
    case "report.submit":
      return hasEvent(state, "report:submitted") ? state : addEvent(state, "report:submitted");
    case "notify.send":
      return NOTIFY_TARGETS.some((target) => target.id === action.target) && !hasEvent(state, `notify:${action.target}`) ? addEvent(state, `notify:${action.target}`) : state;
    case "alert.set": {
      const audience = AUDIENCES.some((item) => item.id === action.audience) ? action.audience : state.alertAudience;
      return { ...state, alertAudience: audience, alertText: action.text.slice(0, MAX_TEXT) };
    }
    case "alert.send": {
      if (!state.alertAudience || !state.alertText.trim()) return state;
      const sent = [...state.sentAlerts, { audience: state.alertAudience, text: state.alertText.trim() }].slice(-10);
      return addEvent({ ...state, sentAlerts: sent }, `alert:${state.alertAudience}`);
    }
    case "reply.send":
      return REPLIES.some((item) => item.id === action.kind) && !state.events.some((event) => event.startsWith("reply:")) ? addEvent(state, `reply:${action.kind}`) : state;
    case "technique.toggle":
      return TECHNIQUES.some((item) => item.id === action.id) ? { ...state, techniques: toggle(state.techniques, action.id) } : state;
    case "pressure.toggle":
      return PRESSURES.some((item) => item.id === action.id) ? { ...state, pressures: toggle(state.pressures, action.id) } : state;
    case "insider.set":
      return INSIDER_OPTIONS.some((item) => item.id === action.id) ? { ...state, insider: action.id } : state;
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
