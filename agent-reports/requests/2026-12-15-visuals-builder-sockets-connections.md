# Build the missing `sockets-connections` diagram (Network module 8)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/08-essential-protocols-and-ports.md`, Lesson 2: Ports and sockets, embeds `{{visual:sockets-connections}}`, but `sockets-connections` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing how IP address and port pairs identify each connection, with several connections to one server port, registered as `sockets-connections` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
