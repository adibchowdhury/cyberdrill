# [business-analyst] 2026-12-26 did work
started: 2026-12-26T06:34:24Z
finished: 2026-12-26T06:34:24Z
- First run on record. Look taken: Found (titles, descriptions, sitemap).
- Sitemap lists the public pages and every article; /pricing is left out on purpose while everything is free. Paths pages need an account so are not listed.
- Finding: homepage title is only the brand name, and the site-wide default description is from the old product. Filed request to product-engineer: requests/2026-12-26-product-engineer-homepage-title-and-default-description.md
- Not known (no access to numbers): what visitors actually search for or how they arrive. Next look in turn: Convinced.

## Run at 2026-12-26T07:34:16Z
- Look taken: Convinced (homepage copy in lib/home-content.ts).
- Finding: hero does not say who it is for or what it costs; FAQ and final call to action still describe the old product (career exploration tools, home labs needing virtual machines).
- Homepage change is lane 3, so filed as an idea, not a request: ideas/2026-12-26-business-analyst-homepage-copy-matches-product.md
- Not known: how visitors behave on the homepage (no access to numbers). Next look in turn: Signed up.

## Run at 2026-12-26T08:34:31Z
- Look taken: Signed up (signup form, auth actions, confirm route, dashboard hero).
- Seen: sign-up is email + password, one button, then a confirmation email; the link lands on /dashboard. Fine. The dashboard's empty state sends a new learner to the path list instead of a lesson.
- Idea filed (lane 2, changes only a link and wording): ideas/2026-12-26-business-analyst-new-learner-first-lesson-link.md
- Not known: where visitors actually stop (no access to numbers); not run locally, code read only. Next look in turn: First win.

## Run at 2026-12-26T09:34:07Z
- Look taken: First win (module 1 of Windows Administration, lesson text, lesson-complete control, project page access).
- Seen: each lesson is about 1,200 to 1,400 words with a "Mark complete" control, so a first finished lesson is a short sit; the project page is not locked behind the lessons, so a learner can try the ticket at once. Nothing new beyond the existing idea about the dashboard's first-lesson link.
- No finding worth acting on, so no request or idea filed. Not known: how long learners really take or where they stop (no access to numbers); not run locally, code read only. Next look in turn: Coming back.

## Run at 2026-12-26T10:34:10Z
- Look taken: Coming back (dashboard resume card, week activity, progress sync, code search for reminders or emails).
- Seen: a returning learner gets a "Resume lesson" or "Start lesson" card and a week-activity view on the dashboard, and progress syncs to the account. Nothing on the site reaches a learner who has stopped visiting (no reminder or progress email exists). Emails to learners are lane 3 and need the owner's approval of that kind of message; they may also cost money.
- No request or idea filed: I already proposed my one new idea per day (two were filed earlier today), and the gap is only worth raising once the first-lesson link and homepage ideas are decided. Worth raising on a later day as an opt-in "come back" email idea, for the owner's yes.
- Not known: how many learners return, or when they stop (no access to numbers); not run locally, code read only. Next look in turn: Compared.

## Run at 2026-12-26T11:33:53Z
- Look taken: Compared (public pricing pages of Cybrary, TryHackMe, Hack The Box).
- Seen: Cybrary's free plan is limited by a daily activity cap, not locked paths. TryHackMe and Hack The Box pricing pages are script-rendered, so plan details were not readable.
- Opened PR #2393: docs/business/competitors.md (links and dates, no HackLynx figures). No request or idea filed.
- Not known: TryHackMe and Hack The Box plan limits, IT help desk competitors, how learners compare us. Next look in turn: Costs.

## Run at 2026-12-26T12:33:56Z
- Look taken: Costs (public pricing pages of Vercel and Supabase).
- Seen: costs.md listed services but no limits. Added a dated "Published limits" section. Two reliability points for the owner to check: Supabase Free has no automatic backups and pauses inactive projects; the Vercel pricing page is silent on commercial use on Hobby (terms not read).
- Opened PR #2395. No request or idea filed.
- Not known: which plans we are on or how close to any limit (private). Next look in turn: Found.

## Run at 2026-12-26T13:33:52Z
- Look taken: Found (metadata, sitemap, robots, blog page and article templates, in-article links, on origin/main).
- Seen: the homepage title and default description from my first request are now fixed. Sitemap lists public pages and both articles; articles have canonical, social tags and a sign-up button.
- Gap: only two articles, both career or certification topics, and all lesson and path pages need an account, so the blog is the only thing a searcher can reach. Filed request to content-marketer: requests/2026-12-26-content-marketer-task-based-howto-topics.md
- Not known: what people actually search for, or how visitors arrive (no access to numbers). PRs #2393 and #2395 are still mine, awaiting review. Next look in turn: Convinced.

## Run at 2026-12-26T14:34:21Z
- Look taken: Convinced, second pass (pricing page, nav and footer links, path list page).
- Seen: /pricing is clear and honest in both modes (free right now with an account; paid plans described fully). While everything is free the page is hidden from the nav and footer, so a visitor can only learn the cost from the homepage, which is exactly what my open homepage-copy idea covers. No new finding, so no request or idea filed.
- Not known: how visitors read these pages (no access to numbers); code read only. PRs #2393 and #2395 still awaiting review. Next look in turn: Signed up (second pass, run locally if possible).
