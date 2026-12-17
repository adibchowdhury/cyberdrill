[appsec] verdict: PASS
commit: de65c0eef51557bbf3629d2b49621008c1204913

- Linux simulator (lib/sims/linux/*, tests, curriculum status line). Scanned the whole diff: client-side simulated state only, no network calls, fetch, env, storage, eval, dynamic code, dangerouslySetInnerHTML or new dependencies. Simulated commands only change in-memory machine state. package files, proxy.ts, lib/supabase, app/auth untouched.
- Checklist: no secrets committed; no auth, session or access-rule files changed; no new server functions or route handlers; no personal data in URLs, logs or new storage keys.
