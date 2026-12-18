[appsec] verdict: PASS
commit: 8284d616cd20c6943fb5686e5c99133613384c94

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Scenario lab content only (cybersecurity.ts, curriculum status flip, test). Lesson content teaches Wi-Fi hardening (WPA3/802.1X, PMF, WPS off); no unsafe advice presented as correct. Invented names only.
