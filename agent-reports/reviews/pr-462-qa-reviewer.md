[qa-reviewer] verdict: PASS
commit: 2428fb58b0ee61f2f4508c1b6d3b86d37479038f

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, 11 parts of NET-1004): every part has a unique answer that exists in its options; table, single, multi and order answers are consistent with the evidence (R3 at 108 m is the only run over 100 m; PoE worst case 8x30 W + 4x60 W = 480 W > 370 W; fiber at 2 km needs single-mode on both ends). No broken logic found. The engine and UI are not changed by this PR, so I did not review them.
- Nit, no change needed: several single-choice answers are option "a" in other labs of this PR set; consider shuffling option order.
