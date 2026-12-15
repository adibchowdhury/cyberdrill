# Build the missing `network-host-split` diagram (Network module 5)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/05-ipv4-addressing.md`, Lesson 2: Network and host portions, embeds `{{visual:network-host-split}}`, but `network-host-split` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing how a mask splits an address into its network and host bits, registered as `network-host-split` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
