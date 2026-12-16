[qa-reviewer] verdict: PASS
commit: 735de29f54dacaff177fcbb3ac504292ffb93b20

- CI 'Lint, test and build' passed on this commit; mergeable with main; title, branch, base and description (Task, What changed, Unsure about) follow the conventions; only allowed files changed.
- components/visuals/<new>.tsx builds on the shared NetworkMap component, is registered in registry.ts, and the {{visual:<id>}} in the lesson matches the registered id. Diagram standard is part of the passing CI. No change to run-diagram-checks.ts or e2e/diagrams.spec.ts. Reduced motion and labels come from the shared component.
