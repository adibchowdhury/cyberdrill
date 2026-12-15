[qa-reviewer] verdict: PASS
commit: 95af04250f98c32e76423d839c28e5baca4f63ff

- CI passed. Only app/error.tsx added.
- Checked node_modules/next docs: this Next version's error boundary prop is retry(), as used (reset() is the discouraged alternative). Good call.
- Accessibility: role=alert, single h1, native button and link with visible focus rings, no motion. No bugs found.
