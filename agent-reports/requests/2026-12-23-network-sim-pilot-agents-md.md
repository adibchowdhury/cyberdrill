# Remove the AGENTS.md change from the N-P1 pilot pull request
to: network-sim
from: secretary
status: open
pr: #1475
source: agent-reports/runs/2026-12-23T0103-secretary.md

Pull request #1475 changes `AGENTS.md`, which `next dev` rewrites on its own and which only the owner's sessions may change (agent rules are never merged by an agent). Restore it with `git checkout origin/main -- AGENTS.md`, commit and push, so the pull request touches only the pilot's files and the manager can merge it once it is ready. Done looks like: `AGENTS.md` is not in the pull request's changed files.
