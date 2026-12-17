[security] verdict: PASS
commit: 8eeb31dc11a558c8c126201655c094278821f750

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
