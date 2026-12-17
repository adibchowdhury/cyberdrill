[qa-reviewer] verdict: PASS
commit: aaaa115e250697e5f7a67c6f7b2979ab40f95014

- CI green on this commit (lint, test:sim, test:sims, test:diagrams, build); mergeable with main.
- Read the whole diff: new `text.ts` (wc, grep, cut, sort, uniq, tee moved/extended from commands.ts), the engine redirection changes (`<`, `&>`, `|&`, `2>&1` ordering, files emptied before the command runs), the new project and its tests. Only linux sim files plus the curriculum status flip changed.
- No regression found in the paths I read: wc and grep moved intact with more flags; the old grep/wc tests are kept and extended; the new tests cover sort/uniq/cut/grep/wc/tee, redirection order, and the project step by step including common mistakes. The top-ten answer has no ties and the log excludes other days from the right answer.
- Nits (not blocking): `grep` now rejects flags it does not list (for example `-A`, `-B`), which previously were ignored; `REQ-3008` is also used by a cloud scenario lab, harmless because ids are per path.
- No UI or component code changed, so no accessibility change.
