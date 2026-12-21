export const HELPDESK_STATE_VERSION = 1;

export type HelpdeskTool = "notes" | "directory" | "phone" | "chat" | "accounts" | "calllog" | "report" | "findings";

export type ChatEntry = { to: string; text: string; reply: string };
export type PhoneEntry = { dialed: string; label: string; result: string };
export type AccountState = { locked: boolean; revoked: boolean; removed: string[]; reset: "" | "registered" | "phone" };
export type IncidentNote = { contact: string; claimed: string; request: string; action: string; outcome: string; followUp: string; verifier: string };
export type NoteField = keyof IncidentNote;

export type HelpdeskState = {
  version: number;
  project: string;
  tool: HelpdeskTool;
  viewed: HelpdeskTool[];
  /** Everything the learner did, in order, as short codes such as `dial:mobile-record`. */
  events: string[];
  directory: string;
  phone: PhoneEntry[];
  chat: ChatEntry[];
  accountId: string;
  accounts: Record<string, AccountState>;
  logQuery: string;
  note: IncidentNote;
  alertAudience: string;
  alertText: string;
  sentAlerts: { audience: string; text: string }[];
  techniques: string[];
  pressures: string[];
  insider: string;
  completedAt: string | null;
};

export type HelpdeskAction =
  | { type: "tool.open"; tool: HelpdeskTool }
  | { type: "directory.view"; id: string }
  | { type: "phone.dial"; number: string }
  | { type: "chat.send"; to: string; text: string }
  | { type: "account.select"; id: string }
  | { type: "account.lock"; id: string }
  | { type: "account.revoke"; id: string }
  | { type: "device.remove"; id: string; device: string }
  | { type: "password.reset"; id: string; via: string }
  | { type: "calllog.search"; query: string }
  | { type: "note.set"; field: string; value: string }
  | { type: "report.submit" }
  | { type: "notify.send"; target: string }
  | { type: "alert.set"; audience: string; text: string }
  | { type: "alert.send" }
  | { type: "reply.send"; kind: string }
  | { type: "technique.toggle"; id: string }
  | { type: "pressure.toggle"; id: string }
  | { type: "insider.set"; id: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type HelpdeskTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: HelpdeskState) => boolean };
export type Option = { id: string; label: string; valid: boolean };

export type HelpdeskProject = {
  kind: "helpdesk";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: HelpdeskTask[];
  initial: () => HelpdeskState;
};
