[security] verdict: PASS
commit: a91e31fcaef5213b0edc03327a3bb8e2e86b0ba1

- Only one lesson markdown file changed. Windows module 48 lesson: it says never to turn the firewall off, scopes the sample rules by remote address, and warns against Any-address rules.
- Checked: no secrets or keys, no raw HTML, scripts or untrusted links, no dangerous advice without context, no new dependencies.
- Not read line by line: the explanatory prose outside the code samples and key lists; those were checked with pattern searches only.
