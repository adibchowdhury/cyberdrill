[security] verdict: PASS
commit: 17a1617523bf78b2f58b5626d2623b362cf2a620

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
