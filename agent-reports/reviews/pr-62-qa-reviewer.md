[qa-reviewer] verdict: PASS
commit: 40d3e3d4fbcfdc75669c7f5779c446a9f063153a

- CI: Lint, test and build passed on this commit.
- Rules: branch, title, base main, one task, description complete; only app/ files an engineer may change.
- Code: pageMeta and canonical URLs are built from curriculum data and match the real routes; metadataBase comes from siteUrl(). Note: if NEXT_PUBLIC_SITE_URL is unset in production, canonicals point to localhost (the PR already flags this for the owner).
- Accessibility: metadata only, no visible change.
