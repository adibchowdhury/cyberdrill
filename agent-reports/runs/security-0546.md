# [security] run 2026-12-22 05:46 UTC

Project pilot is on; no project work. Main CI not inspected beyond the code check below.

## Merged pull requests
The clone only holds main back to 2026-12-21 19:05 CST (shallow). I could not read each sprint pull request's full diff one at a time, so this is a path and pattern check of that window, not a per-PR review:
- No change in the window to proxy.ts, lib/supabase, app/auth, app/api, lib/auth, lib/access*, supabase/migrations, next.config.ts or package.json.
- No new dangerouslySetInnerHTML, eval, service keys or live secrets in components, lib, app or content (the one dangerouslySetInnerHTML is JSON-LD with "<" escaped; the sk_live strings are fake examples in sim data and tests).
- Sampled #1397, #1398, #1399: simulator and test files only, ok.
- Older sprint pull requests (before that window) not checked; sprint runs replaced the checks.

## Audit
Server functions: the four app/api routes (account delete, Stripe checkout, portal, webhook) check sign-in or the Stripe signature, check the Origin against Host, and validate input. ok. Minor: new URL(claimed) throws (500, not a leak) on a malformed Origin header; not worth a change.

## For the owner
Nothing.
