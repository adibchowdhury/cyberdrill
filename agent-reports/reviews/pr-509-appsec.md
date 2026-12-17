[appsec] verdict: PASS
commit: 366fbaa66cb06d68519e92cf8f091570138f1a8b

- Lesson only. Read the whole added file. No secrets, HTML, scripts or risky commands. Backup guidance is defensive (immutability, least privilege, isolated restores).
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
