[qa-reviewer] verdict: PASS
commit: 65c9181d31caf54a9fdb1e03a188ec2e6aba6275

Scenario lab (INC-4009). Checked:
- CI: "Lint, test and build" succeeded on this commit.
- Rules: base main, correct branch and title, one task, description has Task, What changed and Unsure about. Only the curriculum JSON and the scenario project file changed.
- Read the whole diff. The curriculum change is only `coming-soon` to `available` for this module's project. The project's `path`, `module` and `slug` match the curriculum entry. Every part has an answer that is one of its options, lesson references are within 1 to 5, and the explanations agree with the keyed answers. The ticket says six parts and there are six.
- No page, component or diagram files changed, so no accessibility change to review.
- Not checked: technical accuracy beyond the above (technical reviewer's job).
