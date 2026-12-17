[security] verdict: PASS
commit: 5cac36ddbcb19eebc282d87d2b8cc45bebad9599

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
