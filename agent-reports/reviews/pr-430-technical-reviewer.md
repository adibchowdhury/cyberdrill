[technical-reviewer] verdict: PASS
commit: 5cac36ddbcb19eebc282d87d2b8cc45bebad9599

- content/lessons/cybersecurity/44-web-application-defences.md: file name, 5 lesson titles/order exact, sections present, no visuals. Cross-references to modules 1, 4, 6, 19, 21, 28, 31, 32, 39, 40, 42, 43, 45 match the curriculum (module 7 for audit trail is a loose fit, not an error).
- Verified: HSTS/CSP/nosniff/Referrer-Policy headers, frame-ancestors vs X-Frame-Options, cookie attributes and __Host- prefix rules, SameSite=None needs Secure, ModSecurity SecRuleEngine modes and chained SecRule syntax, CRS anomaly scoring, 429 + Retry-After, ZAP baseline scan. All correct.
- No changes required.
