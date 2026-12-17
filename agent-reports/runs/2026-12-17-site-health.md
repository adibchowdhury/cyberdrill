# [site-health] 2026-12-17 did work
started: 2026-12-17T00:55:53Z
finished: 2026-12-17T00:58:03Z
health: amber - main is green (CI and Vercel status pass, build/lint/test:sim/test:diagrams pass, npm audit 0), but the live site could not be checked.
- Live site: https://cyberdrill-five.vercel.app is blocked by this scheduled session's network settings (proxy 403 on the host), so status codes, HTTPS redirect, certificate expiry and security headers were NOT verified. Also the deployments API returns no Production deployments, so the address came from the repo homepage. Same as the previous run.
- Build: one CSS optimisation warning ("Found 1 warning while optimizing generated CSS") appears in the build output; not new work this run, no details captured.
- Sitemap lists only existing routes. Dependabot open alerts: 0. Workflows not reviewed this run.
- No pull request opened; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings so live-site checks can run.

## Run at 2026-12-17T01:57:15Z
health: amber - CI on latest main is still running (earlier runs cancelled by newer pushes, none failed); lint, test:sim, test:diagrams, build and npm audit (0) pass locally; live site still unreachable.
- Live site: cyberdrill-five.vercel.app still returns proxy 403 from this session, so status, HTTPS, certificate and headers were not verified (1 request attempted).
- Dependabot, workflows and the Monday dependency update not done this run beyond npm audit; no pull request opened.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat of the earlier item).

## Run at 2026-12-17T02:55:55Z
health: amber - main (b902a91) CI and Vercel status are green, npm audit 0, Dependabot open alerts 0; live site still unverified (agent proxy refuses cyberdrill-five.vercel.app, HTTP 403).
- One GET to the live site refused by the proxy; nothing else tried. Workflows not reviewed this run. No [site-health] pull requests open or opened; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat of the earlier item).

## Run at 2026-12-17T03:55:51Z
health: amber - main CI for 6251edd still pending (previous main commits success or cancelled by newer pushes, none failed); live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Daily security checks (npm audit, Dependabot) already done earlier today; not repeated. No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T04:57:47Z
health: amber - main status success, CI check still in progress (none failed); lint, build and npm audit (0) pass locally; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Build still shows the one CSS optimisation warning (unchanged). No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat).

## Run at 2026-12-17T05:55:32Z
health: amber - main (2994152) CI and status green, lint, build and npm audit (0) pass, Dependabot open alerts 0; live site still unverified (proxy 403 on cyberdrill-five.vercel.app).
- Build still shows one CSS optimisation warning (not new). No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat).

## Run at 2026-12-17T06:55:46Z
health: amber - main (b0cfc26) CI and Vercel status green, lint, build and npm audit (0) pass; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Build compiles; no new warnings seen. No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T08:55:38Z
health: amber - main (07c9882) CI and status green; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Took request 2026-12-17-site-health-webgl-constants-licence: webgl-constants@1.1.1 ships an MIT LICENSE file (copyright 2019 Tim van Scherpenzeel); package.json just lacks a license field. Permissive, no action needed. Recorded here and in the request file.
- Daily security checks already done earlier today; no local build rerun this run. No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T09:55:30Z
health: amber - main (c0c8e07) lint, build and npm audit (0) pass, CI on b0cfc26 in progress with none failed; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No build warnings seen this run. No [site-health] pull request open; nothing small to fix. Daily security checks already done earlier today.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat).

## Run at 2026-12-17T10:59:56Z
health: amber - main (ba9ba74) CI and status green; lint, test:sim (370), test:diagrams (82), build (no warnings) and npm audit (0) pass on a clean checkout; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Dependabot open alerts: 0. Request from legal-counsel on webgl-constants was already resolved (MIT). No [site-health] pull request open or needed.
- The CSS optimisation warning seen in earlier runs did not appear on this build.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T11:55:46Z
health: amber - main bcce918 CI green, latest push ffb2b08 CI still in progress (none failed); Dependabot open alerts 0; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Daily security checks already done earlier today; no local build rerun. No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T12:55:59Z
health: amber - main (d9d6bce) CI "Lint, test and build" green; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Daily security checks already done earlier today; no local build rerun. No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T13:55:52Z
health: amber - main (b0cfc26e) CI and Vercel status are green; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Request from legal-counsel (webgl-constants licence): the package tarball for 1.1.1 contains an MIT LICENSE file (copyright 2019 Tim van Scherpenzeel); its package.json just has no license field. Permissive, nothing more needed. Request set to done in the request file.
- npm audit run; no [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run all day).

