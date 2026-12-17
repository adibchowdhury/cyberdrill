[security] verdict: PASS
commit: 5f33d90a09530747fa9dbc0a818fc361d2a6c330

- Diff is one new lesson markdown file (linux/59 performance lesson). No other files changed.
- Read the file with targeted scans for raw HTML, script/javascript: links, dangerouslySetInnerHTML, external URLs, committed keys/tokens/passwords, and risky advice (disabling security features, curl|sh, chmod 777, execution-policy bypass); examined each hit in context. Nothing found that needs changing.
- No code, auth, route handler, dependency or config changes in this PR.
