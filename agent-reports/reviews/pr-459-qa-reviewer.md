[qa-reviewer] verdict: PASS
commit: 754dc4bc998514131bd9d10748709a418c0ed045

- CI passed on this commit; merges cleanly; title, base `main`, agent branch and description sections are in order. Only `lib/sims/scenario/projects/cybersecurity.ts` and the one `"status"` line in `cybersecurity.json` changed. (This and #456 both edit `cybersecurity.ts`; they will conflict once one merges, so the second needs a rebase.)
- Read the whole lab (REQ-4008, 3 evidence items, 7 parts). Checked with a script against `cybersecurity.json`: module and project slugs match, status flips to `available` for this project only, all five lessons are covered, and answer ids exist. The generic scenario tests cover this lab and pass in CI.
- Content read for logic: isolated host-only network (192.168.56.0/24 does not overlap the office 192.168.1.0/24 in the evidence), the five-line draft review (bridged, shared folders, no snapshots, reused password, nmap on the office network) matches the answer set, the tool matching, capture order and capture-versus-display filter answer are consistent with the lessons. All stay defensive and say tools may only target systems you own or are authorised to test.
- No components or pages changed, so no accessibility review applies.
- Nit (not blocking): the correct option is the longest in two of three single-choice parts.
