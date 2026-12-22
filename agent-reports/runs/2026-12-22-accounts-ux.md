## Run 2026-12-22T01:47:32Z

- Rebuild item N-H24 (Network module 24, Choose a Routing Protocol): pull request #1380. Adds OSPF (area 0) and RIP to the network builder (new `dynroute.ts`), a four-router project with a timer fault, passive interfaces, a new subnet and a failover check, 16 tests, and removes the scenario lab entry.
- Lint, test:sims, test:sim, test:diagrams and build pass.
- Not started: N-H27, N-H30 and N-H33 build on the routing engine in #1380, so they wait for it to merge rather than stack on its branch.
- Note: #1380 overlaps in cli.ts, sim.ts and types.ts with open #1350 (N-H18) and #1371 (N-H22); whichever merges second needs a small rebase.
