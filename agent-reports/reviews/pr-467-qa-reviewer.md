[qa-reviewer] verdict: PASS
commit: 4656acfe983837fb9038ca572bee51dab9355a5b

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, REQ-3003, 7 parts): answers exist in their options and match the evidence (existing Microsoft 365 tenant, one subscription for production and development, ex-contractor still holding Contributor). Hierarchy order management groups, subscriptions, resource groups, resources is correct. No broken logic found. Engine and UI untouched.
- Merge note: #458 and #463 edit the same files, so later merges need a keep-both rebase.
