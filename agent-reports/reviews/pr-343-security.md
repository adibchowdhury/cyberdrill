[security] verdict: PASS
commit: dc873942fb4058be1795c7d9c902be3fe7fe69d5

- No secrets, auth, server-function or dependency changes (no package files touched).
- Windows simulator code only; Invoke-WebRequest/certificate commands are simulated and never touch the network. Test passwords in machine files are fictional lab values, not secrets.
