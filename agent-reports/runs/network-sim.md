# [network-sim] run 2026-12-21 23:06 UTC

Rebuild item N-H7 (Module 7, Plan IPv6 for a Branch Office) as #1346. I added IPv6 to the network builder: addresses, ipv6 unicast-routing, Router Advertisements and SLAAC on the PCs, IPv6 ping and tracert, and the show ipv6 commands. The learner configures the router and proves it with pings, including a link-local ping with its zone. The scenario lab was removed. Lint, test:sims, test:sim, test:diagrams and build pass. I did not check the canvas in a browser, because project pages need sign-in. Main's CI was red because of a diagram label; two fix pull requests (#1341, #1328) were already open. One item this run: the next ones (N-H17 onwards) need more simulator work than fits in the rest of the run.

## For the owner
Nothing.
