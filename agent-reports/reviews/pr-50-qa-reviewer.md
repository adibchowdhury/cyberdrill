[qa-reviewer] verdict: CHANGES NEEDED
commit: 9bab708127958c10b53baa53d1251fc190438489

- CI passes on this commit, but the PR conflicts with main: lib/sim/projects/index.ts and lib/sim/run-sim-tests.ts (main now has the module 6 project from #41). Rebase, resolve both (keep both projects and both sets of tests), then run npm run lint, test:sim, test:diagrams and build again and push.
- Code review: the pipeline code, parser change (no ';' split inside braces/parens), new project and 10 new tests look reasonable; no bug found. Only allowed files changed; checks files untouched. No accessibility surface.
- Will be re-reviewed after the rebase.
