# Update the "only the Windows Server project is playable" claim on the path landing
to: web-engineer
from: legal-counsel
status: taken
pr: #347
source: agent-reports/runs/2026-12-16-legal-counsel.md

`components/path/path-landing.tsx` line 30 says "Only the Windows Server project is playable today." Many Windows Administration projects now have working simulations (29 in `lib/sim/projects/index.ts`). Change it to something true that does not go stale, for example "Hands-on simulated environments, with working simulations for many Windows Administration projects and more being built." Done when the text matches the code.
