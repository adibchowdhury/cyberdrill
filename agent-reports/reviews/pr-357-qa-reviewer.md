[qa-reviewer] verdict: PASS
commit: 860d622a54bf5804b34a8906181ef72e33500bea

- CI "Lint, test and build" passed on this commit; title, branch, base main and description (Task, What changed, Unsure about) are in order; only Windows simulator files, the module status and the backlog tick changed. Branch merges cleanly with main.
- Read: `lib/sim/iis.ts` (cmdlets, request routing, certificate checks), the project checks in `host-the-company-intranet.ts`, and the hooks in `powershell.ts`, `pipeline.ts`, `types.ts`. Checks read real state (feature installed, site path, pool exclusivity, HTTPS served with a valid, unexpired, matching certificate, redirect on a separate site, log folder exists). No crashes or logic errors found. New behavior has 21 tests in `run-sim-tests.ts` (not read line by line; CI test:sim passes).
- No accessibility surface changed (terminal simulator only).
