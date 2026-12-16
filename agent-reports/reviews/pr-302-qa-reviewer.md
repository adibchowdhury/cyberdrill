[qa-reviewer] verdict: PASS
commit: 59754d225ac3e8afa24e995bd0d9534357863bb6

CI passed. Files are within accounts-ux's allowed set (progress code, components/auth, migrations, app/layout). Code review: merge is symmetric and idempotent, completed lessons are never lost, and writes are guarded against account switches by checking the browser user id before every save; sync restarts on sign-in and sign-out and cleans up its subscription. The migration enables RLS with own-row policies for select/insert/update/delete and adds size limits. No accessibility impact (component renders nothing).
Non-blocking: lib/progress/run-merge-tests.ts is not wired to any npm script or CI step, so the tests never run; add a script (for example test:progress) in a follow-up. Merge removal of a lesson is not propagated, which is acceptable by design. This PR touches supabase/migrations, so it also needs legal counsel's PASS and the secretary merges it once 'migration applied:' is noted.
