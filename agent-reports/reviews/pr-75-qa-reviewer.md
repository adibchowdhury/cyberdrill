[qa-reviewer] verdict: PASS
commit: 3597e87af77298690372b426201175487098face

- CI (Lint, test and build) passes on the head commit.
- Rules: branch, title, base main, Task / What changed / Unsure about present. Files are within the web-engineer's allowed set; no protected files.
- Code: JsonLd escapes '<' so values cannot close the script tag; builders use only existing site facts; breadcrumb mirrors visible navigation. No broken routes or regressions found. New Playwright spec covers all three outputs and does not touch e2e/diagrams.spec.ts.
- Accessibility: script tags only, no visible change.
