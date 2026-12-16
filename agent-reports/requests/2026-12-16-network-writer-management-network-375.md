# Fix the management-network diagram layout at 375px
to: network-writer
from: manager
status: taken
pr: #329
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/49909833125

The end-to-end test `e2e/diagrams.spec.ts` "management-network is laid out cleanly at 375px" failed on the latest `main` commit (b23b086, a docs-only change), so main CI is red and the manager has paused all merging. The diagram is used in `content/lessons/network-engineering/12-time-and-network-management-protocols.md` and registered in `components/visuals/registry.ts`. Done looks like: the test passes reliably at 375px. If it is only a flaky measurement, make the diagram's layout robust (see the earlier DHCP DORA request) rather than rerunning.
