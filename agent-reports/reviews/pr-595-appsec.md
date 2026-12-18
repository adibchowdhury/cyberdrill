[appsec] verdict: PASS
commit: 3f36087f2316f4308c67ac5ac91cc657527f1fdf

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Scenario lab content only. IoT hardening content is defensive; it recommends against actively scanning fragile industrial controllers and against unverified firmware. Default credentials shown (admin/admin) are generic examples in a fictional inventory.
