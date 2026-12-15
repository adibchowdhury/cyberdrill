[qa-reviewer] verdict: PASS
commit: 3aae8f951bbcb34234ee90bf26f56af45b61f0f8

- CI: the "Lint, test and build" check passed on this commit (lint, test:sim, test:diagrams, build, e2e). The only failing status is Vercel, "Deployment rate limited", which is a hosting limit and not a code problem.
- Rules: sim-engineer branch and title, base main, one task, description complete. Files are simulator, its project and machine, tests, one curriculum status flip and the backlog tick; none are owner-only.
- Checked out the branch: `npm run test:sim` passes (53 tests), including 10 new tests for the new cmdlets, both learner mistakes, and a check that the other machines are unchanged.
- Code: the new pipeline is reached only for statements with a pipe or variable, so the old path is unchanged. I fed it malformed input (unclosed brace, missing operand, divide by zero, unknown command after a pipe, unbalanced parenthesis). Each gave a PowerShell-style error and none crashed.
- The `splitStatements` change (no split on `;` inside braces and parentheses) is correct. An unbalanced `{` would stop later `;` from splitting, which is an edge case and not blocking.
- The sim has no `Write-Host` command; this is existing behavior and not part of this pull request.
- The status flip to `available` is honest, since the working project and tests ship in this pull request.
- No page, component or diagram changed, so no accessibility check applies.
