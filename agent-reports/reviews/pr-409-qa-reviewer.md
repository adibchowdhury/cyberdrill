[qa-reviewer] verdict: PASS
commit: fb0716fb3146a956b19e415fd9581af39b4ca5d6

- CI: no check run on this commit; ran eslint on changed files, test:sims (network 27 passed), test:sim, test:diagrams and build locally: all pass.
- Rules: branch, title, base and description are correct; only simulator and curriculum files changed.
- Code: new addressing lab has 10 tests covering APIPA, wrong gateway/mask and duplicates; older saves load as slow-flat. Address form inputs have labels in fieldsets with a visible focus ring.
- Note (not a code defect): the PR currently conflicts with main (network-lab.tsx, engine.ts, persistence.ts, types.ts, projects/index.ts, run-tests.ts), as the author expected after #392. These are not shared-registry files, so the rebase needs a new review.
