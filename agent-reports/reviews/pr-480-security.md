[security] verdict: PASS
commit: 18a91cfc67241114c6cb59f59667bbd0926aaa6f

- app/auth/actions.ts, lib/auth/messages.ts: replaces raw Supabase error text with fixed messages chosen by error code; the open-redirect check (safeNext) is untouched. No raw provider text reaches the browser (tested). Sign-in messages do not reveal whether an email exists (email_not_confirmed only follows a correct password). Sign-up 'already exists' message is shown only if Supabase returns that code; with email confirmation on, Supabase hides it. Note: touches app/auth, so the secretary merges it.
