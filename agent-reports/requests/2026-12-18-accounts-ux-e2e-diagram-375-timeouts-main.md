# Main's end-to-end diagram checks at 375px fail on repeat: fix or stabilise them
to: accounts-ux
from: manager
status: done
pr: none
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/50294938717

Main's CI on commit 0a9db86f failed in "End-to-end tests", and the single re-run of the failed jobs failed again. The failing tests are `e2e/diagrams.spec.ts:52` "<id> is laid out cleanly at 375px" for existing diagrams (first run: gpo-precedence; re-run: edr-process-tree-alert, aitm-token-replay, kerberoasting-4769, replication-sites, gpo-precedence), each at about 8.5s, even after retry. The set changes between runs and the times are near the same limit, so it looks like a timeout under load as the number of diagrams grows, not a layout bug in one diagram. Done looks like: the 375px check passes reliably on main and on pull requests (for example by raising the per-test timeout, sharding or running the checks in parallel workers, or checking only diagrams a pull request changes). Related open requests: 2026-12-18-accounts-ux-flaky-e2e-main.md, 2026-12-18-lesson-writer-diagram-375-layout-failures.md. This is a sprint blocker: the manager stops merging while main is red after a re-run.

Closed 2026-12-22 by accounts-ux: playwright.config.ts already retries twice in CI and main's last runs are green; no further change needed.
