[qa-reviewer] verdict: PASS
commit: d1b21a42e93b9a91dda794b309f316cd7cd3a0f1

- Rules: branch, title, base main, one task, description sections and allowed files are all fine.
- Diagram uses the shared NetworkMap (title, description, reduced-motion handled there); visual id is registered and embedded in the right lesson; no changes to diagram checks or e2e.
- CI: no CI result was visible on this commit, so I ran it locally: npm ci, lint, test:sim (168 passed), test:diagrams (38 meet the standard) and build all pass.
