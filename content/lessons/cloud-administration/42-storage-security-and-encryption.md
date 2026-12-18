# Module 42: Storage Security and Encryption

Storage is where a company's data actually lives, so a single wrong setting can expose customer files to the whole internet. This module explains how encryption protects data at rest and in transit, who holds the keys, how shared access signatures grant temporary access without sharing the account key, how network restrictions shrink the attack surface, and how to find and close public exposure before someone else does.

## Lesson 1: Encryption at rest and in transit

Encryption turns readable data into scrambled data that is useless without a key. Cloud storage uses it in two places.

### Key ideas
- **Encryption at rest** protects stored data, so a stolen disk or a leaked backup file is unreadable. Azure Storage encrypts all data with **256-bit AES** and you cannot turn it off. Amazon S3 also encrypts every new object by default.
- **Encryption in transit** protects data while it moves between a client and the service. It uses **TLS**, the protocol behind HTTPS.
- On an Azure storage account, enable **secure transfer required** so plain HTTP requests are refused, and set the **minimum TLS version** to 1.2. In S3, a bucket policy can deny requests that do not use TLS.
- Encryption at rest does **not** stop an authorised request. Anyone who can read a blob through the service gets the plain data, because the service decrypts it for them. It protects against theft of the media, not against bad permissions.
- Encryption is the last line of defence. The first lines are identity, network rules and not making data public.
- Some data needs extra protection: **client-side encryption**, where the application encrypts before upload, and the provider never sees the plain data.

### In practice
- Check the transport settings of an account:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{httpsOnly:enableHttpsTrafficOnly, minTls:minimumTlsVersion}"
az storage account update --name stcontracts01 --resource-group rg-docs \
  --https-only true --min-tls-version TLS1_2
```

- A client or old application that cannot speak TLS 1.2 will start failing after the change. Test first.

### Common mistakes
- Saying "it is encrypted" as if that closes every other risk.
- Leaving plain HTTP allowed for an old integration without a plan to remove it.
- Believing encryption at rest protects the data from a user with the right permissions.
- Forgetting that the same rules apply to backups and exports.

### Key terms
- **Encryption at rest**: protection of data held in storage.
- **Encryption in transit**: protection of data on the network, with TLS.
- **TLS**: Transport Layer Security, the protocol that secures HTTPS.
- **AES-256**: the encryption algorithm used for stored data.

## Lesson 2: Keys: platform-managed and customer-managed

Encryption needs a key, and whoever controls the key controls the data. You choose how much of that control you want.

### Key ideas
- With **platform-managed keys** (also called Microsoft-managed keys), the provider creates, stores and rotates the key. It is the default, it needs no work and it meets most requirements.
- With **customer-managed keys** (CMK), you hold the key in **Azure Key Vault** (module 61) or **AWS KMS**, and the storage service uses it to protect its own data keys. You control rotation, can disable the key to cut off access, and can see every use in the audit log.
- Some regulations or contracts require customer-managed keys. Others do not. Choose them for a reason, not for fashion.
- A customer-managed key brings **responsibility**. If the key is deleted or the vault is unreachable, the data is unreadable. Turn on **soft delete and purge protection** for the vault, and back up your recovery plan.
- The storage account reaches the key through a **managed identity** (module 14) that has permission to wrap and unwrap keys.
- S3 offers **SSE-S3** (S3-managed keys), **SSE-KMS** (keys in KMS) and **SSE-C** (a key you supply with every request).

### In practice
- See which key type an account uses:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "encryption.{source:keySource, keyVault:keyVaultProperties.keyVaultUri}"
```

- `Microsoft.Storage` as the source means platform-managed keys. `Microsoft.Keyvault` means customer-managed keys.

### Common mistakes
- Turning on customer-managed keys without purge protection, then losing the key.
- Granting the whole team access to the key as well as to the data.
- Assuming customer-managed keys protect data from the cloud provider's own administrators in every case.
- Never rotating keys, or rotating them without checking what depends on them.

### Key terms
- **Platform-managed key**: a key the provider creates and manages for you.
- **Customer-managed key**: a key you control in Key Vault or KMS.
- **Key Vault / KMS**: the services that store and protect keys.
- **Purge protection**: a setting that stops a deleted key being permanently removed too soon.

## Lesson 3: Shared access signatures

Sometimes someone outside your organisation needs to upload or download one file. Handing out the account key would give them everything.

