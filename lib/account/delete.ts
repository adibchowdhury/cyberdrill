/** Rules for deleting an account, kept apart from the route so they can be tested. */

export type DeletableSubscription = { pro: boolean; cancelAtPeriodEnd: boolean } | null;

/**
 * A subscription that will still renew must be cancelled first, so deleting
 * the account never leaves a card being charged for an account that is gone.
 */
export function blockedBySubscription(subscription: DeletableSubscription) {
  return Boolean(subscription && subscription.pro && !subscription.cancelAtPeriodEnd);
}

/** The learner confirms by typing their email address; case and surrounding spaces do not matter. */
export function confirmationMatches(typed: unknown, email: string | null | undefined) {
  if (typeof typed !== "string" || !email) return false;
  return typed.trim().toLowerCase() === email.trim().toLowerCase();
}
