import { eq, failure, firstWord, list, missingParameter, notRecognized, option, table, unquote } from "./cloudcmd";
import { tokenize } from "./parse";
import type { ExchangeMessage, ExchangeRule, ExchangeState, MachineState } from "./types";

// Exchange Online as an admin sees it after Connect-ExchangeOnline: mailboxes and their permissions, mail flow (transport)
// rules, message trace and the mail that rules moved. The real Exchange Online cmdlet names are used. Send-TestMessage,
// Get-MailboxMessage and Restore-RedirectedMessage are stand-ins (the real way is to send mail, open the mailbox in
// Outlook and move the messages, none of which exists in this window). Only machines with state.exchange use it.

export type ExchangeResult = { state: MachineState; lines: string[] };

export const DOMAIN = "harborline.com";
export const SHARED = `accounts@${DOMAIN}`;
export const ARCHIVE = `archive-old@${DOMAIN}`;
export const EX_EMPLOYEE = `jamie.lee@${DOMAIN}`;
export const FINANCE_GROUP = "finance-team";
export const REDIRECT_RULE = "Route invoices to archive";
export const BANNER_RULE = "External sender warning";

const COMMANDS = [
  "connect-exchangeonline", "get-mailbox", "get-messagetrace", "get-messagetracedetail", "get-transportrule", "set-transportrule",
  "disable-transportrule", "enable-transportrule", "remove-transportrule", "get-mailboxpermission", "add-mailboxpermission",
  "remove-mailboxpermission", "get-recipientpermission", "add-recipientpermission", "remove-recipientpermission",
  "send-testmessage", "get-mailboxmessage", "restore-redirectedmessage",
];

const msg = (n: number, received: string, sender: string, subject: string, redirected: boolean): ExchangeMessage => ({
  id: `<inv-${n}@${sender.split("@")[1]}>`,
  received,
  sender,
  recipient: SHARED,
  subject,
  delivered: redirected ? ARCHIVE : SHARED,
  events: redirected
    ? [{ event: "Receive", detail: "Message received by the service" }, { event: "Transport rule", detail: `Rule "${REDIRECT_RULE}" matched. Action: redirect to ${ARCHIVE}` }, { event: "Deliver", detail: `Message delivered to ${ARCHIVE}` }]
    : [{ event: "Receive", detail: "Message received by the service" }, { event: "Deliver", detail: `Message delivered to ${SHARED}` }],
});

export function defaultExchange(): ExchangeState {
  return {
    connected: false,
    mailboxes: [
      { address: SHARED, display: "Accounts", type: "Shared" },
      { address: ARCHIVE, display: "Archive (old)", type: "Shared" },
      { address: `omar.haddad@${DOMAIN}`, display: "Omar Haddad", type: "User" },
    ],
    fullAccess: { [SHARED]: [FINANCE_GROUP, EX_EMPLOYEE, "NT AUTHORITY\\SELF"], [ARCHIVE]: ["NT AUTHORITY\\SELF"] },
    sendAs: { [SHARED]: [EX_EMPLOYEE, "NT AUTHORITY\\SELF"], [ARCHIVE]: [] },
    rules: [
      { name: REDIRECT_RULE, priority: 0, enabled: true, mode: "Enforce", subjectContains: "invoice", fromOutside: false, redirectTo: ARCHIVE, banner: false, comments: "Created in October by Jamie Lee for the old invoice archive project. The project finished in October." },
      { name: BANNER_RULE, priority: 1, enabled: true, mode: "Enforce", subjectContains: null, fromOutside: true, redirectTo: null, banner: true, comments: "Adds a caution banner to mail from outside the company. Requested by security." },
    ],
    messages: [
      msg(4471, "12/15/2026 09:14", `billing@supplier.example`, "Invoice 4471 for November", true),
      msg(4472, "12/15/2026 11:02", `ar@vendor.example`, "Invoice INV-2201 due 30 days", true),
      { ...msg(4473, "12/15/2026 13:40", `sales@vendor.example`, "Question about remittance", false), id: "<rem-4473@vendor.example>" },
    ],
    inbox: { [SHARED]: ["Question about remittance"], [ARCHIVE]: ["Invoice 4471 for November", "Invoice INV-2201 due 30 days"] },
    detailRead: false,
    tests: 0,
  };
}

export function isExchangeStatement(state: MachineState, statement: string) {
  return Boolean(state.exchange) && COMMANDS.includes(firstWord(statement).toLowerCase());
}

const knownMailbox = (exchange: ExchangeState, id: string) => exchange.mailboxes.find((item) => eq(item.address, id) || eq(item.display, id));

