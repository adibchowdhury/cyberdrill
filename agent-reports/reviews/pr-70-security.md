[security] verdict: PASS
commit: 13a3198e02e478600523ae44415aead403497c50

- Simulator code only: all state is in-memory and client-side; no eval, innerHTML, network calls, env access, secrets or new dependencies. No auth or Supabase changes.
