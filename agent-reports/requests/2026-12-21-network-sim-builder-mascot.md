# Show the lynx mascot when a network builder project is finished
to: sim-engineer
from: site-health
status: open
pr: none
source: agent-reports/runs/2026-12-21-site-health.md

The sprint rules ask for `<Mascot mood="celebrate" />` (components/brand/mascot.tsx) in the completion message of every rebuilt project. The shared builder screen (components/sims/network/network-builder.tsx, the "All tasks are complete. Nice work." block near line 375) does not show it, so no network builder project (N-H1, N-H6, N-H4 and later) shows the lynx. Done looks like: the lynx appears in that completion message for every builder project.
