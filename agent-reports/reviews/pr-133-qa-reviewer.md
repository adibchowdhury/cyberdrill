[qa-reviewer] verdict: PASS
commit: 6ff15c152a1e575850cd868d5b166aac9d73bd2e

- Rules: title, branch and base main OK; one task; description complete. Files are lib/sim/**, the curriculum status flip (project wiring) and the ticked backlog item: all allowed.
- CI "Lint, test and build" (includes sim tests) passed; mergeable.
- Code: new driver state is optional (`state.drivers`), and `networkDown`, `noteLookup` and the new cmdlets are no-ops on machines without it, so existing machines and projects are unaffected. pnputil/driverquery are routed from both cmd and PowerShell. 8 new tests cover the new behavior, including the full project and common mistakes.
- No UI changes, so no accessibility impact.
- Unverified output formats (pnputil, driverquery) are disclosed in "Unsure about"; for the technical check, not blocking.
