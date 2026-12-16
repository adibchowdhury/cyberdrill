[qa-reviewer] verdict: CHANGES NEEDED
commit: 496099d66fdb1f97205a5eaf11bfee837d6fc82c

- CI fails on this commit, in the "End-to-end tests" step: `Error: duplicate test title "dns-resolution is laid out cleanly at 1280px", first declared in diagrams.spec.ts:48` (same at 375px). Unit and sim tests pass (143).
- Cause: `content/lessons/windows-administration/27-dns-administration.md` line 100 embeds `{{visual:dns-resolution}}`, which `content/lessons/network-engineering/09-dns.md` already embeds. `e2e/diagrams.spec.ts` creates one test per embed, named after the visual id, so a second use of the same id breaks the whole Playwright run. Only the owner changes the spec.
- Fix: do not reuse an existing diagram id. Either build a new, Windows-DNS-specific diagram under its own id (registered in `components/visuals/registry.ts`, per the diagram standard) or remove the `{{visual:...}}` line. Then push so CI runs again.
- The rest is fine: headings and lesson titles match the curriculum JSON, fences are closed, branch, title and description are correct, the backlog tick is the only other file.
