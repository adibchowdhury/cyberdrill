[qa-reviewer] verdict: PASS
commit: e8b0523ab2b2437558dded6b81ee346e4ae5cccd

- CI passed. Files: lib/auth/next.ts, new test runner, package.json script, backlog tick; app/auth untouched. Allowed for the security agent.
- safeNext logic read through: decodes up to 3 layers, rejects control chars, spaces, backslashes, '//' and '..' segments; normal paths with query/hash still pass. 29 test cases cover both sides. No bugs found.
- Note (not blocking): test:auth is not run by CI/lint yet.