### Key ideas
- A **shared access signature (SAS)** is a URL with a signed token that grants limited access to specific storage resources: which resource, which permissions (read, write, list), from which IP addresses, and until when.
- Three kinds exist in Azure. A **user delegation SAS** is signed with Entra ID credentials and is the recommended one for blobs. A **service SAS** and an **account SAS** are signed with the account key.
- Anyone who has the URL has the access. A SAS is a **bearer token**, so treat it as a secret, send it over HTTPS and give it a short life.
- Use the least permission and the shortest expiry that works: read-only for 1 hour is better than full access for a year.
- A **stored access policy** lets you change or revoke a service SAS later. A SAS signed with an account key can only be cancelled by rotating that key, which breaks every other SAS and application that uses the key.
- In AWS the matching idea is a **presigned URL**, which carries the signer's permissions and expires after the time you set.
- Apps are better served by a managed identity and RBAC. Keep SAS for external, short-lived sharing.

### In practice
- Create a read-only, one-hour user delegation SAS for one blob:

```bash
az storage blob generate-sas --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --permissions r --expiry "$(date -u -d '+1 hour' +%Y-%m-%dT%H:%MZ)" \
  --https-only --auth-mode login --as-user --full-uri
```

- And an AWS presigned URL that lasts one hour:

```bash
aws s3 presign s3://stcontracts01-example/2026/hr-001.pdf --expires-in 3600
```

### Common mistakes
- Creating a SAS valid for years "so it never breaks".
- Giving write and delete permissions when read is enough.
- Posting the full URL in a ticket or chat where many people can see it.
- Signing with the account key and then having no way to revoke it.

### Key terms
- **Shared access signature (SAS)**: a signed URL granting limited, time-bound access.
- **User delegation SAS**: a SAS signed with Entra ID credentials rather than the account key.
- **Bearer token**: a credential that works for whoever presents it.
- **Presigned URL**: the S3 equivalent of a SAS.

## Lesson 4: Network restrictions

By default a storage account answers requests from any network. Network rules shrink who can even try.

### Key ideas
- Every storage account has a **firewall**. Setting the **default action to Deny** blocks all traffic except the networks you allow.
- You can allow specific public **IP ranges** (such as the office), specific **subnets** through virtual network rules and service endpoints, or none at all and use **private endpoints** (module 37).
- You can also turn off **public network access** completely, so the account is reachable only through private endpoints.
- A trusted-services exception lets selected Azure services (for example Azure Backup) reach the account even when the firewall denies others.
- Network rules **add** to identity checks. A request still needs valid credentials, so the layers work together.
- In AWS, a **bucket policy** can limit access to a VPC endpoint or to specific IP ranges, and **S3 Block Public Access** prevents the policy or ACLs making a bucket public.
- Locking the firewall can break applications and the portal's data view for you. Allow your own admin address while you work, and test from the real clients.

### In practice
- Deny by default, then allow the office range and an app subnet:

```bash
az storage account update --name stcontracts01 --resource-group rg-docs --default-action Deny
az storage account network-rule add --account-name stcontracts01 --resource-group rg-docs \
  --ip-address 203.0.113.0/24
az storage account network-rule add --account-name stcontracts01 --resource-group rg-docs \
  --vnet-name vnet-shop --subnet snet-app
```

- The address `203.0.113.0/24` is a documentation range. Use your real office range in practice.

### Common mistakes
- Setting default action to Deny before adding the allow rules.
- Allowing `0.0.0.0/0`, which defeats the firewall.
- Forgetting the rules when a new office or app subnet appears.
- Relying on a network rule alone and leaving containers anonymous.

### Key terms
- **Storage firewall**: the network allow list on a storage account.
- **Default action**: what happens to traffic that matches no rule.
- **Virtual network rule**: allows a subnet through the firewall.
- **Block Public Access**: the S3 guardrail against public buckets.

## Lesson 5: Finding public exposure

A storage account that is readable without signing in is the usual source of data leaks. Finding and closing exposure is routine work.

### Key ideas
- In Azure, anonymous access is controlled at two levels: the account setting **allow blob anonymous access**, and each container's **public access level** (private, blob or container). Anonymous reads work only when both permit it.
- Turning the account setting off overrides every container, which makes it the best **guardrail**: no one can make a container public by mistake.
- In AWS, **S3 Block Public Access** has four settings and can be applied to a single bucket or the whole account.
- **Azure Policy** (module 57) can audit or deny accounts that allow public access. **Microsoft Defender for Cloud** and **IAM Access Analyzer** report exposed resources.
- When data was exposed, **check the logs**: Azure diagnostic logs for the blob service and S3 server access logs or CloudTrail data events show who requested what and from where. Without logging turned on beforehand, you cannot tell whether anyone took the data.
- After closing access, decide what else is needed: **rotate** any keys or SAS tokens that may have leaked, tell the security team and the data owner, and write an incident report with the timeline.
- Fix the cause, not just the symptom: add the policy so it cannot happen again.

