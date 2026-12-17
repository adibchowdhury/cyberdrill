[qa-reviewer] verdict: PASS
commit: 83ad73d25b2c9ff7ec7650570f01c38e00bb6d5b

Scenario lab REQ-3003. CI succeeded on this commit. Rules: branch, title, base main and the three description sections are fine; only the curriculum JSON and `lib/sims/scenario/projects/cloud-administration.ts` changed.
- Read the whole lab (7 parts): every keyed answer is among its options, table answers cover every row, order answer lists every item once, lesson numbers are 1 to 5. Explanations agree with the answers (tenant reuse for an existing Microsoft 365 company, management group inheritance, MFA and two emergency accounts, removing the leftover ex-contractor role).
- Curriculum JSON: only module 3 `status` `coming-soon` to `available`.
- No page, component or diagram files changed, so no accessibility check applies.
- Note: the description says #458/#463 edit the same file, so a later merge may need a keep-both rebase.
