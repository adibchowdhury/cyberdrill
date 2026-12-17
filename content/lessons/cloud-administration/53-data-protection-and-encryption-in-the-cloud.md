# Module 53: Data Protection and Encryption in the Cloud

Customer data is what an attacker, an auditor and a customer's lawyer all care about. Protecting it starts with knowing what you hold, then encrypting it where it sits and while it moves, then deciding who controls the keys. This module covers data classification, encryption at rest and in transit, TLS certificates, customer-managed keys with rotation and recovery, and the basics of data loss prevention. Azure is the main example, with the AWS equivalent named alongside.

## Lesson 1: Classifying data

You cannot protect everything the same way. Classification sorts data by how much harm its exposure would cause, so effort and cost go where the risk is.

### Key ideas
- A **classification scheme** is a short list of levels. A common one has four: Public, General (internal), Confidential and Highly Confidential. Keep the list short enough that people can apply it.
- Each level maps to **handling rules**: where the data may be stored, whether it needs encryption with a key the company controls, who may access it, and how long it is kept.
- Regulated data needs its own attention: personal data under privacy law, payment card data, and health records. Your compliance team tells you which laws apply (module 54).
- **Sensitivity labels** in Microsoft Purview tag documents and emails with a classification. A label can add encryption, visual markings and access limits that travel with the file.
- **Discovery** finds data nobody labelled. Amazon Macie scans S3 buckets for personal and financial data, and Microsoft Purview scans Azure storage and databases.
- Data has a **location** as well as a type. Where it is stored (the region, module 4) can be a legal matter.
- Classify first, then choose controls. Classifying after a breach is too late.

### In practice
- Write a one-page table for a small firm: three data types, their level, where they live and the controls each needs.

| Data | Level | Where | Controls |
|---|---|---|---|
| Marketing brochures | Public | Public blob container | Integrity only |
| Staff rota | General | SharePoint | Sign-in required |
| Customer records | Highly Confidential | SQL database, storage account | Customer-managed key, private endpoint, access logging |

- Turn on discovery for an AWS account so you learn what is already in S3:

```bash
aws macie2 enable-macie
aws macie2 get-macie-session --query status
```

- Tag the resources that hold sensitive data (module 7) with the level, for example `data-class=highly-confidential`, so policy (module 49) and reports can find them.

### Common mistakes
- Making the scheme too detailed, so nobody applies it.
- Treating "everything is confidential" as a policy. Controls become so heavy that people work around them.
- Classifying files but forgetting copies in backups, logs and test databases.
- Leaving classification to the security team alone. Data owners in the business must decide the level.

### Key terms
- **Data classification**: sorting data into levels by the harm its exposure would cause.
- **Sensitivity label**: a tag on a file or email that records its level and can enforce protection.
- **Data owner**: the business person accountable for a set of data.
- **Data discovery**: scanning storage to find sensitive data that is not yet labelled.

## Lesson 2: Encryption at rest and in transit

Encryption turns data into unreadable ciphertext that only the right key can reverse. It protects against stolen disks, leaked backups and anyone watching the network.

### Key ideas
- **At rest** means stored data. **In transit** means data moving between a client and a service or between two services.
- Azure Storage **encrypts all data at rest by default** with 256-bit AES, using keys Microsoft manages. You cannot turn this off. Azure SQL Database also has transparent data encryption (TDE) on by default for new databases.
- **Azure managed disks** use server-side encryption with platform-managed keys by default. **Encryption at host** also encrypts temporary disks and caches, and is the option Microsoft recommends for new virtual machines.
- AWS encrypts **all new S3 objects** by default with S3-managed keys (SSE-S3). For EBS volumes, switch on encryption by default for the account in each Region.
- **In transit**, use **TLS** (Transport Layer Security). Require TLS 1.2 or later and refuse plain HTTP.
- Encryption at rest protects the media, not the application. A user with valid access still reads decrypted data, so it complements access control (modules 11 and 37) rather than replacing it.
- **Envelope encryption** is how cloud services work: a data key encrypts the data, and a key-encryption key in a vault encrypts the data key. This is why changing the key-encryption key does not mean re-encrypting all the data.

### In practice
- Require HTTPS and TLS 1.2 on a storage account, and block anonymous access:

```bash
az storage account update --name stpayrollprod --resource-group rg-payroll \
  --https-only true \
  --min-tls-version TLS1_2 \
  --allow-blob-public-access false
```

- Check the encryption settings of the same account:

```bash
az storage account show --name stpayrollprod --resource-group rg-payroll \
  --query "{keySource:encryption.keySource, infra:encryption.requireInfrastructureEncryption}"
```

- Make every new EBS volume in a Region encrypted, and confirm it:

