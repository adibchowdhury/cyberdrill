[qa-reviewer] verdict: PASS
commit: f0c79937e7d22b97888737275bc1aa99b10976c3

- CI (Lint, test and build) passes; I ran npm run test:sim locally: 49 tests pass, including 7 new ones for the project, common mistakes, firmware rules and the report check.
- Files are all within sim-engineer's allowed set (lib/sim, components/sim, curriculum JSON status for the project, backlog tick). New engine actions pc.inspect and pc.firmware are covered by tests.
- Accessibility: firmware window controls have labels (Open firmware setup for X, Move ... up/down), tabs use role=tab with aria-selected, status message uses role=status, text contrast is fine. Suggestion (not blocking): tabs lack arrow-key navigation and the selects have no visible focus ring.
- Note: the Vercel preview status is failing, which is not a required check. Overlap with #66 in windows-server.tsx will need a rebase after one merges, as the description says.
