[appsec] verdict: PASS
commit: e6172996efcf4092c8f62c8d5ac45dc0fa855ebf

- Scenario lab data. Read the whole added scenario (ticket, evidence, all eight parts) and the one-line curriculum status change. Static strings only, example.com-style hosts and private IPs, no secrets, HTML, fetches or dependencies. The lab teaches that SMB and RDP must not be exposed to the internet.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.
