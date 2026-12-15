[qa-reviewer] verdict: PASS
commit: de4a379d396e7623a2780a7a9141c771c5281c8e

- CI "Lint, test and build" passed on this commit; I also ran lint, test:sim (104 tests passed) and build locally: all pass.
- Rules: agent branch, [sim-engineer] title, base main, Task / What changed / Unsure about present. Files are sim files, the Windows curriculum JSON and one backlog tick, all allowed.
- Code: new task cmdlets/schtasks/wevtutil behavior has matching tests in lib/sim/run-sim-tests.ts (+229 lines). No logic bugs found.
- Accessibility: no UI changes.
