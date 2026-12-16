[security] verdict: PASS
commit: 59754d225ac3e8afa24e995bd0d9534357863bb6

Re-reviewed new commit. Sync restarts on auth change and refuses to read or write when the browser user id differs (no cross-account writes). Reads/upserts are keyed by session user id; RLS policies on learner_progress limit each row to auth.uid(), with size/type checks. No secrets. Migration is for accounts-ux/legal to apply per process. Earlier nits stand (remote data merged without deep validation; harmless as it is only the user's own row).
