[qa-reviewer] verdict: PASS
commit: 712112d24270df7f14e0e3778466ff3be5240b71

- CI green on this commit. Rules OK: only the cybersecurity curriculum JSON (status flip) and `lib/sims/scenario/projects/cybersecurity.ts` changed.
- Read the whole new scenario lab (module `malware-and-ransomware-defence`, slug `brief-the-team-on-ransomware`; both exist). Five parts, answers consistent with the evidence and the lessons cited; the "found USB" and "vendor update" distractors are correctly unsupported by the control review. REQ-4013 does not clash in this file. No UI code touched.
- Merge conflict with main in `lib/sims/scenario/projects/cybersecurity.ts` (append conflict). Author: rebase and keep both entries; a clean rebase keeps this verdict.
