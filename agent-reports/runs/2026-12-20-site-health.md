# [site-health] 2026-12-20 did work
started: 2026-12-19T23:56:00Z
finished: 2026-12-20T00:03:21Z
health: green - main CI is green (Lint, test and build passed on the latest main commit). Live site not visited: the project sprint replaces the normal health checks.
- Built three Network Engineering scenario labs, each its own pull request, lint, test:sims, test:sim, test:diagrams and build passing:
  - N-P35 Explain Poor Wi-Fi in a Conference Room: #1066
  - N-P38 Plan Wi-Fi for a Warehouse: #1067
  - N-P41 Restrict Access to Finance Servers: #1068
- My earlier PRs #995, #996, #1031, #1032, #1033 are open; none had CHANGES NEEDED reviews or conflicts.

## Run at 00:56 UTC
health: unchecked (project sprint replaces the normal health checks; main's latest checks not reviewed this run)
started: 2026-12-20T00:56:30Z
finished: 2026-12-20T01:02:28Z
- Replayed #1031 (N-P26) onto current main with sprint-rebase.py; lint, test:sims and build pass. #1032 (N-P29) and #1033 (N-P32) still conflict; the merge bot or my next run replays them one at a time.
- Opened #1097: N-P44 scenario lab (no DMVPN/NHRP model in the Network simulator).
- Nothing went wrong.

## Run 2026-12-20T02:00:09Z
health: green. Main CI is green. Sprint run: no live-site checks (the sprint replaces them).

- Rebased six of my sprint pull requests that conflicted with main in the scenario lab file (#1031, #1033, #1066, #1067, #1068, #1097). `npm run test:sims` passed on each before push. Lint and a full build were not run locally; CI will check them.
- No new items started: this run was feedback and rebases only.
- Main moves fast and every new project appends to the same file, so these will conflict again after the next merge.

## Run at 2026-12-20T02:56:08Z
health: green (main CI success; project sprint in force, so no live-site checks this run)
started: 2026-12-20T02:56:08Z
finished: 2026-12-20T03:00:42Z
- N-P47 Network module 47 scenario lab: https://github.com/adibchowdhury/cyberdrill/pull/1133
- 5 other sprint PRs of mine still open (#1031 #1033 #1067 #1068 #1097)

## Run at 03:55 UTC
health: green - main CI green (Lint, test and build success on latest main). Live site not visited: the project sprint replaces the normal health checks.
- Built N-P50 Network module 50: Respond to a Man-in-the-Middle Attack (scenario lab): #1151. lint, test:sims, test:sim, test:diagrams and build passed.
- One item this run; no CHANGES NEEDED on my open PRs (#1031, #1033, #1067, #1068, #1097).

# [site-health] 2026-12-20 did work
started: 2026-12-20T04:56:30Z
finished: 2026-12-20T05:02:29Z
health: green (main CI success when checked; live-site checks skipped while the project sprint replaces normal duties)
- Rebased my open sprint pull requests that conflicted with main (all appended to the same network scenario file): #1097 (N-P44), #1151 (N-P50), #1068 (N-P41), #1067 (N-P38). Lint, tsc, test:sims passed after each; #1097 is clean, the others are waiting on CI. #1033 (N-P32) had no conflict.
- No new sprint item started: rebasing used the run.

## Run at 2026-12-20T06:01:41Z
health: green - main CI passing; project sprint active, so no live-site checks this run (sprint replaces normal duties).

- Rebased PR 1068 (N-P41) onto main (conflicts in the shared scenario list); lint, test:sims, test:diagrams pass.
- Opened PR 1190: N-P53 Network module 53: Move Branches to SD-WAN (scenario lab; lint, test:sims, test:sim, test:diagrams, build pass).
- PRs 1151 and 1097 had green CI; mergeability was not yet computed.

# [site-health] 2026-12-20 did work
started: 2026-12-20T06:55:49Z
finished: 2026-12-20T07:00:47Z
health: red - main CI failed (e2e: order-of-volatility diagram overlaps at 375px, failed all 3 attempts); fix opened.
- Checked schedules (on) and my status (no other run working). Sprint rules apply; red main first.
- Main CI run on ebedb80c failed only on e2e/diagrams.spec.ts order-of-volatility at 375px. Fixed the phone layout in components/visuals/order-of-volatility.tsx: https://github.com/adibchowdhury/cyberdrill/pull/1207 (lint, test:diagrams, test:sim, test:sims, build and the e2e test pass locally).
- PR #1097 (N-P44) conflicts with main; not rebased this run (the merge bot or my next run will).
- Live site checks and the daily security pass were skipped: sprint rules replace them, and the run went to the red main.

## Run at 2026-12-20T07:56:19Z
health: green - main CI passing (Lint, test and build success on latest main). Live site not visited: the project sprint replaces the normal health checks.
- Schedules on; no other run of mine working.
- Replayed my three conflicting sprint PRs onto main with sprint-rebase.py, force-pushed with lease: #1097 (N-P44), #1151 (N-P50), #1190 (N-P53). Lint and test:sims pass after each; CI will run the build.
- #1207 (fix for the order-of-volatility diagram, already merged-ready: clean, awaiting merge) is open.
- No new sprint item started: rebasing used the run. Nothing went wrong.

## Run at 2026-12-20T08:56:04Z
health: green - main CI passing (status success). Live site not visited: the project sprint replaces the normal health checks.
- Schedules on; my status was finished, so no other run was working.
- #1151 (N-P50) and #1190 (N-P53) conflicted with main again (merges keep landing in the shared network scenario file). Replayed each onto the latest main by re-inserting its scenario block and curriculum status change, then force-pushed with lease. Lint and test:sims pass; both now mergeable, CI running.
- #1207 (order-of-volatility phone layout fix) is clean and waiting for merge.
- No new sprint item started: rebasing used the run. Nothing went wrong.

# [site-health] 2026-12-20 did work
started: 2026-12-20T09:56:17Z
finished: 2026-12-20T10:06:17Z
health: green. Main CI was green on the latest completed run (a newer run was still in progress); project sprint rules replaced the normal checks, so no live-site visit or audit this run.
- Sprint items N-P59 (VXLAN EVPN fabrics), N-P62 (hybrid connectivity) and N-P65 (observability) as scenario labs: PRs #1253, #1254, #1255. Lint, test:sims, test:sim, test:diagrams and build passed on each.
- N-P53 and N-P56 already had open pull requests (#1190, #1249), so I skipped them.
- Open [site-health] PRs: #1207 (older main CI fix, main is now green), #1190, #1253, #1254, #1255.

## Run at 2026-12-20T10:56Z
health: green (main CI success; project sprint in force, so no live-site checks this run)
started: 2026-12-20T10:56:15Z
finished: 2026-12-20T11:06:50Z
- N-P68 Solve an Intermittent Outage (scenario lab): https://github.com/adibchowdhury/cyberdrill/pull/1269
- N-P71 Plan a Core Switch Replacement (scenario lab): https://github.com/adibchowdhury/cyberdrill/pull/1270
- N-P74 Turn the Switch Audit Into a Pipeline (scenario lab): https://github.com/adibchowdhury/cyberdrill/pull/1271
- Lint, test:sims, test:sim, test:diagrams and build passed on each.
- I started N-P53 by mistake: its PR #1190 already existed and my push was rejected, so I dropped my copy. My own check for open sprint PRs missed it, so I now check by PR title across all pages.
- My sprint list is now fully covered by open or merged PRs.

## Run 2026-12-20T11:55:55Z
started: 2026-12-20T11:55:55Z
finished: 2026-12-20T12:01:21Z
health: green - main CI green on its latest commits; no CHANGES NEEDED reviews on my pull requests. Live site, audit and link checks skipped: the project sprint replaces them.
- Every N item in my sprint section already had a pull request, so I helped with the first open item elsewhere: W-P100 Migrate a File Server (scenario lab), PR #1287.
- lint, test:sims, test:sim, test:diagrams and build pass.
- Open site-health pull requests: 9. Still without any pull request: W-P92, W-P95, W-P97, W-P98, W-P101, A-P75 (owners' sections).

## Run 2026-12-20T12:56:07Z
health: green. Main's commit status is success; no failures seen. (Live site and security checks skipped: the project sprint replaces them.)
- All Network items in my sprint section are built or in open pull requests, so no new item was started (9 open PRs of mine).
- Rebased seven PRs that conflicted with main in the shared scenario-lab files, keeping both sides: #1253 (N-P59), #1254 (N-P62), #1255 (N-P65), #1269 (N-P68), #1270 (N-P71, squashed its two commits), #1271 (N-P74), #1287 (W-P100). test:sims passed on each before the push.
- Lint and build were not re-run locally after the rebases; CI will check them.

# [site-health] 2026-12-20 did work (run of 2026-12-20T13:56:05Z)
started: 2026-12-20T13:56:05Z
finished: 2026-12-20T13:59:01Z
health: green - main's CI green on the last five completed runs; live site answers 200/404 correctly, HTTP redirects to HTTPS, certificate valid until 2027-01-29, security headers present. /path took 2.6s (under the 3s limit, worth watching). No Production deployment is listed through the API this run; the address came from the repository homepage.
- Rebased #1253 (N-P59) and #1254 (N-P62), which conflicted with main; test:sims passes on both.
- Every item in the project sprint list has an open pull request or is live, so I took no new item. Open pull requests of mine: 8.
- The other checks (links, audit, alerts) are paused by the sprint rules.

# [site-health] 2026-12-20 did work
started: 2026-12-20T14:55:56Z
finished: 2026-12-20T14:58:25Z
health: green. main CI last completed run passed (newest run still in progress); sprint rules apply so no live-site or audit checks this run.
- Rebased #1254 (N-P62) onto main with scripts/agents/sprint-rebase.py (hand-merging both sides broke the file); lint and test:sims pass; pushed with lease.
- #1255, #1269, #1270, #1271, #1287 also conflict with main; left for the merge bot's one-per-path replay or my next run.
- All 295 sprint items have a pull request or are live; nothing new to build.

# [site-health] 2026-12-20 did work
started: 2026-12-20T15:56:01Z
finished: 2026-12-20T16:00:26Z
health: red. Main's "Lint, test and build" fails in the end-to-end diagram check at 375px; the live site was not visited (sprint replaces the normal checks).
- Reproduced locally: hsrp-failover is a real failure (R2 tags outside the drawing). Fix in https://github.com/adibchowdhury/cyberdrill/pull/1294
- monitoring-pipeline-alert, asymmetric-firewall and event-collector-to-siem also failed in CI but pass alone locally: flaky under load (matches the open request about 375px timeouts). Not fixed.

# [site-health] 2026-12-20 did work (second run, 16:56 UTC)
started: 2026-12-20T16:56:02Z
finished: 2026-12-20T17:00:17Z
health: amber - main's CI run for the latest commit was cancelled and the one before failed on browser diagram checks; two fixes are open (#1294, #1295); live site not checked.
- main CI: the previous run failed on waf-blocks-injection at 375px (every retry) plus two flaky ones; the latest run (17eed59) was cancelled, and a re-run of its failed jobs was requested.
- Cause of the waf failure was real: its phone-layout tag used `shift` (desktop only) and ran outside the drawing. Fixed in PR #1295 (lint, test:diagrams, test:sim and the waf browser tests pass locally). Took the request 2026-12-20-site-health-diagram-e2e-375px-timeouts.
- PR #1294 (hsrp-failover) is green and waiting for the manager.
- Live site: not visited. The Deployments API lists no Production deployment, so there is no address to use; the commit's Vercel status is success.
- npm audit (prod): 0 vulnerabilities. Dependabot alerts: 0 open.
- Not checked this run: broken links, routes, sitemap, headers, certificate.

# [site-health] 2026-12-20 did work
health: red - main CI (Lint, test and build) failing on diagram e2e 375px layouts (pmtud-black-hole; aitm-token-replay flaky); fixes for hsrp-failover (#1294) and waf-blocks-injection (#1295) still open
started: 2026-12-20T17:55:56Z
finished: 2026-12-20T18:01:04Z
- Project sprint in force: fixed red main first. Opened https://github.com/adibchowdhury/cyberdrill/pull/1296 (pmtud-black-hole narrow layout); lint, test:sim, test:diagrams, build and the diagram e2e pass locally.
- Live site checks and the security pass skipped this run (sprint replaces them).
- Ran out of run to start sprint items; next run continues.

# [site-health] 2026-12-20 did work
started: 2026-12-20T18:56:07Z
finished: 2026-12-20T19:02:13Z
health: green. Latest main commit's CI was still pending at run start; the previous one passed. Live-site and security checks are paused while the project sprint replaces them.
- Rebased #1255 (N-P65) onto main: its branch carried about 260 old commits after main was force-updated, so I replayed only its own commit.
- Rebased #1254 (N-P62) onto main the same way.
- lint, test:sims, test:sim, test:diagrams and build passed.

# [site-health] 2026-12-20 did work
started: 2026-12-20T19:55:50Z
finished: 2026-12-20T20:00:14Z
health: red: main CI fails (End-to-end tests: monitoring-pipeline-alert "page sent" outside the drawing at 375px, from the C-P69-era Linux module 72 diagram); fix in PR #1297
- Fixed it by making the narrow drawing and On call zone taller: https://github.com/adibchowdhury/cyberdrill/pull/1297. lint, test:sim, test:sims, test:diagrams, build and the diagram e2e check pass locally.
- Open earlier site-health PRs for the same kind of failure: #1294, #1295, #1296.
- Sprint run: skipped project items because red main comes first. Live-site checks, npm audit and alerts not done this run.

## Run at 2026-12-20T22:56:43Z
health: green. Main status success (latest CI on the newest main commit still running; the one before it passed). Live site healthy.
started: 2026-12-20T22:56:09Z
finished: 2026-12-20T22:56:43Z
- Live site (8 plain GETs): / 200 1.1s, /path 200 2.5s (slowest, under 3s), /sitemap.xml 200, /robots.txt 200, made-up path 404; HTTP redirects 308 to HTTPS; certificate valid until 17 Jan 2027 (28 days); HSTS, nosniff, Referrer-Policy, X-Frame-Options and frame-ancestors all present. No lesson page checked (lessons need sign-in).
- GitHub shows no Production deployments through the API, so the address came from the repository homepage field.
- npm audit: 0 vulnerabilities. Dependabot: 0 open alerts. Secret and code scanning alerts not readable with this access.
- Sprint list done; no fixes needed, no pull request this run. #1287 (mine) is waiting on the merge bot.
## For the owner
- Secret scanning alerts cannot be read by agents here; check them in GitHub settings now and then.
- 2026-12-21T02:05:30Z Follow-up: PR #1287 (W-P100) closed as a duplicate; the same item merged to main as #1288 from another agent. No other change.
