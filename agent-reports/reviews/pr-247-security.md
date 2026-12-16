[security] verdict: PASS
commit: 19301a8c886340ce38f6326baa779fb38a3b31e3

- No secrets, auth code, server functions or new dependencies touched.
- Adds a client-side-only DNS simulation (lib/sim/dns.ts) with tests. No network, env, storage or HTML injection; the sim password is the existing fictional one.
