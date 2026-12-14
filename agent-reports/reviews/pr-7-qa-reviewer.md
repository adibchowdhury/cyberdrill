[qa-reviewer] verdict: PASS
commit: dbacf4809c32d589165f5a81b07246c9ea8cfd5e

- CI succeeded on this commit, including test:sim (26 pass).
- Rules: OK. Files are all within sim, curriculum status flip and backlog tick. Owner-only files are untouched.
- Code: accounts is optional on MachineState, so saved states and module 21 are unaffected. Names are case-insensitive, built-in accounts and groups cannot be removed, password policy is enforced on new and set. 8 new tests cover completion by PowerShell and net, mistakes and errors. No bugs found.
- Known gap, disclosed by the author: module 12 progress tracking and the Computer Management GUI are not built. The lesson 5 wording is in PR #3 and should be aligned after both merge.
