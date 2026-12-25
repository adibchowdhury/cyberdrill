# Module 62: Data Protection and Encryption in the Cloud

Customer data is what an attacker, an auditor and a customer's lawyer all care about. Protecting it starts with knowing what you hold, then encrypting it where it sits and while it moves, then deciding who controls the keys. This module covers data classification, encryption at rest and in transit, TLS certificates, customer-managed keys with rotation and recovery, and the basics of data loss prevention. Azure is the main example, with the AWS equivalent named alongside. Throughout, we follow Harbour Payroll, a small company that runs payroll for local businesses and keeps employee records, bank details and tax numbers in the cloud.

## Lesson 1: Classifying data

Harbour Payroll has been growing quickly, and its new cloud administrator has been given a simple but alarming task: "Make sure the customer data is safe." The first problem is that nobody can say where the customer data is. Some of it is in a database, some in files in a storage account, some in exports a colleague saved last year and some in a test copy that a contractor built. You cannot protect what you cannot find, and you cannot decide how much protection something needs until you know how much harm its exposure would cause. This lesson teaches the step that comes before every other control in this module: classification. By the end you should be able to design a simple classification scheme, say what rules each level carries, and explain how cloud tools find unlabelled data.

### Why not protect everything the same way

The obvious answer is to apply the strongest controls to every byte. In practice that fails. Strong controls cost money (customer-managed keys, private networking and logging are not free), and they cost convenience. If staff must jump through five hoops to read the lunch menu, they will copy it somewhere easier, and then they will do the same with the payroll file. Controls that are too heavy get worked around, and the workaround is usually less safe than a lighter control would have been.

**Data classification** solves this by sorting data into a small number of levels according to the harm its exposure would cause, so effort and cost go where the risk is. A leaked marketing brochure harms nobody, since it was meant to be public. A leaked file of employees' bank details harms real people and exposes the company to fines and lawsuits. The two deserve different handling, and classification is the written decision that says which gets which.

### Designing a scheme people will use

A **classification scheme** is a short list of levels. A common one has four: Public, General (sometimes called Internal), Confidential and Highly Confidential. Public data may be shared with anyone. General data is for staff but would cause little harm if it leaked. Confidential data, such as contracts and prices, would cause real damage. Highly Confidential data, such as customer records, bank details and health information, could cause serious harm or breach the law.

Keep the list short. A scheme with nine levels and a thick manual will not be used, because no one can remember the difference between level six and level seven. Four levels with one-line examples of each can be applied by anyone in a few seconds. Equally, avoid the temptation to declare everything Confidential "to be safe". If everything is the highest level, the label carries no information, and people stop reading it.

### Handling rules turn levels into action

A label alone changes nothing. Each level maps to **handling rules** that say what is allowed. The rules answer a few plain questions: Where may this data be stored, including which regions (module 4), because location can be a legal matter? Must it be encrypted with a key the company controls, or is the provider's default key enough? Who may access it, and must access be logged? How long must it be kept, and when must it be deleted? For Harbour Payroll, Highly Confidential data must live only in the company's own subscription, in a European region, encrypted with a customer-managed key, reachable only through a private connection, with every access logged.

Some data is regulated, which adds rules you do not choose. Personal data falls under privacy law, payment card numbers under card industry rules, and health records under health privacy rules. Your compliance team tells you which laws apply (module 63). Your job is to make sure the classification scheme has a place for regulated data, so the technical controls follow the legal ones.

### Who decides the level

The security team does not own the business's data and cannot know how much harm each dataset would cause. A **data owner**, the business person accountable for a set of data, should decide its level. The payroll manager knows that the bank-details table is Highly Confidential. The cloud administrator's job is to provide the labels, the tools and the handling rules, and to check that they are applied. When owners and administrators disagree, for instance because an owner calls everything Highly Confidential, ask the owner what would happen if the data appeared on the internet tomorrow. The answer usually settles the level, and it leaves a record of who decided.

