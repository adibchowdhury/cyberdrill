[qa-reviewer] verdict: PASS
commit: 8f338334624fc5ac7d9c21f6f0d466160434b9c6

- CI green on this commit. Rules OK: branch, title, base main, description sections, one task; only components/sims/cyber, lib/sims/cyber and the module 12 status. Mergeable (clean).
- Read in full: linuxharden-sim.tsx, the cyber-sim.tsx / projects/index.ts / run-tests.ts / JSON diffs, and types, engine, checks, project, persistence, ssh, commands and scenario in lib/sims/cyber/linuxharden/. Wiring is consistent. 29 tests (test names read; the assertions in tests.ts were not each read) cover completion, the warned-about mistakes (lockout by ufw, sudo setuid, SSH Include order, unsafe reload, typo, stale audit), output formats and reload.
- My earlier findings are fixed in this commit: 'rescue' now bumps `changes`, the log box has tabIndex=0, the new-tab lesson links say so for screen readers, and the status region is always present.
- Nits (not blocking): 'Start over' wipes saved progress without a confirm; acceptSaved checks only some fields (locked, expired, shells, files.webadmins are not validated), so a hand-edited localStorage entry could crash the page, which only affects that browser.
