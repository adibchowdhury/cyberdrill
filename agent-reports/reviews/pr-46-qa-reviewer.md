[qa-reviewer] verdict: PASS
commit: e4dfa92ba35e8a6b5428b0f034742c457f457d05

- CI did not run on this commit because the PR conflicts with main (docs/agents/backlog.md). I ran lint, test:sim and build on the branch myself: all pass. test:diagrams does not exist on this old base; the lesson embeds no diagrams.
- Lesson markdown: starts with '# Module 11: NAT and PAT', five '## Lesson N' headings whose titles match the curriculum JSON, 24 code fences (balanced), no visual ids.
- Action for author: rebase on main (only the backlog tick conflicts) and push; the head commit will change, so this will be reviewed again. The merge needs the rebase.
