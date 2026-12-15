# Agent backlog

The owner writes and orders this file. Agents take the first unchecked item in their section that has no open pull request (see `docs/agents/conventions.md`). To change priorities, reorder or add items here and merge the change to `main`.

## Lesson writer

One module per item. Lesson titles come from the curriculum JSON.

- [ ] Windows module 12: Local Users & Groups (`windows-administration`, `12-local-users-and-groups.md`)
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
- [ ] Review the `next` redirect parameter handling (`lib/auth/next.ts`) for open redirects and report findings in the run log.
- [ ] Propose security headers (Content-Security-Policy, frame options, referrer policy) for `next.config.ts` in a pull request. This item allows changing `next.config.ts`.
