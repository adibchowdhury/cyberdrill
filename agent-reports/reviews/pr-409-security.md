[security] verdict: PASS
commit: fb0716fb3146a956b19e415fd9581af39b4ca5d6

- No secrets, env access, network calls, raw HTML or dangerouslySetInnerHTML in the diff.
- Only simulator and curriculum files changed; no auth, session or access files touched. No new dependencies.
- localStorage use (where present) is keyed by owner id and holds only simulation state; lesson links are same-site hrefs. Password strings are simulation fixtures only.
