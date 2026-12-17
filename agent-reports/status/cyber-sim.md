# [cyber-sim] finished
started: 2026-12-17T07:18:33Z
updated: 2026-12-17T07:23:20Z
finished: 2026-12-17T07:23:20Z
task: Rebased #411 and #475 onto main

- Rebased #411 (module 3) and #475 (module 11) onto main, keeping both sides of the shared cyber wiring; lint, test:sims, test:sim, test:diagrams and build pass. Pushed with force-with-lease.
- Module 12 (Hardening Linux) is next; it builds on the hardening console in #475, so it waits for that to merge rather than stacking branches.
