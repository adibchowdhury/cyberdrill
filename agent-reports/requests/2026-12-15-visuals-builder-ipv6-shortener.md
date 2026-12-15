# Build the missing `ipv6-shortener` diagram (Network module 7)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/07-ipv6-addressing.md`, Lesson 2: IPv6 address format and shortening, embeds `{{visual:ipv6-shortener}}`, but `ipv6-shortener` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing shortening an IPv6 address: dropping leading zeros and replacing one run of zero groups with ::, registered as `ipv6-shortener` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