### Finding data nobody labelled

Even a good scheme leaves a gap: data that nobody classified, such as that old export. **Data discovery** tools scan storage and report what they find. Amazon Macie scans S3 buckets for personal and financial data such as names, card numbers and national ID numbers. Microsoft Purview scans Azure storage and databases and can apply **sensitivity labels**, which are tags on documents and emails that record the level and can enforce protection such as encryption and access limits that travel with the file. Discovery turns a guess ("I think the exports bucket is fine") into a list of findings you can act on.

Remember that data is copied. Backups, logs, analytics extracts and test databases all hold copies of the original, and each copy needs the same level. A common finding is a Highly Confidential production table whose copy in a developer's test database has no controls at all.

### In practice

- Write a one-page table for the firm: three data types, their level, where they live and the controls each needs.

| Data | Level | Where | Controls |
|---|---|---|---|
| Marketing brochures | Public | Public blob container | Integrity only |
| Staff rota | General | SharePoint | Sign-in required |
| Customer records | Highly Confidential | SQL database, storage account | Customer-managed key, private endpoint, access logging |

- Turn on discovery for an AWS account so you learn what is already in S3. `enable-macie` switches the service on, and the second command checks its status:

```bash
aws macie2 enable-macie
aws macie2 get-macie-session --query status
```

- Tag the resources that hold sensitive data (module 7) with the level, for example `data-class=highly-confidential`, so policy (module 57) and reports can find them.

### Common mistakes

- Making the scheme too detailed, so nobody applies it.
- Treating "everything is confidential" as a policy. Controls become so heavy that people work around them.
- Classifying files but forgetting copies in backups, logs and test databases.
- Leaving classification to the security team alone. Data owners in the business must decide the level.

### Key ideas

- Classification sorts data by the harm its exposure would cause, so effort goes where the risk is.
- A short scheme of about four levels is used; a long one is ignored.
- Each level carries handling rules for storage location, keys, access and retention.
- Data owners decide levels, and discovery tools find data nobody labelled.
- Copies of data inherit the level of the original.

### Key terms

- **Data classification**: sorting data into levels by the harm its exposure would cause.
- **Sensitivity label**: a tag on a file or email that records its level and can enforce protection.
- **Data owner**: the business person accountable for a set of data.
- **Data discovery**: scanning storage to find sensitive data that is not yet labelled.

## Lesson 2: Encryption at rest and in transit

Once Harbour Payroll knows which data is Highly Confidential, the next question is what actually stops a stranger reading it. Access control (module 11) decides who may ask for data, but it cannot help if someone steals the disk, copies a backup or listens on the network. Encryption covers those cases. This lesson explains what encryption does, where cloud providers apply it for you, where you must switch it on yourself, and what it does not protect against.

### What encryption does and where it applies

Encryption scrambles data into unreadable **ciphertext** using a mathematical key. Only someone with the right key can reverse it into the original **plaintext**. The point is that having the scrambled data is not enough to read it. Two situations matter. Data **at rest** is data that is stored: files on a disk, rows in a database, a backup in a bucket. Data **in transit** is data moving, such as a browser talking to a web server or one service calling another. Both need protection, and they use different mechanisms.

Encryption at rest defends against a stolen or discarded disk, a leaked backup and a provider employee with physical access. Encryption in transit defends against anyone able to watch or change traffic on the way, such as on a shared wireless network or a compromised router.

### What is already on by default

Cloud providers have made at-rest encryption the default for most storage. Azure Storage encrypts all data at rest with 256-bit AES, using keys that Microsoft manages, and you cannot turn this off. Azure SQL Database enables **transparent data encryption (TDE)** for new databases, which encrypts the database files without any change to the application. Azure managed disks use server-side encryption with platform-managed keys. **Encryption at host** goes further by also encrypting temporary disks and caches on the VM host, and is the option Microsoft recommends for new virtual machines.

