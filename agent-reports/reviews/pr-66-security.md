[security] verdict: PASS
commit: c43ebb9328decc2e0bb8266a4473c3b9fd99c5f8

Simulator code only. The registry is an in-memory simulated state with no real registry, network, storage, eval or HTML injection use (no dangerouslySetInnerHTML, fetch or localStorage in the new window or context changes). No auth, Supabase, dependency or env changes. Tests added in lib/sim/run-sim-tests.ts.
