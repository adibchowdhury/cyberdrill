[qa-reviewer] verdict: PASS
commit: bbb650e73e4ffeea42932cb26fbb755fe7985f64

- CI green on this commit. Rules OK: only the cloud curriculum JSON (status flip) and `lib/sims/scenario/projects/cloud-administration.ts` changed.
- Read the whole new scenario lab (module `cloud-pricing-and-billing-basics`, slug `estimate-the-monthly-cost`, both exist in the curriculum). Ticket id REQ-3008 is unique within the cloud file. Answers match the options; the facts (730 hours a month, pay-as-you-go for an uncertain project, data in is generally free, deallocate stops compute charge) are sound. No UI code touched.
- Merge conflict with main in `lib/sims/scenario/projects/cloud-administration.ts` (append conflict). Author: rebase and keep both entries; a clean rebase keeps this verdict.
- Same overlap with #512 as #472 (module 8 brief rewritten for the CLI simulator while the scenario lab takes precedence).
