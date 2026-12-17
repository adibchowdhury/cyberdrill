[security] verdict: PASS
commit: 7a8fcf00ad2c6edfa18892a03b12e8f108e16489

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
