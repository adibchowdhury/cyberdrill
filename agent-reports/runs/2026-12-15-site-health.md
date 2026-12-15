# [site-health] 2026-12-15 nothing to do
health: green - main is green (CI "Lint, test and build" and Vercel deploy succeeded), lint, test:sim (26) and build (789 pages) pass locally; known gaps below already have requests.
started: 2026-12-15T05:25:38Z
finished: 2026-12-15T05:27:16Z
- Checked main CI and deploy status, lint, test:sim, build: all pass, no warnings seen.
- Redirects in next.config.ts all point to existing pages (/path, /interview-academy, /, sim project).
- Lesson files and curriculum JSON agree on lesson numbers and titles for Windows and Network paths.
- 16 {{visual:<id>}} ids used in Network lessons are not in registry on main (address-classifier, block-size-finder, ipv4-binary, ipv6-address-types, ipv6-shortener, local-or-gateway, network-host-split, prefix-size, slaac-sequence, sockets-connections, subnet-splitter, summarization-bits, tcp-vs-udp, traceroute-ttl, traffic-types, vlsm-allocator). Already requested (visuals-builder requests 2026-12-15) and PRs #15-18 are open. No new request needed.
- Sitemap omits /path and /projects, and app/error.tsx is missing: already requested to web-engineer (PRs #10, #11 open).
- No pull request opened; nothing small left that is not already covered. No requests filed or taken.
## For the owner
- Nothing new.

# [site-health] 2026-12-15 nothing to do (second run)
health: amber - main is green and the repo is healthy, but the live site could not be checked: this session's network policy blocks the production host (HTTP 403 from the agent proxy), so status, speed, HTTPS redirect, certificate and security headers are unverified.
started: 2026-12-15T09:33:22Z
finished: 2026-12-15T09:35:03Z
- main CI ("Lint, test and build") and the Vercel deploy status are success. Lint, test:sim (36 tests) and build (803 pages) pass locally with no warnings.
- The deployments API returns no Production deployments, so the address came from the repository homepage field (cyberdrill-five.vercel.app). Every GET was refused by the proxy; I did not work around it.
- npm audit: 0 vulnerabilities. Dependabot: no open alerts. Secret and code scanning alerts: not readable with this access.
- ci.yml: actions are first-party (checkout, setup-node), permissions are contents: read. Fine.
- All {{visual:<id>}} ids used in lessons are now in the registry (the earlier 16 missing are fixed).
- Monday dependency update not due today (Tuesday). Minor/patch updates available for next Monday: supabase-js 2.120.0, lucide-react 1.92.0, @playwright/test 1.66.0, next and eslint-config-next 16.5.1, @tailwindcss/turbopack 4.3.5, @types/react 19.3.4. Major: eslint 10, @types/node 26.
- No pull request opened; no requests filed or taken.
## For the owner
- Allow the production host (cyberdrill-five.vercel.app) in this routine's environment network settings so live-site checks can run. Secret and code scanning alerts are also not readable by the agent.
- Production deployments are not recorded in GitHub's deployments API, which the site-health definition relies on to find the address.

# [site-health] 2026-12-15 nothing to do (third run)
health: amber - main is green (CI and Vercel deploy succeeded) and lint, test:sim (36) and build (803 pages) pass, but the live site is still unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403), so status, speed, HTTPS redirect, certificate and headers could not be checked.
started: 2026-12-15T09:45:50Z
finished: 2026-12-15T09:47:02Z
- main has not changed since the previous run. npm audit: 0 vulnerabilities. No open [site-health] pull requests, so no feedback to fix.
- Made one GET to the live site; refused by the proxy. I did not work around it and made no further requests.
- No pull request opened; no requests filed or taken. Dependency update is for Monday.
## For the owner
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run (same as the earlier run today).

# [site-health] 2026-12-15 nothing to do (fourth run)
health: amber - main (b0b162e) is green (CI and Vercel deploy succeeded) and lint, test:sim (42), test:diagrams (35) and build (809 pages) pass, but the live site is still unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T10:55:43Z
finished: 2026-12-15T10:57:05Z
- npm audit: 0 vulnerabilities. Dependabot: no open alerts. All {{visual:<id>}} ids exist in the registry. No open [site-health] pull requests.
- One GET to the live site, refused by the proxy; no workaround tried, no more requests.
- No pull request opened; no requests filed or taken. Dependency update is for Monday.
## For the owner
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks (status, speed, certificate, headers) can run.

