[qa-reviewer] verdict: PASS
commit: 809bfec33ec55db40857536200641c7c60f8eff3

- CI (Lint, test and build) green on this commit; test:sims also passed when run on the branch head.
- Rules: branch, title, base main, description sections, one task; only lib/sims/linux and module 9 project.status changed.
- Read in full: lib/sims/linux/accounts.ts and the diffs of commands.ts, fs.ts, projects/index.ts, the project file and the curriculum JSON. Project checks have no false-pass or false-fail path (locking lena does not count, deleting omar fails the lock check). sudo restores state.user in a finally block.
- Not read line by line: the bodies of the 13 new tests in run-tests.ts (names and passing suite only).
- Note (not blocking): useradd/usermod -s accept any shell string, as real tools do. No UI changes, so no accessibility review needed.
