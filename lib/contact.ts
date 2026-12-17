/**
 * Who runs CyberDrill and how to reach them, for the Contact page and the legal pages.
 * Decided by the owner on 2026-12-17: the business is named "CyberDrill", run by a sole proprietor in Texas,
 * with a dedicated public support inbox (never a personal address).
 */
export const OPERATOR = {
  name: "CyberDrill",
  description: "an individual sole proprietor based in Texas, United States",
  state: "Texas",
} as const;

/** Public inbox for support, privacy requests and legal notices. Swap here when the business email exists. */
export const SUPPORT_EMAIL = "itlabs.support@gmail.com";

export const supportMailto = (subject?: string) =>
  `mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
