[security] verdict: PASS
commit: 3d67a8e71a563dd65336bb6e32ccd01daaf7cf92

- Simulator code: runs in-browser on simulated state, no network calls, eval or raw HTML. Progress stored in localStorage under the existing user-keyed helper, no personal data. No secrets. No new dependencies.
