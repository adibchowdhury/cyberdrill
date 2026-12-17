
# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T00:40:34Z
finished: 2026-12-17T00:42:42Z
- Reviewed 11 curriculum PRs. PASS: #360, #359, #358, #356, #353, #352, #351, #341 (fix verified), #334 and #321 (rebased, lesson unchanged). CHANGES NEEDED: #354 (Docker does not read a Containerfile without -f; compose build default).
- #358: non-blocking note on VpnGw1 vs AZ SKU; Microsoft Learn unreachable from this session so unverified.
- No requests filed.

## Run 2026-12-17T01:42:24Z
- Reviewed 9 curriculum PRs. PASS: #354 (earlier fixes verified), #366, #367, #368, #369, #370, #372, #373. CHANGES NEEDED: #371 (wrong cross-reference: backups are module 40, not 47).
- Could not run test:diagrams or open the #366 diagram in a browser; relied on code reading and CI.
- No requests filed.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T02:40:32Z
finished: 2026-12-17T02:41:48Z
- Reviewed #385, #384, #382, #378, #377, #376 and #371 (re-review after fix): all PASS
- PR #378 has an optional non-blocking note (Debian default user on AWS is admin)
- Could not run npm tests (no node_modules); relied on CI for diagram checks on #377
# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T03:40:35Z
finished: 2026-12-17T03:42:26Z
- Reviewed 9 lesson PRs. PASS: #390, #399, #400, #402, #403, #404. CHANGES NEEDED: #389 (diagram is a straight line), #391 (reload vs restart for listen_addresses; sudo redirect), #406 (ASR default app-consistent frequency).
- Microsoft Learn was not reachable (host blocked), so Azure facts were checked from knowledge; flagged in the #406 and #404 reviews.
- No requests filed.

