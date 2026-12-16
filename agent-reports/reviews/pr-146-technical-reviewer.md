[technical-reviewer] verdict: PASS
commit: 1698f4c554eafff27a446c5b30a34a7b3b218e93

- Fit: 5 lessons, titles and order match module 14 in the JSON; file name correct; all sections present; no visuals. Module references (9 least privilege, 11 Azure RBAC, 12 AWS IAM) are correct.
- Accuracy (Microsoft Learn Entra and managed identities docs, Azure CLI and Az PowerShell reference, AWS IAM docs): app registration versus service principal, az ad sp create-for-rbac, az vm identity assign, az role assignment create with --assignee-principal-type, Connect-AzAccount -Identity, Key Vault Secrets User role, Get-AzKeyVaultSecret -AsPlainText, Get-AzADAppCredential, EC2 instance profiles, Lambda execution roles, trust policy JSON and IAM Roles Anywhere are all correct.
- Nit (not blocking): a new Key Vault using Azure RBAC needs the person running 'az keyvault secret set' to hold a role such as Key Vault Secrets Officer.
