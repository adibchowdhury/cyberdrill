/** The owner's private numbers, worked out from rows read on the server. No imports, so the tests can run it alone. */
const DAY = 86_400_000;
/** A subscription in one of these states is being paid for. */
const PAYING = new Set(["active", "past_due"]);

export type BusinessNumbers = {
  accounts: number;
  signupsDay: number;
  signupsWeek: number;
  /** Learners whose saved progress changed in the last seven days. */
  learnersWeek: number;
  subscribers: number;
  /** Monthly recurring income in dollars, before fees and tax; a yearly plan counts as a twelfth. */
  monthlyIncome: number;
};

export function businessNumbers(
  rows: { signups: string[]; learnersWeek: number; subscriptions: { status: string; price_id: string | null }[] },
  prices: { monthly: number; yearly: number; yearlyId: string | undefined },
  now: number,
): BusinessNumbers {
  const since = (ms: number) => rows.signups.filter((at) => now - Date.parse(at) < ms).length;
  const paying = rows.subscriptions.filter((row) => PAYING.has(row.status));
  const yearly = prices.yearlyId ? paying.filter((row) => row.price_id === prices.yearlyId).length : 0;
  return {
    accounts: rows.signups.length,
    signupsDay: since(DAY),
    signupsWeek: since(7 * DAY),
    learnersWeek: rows.learnersWeek,
    subscribers: paying.length,
    monthlyIncome: Math.round(((paying.length - yearly) * prices.monthly + (yearly * prices.yearly) / 12) * 100) / 100,
  };
}
