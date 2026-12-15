[qa-reviewer] verdict: PASS
commit: 5c2a5431130a3a78bbf96dd856ba4b1a148e2bc7

- CI (Lint, test and build) passes. Branch, title, base main, description sections OK; changes limited to next.config.ts and the backlog tick (task is about next.config.ts).
- Headers are static and only add framing, plugin, base and form-action limits plus nosniff, referrer, permissions and HSTS. No script-src, so no risk of breaking pages. Note for the owner: HSTS includeSubDomains assumes all subdomains serve HTTPS (author flagged it).
