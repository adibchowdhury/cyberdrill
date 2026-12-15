# Build the missing `block-size-finder` diagram (Network module 6)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/06-subnetting.md`, Lesson 3: Find the network and broadcast address, embeds `{{visual:block-size-finder}}`, but `block-size-finder` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing finding the block size, network and broadcast address for a host, registered as `block-size-finder` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
