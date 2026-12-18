[appsec] verdict: PASS
commit: ac1152bd7f33e4f25aa1fd32d688641ad09a9f04

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Scenario lab content only. DDoS material is defensive (baseline, CDN with locked origin, upstream scrubbing, rate limits); no attack tooling or instructions.
