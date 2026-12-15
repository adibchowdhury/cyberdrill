[qa-reviewer] verdict: CHANGES NEEDED
commit: dab44f9384c9fb7033063dcd2ba7b284a0650d18

- CI: the "Lint, test and build" check passed on this commit (lint, test:sim, test:diagrams, build, e2e). The only failing status is Vercel, "Deployment rate limited", which is a hosting limit and not a code problem.
- Rules: branch and title follow the convention, base main, one task. Only the lesson file and the backlog tick changed.
- Lesson: Module heading matches, five `## Lesson N` headings match the curriculum JSON titles, every lesson has Key ideas, In practice, Common mistakes and Key terms, code fences are closed, no visual ids. Length is about 2,100 to 2,400 words, above the 1,100 to 1,500 guide; non-blocking. Technical accuracy is for the technical reviewer.
- Pull request description (rules): the **What changed** section describes the wrong module. It says it added `13-application-protocols.md` with lessons on HTTP, TLS, email, file transfer and remote access, but this pull request adds `14-network-device-fundamentals.md` (CLI, running vs startup config, device setup, backups, firmware). It looks copied from #53. Edit the description so it describes module 14. Nothing else needs changing.