```bash
aws ec2 enable-ebs-encryption-by-default --region eu-west-2
aws ec2 get-ebs-encryption-by-default --region eu-west-2
```

### Common mistakes
- Believing "encrypted by default" means "protected". A public container or a leaked access key still hands out plaintext.
- Allowing old TLS versions or HTTP for compatibility with one old client.
- Forgetting that existing unencrypted EBS volumes and snapshots stay unencrypted. You must copy them to encrypt them.
- Encrypting production but not the backups, exports and test copies made from it.

### Key terms
- **Encryption at rest**: encrypting stored data.
- **Encryption in transit**: encrypting data as it moves over a network, usually with TLS.
- **TDE**: transparent data encryption, which encrypts a database's files without changing the application.
- **Envelope encryption**: encrypting data with a data key, then encrypting that key with another key.

## Lesson 3: Managing TLS certificates

A TLS certificate proves a server's identity and carries the public key for the connection. An expired certificate takes a site offline, and it is one of the most common avoidable outages.

### Key ideas
- A certificate names the hosts it covers (in the Subject Alternative Name list), the **issuer** (a certificate authority the client trusts), and a validity period.
- **Public CAs** issue certificates browsers trust. Internal CAs issue certificates for private services, as long as clients are set up to trust them.
- Certificate lifetimes are getting shorter. Public certificates are now limited to a few months, and the maximum keeps falling, so **renewal must be automated**, not a calendar reminder.
- **AWS Certificate Manager (ACM)** issues free public certificates for use with AWS services such as load balancers and CloudFront, and renews them automatically when DNS validation stays in place. The default free public certificates cannot be exported: they work only with integrated AWS services, not on a server you run. ACM also offers exportable public certificates as a paid option, for use outside those services. A certificate for CloudFront must be requested in `us-east-1`.
- In Azure, **App Service managed certificates** are free for custom domains and renew on their own. For other cases, **Key Vault** can hold a certificate, renew it from an integrated CA, and let services such as Application Gateway read it (module 52).
- Prove you own a domain by **DNS validation**: you add a CNAME or TXT record, which also works for automatic renewal (module 30).
- A **wildcard** certificate (`*.example.com`) covers every subdomain, so its private key is a bigger prize. Use it sparingly.

### In practice
- See which certificate a site presents, who issued it and when it expires:

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

- Request a public certificate in ACM with DNS validation:

```bash
aws acm request-certificate --domain-name app.example.com \
  --validation-method DNS --region eu-west-2
aws acm describe-certificate --certificate-arn <arn> \
  --query "Certificate.DomainValidationOptions[0].ResourceRecord"
```

- Put an alert on expiry so a failed renewal is found weeks before it matters (module 43), and keep a list of every certificate and its owner.

### Common mistakes
- Installing a certificate by hand on a server and forgetting it, so the renewal date passes unnoticed.
- Deleting the validation DNS record after issuing, which stops automatic renewal.
- Copying a private key by email or chat to "get it installed".
- Disabling certificate checks in an application to make an error go away.

### Key terms
- **Certificate authority (CA)**: an organisation that issues certificates clients trust.
- **SAN**: the list of names a certificate is valid for.
- **DNS validation**: proving domain ownership by adding a DNS record.
- **Wildcard certificate**: one certificate valid for all subdomains of a name.

## Lesson 4: Customer-managed keys and rotation

By default the provider holds the encryption keys. A **customer-managed key (CMK)** lives in a vault you control, so you decide when it is used, rotated, disabled or deleted.

### Key ideas
- Azure has three options: **platform-managed keys** (default, no effort), **customer-managed keys** in Key Vault or Managed HSM, and customer-provided keys on individual blob requests (rare).
- AWS KMS has **AWS owned keys**, **AWS managed keys** (such as `aws/s3`, rotated for you), and **customer managed keys**, which you create and whose policy you control.
- Reasons to use a CMK: a contract or regulation demands it, you need to revoke access by disabling the key, or you need an audit trail of every use. The cost is that you now own the availability of the key.
- **Disabling or deleting a key makes the data unreadable.** For Azure, a vault used for CMKs must have **soft delete and purge protection** enabled. KMS keys are deleted only after a waiting period of 7 to 30 days.
- The service reaches the key through an **identity** (module 14). In Azure the storage account's managed identity needs the **Key Vault Crypto Service Encryption User** role on the key.
- **Rotation** replaces the key material on a schedule, limiting how much data one key protects. If you leave the key version out of the Azure Storage configuration, the account picks up new key versions on its own, usually within a day.
- KMS automatic rotation is off by default for customer managed keys. When on, it rotates every 365 days unless you set a period of 90 to 2,560 days.
- Plan **recovery**: who may restore the key, where its backup is, and what happens in another region.

