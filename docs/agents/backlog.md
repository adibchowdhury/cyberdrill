# Agent backlog

The owner writes and orders this file. Agents take the first unchecked item in their section that has no open pull request (see `docs/agents/conventions.md`). To change priorities, reorder or add items here and merge the change to `main`.

## Launch

The target for the first paid version of CyberDrill, set by the owner on 2026-12-15. Every agent works on launch items in its own section before anything else; the sections below are already ordered that way.

**Release date: Monday, January 18, 2027 (Chicago), at the latest.** The owner decided on 2026-12-16 that CyberDrill Pro opens, and the site launches, as soon as payments work, which may be before this date. Content keeps growing after launch. If launch work is not done by the content freeze, the unfinished modules and projects become Coming Soon; the date does not move later.

| Date | Milestone |
|---|---|
| Mon Jan 4 | The owner has chosen plans and prices and set up the payment provider; subscription work starts |
| Mon Jan 11 | **Content freeze.** Launch lessons, diagrams and simulations merged. After this, agents fix problems in launch content only; nothing new goes in |
| Fri Jan 15 | Subscriptions, saved progress and Terms and Privacy done; final checks of every launch page |
| Mon Jan 18 | **Public release** at the latest; it happens as soon as payments work |

**In the first version**
- All five paths, each with its own curriculum developer:
  - Windows Administration phases 1 to 3 (modules 1 to 35) and Network Engineering phases 1 and 2 (modules 1 to 14): every lesson written, with its diagrams, fact-checked.
  - Linux Administration, Cybersecurity and Cloud Administration: the curriculum designed and approved by the owner, then at least phase 1 written in full. Each developer keeps going into phase 2 if the pace allows.
- A working simulation for every Windows project in modules 1 to 35 that can honestly be done in the simulated Windows Server (listed in the Simulator section).
- Working projects for the launch modules of the other four paths, built by their simulator engineers (the Network, Linux, Cyber and Cloud simulator sections), as many as are ready by the content freeze. Any project that is not ready, or cannot honestly be simulated, stays a planned task with honest copy.
- Everything after those phases, and the other paths, stays Coming Soon.
- The launch modules are marked `"launch": true` in each curriculum JSON; the owner's Launch Progress app counts those (a path with none marked counts its phase 1). Keep the marks in step with this list.
- Accessibility, page titles, sitemap and security reviews of sign-in done.
- Every launch module has at least one diagram (its lesson file embeds `{{visual:<id>}}`), in every path.

**Only the owner (with Claude) can do the work in "Owner launch work" below**: decisions, payments, subscriptions and accounts. No agent takes those items.

## Owner launch work

When an item is ticked, end it with `(done YYYY-MM-DD)`. The owner's Launch Progress app forecasts the launch date from how fast these items get done.

Everything the launch needs beyond the curricula and simulations. An item tagged with an agent id (`[accounts-ux]`, `[legal-counsel]`) is that agent's: only it takes the item. **Untagged items are the owner's manual setup** (accounts, keys, environment variables, dashboard settings): no agent takes them, and the secretary keeps them on the owner's to-do list with steps. Rosa and Nadia review the pull requests. Tick an item when its pull request is merged or the decision is made. The Launch Progress app counts this section.

