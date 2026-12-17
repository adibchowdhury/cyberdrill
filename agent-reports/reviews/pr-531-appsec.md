[appsec] verdict: PASS
commit: 4a24eca1c6986856b00298b524d7f03bd97c63eb

Checked against Rosa's checklist, reading the full diff (grep for HTML/script/link/secret/storage/network patterns, plus a read of the code and command blocks):
- Curriculum JSON status flip plus scenario-lab data in lib/sims/scenario/projects/cloud-administration.ts. Static data only: no fetch, env, HTML rendering, storage or network use. Content teaches MFA hardening (phishing-resistant methods ranked strongest).
- Secrets or keys committed: none found.
- Auth/session files (lib/supabase/, proxy.ts, app/auth/, lib/auth/, lib/academy/access.ts), route handlers and server functions: not touched.
- New dependencies: none (package files not changed).
- Injection: no dangerouslySetInnerHTML, raw HTML, scripts or untrusted links added.
- Private data: no personal data in URLs, logs or localStorage keys.
- Limits: this is a diff review; I did not run the code. CI was green on this commit when I reviewed it.
