# Fact check: Cloud Administration module 9 (Identity and Access Fundamentals)

Date: 2026-12-23. Checked by cloud-sim with each page open.

## Pages opened

- Lesson 1 (AAA, activity and sign-in logs, CloudTrail): Microsoft Learn, Sign-in logs in Microsoft Entra ID; Azure CLI reference, `az monitor activity-log list` (`--offset`, `--max-events`, `caller`); AWS CLI reference, `cloudtrail lookup-events` (management events from the last 90 days, `--max-results`, default and maximum 50).
- Lesson 2 (least privilege, RBAC, scopes, PIM): Microsoft Learn, What is Azure RBAC (role assignment is principal, role definition and scope); Understand scope for Azure RBAC; Azure built-in roles (Virtual Machine Contributor); Azure CLI reference, `az role assignment` (`create`, `list`); Privileged Identity Management overview and Microsoft Entra ID Governance licensing fundamentals (PIM licences).
- Lesson 3 (directories, SSO, hybrid): Microsoft Learn, New name for Azure Active Directory; Compare Active Directory with Microsoft Entra ID (Kerberos, LDAP on premises; OAuth2, SAML, WS-* for apps); What is Microsoft Entra Connect; Azure CLI reference, `az account show`; AWS IAM Identity Center user guide, What is IAM Identity Center.
- Lesson 4 (tokens): Microsoft Learn, Configurable token lifetimes (access token lifetime default); Azure CLI reference, `az account get-access-token` (`--resource`, `expiresOn`, validity).
- Lesson 5 (Zero Trust, Conditional Access, break-glass): Microsoft Learn, Zero Trust overview (principles); Conditional Access overview (P1 licence, risk-based policies need P2); Conditional Access report-only mode; Manage emergency access accounts in Microsoft Entra ID.

## Corrections

- Lesson 2, "In practice": `az role assignment create ... --resource-group rg-shop-dev` is not valid. The current reference lists only `--role` and `--scope` as required, and `--resource-group` exists for `list` and `delete` but not for `create`. The command now uses `--scope /subscriptions/<subscription-id>/resourceGroups/rg-shop-dev`, and the explanation says what `--scope` is.
- Lesson 2: PIM needs "Entra ID P2" became "Microsoft Entra ID P2 or Microsoft Entra ID Governance", as the licensing page states (also in Key ideas).
- Lesson 4: access tokens "usually last about an hour" became "by default a random time between 60 and 90 minutes, 75 on average" (also in Key ideas). Added that `expiresOn` is a local time and that the CLI documents its tokens as valid for 5 to 60 minutes.
- Lesson 5: Microsoft now names the third Zero Trust principle "assume compromise" (previously "assume breach"). The text, Key ideas and Key terms say so.
- Lesson 5: break-glass accounts. The text said they are excluded from "normal" policies and protected with "very long, unique credentials". Microsoft's guidance is to exclude them from policies that block or restrict sign-in, use cloud-only accounts, protect them with a phishing-resistant method such as a passkey (FIDO2), and monitor every sign-in. The paragraph is rewritten accordingly.

## Confirmed

- Zero Trust principles "verify explicitly" and "use least privilege access".
- Conditional Access needs Entra ID P1 or higher; report-only mode logs results without enforcing.
- At least two emergency access accounts are recommended.
- Entra ID was renamed from Azure Active Directory; Microsoft Entra Connect exists as described; IAM Identity Center is the AWS service for workforce sign-in.
- `az account show`, `az account get-access-token --resource ... --query expiresOn`, `az monitor activity-log list --offset 1d --max-events 10`, `az role assignment list --scope`, `aws cloudtrail lookup-events --max-results 10`.
- Azure RBAC scopes run management group, subscription, resource group, resource.

## Could not confirm in official documentation

- The exact portal path "Microsoft Entra ID, then Sign-in logs" in lesson 5 (the portal menu changes often; the sign-in logs concept page confirms the feature, not the menu path).
- Generic statements about OAuth 2.0, OpenID Connect, SAML and JWT structure were checked only against the Microsoft pages above, not against the RFCs (RFC 6749, OpenID Connect Core, RFC 7519).
- The Contributor role not being able to grant access (lesson 2) was not re-read on the built-in roles page in this run.
