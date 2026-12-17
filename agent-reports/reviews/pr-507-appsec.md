[appsec] verdict: PASS
commit: 49d054d3e59e92fa1cc7b5cb2665099bc6ccce1c

- Lesson only. Read the added lines of lesson 4 and 5 (commands, mistakes, terms) in full; lessons 1 to 3 I only searched for risky patterns (HTML, secrets, URLs) and found none. Commands use placeholder names; no real keys. Guidance is defensive (purge protection, audit mode, public access block).
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
