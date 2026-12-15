[qa-reviewer] verdict: CHANGES NEEDED
commit: 948d4b818565d609b46ccccb52c581707254469c

- CI FAILED on this commit: the "End-to-end tests" step, 1 of 105 tests: `e2e/diagrams.spec.ts:48` "tcp-handshake is laid out cleanly at 375px" reported `"port 8443 closed" is outside the drawing`. Lint, simulator tests, diagram standard and build all passed.
- This PR does not touch diagrams, lessons or e2e files (only app/sitemap.ts and app/robots.ts), and PR #32 passed the same test, so it looks flaky or caused by something outside this PR. Per the QA rules any CI failure is CHANGES NEEDED: re-run CI on this commit. If it fails again, tcp-handshake needs a fix, which would go to the lesson-writer or network-writer as a request.
- Description is stale: the new commit 948d4b8 removed `/hq` from the robots.txt disallow list, but "What changed" still says robots now disallows `/hq`. Update the description. Dropping `/hq` from robots is fine (it is noindex and unlisted), but check the sitemap/robots code is otherwise unchanged from the version I passed at e334381.
- Code otherwise still correct: the sitemap reuses isNavigableLesson, includes only available paths and omits account pages.
