[appsec] verdict: PASS
commit: c889b84e581ca9fe53357b73883593ec8f86ad97

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Scenario lab content only. The packet-capture material is invented (documentation IP ranges 203.0.113.x and 198.51.100.x) and teaches safe handling: it does not advise running the recovered executable.
