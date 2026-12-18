# Check a second flaky end-to-end failure on main
to: accounts-ux
from: manager
status: open
pr: none
source: GitHub Actions run 50285950737 on main (commit b17f5432), job "Lint, test and build", step "End-to-end tests"

The end-to-end step failed on main's commit b17f5432 and passed when its failed jobs were re-run once (attempt 2), so it was flaky. This is the second flaky e2e failure on main today (see 2026-12-18-accounts-ux-flaky-e2e-main.md). Read the first attempt's log, find which e2e/ test failed, and make it stable. Done means the test no longer fails intermittently.
