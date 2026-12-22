import { isProStatus } from "./billing/webhook";

/**
 * Phone alerts for the owner through ntfy. The messages are fixed text: ntfy is
 * an outside service, so nothing about the learner is ever sent to it.
 */
export const OWNER_ALERTS = {
  signup: { title: "New HackLynx sign-up", message: "Someone just created an account.", tags: "tada" },
  pro: { title: "New HackLynx Pro subscriber", message: "Someone just started a Pro subscription.", tags: "star" },
} as const;

/** How new an account must be for its sign-up to count, so asking for another confirmation email stays quiet. */
const NEW_ACCOUNT_MS = 60_000;

/** Where alerts go. Off (null) until NTFY_TOPIC is set; the topic name works like a password. */
export function ntfyConfig(env: Record<string, string | undefined>) {
  const topic = env.NTFY_TOPIC?.trim();
  if (!topic || !/^[A-Za-z0-9_-]{16,64}$/.test(topic)) return null;
  return { url: `https://ntfy.sh/${topic}` };
}

/**
 * Whether a sign-up made a new account. For an email that already has one,
 * Supabase returns a made-up user with no identities instead of an error.
 */
export function isNewAccount(user: { created_at: string; identities?: unknown[] } | null, nowMs: number) {
  if (!user || !user.identities?.length) return false;
  const created = Date.parse(user.created_at);
  return Number.isFinite(created) && nowMs - created < NEW_ACCOUNT_MS;
}

type Stored = { stripe_subscription_id: string; status: string };

/** Whether a saved subscription just turned Pro on, rather than renewing or changing. */
export function isNewPro(existing: Stored | null, next: Stored) {
  if (!isProStatus(next.status)) return false;
  return !existing || !isProStatus(existing.status);
}

/** Sends one alert. Never throws: a missed alert must not affect the learner. */
export async function notifyOwner(kind: keyof typeof OWNER_ALERTS) {
  const config = ntfyConfig(process.env);
  if (!config) return;
  const { title, message, tags } = OWNER_ALERTS[kind];
  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { Title: title, Tags: tags },
      body: message,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!response.ok) console.error(`Owner alert failed: ntfy answered ${response.status}`);
  } catch {
    console.error("Owner alert failed: could not reach ntfy");
  }
}
