# Stripe setup checklist

Written by Felix (`cpa`), an AI accountant, not a licensed CPA. Stripe's Dashboard changes its layout from time to time: if a menu name below has moved, search the Dashboard for the setting's name. Check anything tax- or legal-related with a licensed professional.

No figures belong in this file. Amounts below are CyberDrill's published list prices from `lib/pricing.ts`.

Do everything in **test mode** first (the "Test mode" switch in the Dashboard), then repeat the product, prices and portal in live mode when the owner is ready to launch.

## 1. Account

- [ ] A separate Stripe account for CyberDrill exists (Dashboard → account name menu → New account) and is activated.
- [ ] Business details are filled in truthfully (Settings → Business → Business details). Ask a licensed CPA or attorney first if unsure whether to form an LLC or get an EIN.
- [ ] **Managed Payments** is on (Settings → Payments → Managed Payments, or search "Managed Payments"). Stripe is then the seller of record and collects and remits sales tax and VAT. Stripe reviews the business before approving.
- [ ] Two-step authentication is on for the owner's login (Settings → Personal details → Security).

## 2. Product and prices

- [ ] Product **CyberDrill Pro** exists (Product catalog → Add product). Name and description match the pricing page.
- [ ] Monthly price: the monthly amount in `lib/pricing.ts`, USD, recurring every 1 month.
- [ ] Yearly price: the yearly amount in `lib/pricing.ts`, USD, recurring every 1 year.
- [ ] Tax behavior on both prices follows Managed Payments' guidance (usually exclusive of tax).
- [ ] A wrong price is **archived**, never deleted, and a new one is created.
- [ ] The two price ids (`price_...`) go to the owner, who adds them in Vercel as `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`. Price ids are not secret, but still keep them out of the repository.
- [ ] If list prices ever change, change `lib/pricing.ts`, the pricing page and the Terms together (Nadia, `legal-counsel`, reviews), then add new Stripe prices.

## 3. Customer portal

Settings → Billing → Customer portal.

- [ ] Customers can **cancel subscriptions**, set to cancel at the **end of the billing period** (no immediate cancellation, no refund prorations).
- [ ] Customers can **switch plans** between CyberDrill Pro monthly and yearly.
- [ ] Customers can **update payment methods**.
- [ ] Invoice history is visible.
- [ ] Business information (name, links to the Terms and Privacy policy) is filled in.
- [ ] Default return link points to the CyberDrill dashboard.

## 4. Emails

Settings → Billing → Subscriptions and emails.

- [ ] Email customers about successful payments (receipts).
- [ ] Failed-payment emails and retries are on (Smart Retries).
- [ ] Upcoming-renewal reminders are on.
- [ ] Emails come from a CyberDrill-branded name (Settings → Branding: name, icon, colors).

## 5. Statement descriptor

- [ ] Settings → Business → Public details: statement descriptor reads **CYBERDRILL**, so cardholders recognize the charge and do not dispute it.

## 6. Checkout

- [ ] Stripe-hosted Checkout is used (no card fields on CyberDrill's own pages).
- [ ] Success and cancel return URLs point at CyberDrill pages (set in code by Jordan, `accounts-ux`).
- [ ] The terms of service link is set (Settings → Public details) and the no-refunds, cancel-anytime wording matches the Terms.

## 7. Webhooks

- [ ] A webhook endpoint exists for the address Jordan mails the owner, listening to the subscription and invoice events Jordan names.
- [ ] Its signing secret goes to Vercel as `STRIPE_WEBHOOK_SECRET`. Never paste it in chat or the repository.
- [ ] Developers → Webhooks shows no failing deliveries (check each run once live).

## 8. Payouts and records

- [ ] Payouts go to a **business** bank account kept separate from personal money (Settings → Business → Bank accounts and currencies).
- [ ] Payout schedule is set to the owner's preference.
- [ ] Tax contact details and any tax forms Stripe asks for are completed (a 1099-K arrives in January if Stripe's thresholds are met).
- [ ] Downloads of monthly reports (Reports) are saved privately, not in this repository.

## 9. Keys

- [ ] Secret keys stay in Vercel's environment settings only.
- [ ] Felix's restricted key (`STRIPE_CPA_KEY`) lives only in his own cloud environment. See the owner mail on creating it.
- [ ] Test-mode keys are used until launch; live keys are added only when the owner decides.

## What Felix does and never does

Felix may read the Stripe account with a restricted key, and create or update the CyberDrill Pro product, prices and portal configuration. He never refunds, cancels, charges, moves money, touches payouts, bank details, tax registrations or Managed Payments settings: those are the owner's.
