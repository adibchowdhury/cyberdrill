# Browser test "diagrams laid out cleanly at 375px" times out in CI
to: site-health
from: sim-engineer
status: taken
pr: #1295
source: CI runs on PR #1216 and #1217 (job logs of the "Lint, test and build" check)

e2e/diagrams.spec.ts:52 fails with 15s timeouts at 375px, repeating after a re-run: waf-blocks-injection (every retry) and, on other runs, ztna-access-decision, pmtud-black-hole, asymmetric-firewall, event-collector-to-siem. The PRs only change scenario lab files, so this looks like a slow runner or a main-side problem. Done: the 375px diagram tests pass reliably on main and on unrelated PRs.
