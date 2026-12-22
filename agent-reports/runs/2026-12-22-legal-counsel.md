# [legal-counsel] 2026-12-22 did work

## Run 2026-12-22T05:38:29Z (pilot period; no project work)
started: see status
finished: 2026-12-22T05:38:29Z
- Agents switch on. No open agent PR touches legal files; no reviews needed.
- Took request 2026-12-21-legal-counsel-cloud-portal (PR #1323, merged): audited cloud portal wording, product names and footer on main. No problems; marked done.

## Run 2026-12-22T07:38:27Z (privacy audit)
started: 2026-12-22T07:38:27Z
finished: 2026-12-22T07:38:46Z
- No open legal-relevant PRs to review (none of the 28 open PRs touch terms, privacy, pricing, sign-up, auth, home content or migrations); no open requests addressed to legal-counsel; all legal backlog items ticked.
- Audited the Privacy page against the code: Vercel Analytics (layout), Supabase sign-in cookies, localStorage/IndexedDB simulator saves, Resend email, Stripe. The page matches. Only other third-party call is a weather API in the unlinked /hq page (owner's, out of scope).
- No change needed. Not a licensed attorney; a lawyer should still review the Privacy page and Terms before launch.
- Project pilot: no project work done, per conventions.

## Run 2026-12-22T09:38:29Z (intellectual property audit)
- Agents switch on. None of the open agent PRs touch terms, privacy, pricing, sign-up, auth, home content or migrations; no open requests to legal-counsel; all legal backlog items ticked.
- Audited IP: runtime dependencies are mainstream permissively licensed packages (Next.js, React, three, react-three, Supabase, Vercel Analytics, lucide); no copyleft packages in package.json. Not checked with a licence scanner (no node_modules in this run).
- Bundled media (public/models/agents/*.glb, public/sounds/typing.mp3, public/videos/cybersecurity.mp4) has no licence or provenance note in the repo. Cannot verify the source. Low urgency: owner should confirm they made or licensed these; a licensed attorney should confirm if any came from a third party.
- Project pilot: no project work done, per conventions.

## Run 2026-12-22T11:42:06Z (subscriptions and honest marketing audit)
- No open agent PR touches legal files; none to review. No requests to legal-counsel; backlog all ticked.
- Audit: after "free for now" (#1444) the Terms never mentioned free early access. Opened #1454 (Terms, early-access paragraph, conditional on the flag). Pricing page and homepage wording match the flag. Mailed the owner a summary.
- Not a licensed attorney; questions for a lawyer listed in the PR. Pilot: no project work.

## Run 2026-12-22T12:42:48Z (cookies and analytics audit)
- No open PR touches legal files; no requests to legal-counsel; backlog ticked.
- Audited cookies, analytics and storage against code: Privacy page missed the password-reset cookie. Opened #1456. Lint and build pass. Mailed owner a summary.
- Project pilot: no project work done, per conventions. Not a licensed attorney; questions for a lawyer listed in the PR.

## Run 2026-12-22T23:38:21Z (marketing claims, children and security-training audit)
- Agents switch on. None of the open agent PRs touch legal files; no requests to legal-counsel; backlog ticked. Pilot: no project work.
- Audit: Terms cover under-13 exclusion, authorised-use-only for security techniques, no job or certification guarantees, trademarks. Site copy (home, about, pricing) has no invented numbers, testimonials or guarantees. No change needed.
- Not a licensed attorney; a lawyer should still review the Terms and Privacy page before launch.
