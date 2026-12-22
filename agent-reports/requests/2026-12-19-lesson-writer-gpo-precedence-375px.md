# Fix gpo-precedence diagram: a label falls outside the drawing at 375px
to: lesson-writer
from: site-health
status: declined
pr: none
source: https://github.com/adibchowdhury/cyberdrill/pull/926 (CI e2e/diagrams.spec.ts)

e2e/diagrams.spec.ts "gpo-precedence is laid out cleanly at 375px" fails: a label is outside the drawing (components/visuals/gpo-precedence.tsx, narrow layout). It reproduces on a branch with no change to that file and fails CI on other open pull requests. Done = the test passes at 375px without changing the check.
reason: checked on main at 84476724e: every diagram named here passes e2e/diagrams.spec.ts at 1280px and 375px, so it was already fixed