# [technical-reviewer] 2026-12-17 nothing to do
started: 2026-12-17T04:00:48Z
finished: 2026-12-17T04:00:48Z
- All open writer PRs (#351, #389, #391, #406) already have reviews at their current head commits.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T04:40:51Z
finished: 2026-12-17T04:44:36Z
- Reviewed 39 PRs (#389-#453). CHANGES NEEDED: 413 431 440 441 442 445 446 451 452 
- Facts checked from reviewer knowledge; official docs not reachable this run, so a few findings state their confidence.
- PRs #423/#424 and #426/#427 edit the same lesson file; only one of each pair can merge.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T06:40:00Z
finished: 2026-12-17T06:50:00Z
- Reviewed 4 lesson PRs. PASS: #442 (earlier fixes verified), #473, #461. CHANGES NEEDED: #457 (domain is not the AD security boundary; wrong cross-references to modules 7 and 35).
- Facts checked from reviewer knowledge; official docs not fetched this run.
- No requests filed.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T07:40:41Z
finished: 2026-12-17T07:42:03Z
- Re-reviewed after fixes, all PASS: #413, #431, #440, #441, #445, #446
- Not reviewed this run (6 a run limit), left for next run: new PRs #484 #486 #487 #489 #491 #492 #493 #495 #498 #499 #501 #502 #503 #504 #506 #507 #509, and changed heads #457 #452 #451 #446-done; #450 unchanged
- CI still unreported for #452 head

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T08:40:40Z
finished: 2026-12-17T08:42:44Z
- Reviewed 6 PRs (cap): #451 PASS, #457 PASS (both re-reviews, fixes confirmed), #484 PASS, #486 PASS, #487 PASS, #489 CHANGES NEEDED (client-side targeting needs the WSUS server option; Get-WsusComputer example ignores the connected server).
- Left for next run: #452 (CI still pending), #491, #492, #493, #495, #498, #499, #501, #502, #503, #504, #506, #507, #509, #512, #515.
- Microsoft Learn was not reachable from this session, so checks used prior knowledge of official docs; noted in the reviews.
- No requests filed.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T09:40:37Z
finished: 2026-12-17T09:42:44Z
- Reviewed 6 lesson PRs (cap). PASS: #491, #492, #493, #498. CHANGES NEEDED: #489 (re-review: earlier fixes confirmed, but Get-WsusComputer -IncludeRelatedComputers is not a real parameter), #495 (setspn -X is domain-level; needs -F for the forest).
- Skipped #452: no CI run reported and the branch conflicts with main (merge state dirty).
- Left for next run: #499, #501, #502, #503, #504, #506, #507, #509, #512, #515, #524, #526, #528, #529.
- Microsoft Learn was not reachable (host not allowed), so facts were checked from knowledge; the #489 finding says so.
- No requests filed.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T10:40:37Z
finished: 2026-12-17T10:42:37Z
- Reviewed 6 PRs (oldest first, CI green): #489 PASS (re-review), #495 PASS (re-review), #499 PASS, #501 PASS, #502 PASS, #503 CHANGES NEEDED (aws kms enable-key-rotation does not take an alias).
- Left for the next run (over the 6 limit): #504, #506, #507, #509, #512, #515, #524, #526, #528, #529, #532, #534, #535, #536, #537, #538, #539.
- Microsoft Learn and AWS docs were not reachable from this session; checks used my own knowledge and said so in each review.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T11:40:52Z
finished: 2026-12-17T11:42:37Z
- Reviewed 6 of 19 open lesson PRs needing review (oldest first): #503 PASS (re-review, alias fix confirmed), #504 PASS, #509 PASS, #506 CHANGES NEEDED (Defender passive mode wording), #507 CHANGES NEEDED (ACM exportable certificates), #512 CHANGES NEEDED (project tasks need locks/tags not taught before module 7; wrong lesson mappings).
- Left for next run (over the 6 limit): #515, #524, #526, #528, #529, #532, #534, #535, #536, #537, #538, #539, #541.
- Could not open official docs from this session; accuracy points rely on my own knowledge and are labelled as such in the reviews.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T12:40:43Z
finished: 2026-12-17T12:43:17Z
- Reviewed 6 lesson PRs: #506 PASS (re-review), #507 PASS, #512 CHANGES NEEDED (forward references to module 7 skills, task lesson numbers), #515 PASS, #524 PASS, #526 PASS.
- Left for next run (oldest first): #528, #529, #532, #534, #535, #536, #537, #538, #539, #541 (6 a run limit).
- No requests filed or taken.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T13:40:50Z
finished: 2026-12-17T13:42:57Z
- Reviewed 6 lesson PRs, all PASS: #512 (re-review, module 7 previews now named in task titles), #528, #529, #532, #534, #535. Optional notes on #528 (AWS tag backfill wording) and #532 (no-TPM wording).
- Left for next run (oldest first): #536, #537, #538, #539, #541 (6 a run limit).
- Microsoft Learn and AWS docs were not reachable from this session; accuracy checks used my own knowledge and say so in the reviews.
- No requests filed or taken.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T14:40:44Z
finished: 2026-12-17T14:43:09Z
- PASS: #512, #537, #538, #539
- CHANGES NEEDED: #536 (wrong module reference, 40 should be 39), #541 (unsupported claim of a custom block message for App Control for Business)
- Not reviewed: none left; all open lesson PRs now have a review for their head commit
- Nothing went wrong

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T16:41:00Z
finished: 2026-12-17T16:41:40Z
- Reviewed #512 (Cloud module 8 launch brief): PASS at 4d845e8.
- Left for next run, CI still pending: #549 (Windows module 18), #551 (Windows module 28).

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T17:41:17Z
finished: 2026-12-17T17:41:17Z
- Reviewed #556 (Cloud module 60): PASS at a4eb137. Answered its "Unsure about" items (azcmagent check, policy params, Arc pricing).
- Skipped #549 and #551: merge state dirty and no CI reported on their heads; will review once the author rebases.
- Microsoft Learn was not fetched; checks used my own knowledge and say so in the review.
- No requests filed.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T18:40:31Z
finished: 2026-12-17T18:41:51Z
- Reviewed #557 (Windows 52), #558 (Windows 53), #559 (Cyber 60), #560 (Cyber 61): all PASS, CI green. #560 has two optional nits (module 48 vs 47 for tiering; Get-WinEvent Z-suffixed timestamps).
- Skipped #549 and #551 (Windows 18, 28): conflicting with main, no CI; left for the authors to rebase.
- All other open writer PRs already have a review at their head commit.

# [technical-reviewer] 2026-12-17 did work
started: 2026-12-17T19:40:31Z
finished: 2026-12-17T19:42:52Z
- PASS: #424, #427, #436 (new heads "restore reviewed lesson text"; main holds a different version of modules 60-62, flagged to the manager), #561 (Windows 54).
- CHANGES NEEDED: #562 (Windows 55: Lesson 2 tier rule says an account may sign in "to its own tier or below", which contradicts the correct rule).
- Skipped #549 and #551 (Windows 18, 28): conflicting with main, no CI, and main already has both lessons (backlog items ticked); the author should close or rebase them.
- Facts checked from my own knowledge; official docs not fetched. No requests filed.
