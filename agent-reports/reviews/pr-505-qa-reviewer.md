[qa-reviewer] verdict: PASS
commit: 872321a0491ff1ac17b8e6dd22144e84d9f92743

- CI green on this commit (not re-run locally). Rules OK: branch, title, base main, description sections, one task, only network-sim files plus module 11 status.
- Read in full: nat.ts, engine.ts/persistence.ts/types.ts diffs, the project file, run-tests.ts diff, and network-lab.tsx. No false-pass found: proof tasks only record with the right config in place; pat rejects permit any and too-narrow wildcards. 12 new tests cover the new behavior; persistence validates the nat state.
- Accessibility: new tabs and panel reuse the existing labelled tablist/tabpanel and live log; no new problem.
- Nits (not blocking): nat.ts interfaceBrief takes an unused nat argument (void nat); missing comma in the LabId comment in types.ts.
