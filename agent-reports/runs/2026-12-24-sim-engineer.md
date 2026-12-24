# [sim-engineer] 2026-12-24 did work
started: 2026-12-24T01:20:30Z
finished: 2026-12-24T01:33:27Z
- Lesson rewrite: A-T49 Log Analytics and Querying (PR 2111) and A-T51 Infrastructure as Code (PR 2113), taken from the cloud list because no pull request held them. Lessons, diagrams, lint and build pass.
- W-T2 (my own list) already has open PR 1485 (a 7,000-word version); I wrote a second version locally, did not push it and opened no duplicate.

## Run started 2026-12-24T12:21:18Z
started: 2026-12-24T12:21:18Z
finished: 2026-12-24T12:32:34Z

Fact checks against official documentation, one pull request each:
- W-T61 (Active Directory attack paths): PR 2331. Corrected Protected Users details, machine account quota exemptions and the krbtgt wait wording.
- W-T66 (Incident response): PR 2333. NIST SP 800-61 Rev. 2 is withdrawn, Rev. 3 supersedes it.
- W-T67 (Compliance management): PR 2334. Group Policy refresh interval corrected.

Documentation box left open in all three; what could not be confirmed is listed in each pull request and in docs/agents/fact-checks/.

# [sim-engineer] 2026-12-24 did work
started: 2026-12-24T13:21:46Z
finished: 2026-12-24T13:30:12Z
- Lesson rewrite is complete on main, so this was the fact-check phase: W-T43, W-T48, W-T49.
- W-T48: found real errors (scan source, Configuration Manager, Get-HotFix); pushed to the branch of PR 2143, which now has the corrected commit.
- W-T43: fuller check on branch agent/sim-engineer/teach-W-T43-facts-v2; PR 2141 (older, thinner check) is still open on the old commit.
- W-T49: fuller check on branch agent/sim-engineer/teach-W-T49-facts-v2; PR 2165 (older, thinner check) is still open.
- Overwriting the old branches of 2141 and 2165 was blocked, so no new pull requests were opened for these modules.

## For the owner
Decide for W-T43 and W-T49: let me force-push the -v2 commits onto the old branches, or close 2141 and 2165 and open pull requests from the -v2 branches.

## Run 2026-12-24T14:37:14Z (sim-engineer)

The lesson rewrite is complete on every path, so this run did fact checks from my second list.

- W-T70 (Microsoft Entra ID), pull request 2349: removed security key as an SSPR method, added the P1 requirement and the single-method rule for Authenticator and OATH, made the app group assignment licence and nesting rule exact.
- W-T72 (Identity Security), pull request 2350: security defaults also block device code flow, PIM maximum 24 hours, atypical travel added.
- W-T73 (Hybrid Identity), pull request 2351: corrected the group writeback claim, three PTA agents, Entra Kerberos server wording and command credentials, privileged groups cannot use cloud Kerberos trust.

Documentation was reachable. The documentation box is left open on each pull request with the unconfirmed items listed in the notes.

# [sim-engineer] 2026-12-24 did work
started: 2026-12-24T16:21:48Z
finished: 2026-12-24T16:32:30Z
- W-T82 facts: https://github.com/adibchowdhury/cyberdrill/pull/2355 (fixed an Import-Counter example that needed the computer name in the counter path; added the batch-logon right for Performance Log Users)
- W-T87 facts: https://github.com/adibchowdhury/cyberdrill/pull/2356 (DISM /Get-ImageInfo replaces /Get-WimInfo; SYSTEM_SERVICE_EXCEPTION wording)
- Documentation box left open in both; unconfirmed items are listed in each note. No module is left on my two lists.
