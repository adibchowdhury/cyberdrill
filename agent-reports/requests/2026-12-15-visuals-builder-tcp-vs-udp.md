# Build the missing `tcp-vs-udp` diagram (Network module 8)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/08-essential-protocols-and-ports.md`, Lesson 1: TCP vs UDP, embeds `{{visual:tcp-vs-udp}}`, but `tcp-vs-udp` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing TCP and UDP side by side: connection setup, acknowledgements and retransmission against fire-and-forget, registered as `tcp-vs-udp` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
