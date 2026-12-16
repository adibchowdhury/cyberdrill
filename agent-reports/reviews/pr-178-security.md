[security] verdict: PASS
commit: 7d14649f616623adada4ad77e2c4fe9306e8700c

- Sim-only TypeScript (`lib/sim/`): no network, secrets, raw HTML or dangerouslySetInnerHTML. The Administrator password reuses the existing sim constant, not a real credential. No new dependencies.
