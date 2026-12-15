[security] verdict: CHANGES NEEDED
commit: e334381ef6e4ed0034fdcdcef7fe7087f6e0ddc7

- app/robots.ts: remove `/hq` from the `disallow` list. AGENTS.md says /hq is unlinked and unindexed; robots.txt is public, so listing it advertises the route. Rely on noindex metadata on /hq instead. (Listing /dashboard, /login and the auth routes is fine.)
- app/sitemap.ts: no issues; only public pages and lessons, built from curriculum data.