AWS encrypts all new S3 objects by default with S3-managed keys (the setting is called SSE-S3). For EBS volumes, the disks attached to EC2 instances, you must switch on encryption by default for the account in each Region. Volumes and snapshots that already exist unencrypted stay that way, and you have to copy them to produce encrypted versions.

### How the keys are layered

Cloud services do not encrypt your terabytes directly with one master key. They use **envelope encryption**. A **data key** encrypts the actual data, and a separate key-encryption key, held in a vault, encrypts the data key. The encrypted data key is stored next to the data. To read the data, the service asks the vault to unwrap the data key, then uses it. This design has a practical benefit that matters in Lesson 4: when you change or rotate the key-encryption key, the service only has to re-wrap the small data key, not re-encrypt all the data.

### Encryption in transit and TLS

For data in transit the standard is **TLS** (Transport Layer Security), the protocol behind the padlock in a browser. A client and server agree on a secret key during a short exchange called a handshake, in which the server presents a certificate to prove who it is (Lesson 3), and then all traffic is encrypted with that key. You should require TLS 1.2 or later and refuse plain HTTP. Older versions have known weaknesses, so allowing them for the sake of one old client weakens everything else. Most storage and database services let you set a minimum TLS version and require secure transfer.

### What encryption does not do

Encryption at rest protects the media, not the application. When a user or program with valid access reads a file from an encrypted disk, the service decrypts it for them. If an attacker steals a valid access key or the account has public access switched on, they receive plaintext, encrypted disk or not. This is why "encrypted by default" is not the same as "protected". Encryption complements access control (modules 11 and 42), network restrictions and monitoring, and never replaces them.

A short walk-through shows the difference. At Harbour Payroll, a thief who steals a laptop's drive gets only ciphertext, so at-rest encryption worked. But if a clerk's password is phished, the attacker signs in as the clerk and the service decrypts the payroll files for them, exactly as designed. The first threat is solved by encryption. The second needs multi-factor authentication, least privilege and sign-in monitoring. Knowing which threat each control answers is what lets you choose the right one, and explain to a manager why "it's encrypted" is the start of the answer.

### In practice

- Require HTTPS and TLS 1.2 on Harbour Payroll's storage account and block anonymous access. `--https-only` refuses plain HTTP and `--min-tls-version` sets the lowest accepted version:

```bash
az storage account update --name stpayrollprod --resource-group rg-payroll \
  --https-only true \
  --min-tls-version TLS1_2 \
  --allow-blob-public-access false
```

- Check the encryption settings of the same account. `keySource` says whether Microsoft or a customer-managed key is in use:

```bash
az storage account show --name stpayrollprod --resource-group rg-payroll \
  --query "{keySource:encryption.keySource, infra:encryption.requireInfrastructureEncryption}"
```

- Make every new EBS volume in a Region encrypted, and confirm it. The setting applies per Region, so repeat it for every Region you use:

```bash
aws ec2 enable-ebs-encryption-by-default --region eu-west-2
aws ec2 get-ebs-encryption-by-default --region eu-west-2
```

### Common mistakes

- Believing "encrypted by default" means "protected". A public container or a leaked access key still hands out plaintext.
- Allowing old TLS versions or HTTP for compatibility with one old client.
- Forgetting that existing unencrypted EBS volumes and snapshots stay unencrypted. You must copy them to encrypt them.
- Encrypting production but not the backups, exports and test copies made from it.

### Key ideas

- At rest means stored data, in transit means data moving, and both need encryption.
- Azure Storage, Azure SQL and S3 encrypt by default; EBS needs encryption by default switched on per Region.
- Envelope encryption wraps a data key with a key-encryption key, so changing the outer key does not re-encrypt the data.
- TLS protects data in transit; require TLS 1.2 or later.
- Encryption protects media, not access, so it never replaces access control.

### Key terms

- **Encryption at rest**: encrypting stored data.
- **Encryption in transit**: encrypting data as it moves over a network, usually with TLS.
- **TDE**: transparent data encryption, which encrypts a database's files without changing the application.
- **Envelope encryption**: encrypting data with a data key, then encrypting that key with another key.

