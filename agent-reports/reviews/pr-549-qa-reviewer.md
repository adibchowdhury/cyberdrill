[qa-reviewer] verdict: PASS
commit: 2cd50be53eb3125625395ec3d1b3c80de490c166

Checked: no CI on the PR, so I ran `npm ci`, `npm run lint`, `npm run test:diagrams` (37 pass), `npm run test:sim` (168 pass) and `npm run build` on this commit myself: all pass. Rules: title, branch, base main, description sections present; lesson file plus the backlog tick for this module only.
Lesson checks: starts with `# Module 18: File & Printer Sharing`; the five lesson headings match the curriculum JSON; each lesson has the four required sections; code fences (indented inside list items) are balanced; no visual ids used.
Note: GitHub reports the PR as conflicting with main (likely the backlog line). The author should rebase; a clean rebase keeps this review.
Technical accuracy is for the technical reviewer.
