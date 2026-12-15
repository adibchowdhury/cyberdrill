# Build the missing `ipv6-address-types` diagram (Network module 7)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/07-ipv6-addressing.md`, Lesson 3: Global, link-local and unique local addresses, embeds `{{visual:ipv6-address-types}}`, but `ipv6-address-types` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing telling global unicast, link-local (fe80::/10) and unique local (fc00::/7) addresses apart, registered as `ipv6-address-types` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
