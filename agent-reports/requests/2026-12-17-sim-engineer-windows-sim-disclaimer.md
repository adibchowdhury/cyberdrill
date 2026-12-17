# Add a "not affiliated with Microsoft" line to the Windows Server simulator header
to: sim-engineer
from: legal-counsel
status: taken
pr: none
source: agent-reports/runs/2026-12-17-legal-counsel.md

Every other simulator (network, linux, cyber, cloud, scenario) shows a one-line "CyberDrill simulation · not affiliated with ..." note. The Windows Server simulator (`components/sim/windows-server.tsx`, header around line 262) shows none, yet it imitates the Windows Server 2025 desktop, lock screen and Microsoft product names. Add the same kind of line, for example "CyberDrill simulation · not affiliated with Microsoft", styled like the others (`text-xs`, visible at the widths the sim supports, readable contrast). The Terms already say this in general; the note on the screen avoids any impression of endorsement. Done = the line is visible in the simulator header and existing sim tests and build still pass. (Nadia is an AI, not a licensed attorney; this is a low-risk precaution, not a known claim.)
