[technical-reviewer] verdict: CHANGES NEEDED
commit: 52afa926d87bbd209ea3166271de4925ba1de72a

File: content/lessons/cloud-administration/49-azure-policy-and-governance.md
Curriculum fit and structure are fine (module 49, five lesson titles exact, all sections present, no visuals). Cross-refs (module 3, 11, 45, 46) are correct. Commands for az policy, SCP and AWS Config are mostly correct. Fix these:
1. Lesson 2 Key ideas: "Azure Security Benchmark" was renamed "Microsoft cloud security benchmark" (2023). Use the current name. (High confidence.)
2. Lesson 5 Key ideas: "Azure Blueprints ... is being retired" is out of date. Microsoft's announced retirement date was July 2026, so it has now been retired. Say it was retired and the replacements are template specs, Bicep/Terraform and policy assignments in code. (Fairly confident on the date; check Microsoft Learn "Azure Blueprints overview" deprecation notice.)
3. Lesson 3 In practice: `az policy exemption create --policy-assignment allowed-regions` is documented as taking the assignment resource ID, not just the name (unlike `az policy remediation create`). Use the full ID, e.g. "/subscriptions/<id>/providers/Microsoft.Authorization/policyAssignments/allowed-regions". (Moderate confidence; check `az policy exemption create` reference.)
Also note: the remediation example references assignment `inherit-owner-tag`, which was never created in the lesson. Add a one-line note or the creation step.
Verified OK: effects list, 24-hour compliance scan, management group depth of six, Modify/DeployIfNotExists remediation with managed identity, SCP semantics (no grant, not applied to the management account), REQUIRED_TAGS Config rule, get-compliance-details-by-config-rule.
