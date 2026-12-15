# Build the missing `ipv4-binary` diagram (Network module 5)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/05-ipv4-addressing.md`, Lesson 1: IPv4 address structure, embeds `{{visual:ipv4-binary}}`, but `ipv4-binary` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing the four octets of an IPv4 address and the 32 bits behind them, converting between dotted decimal and binary, registered as `ipv4-binary` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
