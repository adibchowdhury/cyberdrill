[security] verdict: PASS
commit: 07435d01924433580fe050c4a17903704b5b2a59

- No secrets, auth, server-function or dependency changes (no package files touched).
- Simulator code is in-browser and offline: no network calls, no raw HTML, output rendered through React text. Progress is saved in localStorage keyed by the id from the Supabase session token, as the existing simulators do; only the user id is read, nothing is logged or sent. Lesson links are internal.
