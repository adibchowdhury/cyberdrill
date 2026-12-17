[security] verdict: PASS
commit: f208ec9121df139a4cfe7995cfdb9723f36188ed

- The earlier finding is fixed: `deletionDecision` fails closed, so an unreadable subscription returns 503 and nothing is deleted. Tests cover it.
- The route checks sign-in with `getUser()`, the Origin header, and a typed-email confirmation. It deletes only the caller's own id through the admin client.
- Nit: `new URL(claimed)` throws on an `Origin: null` header and gives a 500 instead of 403. Wrap it in try/catch.
- Nit: `lib/supabase/admin.ts` still has no `server-only` import.
