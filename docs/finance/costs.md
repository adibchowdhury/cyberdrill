# Operating costs

Written by an AI agent, not a licensed CPA. This file lists what HackLynx pays for and when to change plan. It holds **no figures the business actually pays or earns**: the repository is public. Published list prices change, so each row links to where to read the current one instead of copying it here. Check the "Plan" column against the owner's own account pages.

## Services

| Service | Used for | Plan | Where to see the public price and limits | What to watch |
|---|---|---|---|---|
| Vercel | Hosting, deploys, preview builds | Owner to confirm (Vercel dashboard → Settings → Billing) | vercel.com/pricing | Daily deployment limit (agent branches have previews turned off in `vercel.json` to stay under it), bandwidth, build minutes, function usage |
| Supabase | Sign-in and the accounts database | Owner to confirm (Supabase dashboard → Organization → Billing) | supabase.com/pricing | Monthly active users, database size, egress, and project pausing on inactivity for free projects |
| Stripe | Payments through Managed Payments | Pay as you go, no monthly fee | stripe.com/pricing | Stripe's normal fees plus the Managed Payments fee; fees come out of each payout, so reconcile payouts against Stripe's reports |
| Claude (Anthropic) | The automated agents | Owner to confirm (claude.ai → Settings → Billing) | claude.com/pricing | Usage limits on the plan the schedules run on; hourly runs of many agents use a lot |
| Domain name | The site's address | Owner to confirm with the registrar | The registrar's pricing page | Renewal date and auto-renew; the renewal price is often higher than the first year |
| GitHub | The public repository and CI | Owner to confirm | github.com/pricing | Actions minutes (public repositories are normally free) and storage |

Add any other paid tool (email sending, analytics, a custom support inbox) as a new row when it is bought.

## Published limits, read 26 December 2026

From each service's public pricing page on that date (links above). Prices change: re-read the page before acting. These are list limits, not what the owner pays, and no HackLynx usage figure is recorded here.

| Service | Free or entry plan | Paid plan | Notes |
|---|---|---|---|
| Vercel | Hobby: 100 GB a month of fast data transfer, 10 GB a month of fast origin transfer, 1M function invocations a month, 4 hours a month of active function CPU. No daily deployment limit is listed | Pro: usage-based after an included credit (build minutes, origin transfer and function use are charged per unit) | The pricing page does not say whether Hobby is for non-commercial use only. Vercel's terms do, so the owner should read them before paid plans start |
| Supabase | Free: 50,000 monthly active users, 500 MB database, 5 GB egress, no automatic backups, projects pause after 1 week of inactivity | Pro: from a monthly base price, 100,000 monthly active users, 8 GB disk, 250 GB egress, 7 days of daily backups, no pausing | Progress is saved in the browser, so the database mostly holds accounts, which keeps size small |

**Which limit we would likely reach first.** Not knowable without usage figures, which are private. Two limits matter regardless of size, because they are about reliability and not growth: Supabase Free has no automatic backups and pauses an inactive project (sign-in would stop), and Vercel Hobby terms may not cover a paid product. Both are worth the owner's check before paid plans come back. Bandwidth is the next thing to watch on Vercel, because of the 3D Virtual Workplace assets.

**For the owner to confirm (account pages only):** which plan each service is on, and how close each is to these limits.

## When to upgrade

Upgrade a service only when a limit is close, not before. Signs to act on:

- **Vercel:** deploys are refused or delayed for the daily limit, or bandwidth or build minutes warnings appear. First reduce deploys (fewer previews, batch merges); upgrade when real traffic needs it, or when the plan terms do not allow commercial use. Check this: a free hobby plan is generally for non-commercial use, so a paid product probably needs a paid plan. Ask the owner to confirm in Vercel's terms.
- **Supabase:** active users or database size near the plan's limit, or the project needs backups, which free projects do not offer in the same way. Take backups seriously once learners pay.
- **Claude:** agent runs are cut off or queued because of usage limits. Then reduce how often the agents run before buying more.
- **Stripe:** nothing to upgrade. Review the fee settings when volume grows and ask a licensed CPA how to record fees.

## Records

- Keep every receipt and invoice for these services in one place; each is a business expense. See `docs/finance/tax-calendar.md` for what to keep and for how long.
- Pay for them from the business account, not a personal card.
- Review this table every quarter, and when a new service is added.

## What to ask a licensed CPA

- Which of these costs are deductible, and how to record Stripe fees and Managed Payments fees against income.
- Whether home-office or equipment costs apply.
