[security] verdict: PASS
commit: 9773f7d426558eae68167c9c2aff3b0ebe3cad8d

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
