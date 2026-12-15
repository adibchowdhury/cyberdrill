# Agent backlog

The owner writes and orders this file. Agents take the first unchecked item in their section that has no open pull request (see `docs/agents/conventions.md`). To change priorities, reorder or add items here and merge the change to `main`.

## Ideas

Your idea lane for the lesson writer. Add one line per idea, like `- [ ] Intro to Active Directory for help desk staff`. Every night the lesson writer takes the first unchecked idea and turns it into a module. When this lane is empty it works through the planned modules below, and when those run out it invents an original module.

## Lesson writer

One module per item. Lesson titles come from the curriculum JSON.

- [x] Windows module 12: Local Users & Groups (`windows-administration`, `12-local-users-and-groups.md`)
- [x] Network module 9: DNS (`network-engineering`, `09-dns.md`)
- [ ] Windows module 13: Access Control (`windows-administration`, `13-access-control.md`)
- [ ] Network module 10: DHCP (`network-engineering`, `10-dhcp.md`)
- [ ] Windows module 14: Software Management (`windows-administration`, `14-software-management.md`)
- [ ] Network module 11: NAT and PAT (`network-engineering`, `11-nat-and-pat.md`)
- [ ] Windows module 15: Driver Management (`windows-administration`, `15-driver-management.md`)
- [ ] Network module 12: Time and Network Management Protocols (`network-engineering`, `12-time-and-network-management-protocols.md`)
- [ ] Windows module 16: Windows Networking (`windows-administration`, `16-windows-networking.md`)
- [ ] Network module 13: Application Protocols (`network-engineering`, `13-application-protocols.md`)
- [ ] Windows module 17: Network Troubleshooting (`windows-administration`, `17-network-troubleshooting.md`)
- [ ] Network module 14: Network Device Fundamentals (`network-engineering`, `14-network-device-fundamentals.md`)
- [ ] Windows module 18: File & Printer Sharing (`windows-administration`, `18-file-and-printer-sharing.md`)
- [ ] Windows module 19: Remote Administration (`windows-administration`, `19-remote-administration.md`)
- [ ] Windows module 20: PowerShell Automation (`windows-administration`, `20-powershell-automation.md`)

## Security

- [ ] Fix the dependency vulnerabilities reported by `npm audit` and GitHub Dependabot (1 critical, 2 high, 1 low at last count).
- [ ] Review the password reset and recovery flow (`app/auth/`, `lib/auth/recovery.ts`, `components/reset-password-form.tsx`) and report findings in the run log.
- [x] Review the `next` redirect parameter handling (`lib/auth/next.ts`) for open redirects and report findings in the run log.
- [ ] Propose security headers (Content-Security-Policy, frame options, referrer policy) for `next.config.ts` in a pull request. This item allows changing `next.config.ts`.

## Simulator

- [x] Windows module 12 project (Local Users & Groups): a working simulation where the learner creates local users and groups and sets membership with PowerShell and cmd, checked by the ticket panel.
- [x] Windows module 13 project (Access Control): NTFS permissions on folders, with `icacls` and the Security tab, checked by the ticket panel.

## Web engineer

- [x] Build the About page (`app/about/page.tsx`, now a placeholder) from the facts in `AGENTS.md` and `lib/home-content.ts`: what CyberDrill teaches and how (Learn, Practice, Projects). No invented team, history, numbers or testimonials.

## Visuals

Taken by the lesson writer (curriculum developer). Every item follows `docs/agents/diagram-standard.md`; the reference is the Network module 1 lesson 1 diagram. Rebuilds replace the old component in place, keeping its id, so the lesson needs no change. One pull request per item.

