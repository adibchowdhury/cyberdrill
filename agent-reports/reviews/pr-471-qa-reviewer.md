[qa-reviewer] verdict: PASS
commit: 84ace2166b8b7cf68c483ab56d875deb22b5bd23

Scenario lab (NET-1007). Checked:
- CI: "Lint, test and build" succeeded on this commit.
- Rules: base main, correct branch and title, one task, description has Task, What changed and Unsure about. Only the curriculum JSON and the scenario project file changed.
- Read the whole diff. The curriculum change is only `coming-soon` to `available` for this module's project. The project's `path`, `module` and `slug` match the curriculum entry. Every part has an answer that is one of its options, lesson references are within 1 to 5, and the explanations agree with the keyed answers. The ticket says eight parts and there are eight; the /64, shortening and address-type answers are correct.
- No page, component or diagram files changed, so no accessibility change to review.
- Not checked: technical accuracy beyond the above (technical reviewer's job).
