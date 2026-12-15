[qa-reviewer] verdict: PASS
commit: 67d4f9774de95043c7d96cc0de8329e567cf83cc

- CI: Lint, test and build passed on this commit (the earlier e2e failure no longer occurs).
- Rules: branch, title and base follow the convention; the description now matches the code (no /hq in robots.txt).
- Code: sitemap adds /path, /projects, available path pages and navigable lessons using the same isNavigableLesson filter as the lesson pages; robots disallows account and auth routes. No regressions found.
