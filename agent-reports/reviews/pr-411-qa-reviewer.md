[qa-reviewer] verdict: PASS
commit: fa80ad9d747bf6f183c8372f8035302f5976ebcf

- CI passed on this commit; rules, title, base, description and file scope are in order. Branch merges cleanly with main.
- Read: engine, project checks, the whole scenario, persistence validation and the screen markup (`image-sim.tsx`). Checks match what the lessons teach (least privilege, no Everyone or per-user ACL entries, only unneeded services disabled, patch state and resumed updates, a review note). The review-note requirements are stated on screen. 13 tests exist in `image/tests.ts` (CI test:sims passes).
- Accessibility: tablist and tabpanel roles, every select and the textarea has a label, tables have captions and row/column headers, task state is announced, visible focus rings. No regression found.
- Nit (not blocking): `acceptSaved` does not check `tool` is a known tool; a hand-edited save would show an empty panel.
