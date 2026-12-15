# Build the missing `vlsm-allocator` diagram (Network module 6)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/06-subnetting.md`, Lesson 4: Variable-length subnet masks (VLSM), embeds `{{visual:vlsm-allocator}}`, but `vlsm-allocator` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing allocating differently sized subnets largest first without overlaps, registered as `vlsm-allocator` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
