[qa-reviewer] verdict: PASS
commit: d728f5a452afc6056cec82ec57ca84a9c98a559f

- CI passed (Lint, test and build). Files: e2e/a11y.spec.ts (new) and the backlog tick only; both allowed for web-engineer.
- Branch, title, base main and description (Task, What changed, Unsure about) are correct. One task.
- The tests are sound structural checks (title, lang, one h1/main, accessible names, heading order, first Tab stop). No production code changed, so no regression risk.
- Not blocking: these are not full axe runs, as the author notes. The "first Tab stop is visible" test does not check a visible focus ring.
