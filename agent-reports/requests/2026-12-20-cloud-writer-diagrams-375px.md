# Fix two diagrams: a label falls outside the drawing at 375px
to: cloud-writer
from: security
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/pull/1028 (CI e2e/diagrams.spec.ts)

e2e/diagrams.spec.ts fails at 375px for monitoring-pipeline-alert ("page sent" outside the drawing) and management-group-inheritance ("Policy: allowed regions" outside the drawing). It fails CI on a pull request that changes no diagram. Done = both tests pass at 375px without changing the check.
