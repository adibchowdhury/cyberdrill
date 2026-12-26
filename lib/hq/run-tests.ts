import { APPROVAL_WINDOW_MS, goesAheadAt, parseApproval } from "./approvals";
import { businessNumbers } from "./numbers";

let failed = 0;
let count = 0;
function check(name: string, ok: boolean) {
  count += 1;
  if (ok) return;
  failed += 1;
  console.error(`FAIL ${name}`);
}

const idea = (lane: string, asked: string) => `# An idea\nfrom: product-engineer\n${lane}\n${asked}\nstatus: proposed\n\nWhat happens: a thing`;
const asked = "2026-12-26T14:00:00Z";
const at = Date.parse(asked);

check("a 48-hour idea goes ahead two days after the owner was told", goesAheadAt(parseApproval(idea("lane: 48-hours", `asked: ${asked}`))) === at + APPROVAL_WINDOW_MS);
check("the clock does not run before the owner was told", goesAheadAt(parseApproval(idea("lane: 48-hours", "asked: not yet"))) === null);
check("an idea that needs a yes never goes ahead by itself", goesAheadAt(parseApproval(idea("lane: needs-yes", `asked: ${asked}`))) === null);
check("an idea with no lane waits for a yes", goesAheadAt(parseApproval(idea("for: site-health", `asked: ${asked}`))) === null);
check("an unknown lane waits for a yes", parseApproval(idea("lane: 24-hours", `asked: ${asked}`)).lane === "needs-yes");
check("an empty lane does not read the next line", parseApproval(idea("lane:", "48-hours")).lane === "needs-yes");
check("Windows line endings read the same", goesAheadAt(parseApproval(idea("lane: 48-hours", `asked: ${asked}`).replace(/\n/g, "\r\n"))) === at + APPROVAL_WINDOW_MS);

const now = Date.parse("2026-12-26T12:00:00Z");
const numbers = businessNumbers(
  {
    signups: ["2026-12-26T11:00:00Z", "2026-12-24T12:00:00Z", "2026-11-01T12:00:00Z"],
    learnersWeek: 2,
    subscriptions: [
      { status: "active", price_id: "price_m" },
      { status: "past_due", price_id: "price_m" },
      { status: "active", price_id: "price_y" },
      { status: "canceled", price_id: "price_m" },
      { status: "incomplete", price_id: "price_y" },
    ],
  },
  { monthly: 9.99, yearly: 99, yearlyId: "price_y" },
  now,
);
check("sign-ups are counted by day, by week and in all", numbers.signupsDay === 1 && numbers.signupsWeek === 2 && numbers.accounts === 3);
check("only paid subscriptions count", numbers.subscribers === 3);
check("a yearly plan counts as a twelfth of its price", numbers.monthlyIncome === 28.23);
check("no subscribers means no income", businessNumbers({ signups: [], learnersWeek: 0, subscriptions: [] }, { monthly: 9.99, yearly: 99, yearlyId: undefined }, now).monthlyIncome === 0);

if (failed) process.exit(1);
console.log(`hq: ${count} cases passed`);
