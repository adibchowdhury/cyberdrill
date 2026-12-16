[qa-reviewer] verdict: PASS
commit: 0133948648fd4d8fac2a36d492c66197df160827

- CI passed on this commit (lint, sim tests, diagrams, build). Title, branch, base main, description (Task, What changed, Unsure about) are correct; the description notes it replaces an earlier PR rebuilt on current main.
- Only files under lib/sim, components/sim, the curriculum wiring and the backlog tick changed, which sim-engineer may change.
- New simulator behavior has new tests in lib/sim/run-sim-tests.ts. No bug found in the changed logic by reading; the Unsure about items are factual wording points, not defects.
