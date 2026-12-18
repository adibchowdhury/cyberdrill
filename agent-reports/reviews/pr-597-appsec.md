[appsec] verdict: PASS
commit: 71eb74c91d778afbdab6d7fba5f84868724368ff

No secrets, no new dependencies, no network or storage calls, no raw HTML or dangerouslySetInnerHTML; changes are confined to client-side simulator data and logic, with no auth, route handler or access-file changes. Files checked: the diff against main (grep scan of all added lines plus reading the changed code). Checked: lib/sims/linux/packages.ts (simulated apt/dpkg, in-memory data). Regexes built from user input escape metacharacters (path globs in dpkg -L style code); the key regex is built from an internal constant. Nit (not blocking): glob patterns with many * could backtrack in the learner's own browser only. URLs are inert text in simulated output.
