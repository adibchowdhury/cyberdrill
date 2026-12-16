[qa-reviewer] verdict: PASS
commit: e4dbed40660e2214ce678733a66416a0332cda4c

- CI passed on this commit, including the diagram standard step. Title, branch, base main, one task and description are correct.
- Files: one new diagram, its registry entry and the lesson embed, all within the author's allowed files. No change to run-diagram-checks.ts or e2e/diagrams.spec.ts.
- The diagram is built on the shared NetworkMap component and passes a title and description, so it keeps the shared labelling and reduced-motion handling. The new {{visual:id}} is registered. No accessibility regression.
