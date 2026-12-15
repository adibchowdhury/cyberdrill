# Build the missing `local-or-gateway` diagram (Network module 5)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/05-ipv4-addressing.md`, Lesson 4: Subnet masks and default gateways, embeds `{{visual:local-or-gateway}}`, but `local-or-gateway` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing whether a destination is on the local subnet or must go to the default gateway, by comparing network portions, registered as `local-or-gateway` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
