[security] verdict: PASS
commit: 202bb28cb8be73e67f4cd3393e85ff0300838315

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
