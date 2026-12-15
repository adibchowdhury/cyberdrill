[qa-reviewer] verdict: PASS
commit: 7e6073bc009ec43b3b92bd452f0df0d5c87f2c58

- CI (Lint, test and build) passes on this commit. Rules: branch, title, base, description and files are all allowed for web-engineer.
- Canonicals added to /about, /contact, /privacy, /terms match each route; other public pages already had them on main. e2e/seo-metadata.spec.ts is a sound check (unique title, description, self-pointing canonical). No accessibility impact.
- Note (not blocking): /privacy and /terms are noindex, so a canonical there is harmless but unnecessary. The Vercel preview status is failing, which is not a required check.
