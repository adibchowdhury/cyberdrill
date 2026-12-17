[security] verdict: PASS
commit: 2178d771d0645d7de554bdf40e36d2f8d688fb4c

- No secrets, auth, server-function or dependency changes (no package files touched).
- Simulator code is in-browser and offline: no network calls, no raw HTML, output rendered through React text. Progress is saved in localStorage keyed by the id from the Supabase session token, as the existing simulators do; only the user id is read, nothing is logged or sent. Lesson links are internal.
