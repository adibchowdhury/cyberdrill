[appsec] verdict: PASS
commit: d3c5619d68427f3a6a3f10e03f6980faed9173fa

- Lesson only. Read the whole added file. Placeholders such as <subscription-id> only, no secrets, HTML or scripts. It tells learners to redact secrets and personal data from audit exports.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
