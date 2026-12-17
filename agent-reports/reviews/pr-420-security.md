[security] verdict: PASS
commit: cdbf0b3b3d80ae8e0af21255e38efb07dd378ba8

- No secrets, keys or personal data added. No auth, session, server function or route handler changes. No new dependencies, no `dangerouslySetInnerHTML` or raw HTML.
- scenario lab: no raw HTML, no network calls, saved state is validated on load. The learner's Supabase user id is in the localStorage key, which follows the existing cloud simulator pattern and is not sent anywhere (nit, no change needed).
