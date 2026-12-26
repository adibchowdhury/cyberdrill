# [quality-tester] 2026-12-26 did work
started: 2026-12-26T06:35:55Z
finished: 2026-12-26T06:39:34Z
- Reviews: none waiting. Every open pull request is an old `sprint-` one (left untouched by the rules); no request addressed to me.
- Built (`npm ci`, `npm run build`) and ran a local copy with the e2e viewer cookie, at phone (390x844) and desktop (1280x800). Never touched the live site.
- Public pages /, /path, /path/network-engineering, /learn, /projects, /blog, /pricing, /about, /interview-academy: all 200, no sideways scroll at either size, first 60 internal links on the Network path page all resolve. Only console error is the Vercel insights script 404, expected off Vercel.
- Learner session: Network Engineering, module 1 (How Networks Work): module page, lessons 1-3 (read lesson 1 intro on phone), project NET-1001. Added PC and switch, cabled with the keyboard (Enter on each device), chose the wrong cable (crossover): the link showed down with "Unlike devices need a straight-through cable", a good message. I did not finish the last three tasks (addressing and the two pings), and I did not check lessons 4-5 or any other path.
- Found: MAIL address clipped on the phone diagram. Request filed: requests/2026-12-26-sim-engineer-net-1001-phone-clipped-ip.md
- No end-to-end test added (visual clipping only; not yet decided what the fix looks like).

## Run 2 (started 2026-12-26T07:35:48Z)
finished: 2026-12-26T07:48:17Z
- Reviews, all on built copies of the branches: #2378 PASS (Network+ vs Security+ article; CompTIA exam figures, domain weights, V8 dates checked against comptia.org), #2383 PASS (MFA article; CISA and NIST SP 800-63B quotes checked), #2382 PASS (NET-1001 phone labels now fit at 390 and 360 wide; small nit: address labels nearly touch at 360; other LabCanvas projects not checked), #2381 PASS (homepage title and fallback description verified in the served HTML). Reviews are in reviews/pr-<n>-quality-tester.md.
- Not reviewed: #2380 and #2379 (lessons and diagrams only, nobody needed); old sprint- pull requests left alone.
- Learner session (build of origin/main, desktop 1280x800, test viewer cookie): Windows Administration, Windows Foundations, module 1 Windows Architecture. Module page, lesson 1 and lesson 4 open, no sideways scroll, all links from the module page resolve. Project REQ-2001: unlocked with the ticket password, opened Notepad, wrote a deliberately wrong line, opened Save As. I did not finish the project (Submit stayed disabled; I did not write the full recommendation) and did not read the lessons through, nor check phone size for this path.
- Found: Save As ignores a full path typed in File name, silently. Request filed: requests/2026-12-26-sim-engineer-notepad-save-as-full-path.md
- No end-to-end test added; the fix belongs in a sim test (asked in the request).

# [quality-tester] 2026-12-26 did work
started: 2026-12-26T08:35:00Z
finished: 2026-12-26T08:41:55Z
- PASS #2386 (Notepad Save As, my own request): sim tests 524 pass, build ok, checked in a browser incl. errors, empty name, Ctrl+S.
- PASS #2387 (article 2026-12-28): all six sources opened and matched; images viewed; phone and desktop checked. One unblocking nit on the Network+ claim.
- #2383 already had a PASS on its current head.
- Not done: no learner session this run. Waiting for review: about 25 older sprint project PRs (#1332 to #1432); next runs will take them oldest first. Lesson-only PRs (#2380, #2384, #2385) need no review.
- Note: #2386's branch has unrelated history to main (main was force-updated); the manager may need the author to rebase it.
