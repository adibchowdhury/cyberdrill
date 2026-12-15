[security] verdict: PASS
commit: 756b400564c61b94568d338fcd824ea1fcf27f97

- Simulator files only (lib/sim, explorer window, curriculum JSON): in-browser simulated state, no network, no dangerouslySetInnerHTML/eval, no secrets, no new dependencies. Auth and Supabase files untouched.
