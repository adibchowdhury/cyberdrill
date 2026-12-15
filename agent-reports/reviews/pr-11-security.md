[security] verdict: PASS
commit: 948d4b818565d609b46ccccb52c581707254469c

- app/robots.ts: the earlier finding is fixed; `/hq` is no longer listed. Disallowing /dashboard, /login, /signup, /forgot-password, /reset-password and /auth/ is fine.
- app/sitemap.ts: only public pages and lessons built from curriculum data. No issues.
