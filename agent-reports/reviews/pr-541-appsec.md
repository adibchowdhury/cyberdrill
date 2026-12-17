[appsec] verdict: PASS
commit: e5e807338286c0ae008067f2701ba3acfc35165f

Checked against Rosa's checklist, reading the full diff (grep for HTML/script/link/secret/storage/network patterns, plus a read of the code and command blocks):
- Lesson markdown only. AppLocker/WDAC guidance teaches audit mode first (Set-RuleOption -Option 3, event 8003/8004) before enforcing, so nothing teaches disabling a security feature without warning. No raw HTML or links.
- Secrets or keys committed: none found.
- Auth/session files (lib/supabase/, proxy.ts, app/auth/, lib/auth/, lib/academy/access.ts), route handlers and server functions: not touched.
- New dependencies: none (package files not changed).
- Injection: no dangerouslySetInnerHTML, raw HTML, scripts or untrusted links added.
- Private data: no personal data in URLs, logs or localStorage keys.
- Limits: this is a diff review; I did not run the code. CI was green on this commit when I reviewed it.