## Lesson 3: Managing TLS certificates

Harbour Payroll's customers sign in to a web portal at `portal.harbourpayroll.example`. When a customer's browser connects, it needs to be sure it is talking to the real portal and not an impostor, and it needs a way to start an encrypted conversation. A TLS certificate provides both. It is also the source of one of the most common, most embarrassing and most avoidable outages in IT: the certificate that quietly expires. This lesson explains what a certificate is, how browsers decide to trust it, and how to manage certificates so that renewal never depends on someone's memory.

### What a certificate contains and why browsers trust it

A TLS certificate is a small signed file with a few important parts. It lists the host names it covers, in a field called the Subject Alternative Name (SAN) list. It holds the server's **public key**, which clients use to set up encryption. It names the **issuer**, and it has a validity period with a start and an end date. When your browser connects, the server presents its certificate, and the browser checks that the name matches the address you typed, that today falls inside the validity period, and that the certificate was signed by an issuer it trusts.

That issuer is a **certificate authority (CA)**: an organisation whose job is to check who is asking and sign certificates. Browsers and operating systems ship with a list of CAs they trust. A **public CA** issues certificates that every browser accepts. An internal CA, run by your own organisation, issues certificates for private services, but they work only on devices configured to trust that CA.

### Proving you own the domain

Before a CA signs a certificate for `portal.harbourpayroll.example`, it must be sure you control that name. The usual method is **DNS validation**: the CA gives you a value, you publish it as a CNAME or TXT record in the domain's DNS zone (module 33), and the CA checks that it appears. Because it needs only a DNS record, it works without anyone running a web server, and it can be repeated automatically at every renewal. That last point matters: if you delete the validation record after issuing the certificate, automatic renewal can no longer prove ownership, and the certificate will lapse.

A **wildcard** certificate such as `*.harbourpayroll.example` covers every subdomain with one file. That is convenient, but the private key behind it is a bigger prize, because anyone who steals it can impersonate every subdomain. Use wildcards sparingly, and keep their keys in a vault.

### Why renewal must be automatic

Certificates expire on purpose: a stolen key is only useful until the certificate ends. The industry has been shortening the maximum lifetime of public certificates for years, and the maximum keeps falling. A calendar reminder that worked for a two-year certificate is hopeless for one that lasts a few months, and with dozens of certificates something will be missed. The answer is to use services that renew certificates for you.

In AWS, **AWS Certificate Manager (ACM)** issues public certificates for use with integrated services such as load balancers and CloudFront, and renews them automatically while the DNS validation record stays in place. ACM certificates are regional: you request one for each Region where you need it, and a certificate used with CloudFront must be requested in the `us-east-1` Region. AWS has also added options for exporting public certificates and issuing them to servers you run yourself, so check the current ACM documentation for the options and pricing that apply to you. In Azure, **App Service managed certificates** are free for custom domains on App Service and renew on their own. For other cases, **Key Vault** can hold a certificate, renew it from an integrated CA, and let services such as Application Gateway read it (module 61).

### Watching for failure

Automatic renewal can still fail, for example if validation records are removed or a CA is unreachable. So add monitoring on top: an alert that fires weeks before expiry (module 48), and an inventory listing every certificate, where it is used and who owns it. The inventory is what lets you answer "what will break if this one expires?" before the pager does. A spreadsheet is a fair start, and cloud tools can build it for you: ACM lists its certificates and which resources use them, and Key Vault can list certificates and their expiry dates. Review the inventory on a schedule, and remove certificates for services that no longer exist, since a forgotten certificate for a forgotten server is still something an attacker can use.

### Handling keys safely

