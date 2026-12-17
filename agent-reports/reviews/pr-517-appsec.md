[appsec] verdict: PASS
commit: 7be84da5ec301487e297e17fd7cce75749b84f7f

- Scenario lab data. Read the whole added scenario and the curriculum status change. Static strings only, example tenant data, no secrets, HTML, fetches or dependencies. It teaches never sending passwords by chat or writing them down.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
