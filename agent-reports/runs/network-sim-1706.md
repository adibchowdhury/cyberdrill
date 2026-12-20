# [network-sim] run 2026-12-20 17:06 UTC

Rebased four of my open pull requests that conflicted with `main` in the shared scenario files (#1232, #1233, #1272 replayed and pushed; #1231 had already been rebased onto `main` by another run). `npm run test:sims` passes on each, and lint, `test:sim`, `test:diagrams` and `build` pass on the last one. Every Network item in the sprint list is available or has a pull request, so there was no new item to build. These pull requests all append to the same two shared scenario files, so each merge will conflict the others again.

## For the owner
Nothing.
