[qa-reviewer] verdict: PASS
commit: 4d3b1e073730908d5bf86f20a354410c7d1b1af4

Lesson pull request, module 44. Checked:
- CI on this commit: the "Lint, test and build" check succeeded.
- Rules: base is main, branch is agent/<agent>/..., title starts with the agent name, one task (one lesson file, no other files), description has Task, What changed and Unsure about.
- Markdown shape: one `# Module 44: ...` heading matching the curriculum title and module slug on main; five `## Lesson N: Title` headings whose numbers and titles match the curriculum JSON exactly (so `lib/path/lessons.ts` will load them); every code fence is closed (even count, and any `#` lines are inside fences); each lesson has Key ideas, In practice, Common mistakes and Key terms sections.
- Visual ids: the file embeds no `{{visual:...}}` markers, so none can be missing.
- Not checked: technical accuracy of the text (that is the technical reviewer's review).
