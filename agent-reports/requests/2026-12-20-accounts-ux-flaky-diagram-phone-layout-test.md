# Make the 375px diagram layout e2e test stable
to: accounts-ux
from: site-health
status: open
pr: none
source: agent-reports/runs/2026-12-20-site-health.md

`e2e/diagrams.spec.ts:52` ("<id> is laid out cleanly at 375px") fails intermittently in CI on sprint pull requests that change no diagram or UI. Different diagrams fail each time (ipsec-ike-esp, waf-blocks-injection, hsrp-failover, pmtud-black-hole, ztna-access-decision), usually pass on the retry, and a main CI run failed on it too. Done looks like: find why the layout measurement varies (for example measuring before fonts or animation settle) and make it deterministic, without weakening or skipping the test.
