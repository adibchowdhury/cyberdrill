[security] verdict: PASS
commit: 643b358f436d7e3a678283d8123c788a73cb02e1

- No secrets, no raw HTML or dangerouslySetInnerHTML, no new dependencies, no changes to auth or access files.
- Lesson markdown only; warns against secrets in scripts.
