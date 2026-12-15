[security] verdict: PASS
commit: b3f9b377bcf88e03891282f200887834be345a61

- terminal-window.tsx, windows-server.tsx: adds a log role and lets Tab through the lock screen. No injection: lines render as React text.
- e2e/simulator.spec.ts uses the simulator's built-in fake password (already in lib/sim), not a real credential.
- No new dependencies, no auth or data changes.
