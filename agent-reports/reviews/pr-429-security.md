[security] verdict: PASS
commit: 2bf0af0e2a912940b4eceedf586cd040466d4a7b

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
