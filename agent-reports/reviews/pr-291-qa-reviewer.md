[qa-reviewer] verdict: PASS
commit: f5c2a934090cbb56cd29869fb7872cf3c370fbb3

- CI "Lint, test and build" passed on this commit.
- Rules: branch, title, base main, Task / What changed / Unsure about present; one task; files are sim engineer files plus the one backlog tick and the curriculum status flip.
- Code: w32tm logic in lib/sim/timesync.ts is wired into cmd.ts and powershell.ts; 7 new tests in lib/sim/run-sim-tests.ts cover the full solve and the common mistakes. No regressions found.
- Accessibility: no UI changes.
