# Build the missing `address-classifier` diagram (Network module 5)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/05-ipv4-addressing.md`, Lesson 3: Private, public and special addresses, embeds `{{visual:address-classifier}}`, but `address-classifier` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing classifying an address as private (RFC 1918), public, loopback, link-local (APIPA) or another special range, registered as `address-classifier` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
