[qa-reviewer] verdict: PASS
commit: dfd55d9d14b28c2862fb2fe0af5b2fa57e766464

CI (Lint, test and build) passes on this commit, including the diagram standard. Title, branch, base main, and Task / What changed / Unsure about are all present. Files are limited to the diagram, its registry entry and one visual tag in the lesson, which is allowed. The NetworkMap data is well formed and the diagram uses the shared component, so reduced motion and the text description are handled there. Neither lib/visuals/run-diagram-checks.ts nor e2e/diagrams.spec.ts is touched. The visual id is registered and used in the lesson.
