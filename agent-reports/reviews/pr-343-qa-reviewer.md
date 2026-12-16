[qa-reviewer] verdict: PASS
commit: 5a94d30dffe2ea70d7b4b6841613d3923d3323dd

CI passed. Allowed files for the sim engineer (lib/sim/**, curriculum status, backlog tick). Wiring checked: pki is only dispatched when state.pki exists, in both cmd and PowerShell, so other machines are unaffected; the project is registered; the curriculum status changes to available. run-sim-tests.ts adds about 140 lines covering every new cmdlet and certutil path, including wrong-name, wrong-template, standalone-CA, bad-AEPolicy and reload cases. No bugs found.
