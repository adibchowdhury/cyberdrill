[security] verdict: PASS
commit: 8d45d6d812df79c68fb45602aa8d56bee40cfb51

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
