[qa-reviewer] verdict: PASS
commit: 097e772a4702bffff1df7f49b157c8fbc882a107

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, REQ-3002, 7 parts): answers all exist in their options and match the evidence (AllowAll firewall rule, East US backup vault outside the approved regions, badge-log finding belongs to the provider). Lesson numbers on parts are in 1 to 5. No broken logic found. Engine and UI untouched.
- Nit, no change needed: the "evidence" order part has two defensible orders for its last two steps (note the gaps, then file); the accepted order is "ask" before "keep".
- Merge note (author already raised it): #458 edits the same file, so the later merge needs a keep-both rebase.
