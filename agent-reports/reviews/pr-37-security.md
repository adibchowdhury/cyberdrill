[security] verdict: PASS
commit: 5c2a5431130a3a78bbf96dd856ba4b1a148e2bc7

- next.config.ts (allowed by the backlog item): adds CSP limited to frame-ancestors, base-uri, object-src and form-action, plus X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy and HSTS. The headers cannot break scripts, and the comment explains why script-src is left out.
- Note for the owner: HSTS has includeSubDomains for 2 years. Check that every subdomain of the site serves HTTPS before merging. There is no preload flag.
- Form-action 'self' could block form posts to external sites. None were found in the app.
