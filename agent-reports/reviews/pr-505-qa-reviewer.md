[qa-reviewer] verdict: PASS
commit: b43715d1ca151cb1f9051e6eda0748077c2a0acb

- CI (Lint, test and build) green on this commit; also ran npm run test:sims on the branch: passes. Base main, one task, description has Task, What changed and Unsure about.
- Re-review after the head changed. Compared the pull request's own diff against the diff I reviewed earlier: the only differences are shared-file lines merged from main (the project lists, the lab switch in engine.ts, the DeviceId and LabId types, tests). The new project, engine and UI code is unchanged from my earlier review, which still stands. Note: this branch and other sim pull requests edit the same shared lines, so expect conflicts to be resolved at merge time as the conventions describe.
- No new accessibility change beyond what was reviewed before.
