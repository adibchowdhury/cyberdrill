[qa-reviewer] verdict: PASS
commit: ea40941f0adf41b135c2812a260bfd42125c014a

Checked: CI passed on this commit. Rules: title, base main, description sections present, one task, only the cloud scenario file and one `project.status` flip.
Code review: read the whole REQ-3008 lab (evidence, 8 parts). Answer ids all exist in their options; the order answer covers every item; the bill shares add to 100%. Billing facts (about 730 hours, inbound data generally free, deallocated VM stops compute charge, spot can be evicted) are correct. No real prices invented. No regressions found.
Note: the ticket requirement "Use the official pricing calculator" is checked only through the ordering step, which is reasonable for a scenario lab.
