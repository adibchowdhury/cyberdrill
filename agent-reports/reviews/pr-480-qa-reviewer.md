[qa-reviewer] verdict: PASS
commit: 18a91cfc67241114c6cb59f59667bbd0926aaa6f

Plain-language sign-in and sign-up errors. CI succeeded. Rules fine: description has all three sections; changes are `app/auth/actions.ts` (the task is about it), new `lib/auth/messages.ts` and tests in `lib/auth/run-next-tests.ts`. It touches `app/auth/`, so the secretary merges it.
- Read all of the code: both actions now return a message chosen by error code; unknown codes and 429 fall back to a kind generic message, so raw provider text no longer reaches the learner. No crash path (the code and status fields are optional).
- Tests added for the mapping and for raw text never leaking; I did not run them myself, CI passed.
- For security review, not blocking: `user_already_exists` / `email_exists` tells a visitor that an email is registered (only if Supabase returns it; with email confirmation on it normally hides this).
- No markup changed; error display and announcement are as before, so nothing new to check for accessibility.
