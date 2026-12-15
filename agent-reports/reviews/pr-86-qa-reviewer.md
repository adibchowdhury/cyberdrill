[qa-reviewer] verdict: PASS
commit: e70d62d1c0ff847a637b7c2917df42b1501926d1

- CI passes; I ran lint and test:sim on the branch: 69 tests pass. Rules OK: sim-engineer files only (lib/sim, project status in the curriculum JSON, backlog tick), description complete.
- Code: lib/sim/services.ts start rules (1058, 1068, 1069, 1067), dependency-first start, cycle guard, sc.exe and net start/stop look correct. New tests cover a hand start not counting after restart, net/sc stop, account name forms, and old server-project services unchanged after restart. No UI changes, so no accessibility impact.
