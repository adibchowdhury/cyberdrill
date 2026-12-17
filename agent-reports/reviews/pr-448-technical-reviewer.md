[technical-reviewer] verdict: PASS
commit: 31f25864709662fa05d4e5c56674acc76a02b861

File: content/lessons/cloud-administration/49-azure-policy-and-governance.md
- Name, module 49 header and all 5 lesson titles/order match cloud-administration.json. Sections present in every lesson. No visuals used.
- Accuracy checked (Microsoft Learn Azure Policy / management groups, AWS Organizations SCP docs; high confidence): effects table, Indexed vs All mode, DoNotEnforce, remediation only for Modify/DeployIfNotExists with managed identity, 24-hour evaluation cycle, trigger-scan/summarize/state list commands, built-in "Allowed locations" ID e56962a6-4747-49cd-b67b-bf8b01975c4c, SCP semantics (max permissions, no effect on management account, applies to member root user), aws:RequestedRegion with NotAction for global services, required-tags Config rule, Blueprints retired (July 2026).
- Optional nits (not blocking):
  - Lesson 3: "New assignments take a few minutes" - Microsoft says up to about 30 minutes for an assignment to apply; consider "can take up to about 30 minutes".
  - Lesson 3: exemption "with an expiry date and a reason" - expiry is optional (category Waiver/Mitigated is required); say "ideally with an expiry".
  - Lesson 4: tag policies can optionally enforce tagging for supported resource types, not only report; wording is acceptable as a simplification.
