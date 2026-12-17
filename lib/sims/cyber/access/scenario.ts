import type { PermissionId, RoleId } from "./types";

/** Northfield Supplies is fictional. Addresses use the documentation ranges (RFC 5737). */
export const COMPANY = "Northfield Supplies";
export const SHARED_ACCOUNT = "finance-shared";

export type Finding = {
  id: string;
  title: string;
  detail: string;
  /** Ratings the lessons support for this finding. */
  accepted: ("high" | "medium" | "low")[];
};

export const FINDINGS: Finding[] = [
  {
    id: "shared",
    title: "One shared account, finance-shared, is used by four people in Finance",
    detail: "Its password is on a sticky note and in a team chat. The log cannot say which person did what, and it has never been changed when someone left.",
    accepted: ["high"],
  },
  {
    id: "no-mfa",
    title: "The VPN and the web mail login ask for a password only",
    detail: "Anyone with a valid password can sign in from anywhere on the internet. There is no second factor.",
    accepted: ["high"],
  },
  {
    id: "reuse",
    title: "11 staff use their work password on other websites; 3 of those passwords appear in a published breach list",
    detail: "Credential stuffing against the VPN is likely to work for those accounts. The sign-in log shows a spraying pattern against many accounts.",
    accepted: ["high"],
  },
  {
    id: "leavers",
    title: "14 accounts belong to people who left in the last year and are still enabled",
    detail: "Nobody runs an access review. Several of these accounts still belong to the Finance groups.",
    accepted: ["high", "medium"],
  },
  {
    id: "printer",
    title: "The office printers' web consoles still use the default administrator password",
    detail: "The consoles are reachable only from the office network and hold no company documents.",
    accepted: ["medium", "low"],
  },
  {
    id: "rotation",
    title: "Passwords must be changed every 60 days and must contain a capital letter, a number and a symbol",
    detail: "Help desk calls about forgotten passwords are common, and many staff add a month name to the same base word.",
    accepted: ["medium", "low"],
  },
];

export type LogEntry = { time: string; user: string; source: string; app: string; result: "Success" | "Failure"; mfa: string };

