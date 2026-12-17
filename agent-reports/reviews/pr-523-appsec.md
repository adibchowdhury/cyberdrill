[appsec] verdict: PASS
commit: fd02bb2fdfc0bfd42700e3c0d724c750811adf5b

- Scenario lab data. Read the whole added scenario and the curriculum status change. Static strings only; no secrets, HTML, fetches or dependencies. Defensive content (isolate, preserve evidence, narrow EDR exclusions).
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
