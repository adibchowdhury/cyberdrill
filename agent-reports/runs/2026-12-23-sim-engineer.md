# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T07:09:14Z
finished: 2026-12-23T07:14:11Z
- W-T2 module 2 rewritten, PR https://github.com/adibchowdhury/cyberdrill/pull/1485
- Checklist: doc-check and re-read items left unticked (not done this run); tests, lint, build pass
- Stopped after one module rather than write more unverified lessons

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T07:21:15Z
finished: 2026-12-23T07:36:31Z
- Lesson rewrite: W-T5 PowerShell Fundamentals (PR 1515), W-T8 Windows Registry (PR 1519), W-T11 Scheduled Tasks (third PR, branch agent/sim-engineer/teach-W-T11)
- Microsoft Learn was not reachable from the session, so commands were checked from knowledge; each PR lists what is unsure

## Run 2026-12-23T08:35:42Z (lesson rewrite)
- W-T14 Software Management: PR #1552
- W-T17 Network Troubleshooting: PR #1556
- W-T20 PowerShell Automation: PR #1559
- Microsoft documentation sites were blocked (HTTP 403), so the "checked against official documentation" box is open on all three; each PR lists what needs checking.

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T09:20:51Z
finished: 2026-12-23T09:34:32Z
- Lesson rewrite: W-T23 https://github.com/adibchowdhury/cyberdrill/pull/1586, W-T26 https://github.com/adibchowdhury/cyberdrill/pull/1591, W-T29 https://github.com/adibchowdhury/cyberdrill/pull/1594
- Documentation box left open on W-T26 and W-T29 (partly written from memory); listed under Unsure about
# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T11:20:56Z
finished: 2026-12-23T11:36:00Z
- Lesson rewrite: W-T41 Enterprise Storage (PR 1665), W-T44 Backup & Recovery (PR 1668), W-T47 Database Administration (PR 1670).
- Documentation checked in the run: MPIO and iSCSI cmdlets, wbadmin start recovery, VSS, SQL Server setup, recovery models, index maintenance. Corrected a wrong wbadmin switch and the index maintenance advice; unchecked items are listed in each PR, so the documentation box is open.
- Nothing went wrong.

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T12:20:44Z
finished: 2026-12-23T12:33:47Z
- Lesson rewrite: W-T50 Windows Authentication (PR 1700), W-T53 Endpoint Protection (PR 1703), W-T56 Security Hardening (PR 1705)
- W-T2 skipped: PR 1485 is already open for it
- Facts checked on Microsoft Learn; CIS, DISA and EICAR sources not reachable or not opened (listed in each PR)
# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T16:24:28Z
finished: 2026-12-23T16:36:13Z
- Lesson rewrite: W-T86 Boot & Startup Troubleshooting (PR 1854), W-T89 Active Directory Troubleshooting (PR 1856), W-T92 Application Troubleshooting (branch agent/sim-engineer/teach-W-T92, PR opened)
- Docs box left open on W-T89 and W-T92 (partly or not checked); details in the PR descriptions

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T17:21:36Z
finished: 2026-12-23T17:35:51Z
- Lesson rewrite: my own list is done (module 2 already has an open pull request), so I took modules from other Windows lists (step 7).
- W-T85 Centralized Logging: PR #1892. W-T88 Network Troubleshooting: PR #1894. W-T90 Group Policy Troubleshooting: PR #1896.
- In each, the documentation box is left open: Splunk pages (85) and some netsh, Wireshark and Group Policy details (88, 90) could not be checked; each description lists them.
# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T19:21:50Z
finished: 2026-12-23T19:24:54Z
- Every rewrite module is taken (W-T2 PR 1485 open), so moved to the fact check: W-T1 facts, https://github.com/adibchowdhury/cyberdrill/pull/1942 (8 corrections or rewordings; Windows 11 edition pages and process start order could not be confirmed, listed in the note)
- Only one module this run; W-T6 is next

## Run 2026-12-23T20:21Z (lesson rewrite)
- Rewrite: no module left to rewrite (W-T2 and the other open modules already have teach pull requests), so I did the fact check on my line.
- PR 1973: W-T6 facts. Corrected the NTFS size limits (lesson 1), added the null character (lesson 3), removed two unconfirmed claims (Documents and Settings junction, Developer Mode) and an unconfirmed 4 KB cluster rule.
- PR 1975: W-T7 facts. Replaced an unconfirmed claim about offline disks with the SAN policy.
- PR 1978: W-T12 facts. No lesson change; note only.
- All three leave the documentation box open: each note lists what no official page confirmed.
- Not done: W-T13, A-T17, W-T19 (about 11 minutes of the run used, stopped at three modules).

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T21:21:29Z
finished: 2026-12-23T21:27:52Z
- No module left to rewrite (three open rewrite pull requests cover the rest), so I moved to the fact check.
- W-T13 facts: PR 2006. Corrected takeown ownership behaviour and the /d y effect; icacls inheritance switch name left as is (Microsoft page says /inheritancelevel, the tool uses /inheritance), listed as unconfirmed.
- A-T17 facts: PR 2008. Corrected five claims (error code 50076, password spray, risk policy needs MFA not SSPR, access review licence, session revocation limits).
- Documentation box left open in both, with what could not be confirmed listed.
- W-T19 not taken: its rewrite pull request is still open.

# [sim-engineer] 2026-12-23 did work
started: 2026-12-23T23:22:57Z
finished: 2026-12-23T23:30:43Z
- No module left to rewrite that was not taken (W-T2 is my open PR 1485), so I fact-checked from my second list: W-T30 (PR 2061), W-T31 (PR 2062), W-T36 (PR 2064).
- Corrections: DHCP scope default state, replication wording and MCLT; DFS namespace mode and ABE support, firewall rules; WDS deprecation release, DISM mount cleanup option, provisioning package notes.
- Documentation box left open in each PR, with the unopened items listed.
