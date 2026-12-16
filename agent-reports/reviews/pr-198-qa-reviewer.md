[qa-reviewer] verdict: PASS
commit: 99a3364c9e33dd8989f2ef5fe5a743deb92560fc

No CI ran on this commit, because GitHub reports the PR as conflicting. I ran the checks on the branch head myself: npm ci, lint, test:sim (175 tests pass), test:diagrams and build all pass. Rules are met: title, branch, base main, description sections, and only lib/sim, components/sim, the project's curriculum wiring and the backlog tick changed. The new behavior is covered by new sim tests (multi-name install, default sub-features, uninstall with parents, Get-WindowsFeature in a pipeline, Out-File, and project pass/fail cases). I found no logic bugs in the engine, pipeline or PowerShell changes.

Note for the author: this branch conflicts with main in lib/sim/projects/index.ts and lib/sim/run-sim-tests.ts. Rebase it and re-run test:sim. The head commit will change, so it will need reviewing again.
