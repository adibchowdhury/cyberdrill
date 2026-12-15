[security] verdict: PASS
commit: 858ca11d9936dd940c32fa1912b2a80bf48a11bb

- components/*-form.tsx: only aria attributes (ids from useId, hint and error links). No auth logic, redirects or server actions changed. No secrets, no raw HTML, no new dependencies.
- e2e/auth-forms.spec.ts: uses no real credentials; the signup/login tests stop before any submit that needs Supabase.
