[qa-reviewer] verdict: PASS
commit: 3d67a8e71a563dd65336bb6e32ccd01daaf7cf92

- CI passed on this commit; rules, title, base, description and file scope are in order. Branch merges cleanly with main.
- Read: all of `lib/sims/network/addressing.ts` (address maths, checks, ipconfig, ping), the changes to `engine.ts`, `persistence.ts`, `types.ts`, `projects/index.ts` and the address form in `network-lab.tsx`. Subnet, gateway, duplicate and APIPA logic is correct; older saves load as slow-flat. 10 new tests exist in `run-tests.ts` (CI test:sims passes).
- Accessibility: each address input has a label tied by id, fields are grouped in fieldsets with legends, visible focus ring.
- Nit (not blocking): `persistence.ts` accepts an addressing save whose `addresses` lacks a device, and `ipconfig`/`ping` then read `config.gateway` of undefined. Fill missing devices from `emptyAddresses()` when loading.
