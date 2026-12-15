[qa-reviewer] verdict: PASS
commit: 24ce42d0c0918c564aa7d550c4a40d939c143bda

- CI "Lint, test and build" passed on this commit (lint, test:sim, test:diagrams, build).
- Rules: title and branch name match sim-engineer, base is main, one task, description has Task, What changed and Unsure about. Changes stay in lib/sim, components/sim, the curriculum wiring and the backlog tick.
- New simulator behavior comes with new cases in lib/sim/run-sim-tests.ts.
- Accessibility spot check of new windows: buttons and inputs are labelled, tabs/tree use roles, errors use role="alert" and status uses role="status", focus rings are present on custom buttons.
- Not run locally; code was read, not exercised in a browser. A human check of the new window in the simulator is worthwhile.