// Mail flow rules, lowest priority number first: what happens to a new message.
export function route(exchange: ExchangeState, sender: string, recipient: string, subject: string) {
  const events = [{ event: "Receive", detail: "Message received by the service" }];
  let target = recipient;
  for (const rule of [...exchange.rules].sort((a, b) => a.priority - b.priority)) {
    if (!rule.enabled || rule.mode !== "Enforce") continue;
    const outside = !sender.toLowerCase().endsWith(`@${DOMAIN}`);
    if (rule.subjectContains && !subject.toLowerCase().includes(rule.subjectContains.toLowerCase())) continue;
    if (rule.fromOutside && !outside) continue;
    if (rule.redirectTo) {
      events.push({ event: "Transport rule", detail: `Rule "${rule.name}" matched. Action: redirect to ${rule.redirectTo}` });
      target = rule.redirectTo;
    } else if (rule.banner) {
      events.push({ event: "Transport rule", detail: `Rule "${rule.name}" matched. Action: prepend disclaimer` });
    }
  }
  events.push({ event: "Deliver", detail: `Message delivered to ${target}` });
  return { target, events };
}

export function invoicesRecovered(exchange: ExchangeState) {
  const wanted = ["Invoice 4471 for November", "Invoice INV-2201 due 30 days"];
  return wanted.every((subject) => (exchange.inbox[SHARED] ?? []).includes(subject)) && !(exchange.inbox[ARCHIVE] ?? []).some((subject) => /invoice/i.test(subject));
}

function describeRule(rule: ExchangeRule) {
  const condition = [rule.subjectContains ? `Subject contains "${rule.subjectContains}"` : "", rule.fromOutside ? "Sender is outside the organisation" : ""].filter(Boolean).join(" and ");
  const action = [rule.redirectTo ? `Redirect to ${rule.redirectTo}` : "", rule.banner ? "Prepend warning banner" : ""].filter(Boolean).join("; ");
  return { condition: condition || "(none)", action: action || "(none)" };
}

const trailingFormat = /\|\s*format-(table|list)\b[^|]*$/i;

