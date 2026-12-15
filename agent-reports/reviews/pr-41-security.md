[security] verdict: PASS
commit: fb95ded8f2731d91b115372b5debe39bcbc8b89f

- Simulator code only (lib/sim, explorer-window.tsx). No network calls, storage, raw HTML or real execution. The simulated Administrator password reuses the existing fictional machine value, not a real secret. No new dependencies.
