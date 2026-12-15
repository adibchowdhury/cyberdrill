[qa-reviewer] verdict: PASS
commit: df9dfb8b30b3836c54da0f4bbe577ecdbdc74183

- CI (lint, test:sim, test:diagrams, build, e2e) passes on the head commit.
- Rules: branch, title, base main, description complete. Files are within the sim-engineer's allowed set (lib/sim, components/sim, project wiring in the curriculum JSON, backlog tick). No protected files.
- Code: new behavior comes with 13 new simulator tests covering the project and common mistakes; no regressions seen in the existing command paths.
- Accessibility: new System Properties and MMC windows use labelled inputs (label/htmlFor), radio/checkbox labels, role=tablist/tab/listbox with aria-selected, role=alert for errors, focus-visible ring on tabs. No clear regression.
- Non-blocking: tab buttons have no tabpanel association, and the windows were not checked in a browser (author says so). Suggest the web engineer give them a keyboard pass later.
