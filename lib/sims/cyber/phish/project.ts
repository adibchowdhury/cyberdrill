import { ENVELOPE_ADDRESS, ENVELOPE_DOMAIN, LINK_DOMAIN, OWN_DOMAIN, REPLY_DOMAIN, SEARCHES, SENDER_IP, SERVICE_DESK_EXT, SUBJECT, TRUE_HANDLING, PEOPLE } from "./scenario";
import { PHISH_STATE_VERSION } from "./types";
import type { BlockEntry, PhishProject, PhishState } from "./types";

const REPLY_ADDRESS = `help.desk.payroll@${REPLY_DOMAIN}`;

/** Block entries that make sense for this campaign. Anything else is an overreach. */
export function isSensibleBlock(entry: BlockEntry) {
  if (entry.kind === "sender") return [ENVELOPE_ADDRESS, REPLY_ADDRESS].includes(entry.value);
  if (entry.kind === "ip") return entry.value === SENDER_IP;
  return [LINK_DOMAIN, ENVELOPE_DOMAIN].includes(entry.value);
}

function blocksOk(state: PhishState) {
  const urlBlocked = state.blocks.some((entry) => ["url", "domain"].includes(entry.kind) && entry.value === LINK_DOMAIN);
  const senderBlocked = state.blocks.some((entry) => (entry.kind === "sender" && entry.value === ENVELOPE_ADDRESS) || (entry.kind === "domain" && entry.value === ENVELOPE_DOMAIN));
  return urlBlocked && senderBlocked && state.blocks.every(isSensibleBlock);
}

function purgeOk(state: PhishState) {
  const broad = SEARCHES.filter((search) => search.genuine > 0).map((search) => search.id);
  return (state.purged.includes("subject") || state.purged.includes("returnpath")) && !state.purged.some((id) => broad.includes(id));
}

const VALID_SIGNS = ["urgency", "link-mismatch", "reply-mismatch", "unexpected-request", "generic-greeting"];
const VALID_ACTIONS = ["reset-password", "revoke-sessions", "remove-rule", "review-mfa"];

function initial(): PhishState {
  return {
    version: PHISH_STATE_VERSION,
    project: "investigate-a-reported-phish",
    tool: "mail",
    viewed: ["mail"],
    signs: [],
    header: { connectingIp: "", envelopeDomain: "", replyDomain: "", linkDomain: "" },
    auth: { spf: "", dkim: "", dmarc: "", aligned: "", policy: "" },
    ran: [],
    console: [],
    handling: Object.fromEntries(PEOPLE.map((person) => [person.id, ""])),
    accountActions: [],
    searched: [],
    purged: [],
    blocks: [],
    note: "",
    completedAt: null,
  };
}

export const investigateAReportedPhish: PhishProject = {
  kind: "phish",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "email-and-phishing-defence",
  slug: "investigate-a-reported-phish",
  ticket: {
    id: "INC-4017",
    priority: "High",
    from: "Service Desk - Shared Inbox",
    title: "Investigate a Reported Phish",
    request: "Three staff reported the same email claiming to be from payroll. Work out what it is and stop it reaching anyone else.",
    requirements: ["Check the headers and links safely", "Check the sender's SPF, DKIM and DMARC results", "Block the sender and notify staff"],
  },
  signs: [
    { id: "urgency", label: "Pressure: pay is held unless the reader acts today", valid: true },
    { id: "link-mismatch", label: "The button's real destination is a different domain from the address shown", valid: true },
    { id: "reply-mismatch", label: "Reply-To goes to a different domain from From", valid: true },
    { id: "unexpected-request", label: "Payroll would not ask staff to confirm bank details through a link", valid: true },
    { id: "generic-greeting", label: "A generic greeting, not the reader's name", valid: true },
    { id: "spelling", label: "Poor spelling and grammar", valid: false },
    { id: "attachment", label: "A macro-enabled attachment", valid: false },
    { id: "ceo", label: "It claims to come from the chief executive", valid: false },
    { id: "malware", label: "The gateway detected malware in the message", valid: false },
  ],
  accountActions: [
    { id: "reset-password", label: "Reset the password", valid: true },
    { id: "revoke-sessions", label: "Revoke active sessions and tokens", valid: true },
    { id: "remove-rule", label: "Remove the forwarding rule the attacker added", valid: true },
    { id: "review-mfa", label: "Review the registered MFA methods", valid: true },
    { id: "delete-mailbox", label: "Delete the mailbox", valid: false },
    { id: "reset-everyone", label: "Reset every employee's password", valid: false },
  ],
  tasks: [
    {
      id: "signs",
      title: "Spot the signs of phishing",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.viewed.includes("mail") && VALID_SIGNS.every((id) => state.signs.includes(id)) && state.signs.every((id) => VALID_SIGNS.includes(id)),
    },
    {
      id: "headers",
      title: "Read the headers",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) =>
        state.viewed.includes("header") &&
        state.header.connectingIp === SENDER_IP &&
        state.header.envelopeDomain === ENVELOPE_DOMAIN &&
        state.header.replyDomain === REPLY_DOMAIN &&
        state.header.linkDomain === LINK_DOMAIN,
    },
    {
      id: "auth",
      title: "Check SPF, DKIM and DMARC results",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) =>
        state.ran.includes(`txt:${ENVELOPE_DOMAIN}`) &&
        state.ran.includes(`txt:_dmarc.${OWN_DOMAIN}`) &&
        state.auth.spf === "fail" &&
        state.auth.dkim === "none" &&
        state.auth.dmarc === "fail" &&
        state.auth.aligned === "no" &&
        state.auth.policy === "none",
    },
    {
      id: "contain",
      title: "Purge the message and block the sender",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => purgeOk(state) && blocksOk(state),
    },
    {
      id: "impact",
      title: "Find who was caught and secure the account",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        state.viewed.includes("logs") &&
        Object.entries(TRUE_HANDLING).every(([user, handling]) => state.handling[user] === handling) &&
        VALID_ACTIONS.every((id) => state.accountActions.includes(id)) &&
        state.accountActions.every((id) => VALID_ACTIONS.includes(id)),
    },
    {
      id: "notice",
      title: "Warn staff",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const note = state.note.toLowerCase();
        return (
          state.note.trim().length >= 120 &&
          note.includes(SUBJECT.toLowerCase().replace("action required: ", "")) &&
          /not from payroll|isn't from payroll|is not from payroll|fake/.test(note) &&
          /report/.test(note) &&
          note.includes(SERVICE_DESK_EXT) &&
          !/https?:\/\/|www\./.test(note)
        );
      },
    },
  ],
  initial,
};