**Decisions (by Mon Jan 4)**
- [x] Review and merge the Linux Administration, Cybersecurity and Cloud Administration curricula. (done 2026-12-16)
- [x] Choose the plans and prices: one plan, CyberDrill Pro, at $9.99 a month or $99 a year (done 2026-12-16).
- [x] No free trial and no launch offer: the free tier is the trial (done 2026-12-16).
- [x] Free tier: phase 1 of every path (its lessons, diagrams, projects and simulations) is free; everything after phase 1 needs Pro (done 2026-12-16).
- [x] Payment provider: Stripe Managed Payments, so Stripe is the seller of record and handles sales tax, VAT, fraud and chargebacks; checkout uses Stripe's hosted Checkout (done 2026-12-16).
- [x] A free account is needed for everything: signed-out visitors cannot open path, module, lesson or project pages (done 2026-12-16).
- [x] The Interview Academy is all Pro (done 2026-12-16).
- [x] Refunds: cancel anytime, no refunds; Pro stays active until the end of the period already paid (done 2026-12-16).
- [x] Sales tax is added on top of the $9.99 and $99 prices where it applies (Stripe prices are tax-exclusive); Stripe Managed Payments collects it (done 2026-12-16).
- [x] Open a separate Stripe account for CyberDrill under your existing Stripe login, activate it and turn on Managed Payments (done 2026-12-16; Stripe's "Get Stripe Verified" step is still optional and open).
- [x] Create Felix's restricted Stripe test key and a separate cloud environment for him, with the key as a network secret for `api.stripe.com` (not an environment variable), and move Felix's schedule onto it (done 2026-12-16).
- [x] In Vercel, add the Stripe test key for checkout, `STRIPE_SECRET_KEY` (done 2026-12-16).
- [x] Stripe webhooks (sandbox for Preview, live for Production) to `/api/stripe/webhook`, with `STRIPE_WEBHOOK_SECRET` and `SUPABASE_SECRET_KEY` in Vercel (done 2026-12-16).

**Payments and subscriptions (by Fri Jan 15)**
- [x] Pricing page: CyberDrill Pro at $9.99 a month or $99 a year, what it includes, and what is free. Its Pro button says "Coming soon" until checkout works. (done 2026-12-16)
- [x] Mark each module free or Pro in every curriculum (`"tier"`): phase 1 free, everything after it Pro. (done 2026-12-16)
- [x] Sign-in gate: signed-out visitors cannot open path, module, lesson or project pages; they are sent to log in, then back. Only the public pages are in the sitemap. The /projects catalog shows them titles only. (done 2026-12-16)
- [x] [accounts-ux] Checkout: from the pricing page to a paid subscription, using Stripe's hosted Checkout with Managed Payments. With test keys on the live site only the owner's accounts can check out. (done 2026-12-16 in the owner's session with Claude)
- [x] [cpa] Create the CyberDrill Pro product, its monthly and yearly prices and the customer portal in Stripe test mode, matching `lib/pricing.ts`, and mail the owner the two price ids to add in Vercel as `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`. (done 2026-12-16; the owner added both in Vercel)
- [x] [accounts-ux] Subscription records: the Stripe webhook (`app/api/stripe/webhook`) keeps each account's plan, status and renewal date in `public.subscriptions`. (done 2026-12-16 in the owner's session with Claude)
- [x] Paywall on paid lessons: a free account sees a Pro notice instead of the lesson; phase 1 stays open. Pro is decided in `lib/access.ts`. (done 2026-12-16)
- [x] Paywall on paid simulations and projects. (done 2026-12-16)
- [x] Paywall on the Interview Academy (all Pro). (done 2026-12-16)
- [ ] Add your own account id (and any reviewers') to `CYBERDRILL_PRO_USER_IDS` in Vercel's environment settings, so you can open Pro content before subscriptions exist. Your id is on the Supabase Authentication page; never put it in the repository.
- [x] [accounts-ux] Make `lib/access.ts` also give Pro to accounts with an active subscription. (done 2026-12-16 in the owner's session with Claude)
- [x] [accounts-ux] Pricing page: turn the Pro button into checkout, with the automatic-renewal notice. (done 2026-12-16 in the owner's session with Claude)
- [x] [accounts-ux] Pricing page: say the prices are plus applicable sales tax or VAT, calculated at checkout (done 2026-12-16 in the owner's session with Claude). [legal-counsel] makes the Terms say the same.
- [x] [accounts-ux] Billing in the account: the dashboard shows the plan, and Manage billing opens Stripe's customer portal to change the card, switch plan or cancel. (done 2026-12-16 in the owner's session with Claude)
- [ ] [accounts-ux] Emails for a new subscription, a receipt and a failed payment (from the provider or Supabase).
- [x] [accounts-ux] Tests for free, paid, cancelled and past-due accounts, in the provider's test mode. (done 2026-12-17: unit cases in `lib/auth/run-billing-tests.ts`; a full test purchase passed in the sandbox)
- [x] Switch to live keys (done 2026-12-16). A full test purchase passed in the sandbox; live checkout pages for both prices were checked without paying. **Check the first real subscription**: its live webhook delivery succeeds and `public.subscriptions` gets the row.

**Accounts (by Fri Jan 15)**
- [x] [accounts-ux] Save learner progress to the account in Supabase, and bring over existing browser progress at the first sign-in, so it follows the learner to every device. (PR #302; migration applied 2026-12-16)
- [x] [accounts-ux] Dashboard shows the learner's plan and their progress from the account.
- [x] [accounts-ux] Delete the account and its data from the account page.

**Legal (by Fri Jan 15)**
- [x] [legal-counsel] Update the Terms for paid subscriptions: billing, renewal, cancellation and refunds. (done 2026-12-16)
- [x] [legal-counsel] Update the Privacy page: the payment provider, and what is stored about each account. (done 2026-12-16)

## Accounts and UX

- [ ] Read the Supabase security and performance advisors and fix every warning in the CyberDrill project with a reviewed migration (row level security on every table learners' data is in).
- [ ] Walk the journey from the homepage to sign-up, email confirmation and the first phase 1 lesson on a phone and a desktop; fix what is confusing or broken.
- [ ] When a free account reaches Pro content, the lock explains what Pro adds and how to get back to free lessons, with no dead ends.
- [x] Friendly errors and empty states for every account page: wrong password, expired reset link, unconfirmed email, no progress yet.

## Legal counsel

- [x] Audit the Privacy page against what the code actually collects and stores (Supabase, Vercel, localStorage, IndexedDB, cookies, any analytics), and fix it. (done 2026-12-17)
- [x] Terms: acceptable use of the security training (only on systems you own or are authorised to test), no use under 13, trademarks belong to their owners, no job or certification guarantees. (done 2026-12-17)
- [x] Check the pricing page and sign-up for automatic-renewal law: renewal terms next to the button, easy cancellation, link to the Terms. (done 2026-12-17)
- [x] Check every page for marketing claims that are not true yet (numbers, testimonials, guarantees, "free"). (done 2026-12-16)

## Finance

Retired 2026-12-18: the CPA (Felix) is retired. Money matters go to the owner by mail.

- [x] Write `docs/finance/stripe-setup.md`: a checklist of every Stripe setting CyberDrill needs (product, two prices, customer portal, emails, statement descriptor, Managed Payments, payouts), with where each is in the Stripe Dashboard. No figures.
- [x] Mail the owner the steps to create a restricted Stripe key for the CPA, and to add it to the CPA's own cloud environment (never in the repository or in Vercel). (done 2026-12-16: the owner got these steps from Claude instead; the key is a network secret)
- [x] Write `docs/finance/tax-calendar.md`: US estimated tax dates, the 1099-K, records to keep, and what to ask a licensed CPA. Mail reminders two weeks before each date. (done 2026-12-16)
- [x] Write `docs/finance/costs.md`: each service the business uses, its plan, its published price and its limits, and when to upgrade.

## Ideas

Your idea lane for the curriculum developers. Add one line per idea, tagged with its path: `[windows]`, `[network]`, `[linux]`, `[cybersecurity]` or `[cloud]`, like `- [ ] [windows] Intro to Active Directory for help desk staff`. That path's developer takes it on its next run and turns it into a module; an untagged idea goes to the Windows developer.

## Lesson writer

Windows Administration, taken by Maya (`lesson-writer`). One module per item. Lesson titles come from the curriculum JSON.

- [x] Windows module 12: Local Users & Groups (`windows-administration`, `12-local-users-and-groups.md`)
- [x] Windows module 13: Access Control (`windows-administration`, `13-access-control.md`)
- [x] Windows module 14: Software Management (`windows-administration`, `14-software-management.md`)
- [x] Windows module 15: Driver Management (`windows-administration`, `15-driver-management.md`)
- [x] Windows module 16: Windows Networking (`windows-administration`, `16-windows-networking.md`)
- [x] Windows module 17: Network Troubleshooting (`windows-administration`, `17-network-troubleshooting.md`)
- [x] Windows module 18: File & Printer Sharing (`windows-administration`, `18-file-and-printer-sharing.md`)
- [x] Windows module 19: Remote Administration (`windows-administration`, `19-remote-administration.md`)
- [x] Windows module 20: PowerShell Automation (`windows-administration`, `20-powershell-automation.md`)
- [x] Windows module 21: Windows Server Deployment (`windows-administration`, `21-windows-server-deployment.md`)
- [x] Windows module 22: Server Roles & Features (`windows-administration`, `22-server-roles-and-features.md`)
- [ ] Windows module 23: Active Directory Fundamentals (`windows-administration`, `23-active-directory-fundamentals.md`)
- [x] Windows module 24: Active Directory Administration (`windows-administration`, `24-active-directory-administration.md`)
- [x] Windows module 25: Advanced Active Directory (`windows-administration`, `25-advanced-active-directory.md`)
- [x] Windows module 26: Group Policy Management (`windows-administration`, `26-group-policy-management.md`)
- [x] Windows module 27: DNS Administration (`windows-administration`, `27-dns-administration.md`)
- [x] Windows module 28: DHCP Administration (`windows-administration`, `28-dhcp-administration.md`)
- [x] Windows module 29: File Server Administration (`windows-administration`, `29-file-server-administration.md`)
- [x] Windows module 30: Print Server Administration (`windows-administration`, `30-print-server-administration.md`)
- [x] Windows module 31: Certificate Services (`windows-administration`, `31-certificate-services.md`)
- [x] Windows module 32: IIS Administration (`windows-administration`, `32-iis-administration.md`)
- [x] Windows module 33: Remote Desktop Services (`windows-administration`, `33-remote-desktop-services.md`)
- [x] Windows module 34: Windows Deployment (`windows-administration`, `34-windows-deployment.md`)
- [x] Windows module 35: Time Synchronization (`windows-administration`, `35-time-synchronization.md`)

Everything above this line is in the launch. After it, continue with the next Windows modules in order.

## Network writer

Network Engineering, written by Diego (`network-writer`), retired 2026-12-18 with all 62 modules written. Fixes go to the lesson writer (Maya).

- [x] Network module 9: DNS (`network-engineering`, `09-dns.md`)
- [x] Network module 10: DHCP (`network-engineering`, `10-dhcp.md`)
- [x] Network module 11: NAT and PAT (`network-engineering`, `11-nat-and-pat.md`)
- [x] Network module 12: Time and Network Management Protocols (`network-engineering`, `12-time-and-network-management-protocols.md`)
- [x] Network module 13: Application Protocols (`network-engineering`, `13-application-protocols.md`)
- [x] Network module 14: Network Device Fundamentals (`network-engineering`, `14-network-device-fundamentals.md`)

Everything above this line is in the launch. After it, continue with the next Network modules in order.

## Linux writer

Linux Administration, written by Priya (`linux-writer`), retired 2026-12-18 with all 65 modules written. Fixes go to the lesson writer (Maya).

- [x] Design the Linux Administration curriculum in `lib/path/curricula/linux-administration.json`. (Done: merged.)

After the curriculum is merged, write its modules in order, lowest number first. Phase 1 is in the launch, and finishing it makes the path live.

## Cyber writer

Cybersecurity, taken by Omar (`cyber-writer`).

- [x] Design the Cybersecurity curriculum in `lib/path/curricula/cybersecurity.json` (see "A new path" in `.claude/agents/cyber-writer.md`). It is approved when merged.

After the curriculum is merged, write its modules in order, lowest number first. Phase 1 is in the launch, and finishing it makes the path live.

## Cloud writer

Cloud Administration, taken by Lena (`cloud-writer`).

- [ ] Design the Cloud Administration curriculum in `lib/path/curricula/cloud-administration.json` (see "A new path" in `.claude/agents/cloud-writer.md`). It is approved when merged.

After the curriculum is merged, write its modules in order, lowest number first. Phase 1 is in the launch, and finishing it makes the path live.

## Security

Taken by security (Rosa): the security of the site's own code. Dependencies are in Maintenance.

- [x] Review the password reset and recovery flow (`app/auth/`, `lib/auth/recovery.ts`, `components/reset-password-form.tsx`) and report findings in the run log.
- [x] Review the `next` redirect parameter handling (`lib/auth/next.ts`) for open redirects and report findings in the run log.
- [x] Propose security headers (Content-Security-Policy, frame options, referrer policy) for `next.config.ts` in a pull request. This item allows changing `next.config.ts`.

## Simulator

- [x] Windows module 12 project (Local Users & Groups): a working simulation where the learner creates local users and groups and sets membership with PowerShell and cmd, checked by the ticket panel.
- [x] Windows module 13 project (Access Control): NTFS permissions on folders, with `icacls` and the Security tab, checked by the ticket panel.
- [x] Windows module 2 project (Prepare a PC for Windows 11): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 4 project (Configure a Workstation to Standard): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 5 project (Build a System Inventory Report): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 6 project (Organize a Department Drive): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 7 project (Add Storage to a Server): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 8 project (Fix a Setting Through the Registry): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 9 project (Find What Is Slowing the Server): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 10 project (Fix a Service That Will Not Start): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 11 project (Automate Nightly Maintenance): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 14 project (Roll Out a Business Application): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 15 project (Recover From a Bad Driver Update): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 16 project (Configure Networking for a New Office): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 17 project (Restore Connectivity for a Department): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 18 project (Set Up Shared Files and Printing): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 19 project (Manage Servers Without Leaving Your Desk): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 20 project (Automate New-Hire Setup): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 22 project (Prepare a Server for Its New Roles): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 23 project (Build the Company's First Domain): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 24 project (Onboard and Offboard Employees): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 25 project (Add a Branch Office Domain Controller): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 26 project (Standardize Workstations With Group Policy): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 27 project (Fix Name Resolution Across the Company): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 28 project (Set Up DHCP for a New Floor): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 29 project (Build a Departmental File Server): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 30 project (Centralize the Office Printers): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 31 project (Issue Certificates for Internal Services): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 32 project (Host the Company Intranet): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 35 project (Fix Time Drift Breaking Logons): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 1 project (Choose the Right Windows Edition): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 3 project (Install Windows on a New Workstation): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 33 project (Give Remote Staff a Desktop): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.
- [x] Windows module 34 project (Image Twenty New Laptops): a working simulation of the project brief in the curriculum JSON, checked by the ticket panel.

All of these are in the launch. If a project cannot be done honestly in the simulator, say so in your run log and skip it; never fake a check.

## Network simulator

Network Engineering projects, taken by Ravi (`network-sim`). Follow `docs/agents/path-simulators.md`.

- [x] Build the Network Engineering simulator (`lib/sims/network/`, `components/sims/network/`) together with its first working project: the lowest-numbered module with merged lessons whose project brief can be done hands-on. Add the path's entry in `lib/sims/registry.ts`.
- [x] Build the scenario lab foundation (see "Scenario labs" in `docs/agents/path-simulators.md`): the shared engine in `lib/sims/scenario/` (the five kinds of part, checking, saving progress keyed by user id and path), the screen in `components/sims/scenario/` (ticket and evidence beside the parts, keyboard and screen-reader friendly), the registry check that shows a module's scenario lab before the path's simulator, one empty projects file per path in `lib/sims/scenario/projects/`, and tests in `lib/sims/scenario/run-tests.ts`. Ship it with the first scenario lab: Network module 1, "Map How Data Moves in an Office".

After this, take the modules in order: the lowest-numbered module whose lessons are merged and whose project is not yet available. Network phases 1 and 2 (modules 1 to 14) are in the launch. A module whose brief cannot be done honestly in the simulator gets a scenario lab instead.

## Linux simulator

Linux Administration projects, taken by Ines (`linux-sim`). Follow `docs/agents/path-simulators.md`.

- [x] Build the Linux Administration simulator (`lib/sims/linux/`, `components/sims/linux/`) together with its first working project: the lowest-numbered module with merged lessons whose project brief can be done hands-on. Add the path's entry in `lib/sims/registry.ts`.

After this, take the modules in order: the lowest-numbered module whose lessons are merged and whose project is not yet available. Phase 1 is in the launch. A module whose brief cannot be done honestly in the simulator gets a scenario lab instead, once the scenario lab foundation (Network simulator section) is merged.

## Cyber simulator

Cybersecurity projects, taken by Sofia (`cyber-sim`). Follow `docs/agents/path-simulators.md`.

- [x] Build the Cybersecurity simulator (`lib/sims/cyber/`, `components/sims/cyber/`) together with its first working project: the lowest-numbered module with merged lessons whose project brief can be done hands-on. Add the path's entry in `lib/sims/registry.ts`.

After this, take the modules in order: the lowest-numbered module whose lessons are merged and whose project is not yet available. Phase 1 is in the launch. A module whose brief cannot be done honestly in the simulator gets a scenario lab instead, once the scenario lab foundation (Network simulator section) is merged.

## Cloud simulator

Cloud Administration projects, taken by Malik (`cloud-sim`). Follow `docs/agents/path-simulators.md`.

- [x] Build the Cloud Administration simulator (`lib/sims/cloud/`, `components/sims/cloud/`) together with its first working project: the lowest-numbered module with merged lessons whose project brief can be done hands-on. Add the path's entry in `lib/sims/registry.ts`.

After this, take the modules in order: the lowest-numbered module whose lessons are merged and whose project is not yet available. Phase 1 is in the launch. A module whose brief cannot be done honestly in the simulator gets a scenario lab instead, once the scenario lab foundation (Network simulator section) is merged.

## Web engineer

Retired 2026-12-18: the web engineer (Marcus) is retired. Website fixes go to accounts and UX (Jordan); new features to the owner's sessions.

- [x] Build the About page (`app/about/page.tsx`, now a placeholder) from the facts in `AGENTS.md` and `lib/home-content.ts`: what CyberDrill teaches and how (Learn, Practice, Projects). No invented team, history, numbers or testimonials.

## Visuals

Each item is taken by the curriculum developer of its path (these three are Network Engineering, now for `lesson-writer`). Every item follows `docs/agents/diagram-standard.md`; the reference is the Network module 1 lesson 1 diagram, "An office network at work". The owner and Claude are rebuilding the existing Network diagrams in this style; do not rebuild an existing diagram. Take only the new diagrams below. One pull request per item.

- [x] DNS resolution: a query going from client to resolver, root, TLD and authoritative server (Network module 9).
- [x] DHCP DORA exchange: Discover, Offer, Request, Acknowledge between a client and server (Network module 10).
- [x] NAT and PAT: inside hosts sharing one public address as their traffic leaves the firewall (Network module 11).

## Accessibility

Taken by accounts and UX. In the launch.

- [x] Audit and fix the homepage, `/path` and a path page.
- [x] Audit and fix a lesson page, including embedded visuals.
- [x] Audit and fix sign up, log in and reset password forms.
- [x] Audit and fix keyboard and screen-reader access in the simulator.

## SEO

Taken by accounts and UX, after the Accessibility section. In the launch.

- [x] Give every public page a unique, truthful title and description, and canonical URLs.
- [x] Make `app/sitemap.ts` list every public page and published lesson; make sure `app/robots.ts` blocks account pages and `/hq`.
- [x] Add Open Graph and Twitter share images for the homepage, paths and lessons.
- [x] Add structured data: Organization on the homepage, Course on path pages, BreadcrumbList on lessons.

## Performance

Paused: no performance agent right now. Accounts and UX fixes slow pages when site health files a request.

- [ ] Measure every route's size and Lighthouse score locally and record a baseline in the pull request.
- [ ] Load the 3D workplace and the simulator only when they are opened, so they do not slow other pages.

## Testing

Taken by accounts and UX (the end-to-end tester retired on 2026-12-15, the web engineer on 2026-12-18).

- [x] Set up Playwright with a smoke test that every public page loads without errors.
- [x] Test opening a path, a module and a lesson, and that lesson progress saves.
- [x] Test sign up, log in and reset password forms: validation and error messages, without a real account.
- [x] Test that the simulator loads and accepts a PowerShell command.

## Content editing

Taken on Sundays by the curriculum developer of each item's path.

- [ ] Edit Windows Administration modules 1 to 5 for consistency and cross-links.
- [ ] Edit Network Engineering modules 1 to 5 for consistency and cross-links.

## Site health

- [ ] Find and fix broken internal links across lessons and pages.
- [ ] Check every old-route redirect in `next.config.ts` points to a page that exists, and report any that do not.

## Maintenance

Taken by site health (Zara).

- [ ] Fix the dependency vulnerabilities reported by `npm audit` and GitHub Dependabot (1 critical, 2 high, 1 low at last count).
- [ ] Update dependencies to their latest minor and patch versions.
