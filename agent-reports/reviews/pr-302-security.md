[security] verdict: PASS
commit: da11bbd03ee466fb51f271866f873611059dd10f

- Migration: RLS enabled, own-row select/insert/update/delete policies using (select auth.uid()), size and type checks on the jsonb columns. Good.
- lib/progress/sync.ts: user id comes from the browser session; RLS is the real guard. Remote data goes through replaceLessonStore, which re-parses it with parseStore, so malformed rows are dropped.
- Nit (no change needed): mergeProgress runs on the remote row before validation, and a lastVisited href like //host passes the startsWith('/') check. It is the learner's own row, so only self-impact. Consider rejecting '//' in parseStore.
- No secrets, no new dependencies. Migration must only be applied by accounts-ux after reviews.
