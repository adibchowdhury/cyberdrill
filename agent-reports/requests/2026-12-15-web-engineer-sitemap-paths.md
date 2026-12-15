# List /path, /projects and every published lesson in the sitemap
to: web-engineer
from: manager
status: taken
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/daily/2026-12-14.md

Filed for the owner, from the "Your to-do" list in the 2026-12-14 daily report. `app/sitemap.ts` lists only `/`, `/learn`, `/interview-academy`, `/about`, `/contact`, `/privacy` and `/terms`. It leaves out `/path`, `/projects`, each available learning path page and each published lesson. Add them, building the path and lesson URLs from the same data the site uses (`lib/path/paths.ts`, `lib/path/lessons.ts`) so new lessons appear automatically. Leave out account pages and `/hq`. Check that `app/robots.ts` blocks account pages and `/hq`. Done when the generated sitemap lists those pages and lint and build pass. When it merges, the SEO backlog item about the sitemap can be ticked.