A certificate is public and can be shared freely. Its **private key** is the secret. Anyone with the private key can impersonate the server. Never send a private key by email or chat to "get it installed", and never commit one to a code repository. Let the cloud service generate and keep it. If you must move a key, use a vault with access control and an audit trail. If you suspect a private key has leaked, do not wait for expiry: ask the CA to revoke the certificate, issue a new one with a new key, and install it everywhere the old one was used. This is the reason the inventory matters, because you cannot replace a certificate in a place you have forgotten.

### In practice

- See which certificate a site presents, who issued it and when it expires. `s_client` opens a TLS connection and `x509` prints the fields you ask for:

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

- Request a public certificate in ACM with DNS validation, then read the DNS record you must create:

```bash
aws acm request-certificate --domain-name app.example.com \
  --validation-method DNS --region eu-west-2
aws acm describe-certificate --certificate-arn <arn> \
  --query "Certificate.DomainValidationOptions[0].ResourceRecord"
```

- Put an alert on expiry so a failed renewal is found weeks before it matters (module 48), and keep a list of every certificate and its owner.

### Common mistakes

- Installing a certificate by hand on a server and forgetting it, so the renewal date passes unnoticed.
- Deleting the validation DNS record after issuing, which stops automatic renewal.
- Copying a private key by email or chat to "get it installed".
- Disabling certificate checks in an application to make an error go away.

### Key ideas

- A certificate binds names to a public key and is signed by a CA that clients trust.
- DNS validation proves domain ownership and supports automatic renewal, so leave the record in place.
- Lifetimes keep getting shorter, so renewal must be automated and monitored.
- ACM and App Service managed certificates renew themselves; Key Vault can hold and renew others.
- The private key is the secret, and a wildcard key is an especially valuable one.

### Key terms

- **Certificate authority (CA)**: an organisation that issues certificates clients trust.
- **SAN**: the list of names a certificate is valid for.
- **DNS validation**: proving domain ownership by adding a DNS record.
- **Wildcard certificate**: one certificate valid for all subdomains of a name.

## Lesson 4: Customer-managed keys and rotation

Harbour Payroll's largest customer asks a pointed question during a security review: "If we ended our contract, could you make our data unreadable, even to your cloud provider?" With default encryption, the provider holds the keys and the answer is awkward. With a key that Harbour Payroll controls, the answer is yes: disable the key and the data becomes unreadable. Customer-managed keys give you that control, and also a serious responsibility. This lesson explains who holds the keys in each option, how a service uses a key you own, how rotation works, and how to avoid the worst outcome, which is losing your own data.

### Who holds the key

Both providers offer three levels. In Azure, **platform-managed keys** are the default: Microsoft creates, stores and rotates them and you do nothing. **Customer-managed keys (CMK)** live in an Azure Key Vault or Managed HSM that you control, so you decide when the key is used, rotated, disabled or deleted. A third option, customer-provided keys on individual blob requests, is rare. In AWS, KMS has **AWS owned keys** (invisible to you), **AWS managed keys** such as `aws/s3` (visible in your account, and rotated by AWS every year), and **customer managed keys**, which you create and whose key policy you control.

Why choose a customer-managed key? There are three usual reasons: a contract or regulation requires it, you want the ability to cut off access by disabling the key, or you need an audit trail of every use of the key. The price is that you now own the key's availability. If the key is deleted or unreachable, the service cannot decrypt your data, and nobody at the provider can help.

### How a service uses your key

The service never receives the key itself. In Azure, a storage account with a CMK uses envelope encryption (Lesson 2): Azure Storage wraps the account's encryption key with your key in the vault, and for each read or write it asks the vault to unwrap it. To do that, the storage account needs an identity (module 14) with permission to use the key. Microsoft's documentation says the identity needs at least the `wrapkey`, `unwrapkey` and `get` permissions on the key, which the built-in role **Key Vault Crypto Service Encryption User** provides. The identity can be system-assigned or user-assigned when you enable a customer-managed key on an existing storage account, as in the commands below. If you configure the key while creating the account, Microsoft requires a user-assigned identity.

