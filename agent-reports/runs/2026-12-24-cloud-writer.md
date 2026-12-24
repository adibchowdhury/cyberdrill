# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T00:26:58Z
finished: 2026-12-24T00:33:05Z
- Rewrite is done, so took the fact check: A-T30 (PR 2090) and A-T32 (PR opened after it), each with a note in docs/agents/fact-checks/.
- Documentation reached; CLI examples and a few AWS route table claims left open in the notes.

# [cloud-writer] run 2026-12-24T01:34:00Z
- Fact check (the rewrite is done or has open pull requests). Took A-T34 (#2110), A-T36 (#2112) and A-T38 (#2114) facts, with Microsoft Learn and AWS pages open. Corrected probe-threshold wording (A-T34) and ExpressRoute bandwidth, ASN and active-active cost wording (A-T36); A-T38 needed no lesson change.
- test:lessons for each module, test:diagrams, lint and build pass. The documentation box is left open on each, with unconfirmed items listed in the notes.

## 2026-12-24T02:30:51Z
- Rewrite complete on every path (only W-T2 open in a PR); took fact check A-T40.
- Opened PR 2142 (A-T40 facts): 3 corrections, documentation box left open with unconfirmed items listed in the note.
- Stopped after one module: the next A-T42 and A-T44 were left for the next run.

# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T03:26:46Z
finished: 2026-12-24T03:39:10Z
- Lesson rewrite is done on every path except W-T2 (open teach PR 1485), so took the fact check on my own line: A-T42 (PR 2168), A-T44 (PR 2169), A-T46 (PR 2170). Documentation box left open in each, with what was not confirmed listed.
- Real errors found: A-T44 recommended the Data Migration Assistant (retired 16 July 2025) and described failover group policies wrongly; A-T46 said Azure geo-redundant storage has no replication time promise (geo priority replication now gives 15 minutes for block blobs).
- A-T16 was started by mistake before I saw PR 2037 already covered it; the duplicate branch was dropped, nothing pushed.
# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T05:25:00Z
finished: 2026-12-24T05:32:04Z
- Rewrote Windows Administration module 2 (W-T2), the last module without teaching text: https://github.com/adibchowdhury/cyberdrill/pull/2223
- Documentation box left open: some commands checked from memory, listed in the PR.

# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T06:26:00Z
finished: 2026-12-24T06:38:04Z
- Lesson rewrite is done on every path, so took the fact check on my own line: A-T48 (PR 2246), A-T50 (PR 2247), A-T52 (PR 2249), each with a note in docs/agents/fact-checks/. A-T26 to A-T46 already had open PRs.
- Real errors found: A-T48 listed a missing VM heartbeat as a log-alert use (Microsoft advises metric alerts for missing data) and said dynamic thresholds on log alerts were template-only (now a portal preview); A-T52's Entra ID backend example had a needless resource_group_name and no tenant_id, and the moved-block advice differed from HashiCorp's.
- test:lessons for each module, test:diagrams, lint and build pass. The documentation box is left open in each; unconfirmed items are listed in the notes.

# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T07:25:00Z
finished: 2026-12-24T07:44:06Z
- Fact check after the rewrite (every module is rewritten). Opened A-T54 (#2272), A-T56 (#2274) and A-T58 (#2275), each with a note in docs/agents/fact-checks/ and the documentation box left open with the unchecked items listed.
- A-T54: corrected the time zone arithmetic and the `WEBSITE_TIME_ZONE` formats, added the five-field NCRONTAB form and Start/Stop VMs v2 status. A-T56: removed the unsupported "read-only token for forks" claim, noted secrets versus variables and the environment plan limit. A-T58: no lesson changes; lessons 3, 4 and part of 5 still need a second pass.
- Started A-T26 first, then found #2065 already open for it (my open-pull-request list was cut at 100 results); discarded my local work and opened nothing for it.

## Run 2026-12-24T08:28:45Z
- Fact check A-T60 opened as #2287 (4 corrections; documentation box left open, lessons 3 and 4 fixes not fully checked). A-T62 and A-T64 still free on my line.

# [cloud-writer] 2026-12-24 did work
started: 2026-12-24T09:25:00Z
finished: 2026-12-24T09:38:18Z
- Lesson rewrite is complete everywhere, so I did fact checks on my second-list modules.
- A-T62 facts: https://github.com/adibchowdhury/cyberdrill/pull/2301 (Macie finding wording, CMK identity note)
- A-T64 facts: https://github.com/adibchowdhury/cyberdrill/pull/2302 (invalid az option replaced, retry-after-ms, Bedrock model access)
- A-T66 facts: https://github.com/adibchowdhury/cyberdrill/pull/2303 (public IP billing, reservation exchange rules)
- Nothing went wrong. Documentation was reachable. The documentation checklist box is left open on each pull request with the unconfirmed items listed.
