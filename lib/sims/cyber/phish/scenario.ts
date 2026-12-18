/**
 * Module 17 scenario. Three staff at Example Co (example.com) reported one "payroll" email. All
 * names use example.com, example.net and example.org (RFC 2606) and addresses from the
 * documentation ranges (RFC 5737). The header layout follows the lesson's worked example.
 *
 * The truth of the case: the message came from 198.51.100.7, a host with no link to Example Co.
 * Its envelope sender is bounce@mailer.example.net, whose SPF record does not list that host, so
 * SPF fails. There is no DKIM signature. The visible From domain is Example Co's own example.com,
 * so DMARC fails alignment, but example.com publishes p=none, so the mail was still delivered.
 * A forged lower Received line claims the message came from Example Co's own relay.
 */
export const COMPANY = "Example Co";
export const OWN_DOMAIN = "example.com";
export const SUBJECT = "Action required: verify your bank details";
export const SENDER_IP = "198.51.100.7";
export const FORGED_IP = "192.0.2.10";
export const ENVELOPE_DOMAIN = "mailer.example.net";
export const ENVELOPE_ADDRESS = "bounce@mailer.example.net";
export const REPLY_DOMAIN = "example.org";
export const LINK_DOMAIN = "example-payroll.example.net";
export const SHOWN_URL = "https://payroll.example.com/verify";
export const REAL_URL = "https://example-payroll.example.net/verify?id=7Hq2";
export const SERVICE_DESK_EXT = "1000";

export const RAW_HEADER = `Return-Path: <${ENVELOPE_ADDRESS}>
Received: from host-198-51-100-7.example.net (host-198-51-100-7.example.net [${SENDER_IP}])
        by mail.example.com with ESMTPS; Tue, 15 Dec 2026 09:14:03 +0000
Received: from relay.example.com (relay.example.com [${FORGED_IP}])
        by host-198-51-100-7.example.net; Tue, 15 Dec 2026 09:13:58 +0000
Authentication-Results: mail.example.com;
        spf=fail smtp.mailfrom=${ENVELOPE_DOMAIN};
        dkim=none;
        dmarc=fail (p=none dis=none) header.from=${OWN_DOMAIN}
Message-ID: <20261215091358.7Hq2@${ENVELOPE_DOMAIN}>
Date: Tue, 15 Dec 2026 09:13:55 +0000
From: "Payroll Team" <payroll@${OWN_DOMAIN}>
Reply-To: <help.desk.payroll@${REPLY_DOMAIN}>
To: <ntaylor@${OWN_DOMAIN}>
Subject: ${SUBJECT}
X-Mailer: BulkSend 3.1
MIME-Version: 1.0
Content-Type: text/html; charset=utf-8`;

export const BODY_LINES = [
  "Dear colleague,",
  "",
  "We could not validate your bank details for the December payroll run.",
  "Your pay will be held unless you confirm them today.",
  "",
  "[Verify your bank details]",
  "",
  "Payroll Team",
];

/** The three people who reported it, and what the web proxy and mail system show for each. */
export type Person = { id: string; name: string; role: string };
export const PEOPLE: Person[] = [
  { id: "ntaylor", name: "Nia Taylor", role: "Accounts" },
  { id: "kbanda", name: "Kofi Banda", role: "Sales" },
  { id: "fwong", name: "Fen Wong", role: "Operations" },
];
export type Handling = "reported" | "clicked" | "submitted";
export const TRUE_HANDLING: Record<string, Handling> = { ntaylor: "submitted", kbanda: "clicked", fwong: "reported" };

export const PROXY_LOG = [
  { time: "09:19:41", user: "kbanda", method: "GET", url: `https://${LINK_DOMAIN}/verify?id=7Hq2`, status: "200", bytes: "5120" },
  { time: "09:27:12", user: "ntaylor", method: "GET", url: `https://${LINK_DOMAIN}/verify?id=7Hq2`, status: "200", bytes: "5120" },
  { time: "09:28:30", user: "ntaylor", method: "POST", url: `https://${LINK_DOMAIN}/verify`, status: "200", bytes: "312" },
  { time: "09:31:05", user: "ntaylor", method: "GET", url: "https://www.example.com/intranet", status: "200", bytes: "20480" },
];

export const MAILBOX_RULES = [
  { user: "ntaylor", name: "Archive receipts", created: "2025-03-11", action: "Move to folder Receipts", suspicious: false },
  { user: "ntaylor", name: "Sync", created: "2026-12-15 09:41", action: `Forward to ext.mailbox@${REPLY_DOMAIN}, then delete`, suspicious: true },
];

export const SIGN_IN_LOG = [
  { time: "09:12", user: "ntaylor", from: "192.0.2.44 (office)", result: "success" },
  { time: "09:36", user: "ntaylor", from: "203.0.113.90 (new location)", result: "success" },
  { time: "09:38", user: "kbanda", from: "192.0.2.51 (office)", result: "success" },
];

/** DNS answers. Anything else is NXDOMAIN or has no TXT record. */
export const DNS_TXT: Record<string, string[]> = {
  "example.com": ["v=spf1 ip4:192.0.2.10 include:_spf.mailprovider.example -all"],
  "_dmarc.example.com": ["v=DMARC1; p=none; rua=mailto:dmarc-reports@example.com"],
  "mailer.example.net": ["v=spf1 ip4:203.0.113.77 -all"],
  "_dmarc.mailer.example.net": [],
  "example-payroll.example.net": [],
  "example.org": ["v=spf1 include:_spf.mailprovider.example ~all"],
};
export const DNS_MX: Record<string, string> = { "example.com": "10 mx.gateway.example." };
export const KNOWN_NAMES = Object.keys(DNS_TXT);

/** Mailbox searches the gateway can run. `harmless` is the number of genuine messages that match. */
export type SearchId = "subject" | "returnpath" | "fromdomain";
export const SEARCHES: { id: SearchId; label: string; matches: number; genuine: number }[] = [
  { id: "subject", label: `Subject contains "verify your bank details"`, matches: 12, genuine: 0 },
  { id: "returnpath", label: `Return-Path domain is ${ENVELOPE_DOMAIN}`, matches: 12, genuine: 0 },
  { id: "fromdomain", label: `From domain is ${OWN_DOMAIN}`, matches: 1846, genuine: 1834 },
];

export const BLOCK_KINDS = ["sender", "domain", "url", "ip"] as const;
