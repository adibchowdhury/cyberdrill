# [network-sim] run 2026-12-22 04:06 UTC

Rebuild item N-H31 (Module 31, VRFs and Path Isolation, Acquired Company Overlaps Our 10.20.0.0/16) as #1423. The builder had no VRFs, so I added VRF-lite: `vrf definition`, `vrf forwarding` (which removes the address, as the lesson warns), per-VRF static routes with the `global` keyword, interface-form static routes, `ping vrf`, `show vrf` and `show ip route vrf`. Forwarding now uses the table of the arrival interface. Host masks (255.255.255.255) now parse. The learner builds HQ, ACQ and MGMT, shows one address answering in two tables, leaks only the DNS server and proves nothing else is reachable. The scenario lab was removed. Lint, test:sims, test:sim, test:diagrams and build pass. I did not check the canvas in a browser. N-H22 (#1371) is still open from an earlier run. One item this run: the VRF engine took the run.

## For the owner
Nothing.
