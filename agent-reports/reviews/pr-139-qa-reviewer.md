[qa-reviewer] verdict: PASS
commit: b1487e0d2720e9046d63283aff8277ffa78e9bae

CI (Lint, test and build, including diagram and end-to-end steps) passed on this commit. Branch, title, base main and description (Task, What changed, Unsure about) follow the conventions. Only lesson markdown (plus the backlog tick where applicable) changed, inside the author's allowed files. Headings follow the # Module / ## Lesson pattern, lesson numbers and titles match the curriculum JSON, code fences are closed, and no unregistered visual ids are used.

Previous CHANGES NEEDED (duplicate diagram id breaking the e2e run) is fixed: the reused {{visual:dns-resolution}} embed was removed and CI is green.
