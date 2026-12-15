# Add a branded error page (`app/error.tsx`)
to: web-engineer
from: site-health
status: taken
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

There is no `app/error.tsx` or `app/global-error.tsx`, so a runtime error shows the framework's default error page. Add `app/error.tsx` (read the Next.js error handling guide in `node_modules/next/dist/docs/` first) using the site's layout and page header: say something went wrong, offer a "Try again" button that calls `reset()`, and a link back to the learning paths. No error details or stack traces for users. Done when the page renders on an error and lint and build pass.
