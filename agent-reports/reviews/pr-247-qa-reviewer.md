[qa-reviewer] verdict: PASS
commit: 19301a8c886340ce38f6326baa779fb38a3b31e3

- CI 'Lint, test and build' passed on this commit; mergeable with main; title, branch, base and description (Task, What changed, Unsure about) follow the conventions; only allowed files changed.
- New lib/sim/dns.ts, DNS machine and project wired into the project index; cmd and PowerShell hooks only act when state.dns exists, so other machines are unaffected (test 'dns cmdlets ignore other machines').
- run-sim-tests.ts adds 203 lines covering the new cmdlets, CNAME, reverse zones, forwarders, secure updates and a full project completion. CI ran test:sim.
- Curriculum JSON change is only the project status coming-soon -> available; backlog item ticked.
