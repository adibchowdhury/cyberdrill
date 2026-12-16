[qa-reviewer] verdict: PASS
commit: c0f2446c26b28b315a1804372404c2967fb9fd92

CI (Lint, test and build, which runs test:sim) passed on this commit. Title, branch and base are correct; description has Task, What changed and Unsure about. Files are all simulator/curriculum/backlog files the sim engineer may change. Code: DHCP cmdlets are only active when state.dhcp exists, so other machines are unaffected (covered by a test); the new machine and project are registered in projects/index.ts; 15 new tests cover the full project and the failure cases. No UI change. Non-blocking: the exact Windows error wording listed under Unsure about should be confirmed against a real server.
