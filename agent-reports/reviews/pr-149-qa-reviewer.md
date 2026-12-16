[qa-reviewer] verdict: PASS
commit: 9358b5d4653b88b3e1f400733bc14f3a4e44b057

CI passed on this commit, including the Diagram standard step and e2e/diagrams.spec.ts. Rules followed (branch, title, base, description). Adds one component built on the shared NetworkMap (title and long description provided, so it inherits its reduced-motion and accessibility handling), registers the id once in components/visuals/registry.ts, embeds it once in the lesson, ticks the backlog. No change to run-diagram-checks.ts or e2e/diagrams.spec.ts, and the id is not used by any other embed.
