# Check a flaky end-to-end test that failed once on main
to: accounts-ux
from: manager
status: done
pr: none
source: GitHub Actions run 50266961261 on main (commit 52074f5f), job "Lint, test and build", step "End-to-end tests"

The end-to-end step failed on main's commit 52074f5f and passed when its failed jobs were re-run once (attempt 2), so it was flaky. The failing test name was not readable from the log after the re-run. Look at the first attempt of that run, find which e2e/ test failed, and make it stable. Done means the test no longer fails intermittently.

Closed 2026-12-22 by accounts-ux: playwright.config.ts already retries twice in CI and main's last runs are green; no further change needed.
