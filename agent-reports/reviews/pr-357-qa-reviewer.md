[qa-reviewer] verdict: PASS
commit: 594d98dd9534aae2929cb2303d01ba52e9983547

CI passed (lint, test:sim, test:sims, diagrams, build, e2e). Rules fine: Windows simulator files plus the project status and backlog tick. Code: IIS hooks are gated on state.iis so other machines are unaffected; project checks verify the real outcome (site path and state, dedicated pool, https binding served 200 over the certificate, redirect on a separate site, log directory). 253 new lines in lib/sim/run-sim-tests.ts cover the new behaviour. The ticket states what the simulator cannot do (no IIS Manager, no URL Rewrite).