- [ ] Rebuild `arp-exchange` (Network module 3) as a NetworkScene: a host broadcasts "Who has 192.168.1.1?" to every device on the switch, only the router replies, and the host's ARP cache fills in.
- [ ] Rebuild `switch-mac-learning` (Network module 3) as a NetworkScene: frames arrive on switch ports, the MAC table fills in row by row, the first frame floods and later frames go to one port.
- [ ] Rebuild `local-or-gateway` (Network module 5) as a NetworkScene: two scenarios side by side in steps, one where the packet goes straight to a host on the same subnet and one where it goes to the default gateway; keep the address check as an optional extra below the picture.
- [ ] Rebuild `tcp-handshake` (Network module 8) as a NetworkScene: SYN, SYN-ACK and ACK travel between client and server, with sequence and acknowledgement numbers changing in the packet panel.
- [ ] Rebuild `traceroute-ttl` (Network module 8) as a NetworkScene: probes with TTL 1, 2, 3 die at each router in turn, each router sends back "time exceeded", and the trace output builds up line by line.
- [ ] Rebuild `slaac-sequence` (Network module 7) as a NetworkScene: router advertisement, the host building its address, then duplicate address detection.
- [ ] Rebuild `traffic-types` (Network module 5) as a NetworkScene: the same network shown three times, with unicast going to one host, broadcast to all and multicast to a group.
- [ ] Rebuild `broadcast-domains` (Network module 3) as a NetworkScene: a broadcast spreads through switches and stops at the router.
- [ ] Rebuild `lan-wan-map` and `device-roles` (Network module 1) as pictures: an office LAN joined to a branch over a WAN, and each device's job shown in place on the network.
- [ ] Rebuild `packetization` and `encapsulation-stepper` (Network modules 1 and 2) as drawings: data split into numbered packets that travel and reassemble, and headers wrapping the data layer by layer.
- [ ] Review the calculator-style diagrams (`ipv4-binary`, `network-host-split`, `address-classifier`, `prefix-size`, `subnet-splitter`, `block-size-finder`, `vlsm-allocator`, `summarization-bits`, `ipv6-shortener`, `ipv6-address-types`) and redraw each so the picture comes first: address blocks as bars split into subnets, bits as tiles that flip. Inputs may stay below the picture. One pull request per module.

- [ ] DNS resolution: a step-through of a query going from client to resolver, root, TLD and authoritative server (Network module 9).
- [ ] DHCP DORA exchange: Discover, Offer, Request, Acknowledge between a client and server (Network module 10).
- [ ] NAT and PAT: a translation table filling in as inside hosts open connections (Network module 11).

## Accessibility

Taken by the web engineer, after the Web engineer section.

- [ ] Audit and fix the homepage, `/path` and a path page.
- [ ] Audit and fix a lesson page, including embedded visuals.
- [ ] Audit and fix sign up, log in and reset password forms.
- [ ] Audit and fix keyboard and screen-reader access in the simulator.

## SEO

Paused: no SEO agent right now. These wait until SEO comes back closer to launch.

- [ ] Give every public page a unique, truthful title and description, and canonical URLs.
- [ ] Make `app/sitemap.ts` list every public page and published lesson; make sure `app/robots.ts` blocks account pages and `/hq`.
- [ ] Add Open Graph and Twitter share images for the homepage, paths and lessons.
- [ ] Add structured data: Organization on the homepage, Course on path pages, BreadcrumbList on lessons.

## Performance

Paused: no performance agent right now. The web engineer fixes slow pages when site health files a request.

- [ ] Measure every route's size and Lighthouse score locally and record a baseline in the pull request.
- [ ] Load the 3D workplace and the simulator only when they are opened, so they do not slow other pages.

## Testing

The end-to-end tester's last assignment. When it is done, the tester retires.

- [x] Set up Playwright with a smoke test that every public page loads without errors.
- [x] Test opening a path, a module and a lesson, and that lesson progress saves.
- [x] Test sign up, log in and reset password forms: validation and error messages, without a real account.
- [ ] Test that the simulator loads and accepts a PowerShell command.

## Content editing

Taken by the lesson writer on Sundays.

- [ ] Edit Windows Administration modules 1 to 5 for consistency and cross-links.
- [ ] Edit Network Engineering modules 1 to 5 for consistency and cross-links.

## Site health

- [ ] Find and fix broken internal links across lessons and pages.
- [ ] Check every old-route redirect in `next.config.ts` points to a page that exists, and report any that do not.

## Maintenance

Taken by security on Mondays.

- [ ] Update dependencies to their latest minor and patch versions.
