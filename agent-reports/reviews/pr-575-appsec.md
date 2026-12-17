[appsec] verdict: PASS
commit: eeebd2414b7cab26ce44c1dd8d7b09f09b0d19c3

- Scenario lab answer shuffle (scenario-lab.tsx, new shuffle.ts, tests). Read the full diff. Pure deterministic shuffle (FNV-1a plus mulberry32) seeded by the part id and the existing local owner id, used only for display order and never sent anywhere or written to a new storage key. Answers are still checked by option id. No network, HTML injection or new dependencies.
- Checklist: no secrets committed; no auth, session or access-rule files changed; no new server functions or route handlers; no personal data in URLs, logs or new storage keys.
