/**
 * Who runs HackLynx and how to reach them, for the Contact page and the legal pages.
 * Decided by the owner on 2026-12-17 (renamed from CyberDrill to HackLynx on 2026-12-21): the business is named "HackLynx", run by a sole proprietor in Texas,
 * with a dedicated public support inbox (never a personal address).
 */
export const OPERATOR = {
  name: "HackLynx",
  description: "an individual sole proprietor based in Texas, United States",
  state: "Texas",
} as const;

/** Public inbox for support, privacy requests and legal notices. Swap here when the business email exists. */
export const SUPPORT_EMAIL = "itlabs.support@gmail.com";

export const supportMailto = (subject?: string) =>
  `mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
