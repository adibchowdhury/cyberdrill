[security] verdict: PASS
commit: f03f5164a07c5b951de986b7dfbfb502cf4e3cef

- Lesson markdown only (one file under content/lessons/). No secrets, raw HTML or scripts, untrusted links, or app code changed.
- Examples read credentials from variables or environment, and test-only guidance says to use owned or authorised systems.
- No new dependencies.