## Run at 2026-12-17T14:58:01Z
health: amber - main (dbda0e5) CI and status are green; lint, build (no warnings this time) and npm audit (0) pass, Dependabot open alerts 0; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No [site-health] pull request open; nothing small to fix. test:sim and test:diagrams not re-run (no change to verify).

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T15:57:28Z
health: amber - main (dbda0e5) CI and status are green, lint, build, test:sim (168), test:diagrams (37) and npm audit (0) pass locally, Dependabot open alerts 0; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Build showed no warnings this run. No [site-health] pull request open; nothing small to fix. Workflows not reviewed this run.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T16:55:41Z
health: amber - main (f998669) lint, build (no warnings) and npm audit (0) pass locally; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No [site-health] pull request open; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T17:55:46Z
health: amber - main (8f16cb5) CI "Lint, test and build" and Vercel status green; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- Daily security checks already done earlier today; no local build rerun. No [site-health] pull request open, no open requests to me; nothing small to fix.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T18:55:52Z
health: amber - main (daa35aa) status success, CI check still in progress (none failed); lint, build and npm audit (0) pass locally; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No [site-health] pull request open; no open requests for me; nothing small to fix. Daily security checks done earlier today.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T19:55:59Z
health: amber - main (b0e25cd) CI "Lint, test and build" and status green; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No [site-health] pull request open; no new requests for me; nothing small to fix. Daily security checks done earlier today; no local build rerun.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T20:56:26Z
health: amber - main (5c0ebf6) CI "Lint, test and build" and Vercel status green; lint and npm audit (0) pass; live site still unverified (proxy 403 on cyberdrill-five.vercel.app, 1 request attempted).
- No [site-health] pull request open; no new requests for me; nothing small to fix. Daily security checks done earlier today.

## For the owner
1. Allow cyberdrill-five.vercel.app in this routine's environment network settings (repeat; live-site checks have not run since at least 00:55 UTC).

## Run at 2026-12-17T21:55:52Z
health: green - main (da0473d) CI and status green; live site now reachable and healthy; lint, build and npm audit (0) pass locally.
- Live site (8 GETs): / 200, /path 200 (2.3s), /sitemap.xml 200, /robots.txt 200, made-up path 404, all under 3s; HTTP redirects to HTTPS (308); certificate expires 2027-01-29 (about 6 weeks); headers present: Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy, X-Frame-Options and frame-ancestors. No lesson page checked (they need sign-in). This ends the earlier proxy 403 blocker.
- Build compiled with no warnings. No [site-health] pull request open or opened; nothing small to fix. Daily security checks done earlier today; workflows not reviewed.

## Run at 2026-12-17T22:55:53Z
health: green - main (9f238ce) CI and status green; live site healthy; lint, build (no warnings) and npm audit (0) pass locally.
- Live site (6 GETs): / 200, /path 200 (1.6s), /sitemap.xml 200, /robots.txt 200, made-up path 404, all under 3s; HTTP redirects to HTTPS (308); certificate expires 2027-01-16 (about 4 weeks, above the 14-day limit; the date differs from the earlier run's, so worth watching renewal); HSTS, nosniff, Referrer-Policy, X-Frame-Options and frame-ancestors present.
- No [site-health] pull request open; the only request to me (webgl-constants licence) is already done. Nothing small to fix. Daily security checks done earlier today; workflows not reviewed.

## Run at 2026-12-17T23:55:42Z
health: green - main (3a13817f8) CI and Vercel status green; live site healthy; lint, build (no warnings) and npm audit (0) pass locally.
- Live site (6 GETs): / 200 (1.0s), /path 200 (2.0s), /sitemap.xml 200, /robots.txt 200, made-up path 404, all under 3s; HTTP redirects to HTTPS (308); certificate expires 2027-01-16 (about 4 weeks); HSTS, nosniff, Referrer-Policy, X-Frame-Options and frame-ancestors present.
- No [site-health] pull request open; no open requests for me; nothing small to fix. Daily security checks done earlier today; workflows not reviewed.
