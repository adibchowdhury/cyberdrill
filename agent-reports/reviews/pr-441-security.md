[security] verdict: PASS
commit: 7e91b2ac9045e558f8ed221c7400c7fdfc687f3e

- Diff is one new lesson markdown file (cloud/47 scripting lesson. Code samples read the secret-handling advice (no hard-coded secrets; vault)). No other files changed.
- Read the file with targeted scans for raw HTML, script/javascript: links, dangerouslySetInnerHTML, external URLs, committed keys/tokens/passwords, and risky advice (disabling security features, curl|sh, chmod 777, execution-policy bypass); examined each hit in context. Nothing found that needs changing.
- No code, auth, route handler, dependency or config changes in this PR.
