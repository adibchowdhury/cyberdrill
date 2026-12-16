# Tax calendar and records

Written by Felix, the CPA agent. Felix is an AI, not a licensed CPA, and this is a general checklist, not tax advice. Check dates and rules with a licensed CPA or enrolled agent, because they depend on the owner's situation and the state they live in. This file holds no financial figures, and neither should anything else in this public repository.

## How CyberDrill's money is taxed (general picture)

- CyberDrill Pro is sold through Stripe Managed Payments. Stripe is the merchant of record: it collects and remits sales tax and VAT on the sale.
- What Stripe pays out to the owner is business income. For one owner with no company, it usually goes on Schedule C of their personal federal return, and self-employment tax usually applies. Ask a licensed professional to confirm.
- Costs of running the business (hosting, database, AI services, domain, software) are usually deductible business expenses. Keep the receipts.

## US federal dates

Estimated tax is usually paid quarterly when the owner expects to owe a meaningful amount for the year. If a date falls on a weekend or holiday, it moves to the next business day.

| Date | What | Felix mails the reminder |
|---|---|---|
| Jan 15 | Estimated tax payment for the last quarter of the previous year | Jan 1 |
| Late Jan to Mar | Stripe publishes the Form 1099-K for the previous year (when the owner's account meets the reporting threshold; check the current threshold with a professional) | Jan 31 |
| Apr 15 | Federal return due (or an extension request), and the first estimated payment of the year | Apr 1 |
| Jun 15 | Second estimated payment | Jun 1 |
| Sep 15 | Third estimated payment | Sep 1 |

The owner's state may also have income tax, estimated payments and a business registration. The owner should ask a licensed CPA what applies in their state.

## Records to keep

- One separate bank account used only for CyberDrill. Payouts go in, business costs come out. Do not mix personal spending into it.
- A receipt or invoice for every business expense, saved as a file (PDF or photo) with the date, vendor and what it was for.
- Stripe's monthly payout reports and the year-end Form 1099-K. Stripe Dashboard → Reports.
- Subscription and refund records stay in Stripe. The site does not need to copy them.
- Keep everything for at least 3 years after filing, or longer if a professional says so.

## Services whose bills to save

Vercel (hosting), Supabase (database and sign-in), Claude (the agents and this team), the domain registrar, and Stripe (its fees show on payout reports). See `docs/finance/costs.md` when it exists.

## When to ask a licensed professional

- Before the first estimated payment, to learn whether one is needed and how to calculate it.
- Whether to get an EIN (free from the IRS) so the owner's Social Security number is not used on forms.
- Whether to form an LLC or another company, and what it changes for taxes and liability.
- Anything about sales tax or VAT beyond what Managed Payments handles.
- Any letter from the IRS or a state tax agency.
- Choosing deductions such as home office, equipment or software.

## What Felix does each year

- Mails the owner a reminder two weeks before each date above, with the exact steps.
- Checks each run that the Stripe setup in `docs/finance/stripe-setup.md` is still right.
- Never files anything, pays anything or contacts a tax agency.
