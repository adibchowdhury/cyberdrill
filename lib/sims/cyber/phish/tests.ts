import assert from "node:assert/strict";
import { applyAction, normalizeBlockValue, runConsole, tokenize } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findPhishProject, hasCyberProject } from "../projects";
import { DNS_TXT, ENVELOPE_ADDRESS, ENVELOPE_DOMAIN, FORGED_IP, LINK_DOMAIN, MAILBOX_RULES, PROXY_LOG, RAW_HEADER, REAL_URL, SENDER_IP, SHOWN_URL, SUBJECT } from "./scenario";
import type { PhishAction, PhishState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL phish project: ${name}`);
    throw error;
  }
}

const project = findPhishProject("cybersecurity", "endpoint-and-host-security", "email-and-phishing-defence", "investigate-a-reported-phish");
assert.ok(project, "module 17 project is registered");
assert.ok(hasCyberProject("cybersecurity", "endpoint-and-host-security", "email-and-phishing-defence", "investigate-a-reported-phish"));

function run(actions: PhishAction[], from: PhishState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: PhishState) => project!.tasks.map((task) => task.check(state));
const cmd = (input: string): PhishAction => ({ type: "console.run", input });
const only = (index: number) => project!.tasks.map((_, i) => i === index);

const signsTask: PhishAction[] = ["urgency", "link-mismatch", "reply-mismatch", "unexpected-request", "generic-greeting"].map((id) => ({ type: "sign.toggle", id }));
const headerTask: PhishAction[] = [
  { type: "tool.open", tool: "header" },
  { type: "header.set", field: "connectingIp", value: SENDER_IP },
  { type: "header.set", field: "envelopeDomain", value: ENVELOPE_DOMAIN },
  { type: "header.set", field: "replyDomain", value: "example.org" },
  { type: "header.set", field: "linkDomain", value: LINK_DOMAIN },
];
const authTask: PhishAction[] = [
  cmd(`dig +short TXT ${ENVELOPE_DOMAIN}`),
  cmd("dig +short TXT _dmarc.example.com"),
  { type: "auth.set", field: "spf", value: "fail" },
  { type: "auth.set", field: "dkim", value: "none" },
  { type: "auth.set", field: "dmarc", value: "fail" },
  { type: "auth.set", field: "aligned", value: "no" },
  { type: "auth.set", field: "policy", value: "none" },
];
const containTask: PhishAction[] = [
  { type: "search.run", id: "subject" },
  { type: "purge.run", id: "subject" },
  { type: "block.add", kind: "url", value: `https://${LINK_DOMAIN}/verify?id=7Hq2` },
  { type: "block.add", kind: "sender", value: ENVELOPE_ADDRESS },
  { type: "block.add", kind: "ip", value: SENDER_IP },
];
const impactTask: PhishAction[] = [
  { type: "tool.open", tool: "logs" },
  { type: "handling.set", user: "ntaylor", value: "submitted" },
  { type: "handling.set", user: "kbanda", value: "clicked" },
  { type: "handling.set", user: "fwong", value: "reported" },
  ...["reset-password", "revoke-sessions", "remove-rule", "review-mfa"].map((id): PhishAction => ({ type: "account.toggle", id })),
];
const noticeText = `Warning: a message titled "${SUBJECT}" is going around. It is NOT from Payroll and the link goes to a fake site. If you got it, do not click anything. Use the Report Phishing button, then delete it. If you already clicked or typed a password, call the service desk now on ext. 1000.`;
const noticeTask: PhishAction[] = [{ type: "note.set", value: noticeText }];
const everything = [...signsTask, ...headerTask, ...authTask, ...containTask, ...impactTask, ...noticeTask];

