[security] verdict: PASS
commit: b11c1b1203e09e64a3e0b27d5cefbd2f7af41d5a

- e2e/auth-forms.spec.ts: test-only. Uses dummy values, no real credentials, reads only public NEXT_PUBLIC_* presence flags without printing them. Tests the open-redirect case (next=https://evil.example/). No app code changed.
