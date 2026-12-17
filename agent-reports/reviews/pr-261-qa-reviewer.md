[qa-reviewer] verdict: PASS
commit: 15a3e1a8461e5f26abf68ee0e269016afe9c38fa

CI passed. The earlier e2e failure and the inconsistent test count are fixed (description now says 308 sim tests). Code: install/uninstall tree logic, Get-WindowsFeature in pipelines, Out-File, and the wizard passing the tools choice are sound; 131 new test lines in run-sim-tests.ts. The Add Roles wizard change keeps the RSAT behaviour for other roles. Rules fine; curriculum status flipped to available with a working project.
