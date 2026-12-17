[security] verdict: PASS
commit: a2718d10be066fb6353808932b619e83a6f4524c

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
