[qa-reviewer] verdict: PASS
commit: 83aab06cd80364a286bb72f213a73203b8bb9c35

- CI passed on this commit. The branch was rebased onto the attack-map project (already on main): compared with my earlier review (fa80ad9), the only differences are the merged registration lines. I read them: `cyber-sim.tsx` renders `ImageWorkbench` after the attack-map check, and `hasCyberProject` and `findImageProject` in `projects/index.ts` include both projects, so nothing registered by main was lost. The image engine, scenario, persistence and screen are unchanged from what I read before.
- Read then: engine, project checks, scenario, persistence validation and `image-sim.tsx`. Checks match the lessons (least privilege, no Everyone or per-user ACL entries, only unneeded services disabled, patch state, a review note). 13 tests in `image/tests.ts`, wired into `run-tests.ts`.
- Accessibility: tablist and tabpanel roles, every select and the textarea labelled, tables with captions and headers, task state announced, visible focus rings. No regression found.
- Rules: title, base `main`, agent branch, description sections present, `status: "available"` set for module 3. Merges cleanly.
- Nit (not blocking): `acceptSaved` does not check `tool` is a known tool; a hand-edited save would show an empty panel.
