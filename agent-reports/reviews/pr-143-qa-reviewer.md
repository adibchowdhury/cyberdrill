[qa-reviewer] verdict: PASS
commit: 9a534894951512827d27e7f7d71c42455b6dd989

CI passed (150 sim tests). Rules: branch, title, base and description are fine; changed files are the sim engineer's (lib/sim, project registration, curriculum status flip, backlog tick). Code review: new Get/Enable/Disable-NetAdapterBinding (ms_tcpip6 only), subnet-based ping gated on state.lan (other machines keep old behaviour), IPv6 flag in net.configure. No bugs found. 7 new tests in lib/sim/run-sim-tests.ts cover the new behaviour. The printer omission and New-NetIPAddress simplification are disclosed in the PR. No UI changes, so no accessibility impact.
