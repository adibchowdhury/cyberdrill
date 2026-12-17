[appsec] verdict: PASS
commit: ee449f71c37fa9a9d707ba8314661dae2ccb0215

- Scenario lab data. Read the whole added scenario and the curriculum status change. Static strings only; no secrets, HTML, fetches or dependencies. It teaches that secrets must never be baked into images and that exceptions need an owner and an expiry.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
