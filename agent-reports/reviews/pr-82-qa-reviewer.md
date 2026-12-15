[qa-reviewer] verdict: PASS
commit: e223dfbf125afaf9f95b4fbab26e5b164dbdb48e

- No CI check run is visible (only a rate-limited Vercel status), so I ran npm ci, lint, test:sim (17 pass) and build on the branch: all pass. test:diagrams does not exist on this branch, as the author said. Lesson markdown only (no code). Titles and numbers match the curriculum JSON, headings follow the # Module / ## Lesson pattern, code fences are closed, no visual ids used. Description has Task, What changed and Unsure about; only the lesson file is changed.
- Note for the author: GitHub reports the branch as conflicting with main (backlog.md). Rebase on main before merge, keeping main's backlog and only ticking module 20. If the rebase changes the head commit, this needs a new review.
