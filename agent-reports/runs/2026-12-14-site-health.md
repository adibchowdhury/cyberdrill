# [site-health] 2026-12-14 did work
health: amber - main is green (CI and Vercel deploy succeeded), but 17 visual ids used in Network lessons are not registered, so those diagrams silently do not appear.
started: 2026-12-14T13:09:09Z
finished: 2026-12-14T13:11:10Z
- main: "Lint, test and build" check passed; Vercel status "Deployment has completed". Locally on main: npm run lint, npm run test:sim (17 passed) and npm run build all pass, no build warnings.
- Lesson files and curriculum JSON agree (lesson counts and titles) for both published paths.
- Old-route redirects in next.config.ts all point to /path, /interview-academy, /, or existing path pages.
- app/not-found.tsx exists. There is no app/error.tsx or app/global-error.tsx (Next default error page is used).
- No pull request opened: nothing was a small safe fix (see below).

## For the owner
- 17 `{{visual:<id>}}` ids in content/lessons/network-engineering (modules 5-8) are not in components/visuals/registry.ts: address-classifier, block-size-finder, ipv4-binary, ipv6-address-types, ipv6-shortener, local-or-gateway, network-host-split, prefix-size, slaac-sequence, sockets-connections, subnet-splitter, summarization-bits, tcp-handshake (PR #6 adds it), tcp-vs-udp, traceroute-ttl, traffic-types, vlsm-allocator. In production they render nothing (dev shows "Missing visual"). Either build them (the Visuals backlog lists only DNS, DHCP and NAT) or remove the tags.
- app/sitemap.ts omits /path and /projects, both public pages. The SEO backlog item covers the sitemap, so left alone.
- Consider adding app/error.tsx so runtime errors show a branded page.
- 8 agent pull requests (#1-#8) are open; reviews are not mine to check.