test("scenario is internally consistent and uses reserved names", () => {
  assert.ok(RAW_HEADER.includes(`[${SENDER_IP}]`) && RAW_HEADER.includes(`[${FORGED_IP}]`));
  assert.ok(RAW_HEADER.includes(`Return-Path: <${ENVELOPE_ADDRESS}>`));
  assert.ok(RAW_HEADER.includes("spf=fail") && RAW_HEADER.includes("dkim=none") && RAW_HEADER.includes("dmarc=fail"));
  assert.ok(RAW_HEADER.includes(`Subject: ${SUBJECT}`));
  assert.ok(REAL_URL.includes(LINK_DOMAIN) && !SHOWN_URL.includes(LINK_DOMAIN));
  for (const ip of [SENDER_IP, FORGED_IP]) assert.ok(/^(192\.0\.2|198\.51\.100|203\.0\.113)\./.test(ip), "documentation address");
  for (const name of Object.keys(DNS_TXT)) assert.ok(/(^|\.)example\.(com|net|org)$/.test(name), name);
  // SPF for the envelope domain does not list the sending host, so SPF fails as the header says.
  assert.ok(!DNS_TXT[ENVELOPE_DOMAIN][0].includes(SENDER_IP));
  assert.ok(DNS_TXT["example.com"][0].includes(FORGED_IP), "the forged line borrows a genuine address");
  assert.ok(DNS_TXT["_dmarc.example.com"][0].includes("p=none"));
  // Only ntaylor submitted; the proxy and rule logs agree.
  assert.ok(PROXY_LOG.some((row) => row.user === "ntaylor" && row.method === "POST"));
  assert.ok(!PROXY_LOG.some((row) => row.user === "kbanda" && row.method === "POST"));
  assert.ok(MAILBOX_RULES.filter((rule) => rule.suspicious).length === 1);
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false]);
});

test("dig, nslookup and Resolve-DnsName answer like the real tools", () => {
  assert.deepEqual(runConsole("dig +short TXT mailer.example.net").lines, [`"v=spf1 ip4:203.0.113.77 -all"`]);
  assert.equal(runConsole("dig +short TXT _dmarc.example.com").ran, "txt:_dmarc.example.com");
  assert.ok(runConsole("dig TXT example.com").lines.some((line) => line.includes("ANSWER SECTION")));
  assert.ok(runConsole("dig TXT nope.example.com").lines[0].includes("NXDOMAIN"));
  assert.deepEqual(runConsole("dig +short TXT example-payroll.example.net").lines, [], "exists but has no TXT record");
  assert.ok(runConsole("dig +short MX example.com").lines[0].includes("mx.gateway.example"));
  assert.ok(runConsole("nslookup -type=TXT _dmarc.example.com").lines.join("\n").includes("p=none"));
  assert.ok(runConsole("nslookup -type=TXT nope.example.com").error);
  const resolve = runConsole("Resolve-DnsName -Name _dmarc.example.com -Type TXT");
  assert.ok(resolve.lines.join("\n").includes("v=DMARC1; p=none"));
  assert.equal(resolve.ran, "txt:_dmarc.example.com");
  assert.ok(runConsole("Resolve-DnsName -Name example-payroll.example.net -Type TXT").error);
});

test("console errors, help and clear", () => {
  assert.ok(runConsole("dig example.com").error, "needs a type");
  assert.ok(runConsole("dig +trace TXT example.com").error);
  assert.ok(runConsole("dig").error);
  assert.ok(runConsole("nslookup example.com").error);
  assert.ok(runConsole("Resolve-DnsName -Name example.com -Type A").error);
  assert.ok(runConsole("curl https://example.com").error);
  assert.ok(runConsole("help").lines.length > 3);
  assert.equal(runConsole("  ").lines.length, 0);
  assert.deepEqual(tokenize(`dig "a b" 'c'`), ["dig", "a b", "c"]);
  assert.equal(run([cmd("dig +short TXT example.com"), cmd("clear")]).console.length, 0);
});

test("each task completes only with the learner's real findings", () => {
  assert.deepEqual(done(run(signsTask)), only(0));
  assert.deepEqual(done(run(headerTask)), only(1));
  assert.deepEqual(done(run(authTask)), only(2));
  assert.deepEqual(done(run(containTask)), only(3));
  assert.deepEqual(done(run(impactTask)), only(4));
  assert.deepEqual(done(run(noticeTask)), only(5));
});

