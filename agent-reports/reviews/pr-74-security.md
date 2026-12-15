[security] verdict: PASS
commit: 01f1c78cdd2c9a5a59cb19b1055e08e4fa6991bf

- Simulator code only: all state is in-memory and client-side; no eval, innerHTML, network calls, env access, secrets or new dependencies. No auth or Supabase changes.
