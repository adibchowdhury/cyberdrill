[qa-reviewer] verdict: CHANGES NEEDED
commit: 70a724eaff6bec8e876a98680327ee8ee3073309

- CI green; test:sims passes on the branch. Changed files are only the curriculum status and the scenario project data, both allowed.
- Read the whole scenario project (evidence, eight parts, answers, explanations): every answer id exists in its options, lesson numbers 1 to 5 match the module, the slug and module slug match the curriculum JSON, status set to available. No logic problems found. Data only, so no accessibility change.
- Rules: the pull request description has no **Task** section and no **What changed** section (it uses What, Why a scenario lab, Lab, Checks). Please edit the description to the Task / What changed / Unsure about layout the conventions require. Nothing else to change.