export function exchangeStatement(state: MachineState, statement: string): ExchangeResult | null {
  if (!isExchangeStatement(state, statement)) return null;
  const exchange = state.exchange!;
  let text = statement.trim().replace(trailingFormat, "").trim();
  const label = firstWord(text);
  const out = (lines: string[]): ExchangeResult => ({ state, lines });
  const changed = (mutate: (next: MachineState) => string[] | void): ExchangeResult => {
    const next = structuredClone(state);
    return { state: next, lines: mutate(next) ?? [] };
  };

  // Get-MessageTrace -MessageId "<id>" | Get-MessageTraceDetail
  const piped = text.match(/^(get-messagetrace\b.*?)\s*\|\s*get-messagetracedetail\s*$/i);
  if (piped) text = `Get-MessageTraceDetail ${piped[1].replace(/^get-messagetrace\s*/i, "")}`;
  else if (/\|/.test(text)) return out(["This pipeline is not supported here. Run the cmdlet on its own (a final | Format-Table or | Format-List is fine)."]);
  const cmd = firstWord(text).toLowerCase();

  if (cmd === "connect-exchangeonline") {
    const upn = unquote(option(text, "UserPrincipalName") ?? "");
    if (!upn) return out(missingParameter("Connect-ExchangeOnline", "UserPrincipalName"));
    if (!upn.toLowerCase().endsWith(`@${DOMAIN}`)) return out(failure("Connect-ExchangeOnline", `The account '${upn}' does not belong to this organization.`));
    return changed((next) => {
      next.exchange!.connected = true;
      return ["", "This V3 version of the module connects through the REST API.", `Connected to Exchange Online as ${upn}.`, ""];
    });
  }
  if (!exchange.connected) return out([notRecognized(label), "Connect to Exchange Online first with Connect-ExchangeOnline -UserPrincipalName <admin account>."]);

  const identityOf = () => unquote(option(text, "Identity") ?? "");
  const user = () => unquote(option(text, "User") ?? option(text, "Trustee") ?? "");
  const noMailbox = (id: string) => failure(label, `The operation couldn't be performed because object '${id}' couldn't be found on 'EURPR01.prod.outlook.com'.`);

  if (cmd === "get-mailbox") {
    const id = identityOf();
    const rows = exchange.mailboxes.filter((item) => !id || eq(item.address, id));
    if (rows.length === 0) return out(noMailbox(id));
    return out(table(["DisplayName", "PrimarySmtpAddress", "RecipientTypeDetails"], rows.map((item) => [item.display, item.address, item.type === "Shared" ? "SharedMailbox" : "UserMailbox"])));
  }

  if (cmd === "get-messagetrace") {
    const recipient = unquote(option(text, "RecipientAddress") ?? "");
    const sender = unquote(option(text, "SenderAddress") ?? "");
    const id = unquote(option(text, "MessageId") ?? "");
    const rows = exchange.messages.filter((item) => (!recipient || eq(item.recipient, recipient)) && (!sender || eq(item.sender, sender)) && (!id || eq(item.id, id)));
    if (rows.length === 0) return out(["No messages matched."]);
    return out(table(["Received", "SenderAddress", "RecipientAddress", "Subject", "Status"], rows.map((item) => [item.received, item.sender, item.recipient, item.subject, "Delivered"])));
  }

  if (cmd === "get-messagetracedetail") {
    const id = unquote(option(text, "MessageId") ?? "");
    const found = exchange.messages.find((item) => eq(item.id, id));
    if (!id) return out(missingParameter("Get-MessageTraceDetail", "MessageId"));
    if (!found) return out(["No message with that ID was found in the trace."]);
    const next = structuredClone(state);
    next.exchange!.detailRead = true;
    return { state: next, lines: table(["Event", "Detail"], found.events.map((item) => [item.event, item.detail])) };
  }

  if (cmd === "get-transportrule") {
    const id = unquote(option(text, "Identity") ?? "");
    const rows = [...exchange.rules].sort((a, b) => a.priority - b.priority).filter((rule) => !id || eq(rule.name, id));
    if (id && rows.length === 0) return out(failure("Get-TransportRule", `The operation couldn't be performed because object '${id}' couldn't be found.`));
    return out(table(["Name", "Priority", "State", "Mode", "Condition", "Action", "Comments"], rows.map((rule) => [rule.name, String(rule.priority), rule.enabled ? "Enabled" : "Disabled", rule.mode, describeRule(rule).condition, describeRule(rule).action, rule.comments])));
  }

  if (cmd === "disable-transportrule" || cmd === "enable-transportrule" || cmd === "remove-transportrule" || cmd === "set-transportrule") {
    const id = unquote(option(text, "Identity") ?? (tokenize(text)[1] && !tokenize(text)[1].startsWith("-") ? tokenize(text)[1] : ""));
    if (!id) return out(missingParameter(label, "Identity"));
    if (!exchange.rules.some((rule) => eq(rule.name, id))) return out(failure(label, `The operation couldn't be performed because object '${id}' couldn't be found.`));
    return changed((next) => {
      const rules = next.exchange!.rules;
      const rule = rules.find((item) => eq(item.name, id))!;
      if (cmd === "remove-transportrule") {
        next.exchange!.rules = rules.filter((item) => item !== rule);
        return [`The rule "${rule.name}" was removed.`];
      }
      if (cmd === "disable-transportrule") rule.enabled = false;
      else if (cmd === "enable-transportrule") rule.enabled = true;
      else {
        const mode = option(text, "Mode");
        if (mode !== undefined) {
          if (!/^(enforce|audit)$/i.test(unquote(mode))) return failure("Set-TransportRule", `Cannot validate argument on parameter 'Mode'. The argument "${unquote(mode)}" does not belong to the set "Enforce,Audit,AuditAndNotify".`);
          rule.mode = /^enforce$/i.test(unquote(mode)) ? "Enforce" : "Audit";
        }
        if (/-RedirectMessageTo\s+\$null/i.test(text)) rule.redirectTo = null;
        else if (option(text, "RedirectMessageTo") !== undefined) rule.redirectTo = unquote(option(text, "RedirectMessageTo")!);
        const priority = option(text, "Priority");
        if (priority !== undefined && Number.isFinite(Number(priority))) rule.priority = Number(priority);
      }
      return [];
    });
  }

  if (cmd === "get-mailboxpermission" || cmd === "get-recipientpermission") {
    const id = identityOf();
    if (!id) return out(missingParameter(label, "Identity"));
    const box = knownMailbox(exchange, id);
    if (!box) return out(noMailbox(id));
    if (cmd === "get-mailboxpermission") return out(table(["Identity", "User", "AccessRights"], (exchange.fullAccess[box.address] ?? []).map((who) => [box.address, who, "{FullAccess}"])));
    return out(table(["Identity", "Trustee", "AccessRights"], (exchange.sendAs[box.address] ?? []).filter((who) => !/SELF/.test(who)).map((who) => [box.address, who, "{SendAs}"])));
  }

  if (/^(add|remove)-(mailbox|recipient)permission$/.test(cmd)) {
    const id = identityOf();
    const who = user();
    const rights = unquote(option(text, "AccessRights") ?? "");
    const mailboxKind = cmd.includes("mailboxpermission");
    if (!id || !who) return out(missingParameter(label, !id ? "Identity" : mailboxKind ? "User" : "Trustee"));
    const box = knownMailbox(exchange, id);
    if (!box) return out(noMailbox(id));
    const wanted = mailboxKind ? "FullAccess" : "SendAs";
    if (!eq(rights, wanted)) return out(failure(label, `Cannot validate argument on parameter 'AccessRights'. ${mailboxKind ? "Mailbox permissions use FullAccess, ExternalAccount, DeleteItem, ReadPermission, ChangePermission or ChangeOwner here: choose FullAccess." : "Recipient permissions use SendAs here."}`));
    const adding = cmd.startsWith("add");
    const book = mailboxKind ? exchange.fullAccess : exchange.sendAs;
    const present = (book[box.address] ?? []).some((item) => eq(item, who));
    if (adding && present) return out(failure(label, `The permission already exists: ${who} already has ${wanted} on ${box.address}.`));
    if (!adding && !present) return out(failure(label, `The specified permission does not exist: ${who} does not have ${wanted} on ${box.address}.`));
    return changed((next) => {
      const target = mailboxKind ? next.exchange!.fullAccess : next.exchange!.sendAs;
      target[box.address] = adding ? [...(target[box.address] ?? []), who] : (target[box.address] ?? []).filter((item) => !eq(item, who));
      return adding ? ["", `Identity            User           AccessRights`, `${box.address}  ${who}  {${wanted}}`, "Permission changes can take up to an hour to show in Outlook.", ""] : ["Permission changes can take up to an hour to show in Outlook."];
    });
  }

  if (cmd === "send-testmessage") {
    const from = unquote(option(text, "From") ?? "");
    const to = unquote(option(text, "To") ?? "");
    const subject = unquote(option(text, "Subject") ?? "");
    if (!from || !to || !subject) return out(missingParameter("Send-TestMessage", "From, To and Subject"));
    if (!knownMailbox(exchange, to)) return out(failure("Send-TestMessage", `The recipient '${to}' is not in this organization.`));
    return changed((next) => {
      const ex = next.exchange!;
      ex.tests += 1;
      const { target, events } = route(ex, from, to, subject);
      ex.messages.push({ id: `<test-${ex.tests}@${from.split("@")[1] ?? "test.example"}>`, received: `12/16/2026 ${String(9 + ex.tests).padStart(2, "0")}:05`, sender: from, recipient: to, subject, delivered: target, events });
      (ex.inbox[target] ??= []).push(subject);
      return [`Test message sent from ${from} to ${to}. Message ID: <test-${ex.tests}@${from.split("@")[1] ?? "test.example"}>. Run Get-MessageTrace to follow it.`];
    });
  }

  if (cmd === "get-mailboxmessage") {
    const id = identityOf();
    const box = knownMailbox(exchange, id);
    if (!box) return out(id ? noMailbox(id) : missingParameter("Get-MailboxMessage", "Identity"));
    const items = exchange.inbox[box.address] ?? [];
    return out(items.length === 0 ? [`${box.address} has no messages.`] : table(["Mailbox", "Subject"], items.map((subject) => [box.address, subject])));
  }

  // Restore-RedirectedMessage
  const from = unquote(option(text, "From") ?? "");
  const to = unquote(option(text, "To") ?? "");
  const subjectLike = list(option(text, "SubjectContains"));
  if (!from || !to) return out(missingParameter("Restore-RedirectedMessage", !from ? "From" : "To"));
  const source = knownMailbox(exchange, from);
  const destination = knownMailbox(exchange, to);
  if (!source || !destination) return out(noMailbox(!source ? from : to));
  const moving = (exchange.inbox[source.address] ?? []).filter((subject) => subjectLike.length === 0 || subjectLike.some((word) => subject.toLowerCase().includes(word.toLowerCase())));
  if (moving.length === 0) return out(["No messages matched."]);
  return changed((next) => {
    const ex = next.exchange!;
    ex.inbox[source.address] = (ex.inbox[source.address] ?? []).filter((subject) => !moving.includes(subject));
    ex.inbox[destination.address] = [...(ex.inbox[destination.address] ?? []), ...moving];
    return [`Moved ${moving.length} message(s) from ${source.address} to ${destination.address}.`];
  });
}
