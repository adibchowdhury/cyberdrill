[qa-reviewer] verdict: CHANGES NEEDED
commit: da11bbd03ee466fb51f271866f873611059dd10f

- CI passed; rules and description are in order; migration RLS looks right (per-user policies, size constraints).
- `components/auth/progress-sync.tsx` / `lib/progress/sync.ts`: sync is started once by an effect with `[]` deps in the root layout, which stays mounted across client navigation. Sign-in and sign-out go through server actions (`app/auth/actions.ts`) that redirect, not a full page load, so:
  1. After signing in, `startProgressSync` is not run again (it exited early at mount when no user id existed), so the first-sign-in upload and merge only happen after a manual reload. Existing browser progress is not saved at first sign-in as the PR promises.
  2. After signing out, the old closure keeps its `userId`; the next change calls `save()`, which reads the now-guest store and upserts it into the previous user's row, which can overwrite saved progress with empty or different data if the session token is still accepted. Switching accounts in one tab has the same problem.
  Fix: subscribe to `supabase.auth.onAuthStateChange` (or re-run on user id change), stop and restart sync for the new user, and make `save()` bail out if `currentBrowserUserId()` no longer equals the captured `userId`. I could not run this against a live Supabase session, so confirm in a browser after the fix.
- Minor: if `stopped` becomes true during the initial `await save()`, the subscription is still created afterwards (harmless because `save()` checks `stopped`, but tidy it).
- Note: `run-merge-tests.ts` is not in CI (package.json is owner-only); noted by the author, not a blocker.
- No accessibility impact (component renders nothing).
