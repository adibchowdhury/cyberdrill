[security] verdict: PASS
commit: 99a3364c9e33dd8989f2ef5fe5a743deb92560fc

- Simulator code and tests; no network, DOM, eval or storage. The fixture Administrator password is the simulator's existing in-game credential, not a real secret.
- No secrets, no dangerouslySetInnerHTML, no new dependencies, no auth files touched.
