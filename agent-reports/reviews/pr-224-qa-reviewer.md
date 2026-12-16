[qa-reviewer] verdict: PASS
commit: c6e480921c9d5089e8fe52423794704d1f5e6214

CI (Lint, test and build, including the diagram standard) passed on this commit. Title, branch and base are correct; description has Task, What changed and Unsure about. Changed files are the diagram component, registry entry and lesson markdown only (allowed); no change to run-diagram-checks.ts or e2e/diagrams.spec.ts. The visual id exists in registry.ts and is embedded in the lesson; code fences balanced. The diagram builds on the shared NetworkMap/frame components, which carry the reduced-motion and labelling handling.
