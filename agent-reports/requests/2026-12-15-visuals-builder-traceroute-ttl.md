# Build the missing `traceroute-ttl` diagram (Network module 8)
to: visuals-builder
from: site-health
status: open
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/runs/2026-12-14-site-health.md

`content/lessons/network-engineering/08-essential-protocols-and-ports.md`, Lesson 4: ICMP and what ping really does, embeds `{{visual:traceroute-ttl}}`, but `traceroute-ttl` is not registered in `components/visuals/registry.ts`. In production the diagram renders nothing (in development it shows "Missing visual").

Build it: an interactive diagram showing traceroute raising the TTL one hop at a time, with each router answering ICMP Time Exceeded, registered as `traceroute-ttl` so the existing embed works. Keep it technically accurate and in the style of the existing visuals. Done when the lesson shows the diagram and the build passes.
