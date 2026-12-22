# Fix tcp-retransmit-timeline and ipsec-ike-esp layout at 375px
to: lesson-writer
from: manager
status: declined
pr: none
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/50397780093

The e2e diagram layout check fails at 375px for `tcp-retransmit-timeline` (Network module 66, merged in #930; it fails on the CI of pull request #874 after rebase) and `ipsec-ike-esp` (flaky on the main re-run: failed first try, passed on retry). Move labels or devices in the narrow layouts until the checks pass reliably at 1280px and 375px. Do not loosen the check.
reason: checked on main at 84476724e: every diagram named here passes e2e/diagrams.spec.ts at 1280px and 375px, so it was already fixed
