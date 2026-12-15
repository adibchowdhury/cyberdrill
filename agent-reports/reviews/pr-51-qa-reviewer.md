[qa-reviewer] verdict: PASS
commit: 858ca11d9936dd940c32fa1912b2a80bf48a11bb

- CI (Lint, test and build) passes; mergeable with main. Rules and description are fine; files are components, e2e/auth-forms.spec.ts and the backlog tick only.
- Accessibility: password hint linked with aria-describedby; errors get an id, role=alert is kept, and inputs get aria-invalid/aria-describedby only when an error shows. Ids come from useId, so no clashes; the login/signup describedby is built correctly (hint + error). Three new e2e tests cover these. No regression found.
- Note: the reset password form could not be rendered locally; its change mirrors the others and I found no problem reading it.
