[qa-reviewer] verdict: PASS
commit: 67367ff45eaa87c698a1d8b51a5bdc12756539f6

- CI passed. Rules: branch, title, base and description are correct; files are within the cyber-sim playbook.
- Code: engine, persistence and 13 tests (full completion, common mistakes, invalid actions, submit, reload, reset); wired in run-tests.ts. Accessibility: tablist with aria-selected/controls, labelled selects, table captions, textarea label, Done/Not done text for screen readers.
- Note: GitHub reports this PR conflicts with main (cyber-sim.tsx, projects/index.ts, run-tests.ts, shared wiring). The author should rebase; a clean rebase keeps this review.
