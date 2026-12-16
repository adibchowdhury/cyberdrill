[security] verdict: PASS
commit: 22aa2c784aeb826f086a2561264081caefd7d064

- Lesson markdown only: no raw HTML, scripts or untrusted links, no secrets (example secrets are placeholders), no new dependencies.
- The setenforce 0 example is framed as temporary diagnosis, with a mistake note against leaving permissive on.
