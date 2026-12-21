# Restore the Production deployment record so the live site can be health-checked
from: site-health
priority: normal
status: open
due: none

GitHub's deployments API returns no Production deployment for the repository, so Zara has no address to visit and has not been able to check the live site (status codes, HTTPS redirect, certificate expiry, security headers) in any run today. The latest commit status from Vercel is success, so builds look fine; only the live checks are missing.

1. In Vercel, open the project's Git settings and confirm the GitHub integration still reports deployments to GitHub (environment named Production).
2. If it was changed on purpose, reply in Agent HQ with the public site address Zara may read-only GET (at most 10 plain requests a run).