### In practice
- Create a key with a rotation policy in Key Vault (rotate every 90 days, notify 30 days before expiry):

```bash
az keyvault key create --vault-name kv-payroll-prod --name stg-cmk --kty RSA --size 3072

cat > rotation.json <<'EOF'
{
  "lifetimeActions": [
    { "trigger": { "timeAfterCreate": "P90D" }, "action": { "type": "Rotate" } },
    { "trigger": { "timeBeforeExpiry": "P30D" }, "action": { "type": "Notify" } }
  ],
  "attributes": { "expiryTime": "P1Y" }
}
EOF
az keyvault key rotation-policy update --vault-name kv-payroll-prod --name stg-cmk --value @rotation.json
```

- Give a storage account an identity, allow it to use the key, and switch the account to the CMK:

```bash
PRINCIPAL=$(az storage account update --name stpayrollprod --resource-group rg-payroll \
  --assign-identity --query identity.principalId -o tsv)

az role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal \
  --role "Key Vault Crypto Service Encryption User" \
  --scope $(az keyvault show --name kv-payroll-prod --query id -o tsv)

az storage account update --name stpayrollprod --resource-group rg-payroll \
  --encryption-key-source Microsoft.Keyvault \
  --encryption-key-vault https://kv-payroll-prod.vault.azure.net \
  --encryption-key-name stg-cmk
```

- The AWS version: create a key, turn on rotation and encrypt a bucket with it.

```bash
KEY=$(aws kms create-key --description "customer-data" --query KeyMetadata.KeyId --output text)
aws kms create-alias --alias-name alias/customer-data --target-key-id "$KEY"
aws kms enable-key-rotation --key-id "$KEY"
aws kms get-key-rotation-status --key-id "$KEY"

aws s3api put-bucket-encryption --bucket customer-records-prod \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms","KMSMasterKeyID":"alias/customer-data"},"BucketKeyEnabled":true}]}'
```

- Back up the Key Vault key so it can be restored after a mistake:

```bash
az keyvault key backup --vault-name kv-payroll-prod --name stg-cmk --file stg-cmk.backup
```

### Common mistakes
- Turning on a CMK without purge protection, then losing the data when someone deletes the vault or key.
- Letting the vault key expire without rotation, so the storage account loses access.
- Putting the vault, the data and the only admin in one region, one subscription and one account, with no recovery path.
- Scheduling KMS key deletion "to tidy up" without checking what still uses the key.

### Key terms
- **Customer-managed key (CMK)**: an encryption key you control in a vault, used by a cloud service.
- **Key rotation**: replacing key material on a schedule.
- **Purge protection**: a block on permanently deleting a vault or key until a retention period ends.
- **Key policy**: the rules in KMS that say who may use or manage a key.

## Lesson 5: Data loss prevention basics

Encryption protects data from outsiders. **Data loss prevention (DLP)** stops authorised people and apps from sending it where it should not go, by accident or on purpose.

### Key ideas
- DLP combines **detection** (recognising sensitive data such as card numbers, national IDs or a sensitivity label) with **action** (warn, block, encrypt or alert).
- It covers the places data leaves from: email, shared files, cloud storage, endpoints and web uploads.
- **Microsoft Purview DLP** policies act on labelled and detected data in Microsoft 365 and on devices. **Amazon Macie** reports sensitive data in S3 and raises findings when a bucket becomes public or unencrypted.
- Prevention at the platform level matters most: block public access on storage, use private endpoints (module 33) and restrict where data may be copied.
- Start in **audit mode**. Blocking at once breaks real work, and you learn what normal looks like first.
- Alerts need an owner and a response. A finding no one reads is not a control.
- Pair DLP with the data lifecycle (module 38): data you delete on schedule cannot leak.

### In practice
- Block public access on every bucket in an AWS account, so one wrong setting cannot expose data:

```bash
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

- In Azure, assign the built-in policy that denies public blob access (module 49), and review storage accounts that still allow it:

```bash
az storage account list --query "[?allowBlobPublicAccess==\`true\`].name" -o tsv
```

- Write the **recovery steps** for a lost key: who is called, where the key backup is kept, how the vault is restored, and how long that takes. Test it once.

### Common mistakes
- Switching on blocking rules on day one and flooding the helpdesk with false positives.
- Protecting email but leaving cloud storage and USB devices open.
- Treating DLP as a one-off project. New data and new apps appear constantly.
- Sending alerts to a shared mailbox nobody checks.

### Key terms
- **DLP**: controls that detect sensitive data and stop it leaving by unapproved routes.
- **Audit mode**: a policy setting that logs matches without blocking.
- **False positive**: an alert for data that is not actually sensitive.
- **Public access block**: an account-level setting that stops buckets or containers being made public.
