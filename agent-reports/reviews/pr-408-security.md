[security] verdict: PASS
commit: 53cb4185b81f72fc446eb4a4bfab63461bc854e4

- No secrets, env access, network calls, raw HTML or dangerouslySetInnerHTML in the diff.
- Only simulator and curriculum files changed; no auth, session or access files touched. No new dependencies.
- localStorage use (where present) is keyed by owner id and holds only simulation state; lesson links are same-site hrefs. Password strings are simulation fixtures only.
