[qa-reviewer] verdict: PASS
commit: cd79b26e25c95de82ea45f18e3217adfc9241fb7

- CI (Lint, test and build) green on this commit; also ran npm run test:sims on the branch: passes. Base main, one task, description has Task, What changed and Unsure about.
- Re-review after the head changed. Compared the pull request's own diff against the diff I reviewed earlier: the only differences are shared-file lines merged from main (the project lists, the lab switch in engine.ts, the DeviceId and LabId types, tests). The new project, engine and UI code is unchanged from my earlier review, which still stands. Note: this branch and other sim pull requests edit the same shared lines, so expect conflicts to be resolved at merge time as the conventions describe.
- No new accessibility change beyond what was reviewed before.