### In practice
- Find accounts that allow anonymous access and containers that are public:

```bash
az storage account list --query "[?allowBlobPublicAccess].{name:name, group:resourceGroup}" --output table
az storage container list --account-name stcontracts01 --auth-mode login \
  --query "[].{name:name, access:properties.publicAccess}" --output table
```

- Close the account, and in AWS block public access for the whole account:

```bash
az storage account update --name stcontracts01 --resource-group rg-docs --allow-blob-public-access false
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

- Then confirm from outside that an anonymous request now fails, and record the time in the report.

### Common mistakes
- Closing the exposure but never checking who accessed the data.
- Forgetting to rotate keys that may have been exposed.
- Fixing one container and leaving the account setting open.
- Writing no report, so the same mistake returns next quarter.

### Key terms
- **Anonymous access**: reading data without signing in.
- **Public access level**: the container-level setting for anonymous reads.
- **Guardrail**: a control that prevents a mistake rather than reporting it afterwards.
- **Data exposure incident**: an event where data was reachable by people who should not have it.

## Lesson 6: Disabling shared key access and using Entra-only auth

Every storage account has two **account keys** that give full control over all its data. They cannot say who used them. Moving to identity-based access removes that weak spot.

### Key ideas
- **Shared Key** authorization uses an account key to sign each request. Whoever holds a key can read, write and delete everything, and the logs cannot tell people apart. Keys do not expire unless you rotate them.
- Turning off **allow storage account key access** (the `allowSharedKeyAccess` setting) makes the account refuse requests signed with an account key. It also refuses **account SAS** and **service SAS** tokens, because those are signed with the key.
- **Microsoft Entra** authorization still works. Users, groups, service principals and managed identities (module 14) get the **data-plane roles** such as Storage Blob Data Reader and Storage Blob Data Contributor. A **user delegation SAS**, signed with Entra credentials rather than an account key, also keeps working.
- Management roles such as Owner or Contributor do not grant access to blob data. Assign a data role to everyone who needs data access, or they will be denied once keys are off.
- Check what depends on keys before switching them off. Storage logs record how each request was authorized (`SharedKey`, `SAS`, `OAuth` or `Anonymous`). If shared key and SAS requests still appear, find their owners first.
- Common things that break: old scripts and applications with connection strings, backup tools, mounting an Azure Files share with the account key, and some Azure services that default to keys (a Functions app's host storage, for example, needs a managed-identity setup). Plan each fix.
- Use **Azure Policy** (module 57), with the built-in definition that audits or denies storage accounts that allow shared key access, so new accounts follow the rule.
- Keep this rule in AWS too: prefer **IAM roles** with temporary credentials over long-lived IAM user access keys, and use the credential report and IAM Access Analyzer to find old keys.

### In practice
- Find accounts that still allow keys, then switch one off:

```bash
az storage account list \
  --query "[?allowSharedKeyAccess!=false].{name:name, group:resourceGroup}" --output table
az storage account update --name stshopdata --resource-group rg-shop \
  --allow-shared-key-access false
```

- Give an application's managed identity data access, and test with the signed-in identity:

```bash
az role assignment create --assignee <principal-id> \
  --role "Storage Blob Data Contributor" \
  --scope /subscriptions/<sub-id>/resourceGroups/rg-shop/providers/Microsoft.Storage/storageAccounts/stshopdata
az storage blob list --account-name stshopdata --container-name invoices --auth-mode login
```

- Confirm the old path is closed: a request using `--auth-mode key` should now fail with an error, and the ticket should record the date, the dependants you moved and how to roll back.

### Common mistakes
- Switching keys off without checking the logs, then breaking a production job at night.
- Assuming Owner or Contributor is enough to read blobs.
- Forgetting that SAS tokens signed with the account key stop working too.
- Leaving old connection strings in scripts, pipelines and documents.
- Turning the setting off but never rotating the keys that were already shared widely.

### Key terms
- **Account key**: a secret that gives full control of a storage account.
- **Shared Key authorization**: signing requests with an account key.
- **Data-plane role**: an Azure role that grants access to the data inside a service.
- **User delegation SAS**: a temporary link signed with Entra credentials instead of an account key.
