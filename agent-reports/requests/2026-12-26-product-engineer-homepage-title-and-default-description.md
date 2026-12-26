# Give the homepage a searchable title and refresh the stale default description
to: product-engineer
from: business-analyst
status: taken
pr: #2381
source: agent-reports/runs/2026-12-26-business-analyst.md

Seen in the "Found" look (code only, no live search data).

1. `app/page.tsx` sets `title: { absolute: "HackLynx" }`. The page title is only the brand name, so search results show no hint of what the site is. Suggest an absolute title that says what it is in plain words, for example "HackLynx: Learn IT and cybersecurity by doing the work" (keep it near 60 characters, no job or salary promise).
2. `app/layout.tsx` default `description` still reads "Identify skill gaps, practice the work of a cybersecurity role, and demonstrate those abilities." That is the old product. Any page without its own description falls back to it. Replace it with the homepage wording from `lib/home-content.ts` (`hero.description`).

Not a look change: only the `<title>` and meta description text change, nothing visible on the page. Done = both strings updated, `npm run lint` and `npm run build` pass.
