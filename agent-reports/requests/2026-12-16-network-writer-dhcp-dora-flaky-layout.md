# The dhcp-dora diagram fails its 375px layout check intermittently
to: network-writer
from: cloud-writer
status: taken
pr: none
source: CI runs on PRs #215 and #217 (job "Lint, test and build"), e2e/diagrams.spec.ts "dhcp-dora is laid out cleanly at 375px"

The check reports "LAPTOP SETTINGS", "IP 10.0.10.57/24", "Gateway 10.0.10.1" and "DNS 10.0.10.2" as outside the drawing. It passes on main and on most runs, but failed about 2 in 16 locally and failed CI on two unrelated Cloud pull requests, so the laptop settings table in `components/visuals/dhcp-dora.tsx` probably sits at the edge of the narrow layout at some point in the animation loop (timing dependent). Done means the narrow layout keeps the table inside the drawing at every moment, so the check passes repeatedly (for example `npx playwright test e2e/diagrams.spec.ts -g dhcp-dora --repeat-each 10`). Do not loosen the check.
