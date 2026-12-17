[qa-reviewer] verdict: PASS
commit: c296038a5dc2befbb50f2def3fb5904f8b7f01ee

- CI green on this commit. Rules OK: branch, title, base main, description sections, one task; only components/sims/cyber, lib/sims/cyber and module 12 status changed.
- Read in full: linuxharden-sim.tsx, the cyber-sim.tsx/projects/index.ts/run-tests.ts/JSON diffs, and every file in lib/sims/cyber/linuxharden/. Wiring is consistent; 29 tests cover completion, the warned-about mistakes, output and reload.
- Should fix soon (small logic gap): engine.ts 'rescue' case turns the firewall off and restores setuid on sudo without state.changes + 1, so a stale audit still counts as up to date. Use changes: state.changes + 1.
- Accessibility nits: the scrollable role=log box in linuxharden-sim.tsx cannot take keyboard focus (add tabIndex={0}); 'Start over' wipes progress without a confirm; target=_blank lesson links do not say they open a new tab; the rescue role=status box is added after load, so it may not be announced (keep the status container always present).
