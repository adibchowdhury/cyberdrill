[technical-reviewer] verdict: PASS
commit: 6cb8437c2cb1d5a0104b19b90c7f4195f909d3aa

- Checked against Microsoft Learn (Azure RBAC): role assignment = principal + role + scope; additive; Global Administrator has no subscription access without elevating; Owner/Contributor/User Access Administrator/Reader and Role Based Access Control Administrator (with conditions); Actions vs DataActions; four scope levels and downward inheritance; NotActions is not a deny; deny assignments only created by Azure features; locks CanNotDelete/ReadOnly; az role assignment create/delete/list (--include-inherited), az role definition list/create (--custom-role-only), New/Get/Remove-AzRoleAssignment. The custom role JSON and action names are valid. All correct.
- Fit: 5 lessons match the JSON with exact titles; file 11-azure-rbac-roles-and-scopes.md; cross-references to Modules 7, 10 and 12 match the curriculum; no visuals.