The vault has a requirement too. A key vault used for customer-managed keys must have **soft delete and purge protection** enabled, and the key must be an RSA key of 2048, 3072 or 4096 bits. These rules exist because deleting the key destroys the data's readability. In AWS the equivalent safety net is a waiting period: when you schedule a KMS key for deletion, it is not removed until a waiting period has passed (7 to 30 days), during which you can cancel.

### Rotation

**Key rotation** replaces key material on a schedule, so no single key protects data for ever. In Azure, you set a rotation policy on the key in the vault. The vault then creates a new key version on schedule and can notify you before expiry. Azure Storage never changes the key itself. If you leave the key version out when configuring the storage account, it checks the vault once a day and picks up the newest version automatically. If you pin a specific version, you must update the account yourself after each rotation. Microsoft advises waiting 24 hours after a rotation before disabling the old version, because of that daily check.

In AWS KMS, automatic rotation is optional for customer managed keys. When you enable it, KMS creates new key material every year by default, and you can set a different period. Rotation does not change the key's ID or ARN, so applications and aliases keep working, and KMS keeps the old material so it can still decrypt older data. Rotation also does not re-encrypt your data. It changes only the key material used from then on, so it limits future exposure but does not repair a compromised data key.

### Planning recovery before you need it

Because you now own the key, plan its loss. Ask who is allowed to restore it, where its backup lives, and what happens if the region or subscription holding the vault is unavailable. Keep a backup of the key, store it separately, test the restore, and make sure more than one trusted administrator can act. A vault, its data and its only administrator in the same region, subscription and account is a single point of failure for your whole business.

### In practice

- Create a key with a rotation policy in Key Vault: rotate every 90 days, notify 30 days before expiry. The JSON file is the policy; `rotation-policy update` applies it:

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

- Give a storage account an identity, allow it to use the key, and switch the account to the CMK. Leaving out the key version makes the account follow new versions automatically:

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

- The AWS version: create a key, turn on rotation and encrypt a bucket with it. `BucketKeyEnabled` reduces the number of calls to KMS:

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

### Key ideas

- Platform-managed keys need no effort; customer-managed keys give control and make you responsible for availability.
- The service reaches your key through an identity with wrap, unwrap and get permissions.
- A vault for CMKs needs soft delete and purge protection, and KMS deletion has a waiting period.
- Rotation replaces key material on a schedule; it does not re-encrypt existing data.
- Plan recovery: backups, more than one administrator, and a tested restore.

### Key terms

- **Customer-managed key (CMK)**: an encryption key you control in a vault, used by a cloud service.
- **Key rotation**: replacing key material on a schedule.
- **Purge protection**: a block on permanently deleting a vault or key until a retention period ends.
- **Key policy**: the rules in KMS that say who may use or manage a key.

## Lesson 5: Data loss prevention basics

Harbour Payroll has encrypted its data, locked down access and taken control of its keys. Then a payroll clerk, trying to be helpful, emails a spreadsheet of employee bank details to a customer's personal address, and a developer copies a production export to a public bucket "just for testing". Nobody attacked anything. Authorised people and applications sent data somewhere it should not go. Encryption cannot stop this, because the clerk and the developer had every right to open the data. **Data loss prevention (DLP)** is the set of controls that detects sensitive data moving in unapproved ways and stops, warns or reports it. This lesson explains how DLP works, where it applies, and how to introduce it without wrecking everyone's day.

### Detection and action

DLP has two halves. **Detection** recognises sensitive data. It can match patterns (a number that looks like a payment card number and passes a checksum, or a national ID format), use keywords, look for a sensitivity label from Lesson 1, or use a classifier that recognises the type of document. **Action** is what the policy does with a match: show the user a warning, require a justification, block the transfer, encrypt the file, or raise an alert for the security team. A good policy chooses the action to fit the level. A Highly Confidential file leaving the company might be blocked, while a General file might only be logged.