/** An excerpt of the identity provider's sign-in log for 15 December 2026 (UTC). */
export const SIGN_IN_LOG: LogEntry[] = [
  { time: "2026-12-15 01:58:03", user: "a.ruiz", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:09", user: "b.ortiz", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:15", user: "c.park", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:21", user: "d.shah", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:27", user: "e.mensah", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:33", user: "f.novak", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:39", user: "g.larsen", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 01:58:45", user: "h.omar", source: "198.51.100.77", app: "VPN", result: "Success", mfa: "none required" },
  { time: "2026-12-15 01:58:51", user: "i.walsh", source: "198.51.100.77", app: "VPN", result: "Failure", mfa: "none required" },
  { time: "2026-12-15 08:31:12", user: "finance-shared", source: "192.0.2.15", app: "Web mail", result: "Success", mfa: "none required" },
  { time: "2026-12-15 09:02:40", user: "finance-shared", source: "192.0.2.18", app: "Web mail", result: "Success", mfa: "none required" },
  { time: "2026-12-15 14:47:55", user: "finance-shared", source: "192.0.2.15", app: "Payments portal", result: "Success", mfa: "none required" },
  { time: "2026-12-15 23:12:09", user: "finance-shared", source: "203.0.113.64", app: "Web mail", result: "Success", mfa: "none required" },
  { time: "2026-12-15 23:13:31", user: "finance-shared", source: "203.0.113.64", app: "Payments portal", result: "Success", mfa: "none required" },
  { time: "2026-12-15 08:44:20", user: "k.tan", source: "192.0.2.31", app: "VPN", result: "Success", mfa: "none required" },
];

export type MfaMethod = { id: string; label: string };
export const MFA_METHODS: MfaMethod[] = [
  { id: "sms", label: "SMS or voice code (can be intercepted or redirected by SIM swapping)" },
  { id: "email", label: "Code sent by email (only as safe as the mailbox)" },
  { id: "totp", label: "One-time code from an authenticator app (TOTP)" },
  { id: "push", label: "Push approval with number matching and location shown" },
  { id: "fido2", label: "FIDO2 security key or passkey (phishing-resistant)" },
];

export type MfaScenario = { id: string; title: string; detail: string; options: MfaMethod[]; accepted: string[] };

const emergency: MfaMethod[] = [
  { id: "same", label: "The same MFA policy as everyone, with the phone's number held by the administrator" },
  { id: "breakglass", label: "Excluded from the MFA policy; a long random password kept offline; an alert on every sign-in" },
  { id: "delete", label: "No emergency account; rely on a normal administrator signing in" },
];
const legacy: MfaMethod[] = [
  { id: "allow", label: "Leave the old mail protocols (IMAP and POP with a password) open for old devices" },
  { id: "block", label: "Block the legacy protocols that cannot ask for MFA" },
];

export const MFA_SCENARIOS: MfaScenario[] = [
  { id: "admin", title: "Domain, cloud and mail administrators", detail: "Five accounts that can change any setting or read any mailbox.", options: MFA_METHODS, accepted: ["fido2"] },
  { id: "vpn", title: "Remote access: the VPN for all 180 staff", detail: "The VPN is the front door that the spraying attempt in the log was aimed at.", options: MFA_METHODS, accepted: ["totp", "push", "fido2"] },
  { id: "mail", title: "Web mail and the payments portal", detail: "Reached from anywhere, and the portal can release payments.", options: MFA_METHODS, accepted: ["totp", "push", "fido2"] },
  { id: "legacy", title: "Old mail protocols (IMAP and POP with a password)", detail: "Used by a few old scanners and phones. They cannot ask for a second factor.", options: legacy, accepted: ["block"] },
  { id: "emergency", title: "The emergency (break-glass) administrator account", detail: "Needed if the identity provider or the MFA service is down.", options: emergency, accepted: ["breakglass"] },
];

export const PERMISSIONS: { id: PermissionId; label: string }[] = [
  { id: "payroll.view", label: "View payroll runs" },
  { id: "payroll.edit", label: "Edit and submit payroll runs" },
  { id: "invoices.view", label: "View supplier invoices" },
  { id: "invoices.enter", label: "Enter supplier invoices" },
  { id: "payments.request", label: "Request a payment" },
  { id: "payments.approve", label: "Approve a payment" },
  { id: "users.reset", label: "Reset a user's password" },
  { id: "users.admin", label: "Create and disable user accounts" },
  { id: "servers.admin", label: "Administer servers" },
  { id: "tickets.manage", label: "Manage help desk tickets" },
];

export type RoleDef = { id: RoleId; name: string; job: string; needs: PermissionId[] };

/** What each job needs, and nothing more (least privilege and separation of duties). */
export const ROLES: RoleDef[] = [
  { id: "payroll-clerk", name: "Payroll Clerk", job: "Prepares and submits the monthly payroll run.", needs: ["payroll.view", "payroll.edit"] },
  { id: "ap-clerk", name: "Accounts Payable Clerk", job: "Enters supplier invoices and requests payment for them. Cannot approve.", needs: ["invoices.view", "invoices.enter", "payments.request"] },
  { id: "approver", name: "Payment Approver", job: "Checks invoices and approves payments that someone else requested.", needs: ["invoices.view", "payments.approve"] },
  { id: "help-desk", name: "Help Desk", job: "Answers tickets and resets forgotten passwords. Does not create or remove accounts.", needs: ["tickets.manage", "users.reset"] },
  { id: "it-admin", name: "IT Administrator", job: "Creates and disables accounts and looks after the servers.", needs: ["users.admin", "servers.admin"] },
];

export type Person = { id: string; name: string; job: string; role: RoleId };

/** The four people who share the finance-shared account. */
export const PEOPLE: Person[] = [
  { id: "ana", name: "Ana Ruiz", job: "Enters supplier invoices and asks for them to be paid", role: "ap-clerk" },
  { id: "ben", name: "Ben Ortiz", job: "Runs the monthly payroll", role: "payroll-clerk" },
  { id: "chloe", name: "Chloe Park", job: "Approves the payments Ana asks for", role: "approver" },
  { id: "dev", name: "Dev Shah", job: "Enters supplier invoices and asks for them to be paid", role: "ap-clerk" },
];

export type SsoStatement = { id: string; label: string; valid: boolean };
export const SSO_STATEMENTS: SsoStatement[] = [
  { id: "central-mfa", label: "Benefit: MFA and conditional access can be enforced in one place", valid: true },
  { id: "fewer-passwords", label: "Benefit: staff have fewer passwords to remember or reuse", valid: true },
  { id: "leaver", label: "Benefit: disabling a leaver at the identity provider cuts off every connected application", valid: true },
  { id: "spof", label: "Risk: the identity provider becomes a single point of failure and a high-value target", valid: true },
  { id: "side-door", label: "Risk: local application accounts left enabled beside SSO skip the MFA", valid: true },
  { id: "consent", label: "Risk: users can be tricked into granting a malicious app access (OAuth consent phishing)", valid: true },
  { id: "no-mfa", label: "With SSO the identity provider no longer needs MFA", valid: false },
  { id: "oauth-auth", label: "OAuth 2.0 on its own proves who the user is", valid: false },
  { id: "password-only", label: "Resetting a compromised user's password is enough; active sessions can stay", valid: false },
];
