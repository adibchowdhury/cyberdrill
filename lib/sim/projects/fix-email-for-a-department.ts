import { ARCHIVE, BANNER_RULE, EX_EMPLOYEE, FINANCE_GROUP, invoicesRecovered, REDIRECT_RULE, route, SHARED } from "../exchange";
import { exchangeAdminPc } from "../machines/exchange-admin-pc";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const SELF = "NT AUTHORITY\\SELF";

// The trace detail of one invoice was opened (it names the rule that matched).
export function traceRead(state: MachineState) {
  return Boolean(state.exchange?.detailRead);
}

// The redirect no longer applies (disabled, or its redirect removed), the rule was not just deleted, and the banner rule still works.
export function redirectFixed(state: MachineState) {
  const exchange = state.exchange;
  if (!exchange) return false;
  const redirect = exchange.rules.find((rule) => rule.name === REDIRECT_RULE);
  const banner = exchange.rules.find((rule) => rule.name === BANNER_RULE);
  return Boolean(redirect && (!redirect.enabled || !redirect.redirectTo) && banner?.enabled && banner.mode === "Enforce");
}

export function jamieRemoved(state: MachineState) {
  const exchange = state.exchange;
  if (!exchange) return false;
  const has = (list: string[] | undefined) => (list ?? []).some((who) => who.toLowerCase() === EX_EMPLOYEE);
  return !has(exchange.fullAccess[SHARED]) && !has(exchange.sendAs[SHARED]);
}

// The finance group, and only the group (plus the mailbox's own account), has Full Access and Send As.
export function financeGroupOnly(state: MachineState) {
  const exchange = state.exchange;
  if (!exchange) return false;
  const full = exchange.fullAccess[SHARED] ?? [];
  const send = exchange.sendAs[SHARED] ?? [];
  const onlyGroup = (list: string[]) => list.filter((who) => who !== SELF).every((who) => who.toLowerCase() === FINANCE_GROUP);
  return full.includes(FINANCE_GROUP) && send.includes(FINANCE_GROUP) && onlyGroup(full) && onlyGroup(send);
}

// The last test invoice from outside reached accounts@ itself, and the rules still send a new one there.
export function deliveryConfirmed(state: MachineState) {
  const exchange = state.exchange;
  if (!exchange || exchange.tests === 0) return false;
  const last = exchange.messages[exchange.messages.length - 1];
  return /invoice/i.test(last.subject) && last.recipient === SHARED && last.delivered === SHARED && !last.sender.toLowerCase().endsWith("@harborline.com") && route(exchange, "x@supplier.example", SHARED, "Invoice test").target === SHARED;
}

export const fixEmailForADepartment: SimProject = {
  path: "windows-administration",
  phase: "cloud-and-hybrid-administration",
  module: "exchange-online",
  slug: "fix-email-for-a-department",
  machine: exchangeAdminPc,
  ticket: {
    id: "INC-2067",
    priority: "High",
    from: "Omar Haddad, Finance Lead",
    title: "Fix Email for a Department",
    request: `Supplier invoices to ${SHARED} are not arriving, and an ex-employee still sees the shared mailbox. Work from HQ-ADM01 with the Exchange Online module (connect first; my notes are in C:\\Notes). Trace where the invoices went, fix what is moving them, get the ones already moved back to ${SHARED}, remove the ex-employee's access and give the ${FINANCE_GROUP} group both Full Access and Send As (grant it to the group, not person by person). Then prove a new invoice from outside is delivered. Get-MailboxMessage, Send-TestMessage and Restore-RedirectedMessage stand in for Outlook and the admin center.`,
    access: { username: "Administrator", password: exchangeAdminPc.administratorPassword },
    requirements: [
      "The message trace detail for a missing invoice was read, so you know which rule moved it",
      `The "${REDIRECT_RULE}" rule no longer redirects (disabled or its redirect removed, not deleted) and "${BANNER_RULE}" is untouched and enforced`,
      `The invoices already redirected to ${ARCHIVE} are back in ${SHARED}`,
      `${EX_EMPLOYEE} has neither Full Access nor Send As on ${SHARED}`,
      `Only the ${FINANCE_GROUP} group (not individual people) has Full Access and Send As on ${SHARED}`,
      "A new test invoice from outside is delivered to the accounts mailbox",
    ],
  },
  tasks: [
    { id: "trace", title: "Read the message trace detail to find the rule that moved the invoices", lessonSlug: "lesson-5", check: (state) => traceRead(state) },
    { id: "rule", title: "Stop the redirect rule without losing the banner rule", lessonSlug: "lesson-4", check: (state) => redirectFixed(state) },
    { id: "recover", title: "Recover the redirected invoices into the accounts mailbox", lessonSlug: "lesson-4", check: (state) => Boolean(state.exchange) && invoicesRecovered(state.exchange!) },
    { id: "remove", title: "Remove Jamie's Full Access and Send As", lessonSlug: "lesson-2", check: (state) => jamieRemoved(state) },
    { id: "grant", title: "Give the finance group Full Access and Send As", lessonSlug: "lesson-2", check: (state) => financeGroupOnly(state) },
    { id: "confirm", title: "Send a test invoice from outside and confirm it is delivered", lessonSlug: "lesson-5", check: (state) => deliveryConfirmed(state) },
  ],
};
