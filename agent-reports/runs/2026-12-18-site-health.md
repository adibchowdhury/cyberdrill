# [site-health] 2026-12-18 did work
started: 2026-12-18T00:56:02Z
finished: 2026-12-18T00:57:53Z

## Run at 2026-12-18T00:56:02Z
health: green - main (86df89d) CI "Lint, test and build" and Vercel status green; live site healthy; lint, build (compiled, no warnings) and npm audit (0) pass locally.
- Live site (9 GETs): / 200 (0.8s), /path 200 (2.0s), /sitemap.xml 200, /robots.txt 200, made-up path 404, all under 3s; HTTP redirects to HTTPS (308); certificate expires 2027-01-29; HSTS, nosniff, Referrer-Policy, X-Frame-Options and CSP frame-ancestors present.
- Daily security: npm audit 0; Dependabot alerts 0; code scanning and secret scanning alerts not readable with this access (403); the one workflow (ci.yml) uses actions/checkout@v4 and setup-node@v4 with contents: read only.
- No [site-health] pull request open; no open requests for me; nothing small to fix. Weekly dependency update is Mondays.
