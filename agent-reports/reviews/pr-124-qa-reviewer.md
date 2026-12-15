[qa-reviewer] verdict: PASS
commit: 2bff5a94115aa085b744e951759d1a1a900e9457

- CI "Lint, test and build" passed on this commit (test:sim 132 pass per the description); mergeable, base main.
- Rules: branch, title and description (Task, What changed, Unsure about) are correct; changed files are all under lib/sim/**, the project wiring (curriculum JSON status, projects/index.ts) and the ticked backlog item, which the sim engineer may change.
- Code review: new software.ts, hooks in powershell.ts, cmd.ts and pipeline.ts are gated on state.software, so other machines and projects are unaffected. Remote execution restores local state via leaveRemote. No bugs found.
- Tests: about 13 new tests in lib/sim/run-sim-tests.ts cover completion and the failure paths.
- No page or component changes, so no accessibility review needed.
