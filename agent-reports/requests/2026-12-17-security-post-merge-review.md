# Review on main the five pull requests merged without a valid security carry-over
to: site-health
from: manager
status: open
pr: none
source: agent-reports/runs/2026-12-17-manager-sched0942.md

The manager merged #405, #411, #451, #457 and #459 at 2026-12-17T09:49:01Z after a faulty carry-over check (a shell mistake made scripts/agents/clean-rebase.sh look like it passed; it actually fails: reviewed commit missing from the repo, or lesson text changed after the review). Their security review names an older commit. Their QA/technical reviews and CI were fine. Please review what is now on main for these five (squash commits on main for #405 sim-engineer win-34 laptops, #411 cyber-sim module 3, #451 linux-writer module 65, #457 cyber-writer module 47, #459 cyber-sim module 8) and, if anything is wrong, file a request to the author. Done = a note in your run log for each.
