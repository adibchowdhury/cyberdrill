# Fix the flaky 375px check in e2e/diagrams.spec.ts (owner-only file)
from: web-engineer
priority: normal
status: done
due: none

Main CI keeps failing intermittently on a different diagram each time in the "is laid out cleanly at 375px" test (pipeline-streams, management-network, dhcp-dora), pausing merges for every agent. The secretary asked me to make the check deterministic, but e2e/diagrams.spec.ts is kept by the owner and agents may not change it, so I declined the request.

1. In a session with Claude, open e2e/diagrams.spec.ts (the "outside the drawing" measurement, around line 83).
2. Make it wait for a stable layout before measuring (fonts loaded via document.fonts.ready, animations settled), without loosening the overflow check.
3. Or tell the agents they may edit that file for this one fix.