Detection is never perfect. A policy that looks for nine-digit numbers will also catch order numbers. These **false positives** are alerts for data that is not actually sensitive, and they are the main reason DLP projects fail. If the alerts are mostly wrong, people stop trusting them and start working around the policy.

### Where data leaves from

Data leaves through many doors: email, shared links on file-sharing services, cloud storage, endpoints such as laptops and USB drives, and web uploads. DLP products cover different doors. **Microsoft Purview DLP** policies act on labelled and detected data in Microsoft 365 services and on devices. **Amazon Macie** works on S3: it reports sensitive data it finds in buckets and raises findings when a bucket becomes publicly accessible or when its default encryption setting is reset to the S3 default (SSE-S3). Neither covers everything, so map the doors you have before you buy.

### Prevent first, detect second

The cheapest control is one that makes the mistake impossible. At the platform level, block public access on storage so no one can make a bucket or container public, use private endpoints (module 37) so storage is not reachable from the internet, and restrict where data may be copied with policy (module 57). The developer in our story could not have exposed the export if the account-level public access block had been on. DLP detection then covers what prevention cannot, such as a legitimate user emailing a file.

Data that no longer exists cannot leak. Pair DLP with the data lifecycle (module 43): delete exports, test copies and old backups on a schedule so the volume of data at risk keeps shrinking. In Harbour Payroll's case, a rule that deletes customer exports after thirty days removes the very files the developer might have copied.

### Introducing DLP without breaking work

Start in **audit mode**, in which a policy logs matches but blocks nothing. For a few weeks you learn what normal traffic looks like, which rules produce false positives, and which business processes legitimately send sensitive data out. Tune the rules, then warn users, then block only where the evidence is clear. Switching on blocking on day one floods the helpdesk and teaches the business to see security as an obstacle.

Every alert needs an owner and a response. An alert sent to a shared mailbox that no one reads is not a control. Decide who reviews alerts, how quickly, and what they do: contact the user, retrieve the file, or escalate to an incident (module 68).

### Recovering from loss

Prevention reduces loss; it does not remove it. The module's last practical task is a **recovery plan** for the keys and data you now control: who is called, where the key backup is kept, how the vault is restored, and how long that takes. Write the steps down and test them once, because an untested recovery plan is a hope. A realistic test is to restore a backed-up key into a scratch vault, point a test storage account at it, and confirm that the data reads back correctly. Note how long it took and who had to be involved, since those two facts are what you will need at three in the morning. Repeat the test when the people or the setup change, for example after a reorganisation or a move to a new region.

### In practice

- Block public access on every bucket in an AWS account, so one wrong setting cannot expose data. `s3control` applies the setting to the whole account:

```bash
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

- In Azure, assign the built-in policy that denies public blob access (module 57), and review storage accounts that still allow it. The query lists the names of accounts where anonymous access is allowed:

```bash
az storage account list --query "[?allowBlobPublicAccess==\`true\`].name" -o tsv
```

- Write the **recovery steps** for a lost key: who is called, where the key backup is kept, how the vault is restored, and how long that takes. Test it once.

### Common mistakes

- Switching on blocking rules on day one and flooding the helpdesk with false positives.
- Protecting email but leaving cloud storage and USB devices open.
- Treating DLP as a one-off project. New data and new apps appear constantly.
- Sending alerts to a shared mailbox nobody checks.

### Key ideas

- DLP detects sensitive data and acts on it by warning, blocking, encrypting or alerting.
- It must cover the places data leaves from: email, storage, devices and uploads.
- Platform controls such as public access blocks and private endpoints prevent mistakes outright.
- Start in audit mode, tune out false positives, then block.
- Alerts need an owner, and key recovery needs a written, tested plan.

### Key terms

- **DLP**: controls that detect sensitive data and stop it leaving by unapproved routes.
- **Audit mode**: a policy setting that logs matches without blocking.
- **False positive**: an alert for data that is not actually sensitive.
- **Public access block**: an account-level setting that stops buckets or containers being made public.
