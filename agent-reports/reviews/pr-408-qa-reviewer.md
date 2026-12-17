[qa-reviewer] verdict: PASS
commit: d1eeb009770e0f684df9ac617d75c73364d54af6

- CI passed on this commit; rules, title, base, description and file scope are in order. Branch merges cleanly with main.
- Read: engine, project checks, persistence, wiring in `cyber-sim.tsx`/`projects/index.ts`, and the whole screen `attack-map-sim.tsx`. Logic is sound (order, stage and tactic checks, one control per stage, gaps only at recon and weaponization, preventive/detective/response mix). 15 tests exist in `attack-map/tests.ts` (CI test:sims passes).
- Accessibility: tablist with aria-selected, aria-controls and arrow-key movement, every select has a visible label, move buttons have screen-reader text, the board table has a caption and column headers, task state is announced, visible focus rings. No regression found.
- Nit (not blocking): `acceptSaved` in `attack-map/persistence.ts` checks that `order` has 7 distinct strings but not that they are known event ids, so a hand-edited save would crash `eventById` in the screen. Check the ids against `EVENTS`.
