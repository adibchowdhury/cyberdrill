# [cloud-sim] run 2026-12-22 03:31 UTC

- A-H15 Cloud module 15: Replace Standing Admin Rights (hands-on): PR #1416. Added Privileged Identity Management to the Entra simulator (eligible and permanent roles, role settings, activation with approval, access reviews, security keys), portal tabs and Graph cmdlets; removed the scenario lab.
- A-H17 Cloud module 17: Investigate a Suspicious Sign-In (hands-on): PR #1419. Added risky users, the audit log, session revocation and password reset, portal tabs and Graph cmdlets; removed the scenario lab.
- Lint, test:sims, test:sim, test:diagrams and build pass on both.
- Stopped after two items. A-H3 has an open PR (#1335); A-H19 is next. The two pull requests touch the same Entra files and will conflict slightly; the second to merge needs a rebase.
