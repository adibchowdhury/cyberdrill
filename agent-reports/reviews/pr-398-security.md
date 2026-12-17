[security] verdict: PASS
commit: 5182e3e91de78d3ccb6e929d3335ae2e49c99ac9

- No secrets, env access, network calls, raw HTML or dangerouslySetInnerHTML in the diff.
- Only simulator and curriculum files changed; no auth, session or access files touched. No new dependencies.
- localStorage use (where present) is keyed by owner id and holds only simulation state; lesson links are same-site hrefs. Password strings are simulation fixtures only.
