# Fact check: Cloud Administration module 2 (Shared Responsibility and Cloud Security Basics)

Date: 2026-12-23. Checked by cloud-writer with each page open.

## Pages opened

- Lesson 1 (shared responsibility, "of" and "in" the cloud, storage public access check): Microsoft Learn, Shared responsibility in the cloud; AWS, Shared Responsibility Model; Microsoft Learn, Configure anonymous read access for containers and blobs (`allowBlobPublicAccess`, `az storage account show --query allowBlobPublicAccess`); Microsoft Learn, az storage account reference (default for new accounts is false); AWS CLI reference, `s3api get-public-access-block` (the four settings).
- Lesson 2 (what the provider secures, audit reports): Microsoft Learn, Shared responsibility in the cloud (hypervisor, physical hosts, network, datacenter); AWS Artifact user guide, What is AWS Artifact; Microsoft Learn, Azure compliance documentation (Service Trust Portal links, sign-in note).
- Lesson 3 (duties that stay with you, locks): Microsoft Learn, Shared responsibility in the cloud (responsibilities you always retain); Microsoft Learn, Azure Storage encryption for data at rest (on for all accounts, cannot be disabled); Microsoft Learn, Lock your Azure resources (CanNotDelete and ReadOnly, inheritance, `az lock create`, who can remove locks, control plane only).
- Lesson 4 (service models): Microsoft Learn, Shared responsibility in the cloud (responsibility matrix); Microsoft Learn, Azure SQL Database IP firewall rules (0.0.0.0 rule, `az sql server firewall-rule list`, warning about other customers' resources); Microsoft Learn, Transparent data encryption overview (on by default for new databases).
- Lesson 5 (compliance and residency): Microsoft Learn, Build policies to enforce compliance (built-in "Allowed locations" policy, deny effect); Microsoft Learn, Azure region pairs (GRS replicates to the paired region, data residency).

## Corrections

- Lesson 1: the text said `allowBlobPublicAccess` can be `null`. The documentation describes only true or false, and says new accounts default to false. The text now says true or false, explains what each means and that older accounts can differ.
- Lesson 3: it said Microsoft names three duties (data, devices, accounts and identities). The page now lists data, endpoints, accounts and access management. The wording follows the page.
- Lesson 3: added that locks cover only management operations and do not protect data inside a storage account, and who can remove a lock (Owner, User Access Administrator).
- Lesson 4: "data, identities and devices stay with you in all models" was too strong. The matrix marks client devices as shared in SaaS. Text and key idea now say so.
- Lesson 4: the 0.0.0.0 rule now says it is created as `AllowAllWindowsAzureIps` in the portal, is off by default on new servers, and admits Azure resources of other customers.

## Confirmed

- AWS "security of the cloud" and "security in the cloud" wording; Azure PaaS and IaaS split in the lesson matches the matrix.
- `az lock create --name --lock-type CanNotDelete --resource-group`; lock inheritance to child resources; ReadOnly blocks changes.
- `az sql server firewall-rule list` exists; the 0.0.0.0 to 0.0.0.0 rule.
- Azure Storage encrypts all data at rest by default; new Azure SQL databases are encrypted by default with transparent data encryption.
- Built-in "Allowed locations" policy denies deployment outside the listed locations.
- AWS Artifact gives on-demand compliance reports and agreements.

## Could not confirm in official documentation

- `az account list-locations --query "[].name" --output tsv`: the pages opened show no output; it is standard Azure CLI and JMESPath syntax. The lesson's claim that the list covers locations available to the subscription was not read on a page.
- The exact AWS error code returned when a bucket has no public access block (the lesson only says an error reports no configuration). The CLI page gives no error text.
- Whether `allowBlobPublicAccess` appears at the top level of `az storage account show` output: the Microsoft page uses `--query allowBlobPublicAccess` in its own example, which supports it.
- Definitions of ISO/IEC 27001 and SOC 2 in lesson 2, and the descriptions of GDPR, HIPAA and PCI DSS in lesson 5: general descriptions, not checked against the standards' own pages. The Azure compliance page lists all of them as offerings.
