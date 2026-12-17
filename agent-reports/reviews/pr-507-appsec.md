[appsec] verdict: PASS
commit: 49d054d3e59e92fa1cc7b5cb2665099bc6ccce1c

- Lesson only. Read the whole added file, all five lessons. No secrets, HTML or scripts; commands use placeholder names and example IDs. Guidance is defensive (purge protection, rotation, TLS 1.2, public access block, audit mode before blocking). Telling learners never to disable certificate checks or send private keys by chat is included.
- Checklist for this change: no auth, session or access files touched; no server functions; no injection sinks; no new dependencies.