test("signs task: an invented sign or a missed one fails", () => {
  for (const id of ["spelling", "attachment", "ceo", "malware"]) assert.equal(done(run([...signsTask, { type: "sign.toggle", id }]))[0], false, id);
  assert.equal(done(run(signsTask.slice(1)))[0], false);
  assert.equal(done(run([...signsTask, { type: "sign.toggle", id: "spelling" }, { type: "sign.toggle", id: "spelling" }]))[0], true, "untick restores");
  assert.deepEqual(run([{ type: "sign.toggle", id: "unknown" }]).signs, []);
});

test("header task: trusting the forged Received line or the visible link text fails", () => {
  const forged = run(headerTask.map((a) => (a.type === "header.set" && a.field === "connectingIp" ? { ...a, value: FORGED_IP } : a)));
  assert.equal(done(forged)[1], false);
  const fromDomain = run(headerTask.map((a) => (a.type === "header.set" && a.field === "envelopeDomain" ? { ...a, value: "example.com" } : a)));
  assert.equal(done(fromDomain)[1], false, "the From domain is not the Return-Path");
  const shown = run(headerTask.map((a) => (a.type === "header.set" && a.field === "linkDomain" ? { ...a, value: "payroll.example.com" } : a)));
  assert.equal(done(shown)[1], false, "the shown text is not the destination");
});

test("auth task: needs both lookups and the right results", () => {
  assert.equal(done(run(authTask.filter((a) => a.type !== "console.run")))[2], false, "must look the records up");
  assert.equal(done(run(authTask.slice(1)))[2], false, "must look up the sender's SPF record");
  const passed = run(authTask.map((a) => (a.type === "auth.set" && a.field === "spf" ? { ...a, value: "pass" } : a)));
  assert.equal(done(passed)[2], false);
  const aligned = run(authTask.map((a) => (a.type === "auth.set" && a.field === "aligned" ? { ...a, value: "yes" } : a)));
  assert.equal(done(aligned)[2], false);
  const reject = run(authTask.map((a) => (a.type === "auth.set" && a.field === "policy" ? { ...a, value: "reject" } : a)));
  assert.equal(done(reject)[2], false, "the policy is p=none, which is why it was delivered");
});

test("contain task: needs a purge, a URL block and a sender block, and no overreach", () => {
  const purge = (id: string): PhishAction[] => [{ type: "search.run", id }, { type: "purge.run", id }];
  assert.equal(done(run([{ type: "purge.run", id: "subject" }, ...containTask.slice(2)]))[3], false, "cannot purge before searching");
  assert.equal(done(run(containTask.slice(2)))[3], false, "no purge");
  assert.equal(done(run(containTask.filter((a) => !(a.type === "block.add" && a.kind === "url"))))[3], false, "link domain not blocked");
  assert.equal(done(run(containTask.filter((a) => !(a.type === "block.add" && a.kind === "sender"))))[3], false, "sender not blocked");
  assert.equal(done(run([...purge("returnpath"), ...containTask.slice(2)]))[3], true, "the Return-Path search works as well");
  const broad = run([...containTask, ...purge("fromdomain")]);
  assert.equal(done(broad)[3], false, "purging every message from the company domain removes genuine mail");
  assert.equal(done(run([...containTask, { type: "block.add", kind: "domain", value: "example.com" }]))[3], false, "blocking your own domain");
  assert.equal(done(run([...containTask, { type: "block.add", kind: "sender", value: "payroll@example.com" }]))[3], false);
  const removed = run([...containTask, { type: "block.add", kind: "domain", value: "example.com" }, { type: "block.remove", index: 3 }]);
  assert.equal(done(removed)[3], true, "removing the mistake fixes it");
  assert.equal(done(run([...containTask.slice(0, 2), { type: "block.add", kind: "domain", value: `HTTPS://${LINK_DOMAIN}/` }, { type: "block.add", kind: "domain", value: ENVELOPE_DOMAIN }]))[3], true);
});

