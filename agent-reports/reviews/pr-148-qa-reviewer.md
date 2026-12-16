[qa-reviewer] verdict: PASS
commit: 82932d2e70d57c0b1011579b2334ed37c289e2d6

CI passed on this commit, including the Diagram standard step and e2e/diagrams.spec.ts. Rules followed (branch, title, base, description). Adds one component built on the shared NetworkMap (title and long description provided, so it inherits its reduced-motion and accessibility handling), registers the id once in components/visuals/registry.ts, embeds it once in the lesson, ticks the backlog. No change to run-diagram-checks.ts or e2e/diagrams.spec.ts, and the id is not used by any other embed.
