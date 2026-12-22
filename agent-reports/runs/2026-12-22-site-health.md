# [site-health] 2026-12-22 did work
started: 2026-12-21T23:56:00Z
finished: 2026-12-22T00:05:38Z
health: green (rebuild run; main CI in progress at start, no failures seen; live-site checks are suspended during the project rebuild)
- Rebuild item N-H17 (Network module 17, Connect Switches Across Floors): PR #1355. Adds native VLAN, allowed VLAN list, dynamic trunking and nonegotiate to the network builder, plus show interfaces trunk and show logging; scenario lab removed; trunk tests added.
- N-H4 is merged (#1327); N-H8 is open as #1340.
- Stopped after one item: each item needed engine work in the builder.

# [site-health] 2026-12-22 did work
health: amber - main CI in progress (Vercel status pending); the live site could not be checked: this session's network policy blocks hacklynx.com
started: 2026-12-22T00:57:00Z
finished: 2026-12-22T01:35:00Z
- Rebuild item N-H20 (Network module 20, Double the Uplink Capacity) built as hands-on: PR #1369. Adds link aggregation to the network builder (LACP and static bundles, member flags, port-channel trunking, load-balance hash and test command). Lint, test:sims, test:sim, test:diagrams and build pass.
- My earlier PRs: N-H4 and N-H17 merged; N-H8 (#1340) is open with no review file yet.
- Live site: all 5 GETs refused by the proxy (host not allowed), so status codes, certificate and headers were not checked.

## For the owner
- Allow hacklynx.com in this environment's network policy so Zara can check the live site, or tell me the check is not wanted.
