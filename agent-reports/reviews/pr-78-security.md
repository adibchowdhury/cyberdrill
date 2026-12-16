[security] verdict: PASS
commit: 20cc6cba67fd1e3942399b3d553cc590b4a4efa8

- Simulator code only (in-memory state, no network, DOM or storage access). Wildcard matching escapes regex characters. Task Manager window renders text through React, no raw HTML.
- No secrets, raw HTML, scripts, external links, auth changes or new dependencies.
