# Build the missing `subnet-splitter` diagram (Network module 6)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/06-subnetting.md`, Lesson 2: Calculate subnets and hosts, embeds `{{visual:subnet-splitter}}`, but `subnet-splitter` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing splitting a network into equal subnets as bits are borrowed, registered as `subnet-splitter` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
