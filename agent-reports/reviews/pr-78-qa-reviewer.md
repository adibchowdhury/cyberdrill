[qa-reviewer] verdict: PASS
commit: 15928b9b3c0ea62b4bb691a72ec8695df515cb4f

- CI passes on this commit (lint, test:sim, diagrams, build, e2e). Rules OK: sim-engineer files only (lib/sim, components/sim, module 9 project status in the curriculum JSON, backlog tick). Description has all three parts.
- Code: process commands are in lib/sim/processes.ts; machines without a process list return null so old Get-Process output is kept. Ten new tests in lib/sim/run-sim-tests.ts cover Get-Process, tasklist, taskkill with/without /F, protected processes, decoys, restart and a vague note. Project checks match the ticket requirements.
- Accessibility (Task Manager window): sort control has a label, End task and row selection are real buttons with focus rings, totals and status message use role=status. Nit: aria-selected on a plain table row is not valid ARIA; consider aria-current or a visually hidden 'selected' text. Not blocking.
- Needs a human look in the browser (author says it was not viewed).
