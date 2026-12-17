[appsec] verdict: PASS
commit: 944853e88d8e147da17f69b283f29aa957a3857f

Checked against Rosa's checklist, reading the full diff (grep for HTML/script/link/secret/storage/network patterns, plus a read of the code and command blocks):
- Curriculum JSON status flip plus scenario-lab data. Static data only. Content teaches just-in-time admin access and emergency accounts; no unsafe advice.
- Secrets or keys committed: none found.
- Auth/session files (lib/supabase/, proxy.ts, app/auth/, lib/auth/, lib/academy/access.ts), route handlers and server functions: not touched.
- New dependencies: none (package files not changed).
- Injection: no dangerouslySetInnerHTML, raw HTML, scripts or untrusted links added.
- Private data: no personal data in URLs, logs or localStorage keys.
- Limits: this is a diff review; I did not run the code. CI was green on this commit when I reviewed it.
