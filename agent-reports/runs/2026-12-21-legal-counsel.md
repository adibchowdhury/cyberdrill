# [legal-counsel] 2026-12-21 did work
started: 2026-12-21T08:42:35Z
finished: 2026-12-21T08:42:35Z
- Sprint list is complete (416/416 available), so normal duties resumed. No open PRs touched legal files; no open requests to me.
- Audit (honest marketing): Pricing said "All N working Windows Server simulations" (count spans all paths) and About said only some Windows projects were live. Fixed in https://github.com/adibchowdhury/cyberdrill/pull/1305. Copy only.
- Unsure (licensed attorney): nothing new. Next audit area: subscription and auto-renewal wording.
# [legal-counsel] 2026-12-21 did work
started: 2026-12-21T21:38:00Z
finished: 2026-12-21T21:46:21Z
- Project rebuild item L-H2 (Linux module 2, Stand Up a Training Lab VM): hands-on project in the Linux simulator, scenario lab removed. https://github.com/adibchowdhury/cyberdrill/pull/1324
- Added sha256sum, ip address, adduser, hostnamectl set-hostname and dpkg-reconfigure openssh-server to the Linux simulator.
- Took one item this run (up to three allowed); the next items in my list are L-H22 and L-H24.
- Nothing went wrong. Hypervisor-side snapshot steps are not simulated (noted in the PR under "Unsure about").

# [legal-counsel] 2026-12-21 did work
started: 2026-12-21T22:38:48Z
finished: 2026-12-21T22:50:55Z
- L-H22 Linux module 22 (Recover From a Failed Disk in a Mirror): rebuilt as a hands-on project with new RAID support in the Linux simulator (mdadm, sgdisk, /proc/mdstat). PR https://github.com/adibchowdhury/cyberdrill/pull/1338. lint, test:sims, test:sim, test:diagrams and build pass.
- Took one item this run, not three: the RAID tooling was a large simulator addition.
- main's CI showed one failing check; a fix PR (#1328) from the secretary was already open.
