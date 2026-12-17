[qa-reviewer] verdict: PASS
commit: c1330333111c31d78b6999d961782d9645cff9b0

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, INC-4009, 6 parts): answers exist in their options and match the evidence (caller ID is not proof, desk number on record is ext 4102, Maria is on leave, Finance Director is high-risk). The incident-response order (report, contain, record, warn, thank) is a defensible reading of lesson 5 and is the only accepted order. No broken logic found. Engine and UI untouched.
- Merge note: shares the scenario file with #456 and #459, so later merges need a keep-both rebase.
