[security] verdict: PASS
commit: 816a9ef876f5f952b15233fddcdbb7863a9d883d

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
