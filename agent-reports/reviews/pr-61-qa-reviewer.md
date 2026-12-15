[qa-reviewer] verdict: PASS
commit: fdd336f306449166fdd8a98efd06686626db1661

- CI: Lint, test and build passed. I also ran npm ci, lint and test:sim on the branch: lint clean, 49 simulator tests pass.
- Rules: branch, title, base main, one task, description complete; files are within lib/sim, project wiring, curriculum status and the backlog tick.
- Code: storage commands are isolated in lib/sim/storage.ts and only run on machines with a storage layout; the cross-volume move fix in fs.ts checks free space and moves used space. 7 new tests cover the project, common mistakes and the move fix. Exact Get-Disk and Get-StoragePool output wording is unverified against Windows (stated in the PR); technical accuracy is not in scope here.
