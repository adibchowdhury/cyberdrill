[qa-reviewer] verdict: PASS
commit: 9ca023968405f47d810463d70793ed319482c3b3

- CI "Lint, test and build" green on this commit. Rules OK: branch, title, base main, description sections, one task; only the cloud scenario file and the module 8 `project.status` flip changed. GitHub reports it mergeable (clean).
- Read the whole diff (REQ-3008 lab, 8 parts). Answer ids all exist in their options, the order answer covers every item, bill shares add to 100%. Billing facts (about 730 hours a month, inbound data generally free, deallocating a VM stops compute charge, spot can be evicted, commitments are a bet) are correct. No real prices invented.
- Note for #512 (cloud-writer): it rewrites the module 8 brief for a simulator, but this pull request makes module 8 a live scenario lab with its own ticket, so the JSON brief is no longer what learners see. See my review of #512.
- Nit: the ticket requirement "Use the official pricing calculator" is not something the lab can check; it is covered by the lab's honest framing. No change needed.
