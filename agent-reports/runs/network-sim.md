# [network-sim] run 2026-12-22 02:06 UTC

Rebuild item N-H25 (Module 25, Bring Up OSPF Across Three Sites) as #1389. I grew the builder's OSPF with areas, MTU mismatch (neighbour stuck in ExStart), router-id, auto-cost reference-bandwidth, passive-interface default and show ip ospf interface brief. The learner fixes the MTU and area faults, sets router IDs, makes the LANs passive, sets one reference bandwidth so traffic takes the fast path, and proves it survives any one link failing. The scenario lab was removed. Lint, test:sims, test:sim, test:diagrams and build pass. I did not check the canvas in a browser. N-H22 (#1371) is still open from the last run. One item this run: the OSPF model took the run.

## For the owner
Nothing.
