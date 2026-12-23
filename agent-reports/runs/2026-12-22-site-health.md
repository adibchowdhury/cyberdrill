# [site-health] 2026-12-22 did work
started: 2026-12-21T23:56:00Z
finished: 2026-12-22T00:05:38Z
health: green (rebuild run; main CI in progress at start, no failures seen; live-site checks are suspended during the project rebuild)
- Rebuild item N-H17 (Network module 17, Connect Switches Across Floors): PR #1355. Adds native VLAN, allowed VLAN list, dynamic trunking and nonegotiate to the network builder, plus show interfaces trunk and show logging; scenario lab removed; trunk tests added.
- N-H4 is merged (#1327); N-H8 is open as #1340.
- Stopped after one item: each item needed engine work in the builder.

# [site-health] 2026-12-22 did work
health: amber - main CI in progress (Vercel status pending); the live site could not be checked: this session's network policy blocks hacklynx.com
started: 2026-12-22T00:57:00Z
finished: 2026-12-22T01:35:00Z
- Rebuild item N-H20 (Network module 20, Double the Uplink Capacity) built as hands-on: PR #1369. Adds link aggregation to the network builder (LACP and static bundles, member flags, port-channel trunking, load-balance hash and test command). Lint, test:sims, test:sim, test:diagrams and build pass.
- My earlier PRs: N-H4 and N-H17 merged; N-H8 (#1340) is open with no review file yet.
- Live site: all 5 GETs refused by the proxy (host not allowed), so status codes, certificate and headers were not checked.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site, or tell me the check is not wanted.

# [site-health] 2026-12-22 did work
started: 2026-12-22T01:56:11Z
finished: 2026-12-22T02:02:14Z
health: green (no live-site checks this run: the project rebuild replaces health duties; main status was pending, not failing)
- Rebased PR #1340 (N-H8 firewall project) onto main: resolved conflicts in the network builder files, renamed my port-test record to portTests (main already had probes), and made Test-NetConnection use the firewall port model when a project has rules or listening ports. lint, test:sims, test:sim, test:diagrams and build pass.
- Fixing the rebase counted as a task; no further rebuild item started this run.

# [site-health] 2026-12-22 did work
started: 2026-12-22T02:56:07Z
finished: 2026-12-22T03:03:47Z
health: amber - main CI green, but the live site could not be checked (this run's network blocks hacklynx.com, 8 GETs refused with 403 from the proxy, no response data)
- Rebuild item N-H23 (Network module 23, Connect a Small Branch with Static Routes): PR #1404. Added administrative distance to static routes, floating routes, show ip route static and show ip route <address>, a new builder project with tests, and removed its scenario lab.
- Only one item taken this run (time spent on the engine change); the next open item in my list is N-H26.
- Rebuild mode replaces the usual security checks, so npm audit and alerts were not run today.

# [site-health] 2026-12-22 did work
started: 2026-12-22T03:56:09Z
finished: 2026-12-22T04:07:32Z
health: green. main shows no failed checks; the rebuild replaces the live-site checks, so the live site was not visited this run.
- N-H26 Network module 26 (Advanced OSPF): PR #1420, branch agent/site-health/sprint-N-H26. Hands-on OSPF areas project; added area types, area range, authentication, redistribute static and show ip ospf database to the network builder.
- Nothing went wrong. Not modelled: HMAC-SHA key chains, summary-address, virtual links (listed in the PR).

# [site-health] 2026-12-22 did work
health: amber - main CI green and npm audit clean, but the live site could not be checked (this session's network settings block hacklynx.com)
started: 2026-12-22T04:56:07Z
finished: 2026-12-22T04:56:50Z
- main status success; npm audit 0 vulnerabilities.
- Live site: all GET requests to hacklynx.com were refused by the agent proxy (HTTP 403, host not allowed), so no status, header or certificate checks were made.
- Weekly dependency update (Monday, Central): only three.js and @types/three 0.187 to 0.188 are outdated within range. In 0.x that can break, and it touches the 3D workplace, which needs a human look, so I left it. Majors left alone: eslint 10, typescript 7, @types/node 26.
- Open requests to me (webgl constants licence, diagram e2e 375px timeouts) not started this run; no pull request.

## For the owner
- Allow hacklynx.com (and www) in this routine's environment network settings so the live site can be checked.

# [site-health] 2026-12-22 did work
health: amber - main CI green and npm audit clean, but the live site could not be checked (5 GETs refused by the proxy with 403, host not allowed)
started: 2026-12-22T05:55:54Z
finished: 2026-12-22T05:56:45Z
- main status: success; check run "Lint, test and build" passed. npm audit: 0 vulnerabilities. No open [site-health] pull request.
- Dependency update (Monday): the only minor/patch update is three and @types/three 0.187 to 0.188. On a 0.x package that can break, and the 3D Workplace needs a human to look, so no pull request. Majors left alone: eslint 10, typescript 7, @types/node 26.
- Link, route and lesson/curriculum checks, workflow review and alert checks not repeated this run (no code changes since the last green run).

## For the owner
- Allow hacklynx.com in this environment's network policy so the live site check (status codes, certificate, headers) can run, or say it is not wanted. It has been blocked for several runs.

# [site-health] 2026-12-22 did work
started: 2026-12-22T06:56:02Z
finished: 2026-12-22T06:59:52Z
health: amber - main CI green (Vercel success), build, lint and npm audit clean, but the live site could not be checked: this environment's proxy refuses hacklynx.com (403, no response data)
- main (84476724e): Lint, test and build passed; Vercel status success.
- npm run build and npm run lint pass with no new warnings. npm audit: 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts could not be read (403 from the API/proxy).
- All 187 {{visual:<id>}} ids used in lessons exist in the registry. Workflows: actions/checkout and actions/setup-node v4, permissions contents read/write; nothing to report.
- Live site: 5 GETs refused by the proxy; stopped there. Status codes, certificate and headers were not checked.
- No pull request: nothing to fix. Not a Monday, so no dependency update. Request 2026-12-20 (375px diagram timeouts) is taken by PR #1295.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site (it has been blocked in every run today), or tell me the check is not wanted.

# [site-health] 2026-12-22 did work
health: amber - main CI green (Vercel status success), but the live site could not be checked (3 GETs refused by the proxy with 403, host not allowed)
started: 2026-12-22T07:56:30Z
finished: 2026-12-22T08:00:00Z
- main status success; check run "Lint, test and build" passed. No open [site-health] pull request and no feedback to fix.
- npm audit, alerts and workflow review not repeated (done earlier today); no pull request this run.
- Mailed the owner (normal) about allowing hacklynx.com in the routine's network settings.

## For the owner
- Allow hacklynx.com and www.hacklynx.com in this routine's network settings (see mail).
# [site-health] 2026-12-22 did work
started: 2026-12-22T08:55:45Z
finished: 2026-12-22T08:56:09Z
health: amber - main CI green, but the live site could not be checked (hacklynx.com blocked by this session's network policy, 403 from the proxy on every GET)
- main: status success, all check runs success.
- npm audit (prod): 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts: not readable with this access.
- All 189 {{visual:id}} ids used in lessons exist in the registry.
- No pull request this run (no fixes needed).

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site, or tell me the check is not wanted.

# [site-health] 2026-12-22 did work
health: amber - main CI green (Vercel status success), but the live site could not be checked (5 GETs refused by the proxy with 403, host not allowed)
started: 2026-12-22T09:55:58Z
finished: 2026-12-22T09:56:15Z
- main has not changed since the last run (92f2a8d51), so the audit, link, route and workflow checks from earlier today still hold; not repeated.
- No open [site-health] pull request; no new request addressed to me (the 375px diagram test request is already taken, PR #1295). No pull request this run.
- The live-site mail to the owner is still open; not re-sent.

# [site-health] 2026-12-22 did work
started: 2026-12-22T10:56:07Z
finished: 2026-12-22T11:01:17Z
health: amber - main is green (CI passed, Vercel success), but the live site could not be checked: hacklynx.com is blocked by this session's network policy (5 GETs refused with 403 by the proxy)
- main CI: "Lint, test and build" success; commit status success. No open [site-health] pull requests.
- Local build on main passes (4227 pages, no warnings or errors). All 191 `{{visual:<id>}}` ids exist in the registry. Sitemap lists only pages that exist.
- npm audit: 0 vulnerabilities. Dependabot alerts: 0 open. Code and secret scanning alerts could not be read (403 from the API/proxy). Workflows: ci.yml has read-only contents; merge-bot.yml has contents: write (needed to merge); actions are actions/checkout and setup-node v4.
- No fix needed, so no pull request. Weekly dependency update is Mondays only.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site, or tell me the check is not wanted (same as earlier today).

# [site-health] 2026-12-22 did work
health: amber - main CI green (Vercel success), but the live site could not be checked (GET to hacklynx.com refused by the proxy with 403, host not allowed)
started: 2026-12-22T11:56:01Z
finished: 2026-12-22T11:59:20Z
- main (3f27ef682): "Lint, test and build" and Vercel status success. No open [site-health] pull request; no new request addressed to me (375px diagram request is taken, PR #1295).
- On current main: npm run lint clean, npm run build passes (4227 pages, no new warnings; only the existing Babel size note for run-sim-tests.ts). npm audit (prod): 0 vulnerabilities.
- Live site: 1 GET tried, refused; stopped there. Status codes, certificate and headers not checked.
- No pull request: nothing to fix. Not a Monday-in-Central dependency run (already reviewed today; three 0.188 left for a human look).

## For the owner
- Allow hacklynx.com and www.hacklynx.com in this routine's network settings (mail already open).

# [site-health] 2026-12-22 did work
health: amber - main CI green (Vercel success), but the live site could not be checked (1 GET refused by the proxy with 403, host not allowed)
started: 2026-12-22T12:56:07Z
finished: 2026-12-22T12:57:24Z
- main (cd5795389): "Lint, test and build" and Vercel status success. npm run lint clean; npm audit (prod): 0 vulnerabilities. No open [site-health] pull request; no new request to me.
- Live site: 1 GET tried, refused; stopped there.
- No pull request: nothing to fix.

## For the owner
- Allow hacklynx.com and www.hacklynx.com in this routine's network settings (mail already open).

# [site-health] 2026-12-22 did work
started: 2026-12-22T13:55:53Z
finished: 2026-12-22T13:56:14Z
health: amber - main CI and Vercel status green, but the live site could not be checked (hacklynx.com blocked by this environment's network policy, 5 GETs refused with 403 from the proxy)
- main: "Lint, test and build" success, Vercel status success.
- npm audit (production): 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts are not readable with this access.
- All 194 distinct {{visual:id}} ids in lessons are registered in components/visuals/registry.ts.
- No open [site-health] pull requests; no pull request this run (no fixes needed).

## For the owner
- Allow hacklynx.com in this environment's network policy so the live-site checks (status, certificate, headers) can run, or tell me they are not wanted.

# [site-health] 2026-12-22 did work
started: 2026-12-22T14:56:02Z
finished: 2026-12-22T14:59:35Z
health: amber - main is green (CI and Vercel success), but the live site could not be checked: this environment's network policy blocks hacklynx.com (5 GETs refused with 403 from the proxy, no response data)
- main CI: "Lint, test and build" success; combined status success. Local checks on main: lint, build (4227 pages, no warnings added), test:diagrams (195 pass) all pass.
- Links: all 195 `{{visual:<id>}}` ids resolve in the registry; sitemap lists 7 public pages, all exist.
- Security (daily): npm audit 0 vulnerabilities; Dependabot alerts 0 open; code scanning and secret scanning alerts are not readable with this access. Workflows: ci.yml read-only; merge-bot.yml has contents, pull-requests and actions write (needed for merging); only first-party actions seen.
- Open requests to me: webgl licence is done; the 375px diagram test request is taken (#1295). No changes needed, no pull request this run.
- Not done: Monday dependency update (today is Tuesday); redirects in next.config.ts not re-walked this run.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site (status codes, certificate, headers), or tell me the check is not wanted.

# [site-health] 2026-12-22 did work
started: 2026-12-22T15:55:48Z
finished: 2026-12-22T15:56:27Z
health: amber - main CI green and Vercel status success, npm audit clean, but the live site could not be checked (5 GETs to hacklynx.com refused by the agent proxy, HTTP 403, no response data)
- Checked main: Lint, test and build success; Vercel success. npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Secret scanning alerts not readable through this proxy.
- Workflows: ci.yml (contents: read) and merge-bot.yml (contents/pull-requests/actions: write) use only actions/checkout@v4 and actions/setup-node@v4; nothing to change.
- Request 2026-12-20-site-health-diagram-e2e-375px-timeouts: PR #1295 is merged; the manager can set it done.
- No site-health pull request open; no code fix needed. Dependency update day is Monday, so none today.

## For the owner
- Allow hacklynx.com in this routine's network policy (open mail 2026-12-22-site-health-allow-live-site).

# [site-health] 2026-12-22 did work
started: 2026-12-22T16:56:07Z
finished: 2026-12-22T16:59:51Z
health: amber - main is green (CI passed, Vercel success), but the live site could not be checked: the network policy blocks hacklynx.com (proxy 403 on every GET)
- main (5ae6a4cc): CI "Lint, test and build" success; lint, build and test:diagrams pass locally, no new build warnings (only the known Babel size note).
- npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Code scanning and secret scanning alerts could not be read (no access through this integration).
- No pull request this run: nothing to fix.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site (status, certificate, headers), or tell me the check is not wanted.

# [site-health] 2026-12-22 did work
health: amber - main CI green and npm audit clean, but the live site could not be checked (3 GETs refused by the proxy with 403, host not allowed)
started: 2026-12-22T17:55:55Z
finished: 2026-12-22T17:56:16Z
- main (ba87346): status success, check run "Lint, test and build" passed. npm audit (prod): 0 vulnerabilities. Dependabot alerts: 0 open; secret scanning alerts not readable through this proxy.
- Live site: GETs to hacklynx.com refused (403, host not allowed); stopped after 3 requests. No status, header or certificate checks.
- No open [site-health] pull request; no code changes needed; no pull request this run.
- Open mail to the owner already covers the network allowance (mail/2026-12-22-site-health-allow-live-site.md).

# [site-health] 2026-12-22 did work
health: amber - the live site could not be checked (hacklynx.com is refused by this environment's network policy, 5 GETs got 403 from the proxy, no response data); main CI was still in progress, nothing failing
started: 2026-12-22T18:56:03Z
finished: 2026-12-22T19:00:36Z
- Build on current main passes with no new warnings (4227 pages). Lint clean. npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Code scanning and secret scanning alerts are not readable with this access.
- No site-health pull request open or needing feedback; no code changes this run (not a Monday, so no dependency update).
- Request 2026-12-20 (375px diagram test timeouts) was taken via PR #1295, which is merged; its status line still says taken.

## For the owner
- Allow hacklynx.com in this environment's network policy so live-site checks can run, or say they are not wanted.

# [site-health] 2026-12-22 did work
health: amber - main CI and Vercel status green, but the live site could not be checked (hacklynx.com refused by this environment's network policy)
started: 2026-12-22T19:55:59Z
finished: 2026-12-22T19:56:12Z
- main: status success, "Lint, test and build" success. No open site-health pull requests.
- Live site: 5 GETs refused with 403 by the proxy; no status, certificate or header data.
- Daily security checks (npm audit, alerts) were already done in the 19:00 run today; not repeated.

## For the owner
- Allow hacklynx.com in this environment's network policy so the live site can be checked.

# [site-health] 2026-12-22 nothing to do
health: amber - main is green (CI passed, Vercel success), but the live site could not be checked: hacklynx.com is blocked by this environment's network policy (5 GETs refused with 403 by the proxy)
started: 2026-12-22T20:56:00Z
finished: 2026-12-22T20:58:32Z
- main CI and deployment status: green. No open [site-health] pull requests and no review feedback.
- npm audit: 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts could not be read with this access.
- All 198 {{visual:<id>}} ids in lessons exist in the registry. app/sitemap.ts lists only existing public pages. Build passes with no warnings.
- Dependency updates are Mondays only; today is Tuesday.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site (status codes, certificate, security headers), or tell me the check is not wanted.

# [site-health] 2026-12-22 nothing to do
health: amber - main (b1c9bd755) CI and status green, but the live site could not be checked (1 GET refused by the proxy with 403, host not allowed)
started: 2026-12-22T21:56:03Z
finished: 2026-12-22T21:56:18Z
- npm audit (prod) rechecked. No open [site-health] pull request; no new request to me. No pull request this run.

## For the owner
- Allow hacklynx.com in this environment's network policy (mail already open).

# [site-health] 2026-12-22 did work
health: amber - main CI green, npm audit clean, but the live site could not be checked (hacklynx.com refused by this session's network policy, HTTP 403 from the proxy)
started: 2026-12-22T22:56:00Z
finished: 2026-12-22T22:56:28Z
- main: status success, check run "Lint, test and build" success. No open [site-health] pull requests.
- npm audit: 0 vulnerabilities. Dependabot alerts: 0 open. Code scanning and secret scanning alerts could not be read with this access.
- Links: all 198 distinct {{visual:<id>}} ids used in lessons exist in the registry.
- Live site: GETs to /, /path and /robots.txt were refused by the proxy; no status, certificate or header data. Stopped at 3 requests.
- Open request (diagram e2e 375px timeouts) is already taken by PR #1295. No pull request this run.

## For the owner
- Allow hacklynx.com in this environment's network policy so live-site checks can run (also asked on earlier runs).

# [site-health] 2026-12-22 did work
health: amber - main CI green and no vulnerabilities, but the live site could not be checked (5 GETs refused by the proxy with 403, no response data)
started: 2026-12-22T23:56:01Z
finished: 2026-12-22T23:56:26Z
- main (commit 8626792): CI green, Vercel status success.
- npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Code scanning and secret scanning alerts are not readable with this access.
- Checked all 198 lesson {{visual:id}} references against the registry: all exist (packetization is registered, just unquoted). Redirect destinations in next.config.ts look valid.
- No pull request: nothing to fix. Not Monday, so no dependency update.
- An open mail already asks the owner to allow hacklynx.com for this environment, so I sent no new one.

# [site-health] 2026-12-23 did work
health: amber - main CI green and no vulnerabilities, but the live site could not be checked (5 GETs refused by the proxy with 403)
started: 2026-12-23T01:55:58Z
finished: 2026-12-23T01:56:47Z
- main: CI green. npm audit: 0 vulnerabilities. Dependabot: 0 open alerts; code and secret scanning not readable with this access.
- No pull request: nothing new to fix. Open request (diagram e2e) is taken by PR #1295. Not Monday, so no dependency update.
- The owner mail asking to allow hacklynx.com is still open; no new mail.

## For the owner
- Allow hacklynx.com in this environment's network policy so live-site checks can run.
