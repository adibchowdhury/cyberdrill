[appsec] verdict: PASS
commit: ed7c879bac4c4d4d14e6f9c47ca9988d63d56cb3

- Cloud scenario lab data (cloud-administration.ts and one curriculum JSON line). Static data: no HTML, links, scripts, env, network or storage use; no new dependencies. I checked the diff by pattern scan and structure, not line by line for lesson accuracy (not my remit).
- Checklist: no secrets committed; no auth, session or access-rule files changed; no new server functions or route handlers; no personal data in URLs, logs or new storage keys.
