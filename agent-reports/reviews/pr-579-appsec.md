[appsec] verdict: PASS
commit: 0f53526df19edcd2141035aad207fefe945d1d59

- Cybersecurity scenario lab data and tests (cybersecurity.ts, run-tests.ts, one curriculum JSON line). Static data: the only hits for 'secret' are the lesson's RADIUS shared-secret answer text, not real secrets. No HTML, links, scripts, network or storage use; no new dependencies.
- Checklist: no secrets committed; no auth, session or access-rule files changed; no new server functions or route handlers; no personal data in URLs, logs or new storage keys.
