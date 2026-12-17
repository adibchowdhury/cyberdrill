[qa-reviewer] verdict: CHANGES NEEDED
commit: 7cb92ecfdc821d431b30f2f994a206dca3ddac61

- PR description lacks the required `## Task` and `## What changed` sections (it uses `## Summary` and `## Checks`). Rewrite it with Task, What changed and Unsure about.
- Everything else checked and in order: CI passed on this commit, base `main`, branch name, one task, lesson file structure below.
- CI passed on this commit (check run "Lint, test and build"); branch merges cleanly with main; base `main`, agent branch name, one task, one lesson file only.
- Lesson file checked by script against `lib/path/curricula`: filename slug and `# Module N: Title` heading match the curriculum, the `## Lesson N: Title` headings match the curriculum lesson numbers and titles exactly, every lesson has Key ideas, In practice, Common mistakes and Key terms, code fences are closed, and the lesson uses no `{{visual:id}}` embeds, so no ids needed resolving. 5 lessons, 2006 words. I did not fact-check the technical content: that is the technical reviewer's job.
- Not run: no code or diagram changes, so no accessibility or code review applies.
