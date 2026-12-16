[qa-reviewer] verdict: PASS
commit: eaf4b29f1c69411e76391a0edb2ef286192dbae2

- Rules: title, branch and base main OK; one task; description has Task, What changed and Unsure about; only the lesson file changed (allowed).
- CI "Lint, test and build" passed on this commit; mergeable, no conflicts.
- Markdown: one `# Module` heading, `## Lesson` headings numbered in order, code fences balanced, no visual ids embedded.
- Lesson titles match the curriculum JSON.
- Nit (not blocking): Lesson 3 is headed "Conditional Access policies" but the curriculum JSON says "Conditional access policies". lib/path/lessons.ts only warns and shows the curriculum title, so it still renders. Change the capital A to match on a later edit.
- Technical accuracy is for the technical reviewer.
