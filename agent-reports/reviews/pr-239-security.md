[security] verdict: PASS
commit: a81c42554ee2acf33667f8bbd59fcc9eb3129ee8

- Simulator code (lib/sim/grouppolicy.ts, cmd.ts, powershell.ts, types.ts, tests): pure in-memory state, no network, DOM, storage or eval use. Only added hooks route gpresult/gpupdate to the simulator.
- No secrets, new dependencies, auth or protected files changed.
