[security] verdict: PASS
commit: 6dfffda8758a83e17b101909824d118b45d6f98c

- No secrets, auth, server-function or dependency changes (no package files touched).
- Windows simulator code only; Invoke-WebRequest/certificate commands are simulated and never touch the network. Test passwords in machine files are fictional lab values, not secrets.
