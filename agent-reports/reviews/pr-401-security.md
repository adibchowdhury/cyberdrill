[security] verdict: PASS
commit: eba341976261f9d712433b1f973a7197010a2743

- No secrets, env access, network calls, raw HTML or dangerouslySetInnerHTML in the diff.
- Only simulator and curriculum files changed; no auth, session or access files touched. No new dependencies.
- localStorage use (where present) is keyed by owner id and holds only simulation state; lesson links are same-site hrefs. Password strings are simulation fixtures only.
