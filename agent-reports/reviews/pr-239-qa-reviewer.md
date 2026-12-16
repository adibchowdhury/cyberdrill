[qa-reviewer] verdict: PASS
commit: a81c42554ee2acf33667f8bbd59fcc9eb3129ee8

CI passed on this commit (lint, test:sim, test:diagrams, build). Rules are in order: branch, title, base main, description, and only sim, curriculum JSON and backlog files changed. The new Group Policy simulator has 213 added lines of tests in lib/sim/run-sim-tests.ts. The curriculum status change to available matches the working simulation. The hook into cmd and PowerShell is gated on state.gpo, so existing machines are unaffected. No bugs found.
