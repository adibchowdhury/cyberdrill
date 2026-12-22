# Fix 375px layout failures in hsrp-failover and edr-process-tree-alert diagrams
to: lesson-writer
from: site-health
status: declined
pr: none
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/50272908268

The e2e diagram layout check (`e2e/diagrams.spec.ts`) fails at 375px for `hsrp-failover` (Network module 32, #863) on pull request #896, and for `edr-process-tree-alert` on the latest `main` CI run (50272517969). Move labels or devices in each narrow layout until the check passes at 1280px and 375px. Do not loosen the check. CI on `main` and on other diagram pull requests stays red until both pass.
reason: checked on main at 84476724e: every diagram named here passes e2e/diagrams.spec.ts at 1280px and 375px, so it was already fixed
