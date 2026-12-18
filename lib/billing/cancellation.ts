import { SUPPORT_EMAIL } from "../contact";

type Cancelling = { status: string; cancel_at_period_end: boolean; current_period_end: string | null };

/** A subscription that has been cancelled: set to end at the period end, or already ended. */
export function isCancelled(row: Pick<Cancelling, "status" | "cancel_at_period_end">) {
  return row.cancel_at_period_end || row.status === "canceled";
}

/**
 * What the webhook does about the cancellation email for a saved subscription:
 * "claim" (send one now), "clear" (the learner kept Pro, so a later
 * cancellation gets its own email) or "none". Only a cancelled subscription
 * that has not been confirmed yet is claimed.
 */
export function cancellationAction(row: Pick<Cancelling, "status" | "cancel_at_period_end">, notifiedAt: string | null): "claim" | "clear" | "none" {
  if (isCancelled(row)) return notifiedAt ? "none" : "claim";
  return notifiedAt ? "clear" : "none";
}

/** The date Pro access ends, for the email, or null when unknown. */
export function accessEndDate(periodEnd: string | null) {
  if (!periodEnd) return null;
  const date = new Date(periodEnd);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export type CancellationEmail = { subject: string; text: string };

/** Plain text confirmation. No tracking, no marketing. */
export function cancellationEmail(row: Pick<Cancelling, "status" | "current_period_end">): CancellationEmail {
  const date = accessEndDate(row.current_period_end);
  const ends =
    row.status === "canceled" && (!date || new Date(row.current_period_end as string) <= new Date())
      ? "Your CyberDrill Pro access has ended."
      : date
        ? `You keep Pro until ${date} (UTC). It will not renew, and you will not be charged again.`
        : "It will not renew, and you will not be charged again.";
  return {
    subject: "Your CyberDrill Pro subscription is cancelled",
    text: [
      "Hello,",
      "",
      "This confirms that your CyberDrill Pro subscription has been cancelled.",
      ends,
      "",
      "Your account and saved progress stay as they are, and free lessons remain open. You can subscribe again any time from the Pricing page.",
      "",
      `If you did not cancel, or you have a question, reply to this email or write to ${SUPPORT_EMAIL}.`,
      "",
      "CyberDrill",
    ].join("\n"),
  };
}

/** Email delivery through Resend's API. Off (null) until both settings exist. */
export function emailConfig(env: Record<string, string | undefined>) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!apiKey || !from || /[\r\n]/.test(from)) return null;
  return { apiKey, from };
}

export async function sendEmail(config: { apiKey: string; from: string }, to: string, email: CancellationEmail) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, to: [to], reply_to: SUPPORT_EMAIL, subject: email.subject, text: email.text }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  return response.ok;
}
