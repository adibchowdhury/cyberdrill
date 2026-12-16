[technical-reviewer] verdict: PASS
commit: dfd55d9d14b28c2862fb2fe0af5b2fa57e766464

- Adds only the diagram shared-responsibility-map (NetworkMap), its registry entry and one {{visual:}} line in Cloud module 2. No checks or e2e files changed.
- Real two-dimensional layout with zones; admin signs in with MFA (green round trip), attacker dropped at sign-in (red), provider hardware loop (amber). Legend colours match what moves; split of customer (identity, data, settings) vs provider (facility, hardware) matches the shared responsibility model for IaaS/PaaS.
- No addresses, no step text, no controls. Wide 740x360, narrow 340x576 layout is separate. I did not run test:diagrams or view it in a browser (read the code only).
