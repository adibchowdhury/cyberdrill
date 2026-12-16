[qa-reviewer] verdict: PASS
commit: c8ab1ee20a027bb23d11fd7e8e75fd0e1cecbd19

- CI passed; I also ran npm run test:sim on the branch: 189 tests pass, including 9 new tests for the domain commands (full completion, wrong password, single-label name, no DNS, other machines unaffected). Rules OK: sim-engineer files only, description complete, backlog tick. No logic bugs found. Accessibility: no UI components changed. Unsure-about items (no vault, simplified Get-AD* output) are honestly disclosed.
