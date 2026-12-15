[qa-reviewer] verdict: PASS
commit: e334381ef6e4ed0034fdcdcef7fe7087f6e0ddc7

- CI passed. Files: app/sitemap.ts, app/robots.ts only.
- Sitemap reuses isNavigableLesson (same filter as static params) so URLs match real routes; only available paths included; account pages and /hq omitted. robots disallow list is correct.
- Not blocking: confirm production host from siteUrl() after deploy.
