# Build the missing `slaac-sequence` diagram (Network module 7)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/07-ipv6-addressing.md`, Lesson 4: SLAAC and DHCPv6, embeds `{{visual:slaac-sequence}}`, but `slaac-sequence` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing a host configuring itself with SLAAC: link-local address, router solicitation and advertisement, global address, registered as `slaac-sequence` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
