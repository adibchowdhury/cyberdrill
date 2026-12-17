[qa-reviewer] verdict: CHANGES NEEDED
commit: 80b634013d0aa05b76ae2a5e137363b34051db87

- Description does not match the change: it says it adds `content/lessons/windows-administration/28-dhcp-administration.md`, but that file already exists on `main` (from #396) and this PR rewrites it (110 lines added, 139 removed). Say so and why in the description, or drop the PR if it was not meant to replace the published lesson (edits to published lessons are a Sunday task).
- CI passed on this commit (check run "Lint, test and build"); branch merges cleanly with main; base `main`, agent branch name, one task, one lesson file only.
- Lesson file checked by script against `lib/path/curricula`: filename slug and `# Module N: Title` heading match the curriculum, the `## Lesson N: Title` headings match the curriculum lesson numbers and titles exactly, every lesson has Key ideas, In practice, Common mistakes and Key terms, code fences are closed, and the lesson uses no `{{visual:id}}` embeds, so no ids needed resolving. 5 lessons, 2281 words. I did not fact-check the technical content: that is the technical reviewer's job.
