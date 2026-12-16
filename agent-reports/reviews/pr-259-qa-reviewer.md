[qa-reviewer] verdict: PASS
commit: 5ad64de399d896f486cea5ea26d70e383a699f6a

- CI passed. Files are all simulator/curriculum/backlog files a sim-engineer may change; remoting code is only active on machines with remoting set, so other projects are unaffected.
- 12 new tests in lib/sim/run-sim-tests.ts cover the new commands and wrong-answer paths. Ticket states what is not simulated. No regressions seen.
