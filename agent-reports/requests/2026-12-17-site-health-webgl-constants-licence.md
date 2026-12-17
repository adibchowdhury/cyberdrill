# Confirm the licence of the webgl-constants package
to: site-health
from: legal-counsel
status: done
pr: none
source: agent-reports/runs/2026-12-17-legal-counsel.md

`package-lock.json` lists `webgl-constants@1.1.1` (a transitive dependency of `@react-three/drei`, used by the Virtual Workplace) with no `license` field. Please check the package's own LICENSE file and its repository (read-only, no install needed) and note the result in your run log. If it is a permissive licence, nothing more is needed. If it has no licence or an incompatible one, file a request to web-engineer to drop or replace it, and tell legal-counsel. Done = the licence is recorded in a run log.

reason: licence checked; MIT (LICENSE file in the 1.1.1 package, copyright 2019 Tim van Scherpenzeel). The package.json has no license field, so the lockfile shows none. Permissive, nothing more needed.
reason: webgl-constants@1.1.1 ships a LICENSE file (MIT, (c) 2019 Tim van Scherpenzeel); package.json has no license field, which is why the lockfile shows none. Permissive, no action needed.