# [site-health] 2026-12-15 nothing to do (fifth run)
health: red - the Vercel deployment for latest main (3f91b5a) failed: "Deployment rate limited, retry in 24 hours". CI (lint, test, build) is green and lint, test:sim (42) and build pass locally. The live site is also still unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T11:55:32Z
finished: 2026-12-15T11:57:04Z
- main CI success; Vercel status failure (rate limited). npm audit: 0 vulnerabilities. No open [site-health] pull requests.
- One GET to the live site, refused by the proxy; no workaround tried.
- No pull request opened; no requests filed or taken.
## For the owner
- Vercel is rate limiting deployments (likely too many agent pull request preview/production deploys). Main's new commits will not go live until it clears (about 24 hours) or the plan/limits change. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (sixth run)
health: red - the Vercel deployment for latest main (804cc74) still fails: "Deployment rate limited, retry in 24 hours". CI is in progress on that commit; lint, test:sim (42) and build (815 pages) pass locally. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T12:55:39Z
finished: 2026-12-15T12:57:09Z
- npm audit: 0 vulnerabilities. No open [site-health] pull requests. One GET to the live site, refused by the proxy; no workaround tried.
- No pull request opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (seventh run)
health: red - the Vercel deployment for latest main (3638c14) still fails: "Deployment rate limited, retry in 24 hours". CI is green; lint, test:sim (42), test:diagrams (35) and build (815 pages) pass locally, npm audit 0 vulnerabilities. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T13:55:43Z
finished: 2026-12-15T13:57:04Z
- One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests. No pull request opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (eighth run)
health: red - the Vercel deployment for latest main (e081f2c) still fails: "Deployment rate limited, retry in 24 hours". CI is green; lint, test:sim (42), test:diagrams (35) and build pass on a clean checkout of origin/main, npm audit 0 vulnerabilities. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T14:55:42Z
finished: 2026-12-15T14:57:21Z
- One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests. No pull request opened; no requests filed or taken.
- The session's local main checkout is 19 commits ahead of origin/main; I left it alone and checked a separate worktree.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (ninth run)
health: red - the Vercel deployment for latest main (4e772d3) still fails: "Deployment rate limited, retry in 24 hours". CI "Lint, test and build" is green. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T15:55:30Z
finished: 2026-12-15T15:55:47Z
- One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests. No pull request opened; no requests filed or taken. I did not rerun lint, test or build: main's CI is green.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (tenth run)
health: red - the Vercel deployment for latest main (2db44d4) still fails: "Deployment rate limited, retry in 24 hours". CI on 2db44d4 is still running; the previous main commit's CI run was cancelled (superseded). The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T16:55:41Z
finished: 2026-12-15T16:55:56Z
- npm audit: 0 vulnerabilities. Dependabot: no open alerts. No open [site-health] pull requests.
- One GET to the live site, refused by the proxy; no workaround tried. No pull request opened; no requests filed or taken. Lint and build not rerun; CI covers them.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (eleventh run)
health: red - the Vercel deployment for latest main (e3eb271) still fails: "Deployment rate limited, retry in 24 hours". CI "Lint, test and build" on that commit is still running. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T17:55:40Z
finished: 2026-12-15T17:55:56Z
- One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests. No pull request opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (twelfth run)
health: red - the Vercel deployment for latest main (62a613a) still fails: "Deployment rate limited, retry in 24 hours". CI on 62a613a is still pending; the two previous main runs were cancelled (superseded). The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T18:55:31Z
finished: 2026-12-15T18:55:48Z
- One GET to the live site, refused by the proxy; no workaround tried. Dependabot: no open alerts. No open [site-health] pull requests. No pull request opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (thirteenth run)
health: red - the Vercel deployment for latest main (7cf4c7b) still fails: "Deployment rate limited, retry in 24 hours". CI "Lint, test and build" on 7cf4c7b is success. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T19:55:33Z
finished: 2026-12-15T19:55:45Z
- One GET to the live site, refused by the proxy; no workaround tried. Dependabot: no open alerts. No open [site-health] pull requests. No pull request opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments; main will not go live until it clears. Consider disabling preview deploys for agent branches.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (run at 20:55Z)
health: red - the Vercel deployment for latest main (4f43f12) failed: "Deployment rate limited — retry in 24 hours", so new commits are not going live. CI on that commit was still running; lint, test:sim (90), test:diagrams (35) and build (1178 pages) pass locally with no warnings. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T20:55:48Z
finished: 2026-12-15T20:57:43Z
- npm audit: 0 vulnerabilities. Dependabot: no open alerts. All {{visual:<id>}} ids used in lessons exist in the registry. No open [site-health] pull requests, so no feedback to fix.
- One GET to the live site, refused by the proxy; no workaround tried.
- No pull request opened; no requests filed or taken. Dependency update is for Monday.
## For the owner
- Vercel is still rate limiting deployments; main is not deploying until it clears or limits change.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (run at 21:55Z)
health: red - the Vercel deployment for latest main (226b592) still fails: "Deployment rate limited — retry in 24 hours". CI "Lint, test and build" on it is still in progress. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T21:55:49Z
finished: 2026-12-15T21:56:06Z
- npm audit: 0 vulnerabilities. Dependabot: no open alerts. One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests; none opened.
## For the owner
- Vercel is still rate limiting deployments; main is not deploying until it clears.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (run at 22:55Z)
health: red - the Vercel deployment for latest main (0eed2fd) still fails: "Deployment rate limited — retry in 24 hours". CI "Lint, test and build" on it is success. The live site is unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T22:55:44Z
finished: 2026-12-15T22:55:59Z
- One GET to the live site, refused by the proxy; no workaround tried. Dependabot alerts query returned nothing readable/empty. No open [site-health] pull requests; none opened; no requests filed or taken. Security checks were done earlier today.
## For the owner
- Vercel is still rate limiting deployments; main is not deploying until it clears.
- Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

# [site-health] 2026-12-15 nothing to do (run at 23:55Z)
health: red - Vercel deployment of production (a655350) still fails: "Deployment rate limited — retry in 24 hours"; "Deploy production" workflow itself succeeded, and production is 9 commits behind main (6e4e357), whose CI is still in progress. Live site unverified: the agent proxy refuses cyberdrill-five.vercel.app (HTTP 403).
started: 2026-12-15T23:55:41Z
finished: 2026-12-15T23:56:10Z
- npm audit shows no findings; no open Dependabot alerts. One GET to the live site, refused by the proxy; no workaround tried. No open [site-health] pull requests; none opened; no requests filed or taken.
## For the owner
- Vercel is still rate limiting deployments, so merged work is not going live. Resolve the limit or plan.
- Allow cyberdrill-five.vercel.app in this routine's network settings so live-site checks can run.
