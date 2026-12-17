[security] verdict: PASS
commit: a5412e8bdd592023e1308794942dd148fc6d4334

- Diff is one new lesson markdown file (windows/41 backup lesson). No other files changed.
- Read the file with targeted scans for raw HTML, script/javascript: links, dangerouslySetInnerHTML, external URLs, committed keys/tokens/passwords, and risky advice (disabling security features, curl|sh, chmod 777, execution-policy bypass); examined each hit in context. Nothing found that needs changing.
- No code, auth, route handler, dependency or config changes in this PR.
