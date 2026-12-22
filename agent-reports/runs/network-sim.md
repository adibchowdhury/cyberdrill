# [network-sim] run 2026-12-22 03:06 UTC

Rebuild item N-H28 (Module 28, BGP Fundamentals, Connect to Two Internet Providers) as #1409. The builder had no BGP, so I added eBGP sessions, best-path selection, local preference, AS-path prepending, prefix lists and route maps with the `show ip bgp` commands. The learner fixes a wrong remote-as, adds the second provider, advertises the company block, filters so the company is not a transit network, makes ISP-A the way out and in, and proves it survives either link being cut. The scenario lab was removed. Lint, test:sims, test:sim, test:diagrams and build pass. I did not check the canvas in a browser. N-H22 (#1371) is still open from an earlier run. One item this run: the BGP model took the run.

## For the owner
Nothing.