test("block values are normalised, de-duplicated and limited", () => {
  assert.equal(normalizeBlockValue("url", "HTTPS://Example-Payroll.example.net/verify?id=1"), LINK_DOMAIN);
  assert.equal(normalizeBlockValue("sender", "<Bounce@Mailer.Example.net>"), ENVELOPE_ADDRESS);
  const once = run([{ type: "block.add", kind: "ip", value: SENDER_IP }, { type: "block.add", kind: "ip", value: ` ${SENDER_IP} ` }]);
  assert.equal(once.blocks.length, 1);
  assert.equal(run([{ type: "block.add", kind: "ip", value: "  " }]).blocks.length, 0);
  assert.equal(run([{ type: "block.add", kind: "file", value: "x" }]).blocks.length, 0);
  assert.equal(run(Array.from({ length: 50 }, (_, i): PhishAction => ({ type: "block.add", kind: "domain", value: `d${i}.example.net` }))).blocks.length, 30);
  assert.equal(run([{ type: "block.remove", index: 4 }]).blocks.length, 0);
});

test("impact task: guessing who clicked, or over-reacting, fails", () => {
  const swap = run(impactTask.map((a) => (a.type === "handling.set" && a.user === "kbanda" ? { ...a, value: "submitted" } : a)));
  assert.equal(done(swap)[4], false, "a GET without a POST is a click, not a submission");
  assert.equal(done(run([...impactTask, { type: "account.toggle", id: "delete-mailbox" }]))[4], false);
  assert.equal(done(run([...impactTask, { type: "account.toggle", id: "reset-everyone" }]))[4], false);
  assert.equal(done(run(impactTask.filter((a) => !(a.type === "account.toggle" && a.id === "remove-rule"))))[4], false, "the hidden forwarding rule must go");
  assert.equal(done(run(impactTask.filter((a) => !(a.type === "tool.open"))))[4], false, "must open the logs");
  assert.equal(run([{ type: "handling.set", user: "stranger", value: "reported" }]).handling.stranger, undefined);
  assert.equal(run([{ type: "handling.set", user: "ntaylor", value: "guilty" }]).handling.ntaylor, "");
});

test("notice task: a short notice, a live link or a missing instruction fails", () => {
  const notice = (value: string) => done(run([{ type: "note.set", value }]))[5];
  assert.equal(notice("Do not click the payroll email."), false);
  assert.equal(notice(`${noticeText} See https://example.com/help`), false, "no live links");
  assert.equal(notice(noticeText.replace("service desk now on ext. 1000", "service desk now")), false, "no contact");
  assert.equal(notice(noticeText.replace(/Report Phishing button/, "delete button").replace("report", "tell")), false);
  assert.equal(notice(noticeText.replace(`"${SUBJECT}"`, "an email")), false, "must say what the message looks like");
  assert.equal(notice(noticeText), true);
});

test("inputs are validated and limited", () => {
  assert.equal(run([{ type: "auth.set", field: "spf", value: "maybe" }]).auth.spf, "");
  assert.equal(run([{ type: "auth.set", field: "aligned", value: "pass" }]).auth.aligned, "");
  assert.equal(run([{ type: "header.set", field: "x" as never, value: "y" }]).header.connectingIp, "");
  assert.equal(run([{ type: "tool.open", tool: "x" as never }]).tool, "mail");
  assert.equal(run([{ type: "search.run", id: "other" }]).searched.length, 0);
  assert.equal(run([{ type: "note.set", value: "x".repeat(9000) }]).note.length, 4000);
  assert.equal(run(Array.from({ length: 150 }, () => cmd("dig +short TXT example.com"))).console.length, 200);
});

test("the ticket submits only when every task passes, and only once", () => {
  assert.equal(run([...signsTask, { type: "ticket.submit", at: "2026-12-17T10:00:00Z" }]).completedAt, null);
  const submitted = run([...everything, { type: "ticket.submit", at: "2026-12-17T10:00:00Z" }]);
  assert.deepEqual(done(submitted), [true, true, true, true, true, true]);
  assert.equal(submitted.completedAt, "2026-12-17T10:00:00Z");
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "later" }).completedAt, "2026-12-17T10:00:00Z");
});

test("state survives a reload, is rejected when malformed, and resets", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, blocks: "no" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, auth: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber phish project: ${passed} tests passed`);
