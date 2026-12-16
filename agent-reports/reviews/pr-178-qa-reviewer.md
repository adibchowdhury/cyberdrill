[qa-reviewer] verdict: PASS
commit: 7d14649f616623adada4ad77e2c4fe9306e8700c

- Simulator PR. CI passes (lint, test:sim, test:diagrams, build). New behaviour (lib/sim/remoting.ts, hq-fs01 machine, project) is gated on state.remoting, so other machines are unaffected. 12 new tests in lib/sim/run-sim-tests.ts cover completion and common mistakes. Project marked available in the curriculum JSON and registered in projects/index.ts. Files are all simulator, curriculum JSON and backlog. Minor, not blocking: Unsure-about list says output wording is unverified against real Windows Server 2025.
