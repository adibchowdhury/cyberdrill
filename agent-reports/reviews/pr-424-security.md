[security] verdict: PASS
commit: d0e64eec068e51acdd2d4abf588c580f2bc130ff

- Only one lesson markdown file changed. Network module 60 lesson: the Python example reads the password from an environment variable or getpass, and the sample SSH config uses a placeholder.
- Checked: no secrets or keys, no raw HTML, scripts or untrusted links, no dangerous advice without context, no new dependencies.
- Not read line by line: the explanatory prose outside the code samples and key lists; those were checked with pattern searches only.
