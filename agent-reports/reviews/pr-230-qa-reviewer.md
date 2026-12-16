[qa-reviewer] verdict: PASS
commit: a42cb68c489d225f10cac2c497097c4d8320a66e

- Rules: files are within the sim-engineer's allowed set (sim code, project wiring, backlog tick).
- Code: new adtopology.ts, machine and project added and registered in projects/index.ts; the module's status changed to available in the curriculum JSON; run-sim-tests.ts adds ~165 lines of tests for the new commands.
- CI: Lint, test and build passed on this commit.
