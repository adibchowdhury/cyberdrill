[security] verdict: PASS
commit: 6ff15c152a1e575850cd868d5b166aac9d73bd2e

- Simulator code only (in-memory state, no network, DOM or storage access). Wildcard matching escapes regex characters.
- No secrets, raw HTML, scripts, external links, auth changes or new dependencies.
