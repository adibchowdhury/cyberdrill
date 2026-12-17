[security] verdict: PASS
commit: 1c1e4a7620829b40172b05654cf08e69252c8b12

- Checked every changed file for committed secrets, injection (raw HTML, scripts, dangerouslySetInnerHTML), untrusted links, private data in storage, new dependencies and dangerous lesson content: none found.
- Client-only simulator. Saved state is validated by acceptSaved before use, stored in localStorage under the shared per-owner storageKey (no personal data beyond the simulated machine). The one external-style link uses lessonHref with rel=noreferrer. No dangerouslySetInnerHTML, eval, fetch, env or new dependencies. The simulated recovery key is a fake string and the BitLocker/password text teaches the safe direction.
