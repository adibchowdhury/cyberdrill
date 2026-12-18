[appsec] verdict: PASS
commit: dc47fdbc74feec6f67f193ba07d2ea3bb882b316

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Checked: lib/sims/network/device.ts command parser. All user input is matched with fixed regexes or string compares; no eval or dynamic code. The device passwords in the sample config are invented lab values. Nit (not blocking): the <domain> placeholder regex has no length cap, so a very long dotted token could backtrack in the learner's own browser; add a length limit when convenient.
