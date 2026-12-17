[appsec] verdict: PASS
commit: b43715d1ca151cb1f9051e6eda0748077c2a0acb

- Read in full: lib/sims/network/nat.ts (traffic model, Windows host commands, router command parser, show output), the engine.ts, persistence.ts and network-lab.tsx changes, and the curriculum JSON change. Project definition and run-tests.ts: I only searched them for risky calls (fetch, fs, process, HTML sinks, storage) and found none; I did not read their test logic. No dangerouslySetInnerHTML, no network calls, no new dependencies. Saved state is shape-checked before use in persistence.ts. The lab requires remote desktop (3389) to stay closed to the internet, which is the right lesson.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
