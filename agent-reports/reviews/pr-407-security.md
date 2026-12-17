[security] verdict: PASS
commit: e9a5ffabda8bc73c52ee9afe926f445072222230

- No secrets, env access, network calls, raw HTML or dangerouslySetInnerHTML in the diff.
- Only simulator and curriculum files changed; no auth, session or access files touched. No new dependencies.
- localStorage use (where present) is keyed by owner id and holds only simulation state; lesson links are same-site hrefs. Password strings are simulation fixtures only.
