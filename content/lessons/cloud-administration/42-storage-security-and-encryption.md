# Module 42: Storage Security and Encryption

Storage is where a company's data actually lives, so a single wrong setting can expose customer files to the whole internet. This module explains how encryption protects data at rest and in transit, who holds the keys, how shared access signatures grant temporary access without sharing the account key, how network restrictions shrink the attack surface, and how to find and close public exposure before someone else does.

## Lesson 1: Encryption at rest and in transit

A storage account holds an organisation's contracts, customer records and backups, so the first question anyone asks about it is "is it encrypted?" The honest answer is "yes, and that is only part of the story." Encryption protects data in two different situations, it defends against some threats and not others, and a good administrator knows which is which. This lesson explains what encryption is, how it protects data that is stored and data that is moving, which settings you control, and what it cannot do. The example continues from module 40: the HR account `stcontracts01` in resource group `rg-docs`.

### What encryption does

**Encryption** scrambles readable data, called **plaintext**, into unreadable data, called **ciphertext**, using an algorithm and a secret value called a **key**. Anyone who has the ciphertext but not the key sees only noise. Anyone who holds the right key can reverse the process, which is **decryption**. Modern algorithms such as **AES** (Advanced Encryption Standard) with a 256-bit key are considered unbreakable by guessing with current technology, so the safety of encrypted data depends almost entirely on protecting the key, not on the algorithm. That is why the next lesson is about who holds the keys.

Cloud storage uses encryption in two places because data is exposed in two ways: while it sits on disks in a data centre, and while it travels across a network between a client and the service.

### Encryption at rest

Data **at rest** is data held in storage. Imagine a disk removed from a failed server and thrown away without being wiped, or a copy of a backup file taken by someone with no right to it. If the data on that disk is encrypted, the finder gets ciphertext and nothing more. Azure Storage encrypts the data in every storage account with 256-bit AES (in Galois/Counter Mode) before it is written to disk, including blobs, queues, tables, disks and object metadata. It does this whether the account is Standard or Premium, in every access tier including Archive, and in both the primary and secondary regions if the account is geo-redundant. Microsoft compares it to BitLocker on Windows. You cannot switch this off, you do not change your applications to get it, and it costs nothing extra. For a high level of assurance you can also turn on **infrastructure encryption** when you create the account, which encrypts the data a second time with a different algorithm and key. Amazon S3 likewise encrypts all new objects by default.

The work of encrypting and decrypting is done by the storage service, transparently. When an application reads a blob, the service fetches the ciphertext, decrypts it with the right key and returns the plain data over the connection. This detail leads to the most important limit of encryption at rest, covered below.

### Encryption in transit

Data **in transit** is data on the move: a browser uploading a scan, an application downloading a backup. Anyone who can watch the network between the two ends, on public Wi-Fi or at a compromised router, could read plain data or change it. Cloud services protect against this with **TLS** (Transport Layer Security), the protocol that turns HTTP into **HTTPS**. TLS makes the client check the server's certificate to be sure it is talking to the real service, then encrypts everything in both directions with a key that only the two ends know.

Two settings on an Azure storage account control this. **Secure transfer required** makes the service refuse any request that does not use HTTPS, so a client that tries plain `http://` is turned away. The **minimum TLS version** sets the oldest protocol version that is accepted; the current recommendation is TLS 1.2, because earlier versions have known weaknesses. In S3, the same effect comes from a bucket policy that denies any request where the condition `aws:SecureTransport` is false.

### What encryption does not do

Because the service decrypts data for any request it accepts, encryption at rest does not stop an authorised request. A user who has permission to read a blob receives the plain data. A user who has stolen a valid key or token receives the plain data too. Encryption protects against theft of the media or of a copy of the storage, not against wrong permissions, a public container or a leaked account key. For those risks you rely on identity and access control (lesson 6 and module 11), network restrictions (lesson 4) and not making data public (lesson 5). Treat encryption as the last line of defence, which is valuable because the first lines sometimes fail, and not as a replacement for them.

When data must be hidden even from the service, you use **client-side encryption**: the application encrypts the data before uploading it, and only the application holds the key. The provider stores ciphertext and never sees the plaintext. This gives strong control, but it also means the provider cannot help you if the key is lost, and features such as search and some processing cannot work on data they cannot read. Microsoft recommends service-side encryption for most cases. If you do use client-side encryption in its Blob and Queue client libraries, use version 2: version 1 is no longer recommended because of a security vulnerability in how it uses the CBC cipher mode.

### In practice

- Check the transport settings of an account, and tighten them if needed:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "{httpsOnly:enableHttpsTrafficOnly, minTls:minimumTlsVersion}"
az storage account update --name stcontracts01 --resource-group rg-docs \
  --https-only true --min-tls-version TLS1_2
```

The first command prints whether HTTPS is required and the minimum TLS version. The second sets both. Confirm the result with the first command again before you close the ticket.

- A client or old application that cannot speak TLS 1.2 will start failing after the change, usually with a connection error or a TLS handshake failure in its own logs. Look for such clients before the change, for example in the storage logs, and test first on a non-production account.
- An auditor asks "is the HR data encrypted?" Answer in two parts: at rest, always, with Microsoft-managed keys unless you chose otherwise (lesson 2); in transit, because HTTPS is required and TLS 1.2 is the minimum. Add that access is controlled separately.

### Common mistakes

- Saying "it is encrypted" as if that closes every other risk.
- Leaving plain HTTP allowed for an old integration without a plan to remove it.
- Believing encryption at rest protects the data from a user with the right permissions.
- Forgetting that the same rules apply to backups and exports.

### Key ideas

- Encryption turns plaintext into ciphertext with a key; the safety of the data depends on protecting the key.
- At rest, Azure Storage always encrypts with 256-bit AES and it cannot be turned off; S3 encrypts new objects by default.
- In transit, TLS protects the connection; require secure transfer and set the minimum TLS version to 1.2.
- The service decrypts for authorised requests, so encryption does not replace permissions, network rules or keeping data private.
- Client-side encryption keeps the provider from seeing plaintext, at the cost of key management and features.

### Key terms

- **Encryption at rest**: protection of data held in storage.
- **Encryption in transit**: protection of data on the network, with TLS.
- **TLS**: Transport Layer Security, the protocol that secures HTTPS.
- **AES-256**: the encryption algorithm used for stored data.
- **Ciphertext**: encrypted data that cannot be read without the key.

## Lesson 2: Keys: platform-managed and customer-managed

Lesson 1 ended on a simple idea: encrypted data is only as safe as its key. So the next question is who creates the key, who stores it, who rotates it and who can switch it off. Cloud providers let you choose how much of that you want to do yourself. Some organisations are happy to let the provider handle everything; others are required by regulation or by a contract to hold the keys themselves. This lesson explains the options, what each costs you in responsibility, and the one mistake that can destroy data permanently.

### Platform-managed keys: the default

By default, Azure Storage encrypts a new account with **Microsoft-managed keys**, also called platform-managed keys. Microsoft creates the key, stores it in its own key store, and rotates it as its compliance requirements demand. If you have specific rotation requirements of your own, Microsoft's advice is to move to customer-managed keys so that you can manage and audit rotation yourself. You do nothing, you see nothing, and you pay nothing extra. The data is still fully encrypted. For most workloads, including the HR contracts unless a rule says otherwise, this is the right answer, because it removes a whole class of mistakes: no key to lose, no vault to configure, no outage if someone deletes the wrong thing. S3's equivalent is **SSE-S3**, where S3 manages the keys.

### Customer-managed keys

With **customer-managed keys (CMK)** you create and hold the key yourself, in **Azure Key Vault** (module 61), or in a Key Vault Managed HSM, a version backed by dedicated hardware. The storage service still does the encrypting and decrypting of the data, using the account's own encryption key, but it **wraps** that key with your key, which means it encrypts it so it cannot be used without yours. The key must be an RSA key of 2048, 3072 or 4096 bits. You can switch between customer-managed and Microsoft-managed keys at any time. Blob Storage and Azure Files are always covered when you turn this on; queues and tables are covered only if you chose that when you created the account. Because of this arrangement, you get three kinds of control. You decide when the key is rotated. You can disable or delete the key, which makes the data unreadable, an emergency brake if the account is compromised. And every use of the key is recorded in the vault's log, so you can audit it.

In AWS the equivalent is **SSE-KMS**, where objects are protected with a key in **AWS KMS** (Key Management Service) that you control. A third S3 option, **SSE-C**, makes you send the key with every request and AWS does not store it. Azure has a similar idea called **customer-provided keys**, available for Blob Storage only, where the client supplies the key on each request. Azure also offers **encryption scopes**, which let one container or blob use a different key from the rest of the account. These are rarely used, because the application takes on the whole job of managing the keys.

The table compares the main choices:

| | Platform-managed | Customer-managed |
| --- | --- | --- |
| Who creates and stores the key | The provider | You, in Key Vault or KMS |
| Who rotates it | The provider | You (or an automatic rotation policy you set) |
| Can you disable it to cut off access | No | Yes |
| Audit of key use | Not available to you | In the vault's logs |
| Extra work and risk | None | Vault, permissions and recovery to manage |
| Typical reason to choose it | Default for most data | A regulation, contract or security policy requires it |

### How the storage account reaches the key

The storage account has to be allowed to use your key without a password in code, so it uses a **managed identity** (module 14), an identity that Azure creates for a resource and that has no secret to store. You give that identity at least three permissions on the key: **get**, **wrapkey** and **unwrapkey**. It can be a system-assigned identity or a user-assigned one; when you set up customer-managed keys at the moment you create the account, it must be user-assigned. If you remove those permissions, or disable the key, most read and write operations on blobs and files fail with a 403 error for every user until access is restored. Plan for this by keeping the vault highly available and by limiting who can change its permissions.

### The danger: losing the key means losing the data

A customer-managed key moves the responsibility to you in a way that is easy to underestimate. If the key is deleted and cannot be recovered, the data it protects is gone, because no one, including the provider, can decrypt it. Azure Key Vault therefore offers two safety settings, **soft delete**, which keeps a deleted key or vault recoverable for a set number of days, and **purge protection**, which stops anyone from permanently purging a deleted item before that period ends. Azure requires both to be enabled on a vault that holds a key for storage encryption. Back up your recovery plan, too: write down who can restore the key, where, and how long it takes.

Rotation needs care as well. Azure Storage never changes the key in the vault, so you rotate it there, by hand or with a rotation policy, and each rotation creates a new version. If you leave the key version out when you configure the account, Azure Storage checks the vault once a day and starts using the newest version, so wait 24 hours before you disable the older one. If you pin a version, you must update the account yourself after each rotation, because a disabled version stops access. Microsoft's guidance is to rotate at least every two years.

### Choosing deliberately

Customer-managed keys are not "more secure" in a general sense. They give you control and an audit trail, and they give you new ways to cause an outage. They are the right choice when a rule says so, for example a contract that requires the customer to be able to revoke the provider's access, or when your security team needs to prove key rotation. It is not a good reason that another company does it. For the HR contracts, record the decision: "Microsoft-managed keys, because no regulation or contract requires customer-managed keys; encryption is on by default."

It is also worth knowing that customer-managed keys do not mean the provider can never technically reach the data. The service still has to be able to decrypt it to serve your requests, so the control you gain is over the key and its use, not a guarantee against every possible access.

### In practice

- See which key type an account uses:

```bash
az storage account show --name stcontracts01 --resource-group rg-docs \
  --query "encryption.{source:keySource, keyVault:keyVaultProperties.keyVaultUri}"
```

The command prints the key source and, if you use a vault, its address. `Microsoft.Storage` as the source means platform-managed keys. `Microsoft.Keyvault` means customer-managed keys, and the vault address shows where the key lives.

- A regulator's questionnaire asks who can revoke access to the encryption key. If the account uses platform-managed keys, the honest answer is the provider. If the policy needs you to hold it, plan the change: create a vault with soft delete and purge protection, create a key, give the account's managed identity the wrap and unwrap permissions, then switch the account to the key and check that reads still work.
- If reads suddenly fail with key-related errors after a vault change, check the vault's permissions for the storage account's identity first, then check the key's status and version.

### Common mistakes

- Turning on customer-managed keys without purge protection, then losing the key.
- Granting the whole team access to the key as well as to the data.
- Assuming customer-managed keys protect data from the cloud provider's own administrators in every case.
- Never rotating keys, or rotating them without checking what depends on them.

### Key ideas

- Encrypted data is protected by its key, so who controls the key matters.
- Platform-managed keys are the default: no work, no extra cost, enough for most data.
- Customer-managed keys live in Key Vault or KMS; you control rotation, can disable the key and can audit its use.
- The storage account uses a managed identity with wrap and unwrap permission to reach the key.
- Losing a customer-managed key loses the data; enable soft delete and purge protection and plan recovery.
- Choose customer-managed keys for a stated reason such as a regulation, not by habit.

### Key terms

- **Platform-managed key**: a key the provider creates and manages for you.
- **Customer-managed key**: a key you control in Key Vault or KMS.
- **Key Vault / KMS**: the services that store and protect keys.
- **Wrap**: encrypt a data key with another key so it can only be used with that key.
- **Purge protection**: a setting that stops a deleted key being permanently removed too soon.

## Lesson 3: Shared access signatures

An external auditor needs to download one signed contract from the HR account. A supplier needs to upload a single file. Neither has an account in your Microsoft Entra directory, and creating one for a one-off task is slow. The tempting shortcut is to send the storage account key, but that key gives full control over everything in the account, and there is no way to take back just one person's use of it. A **shared access signature (SAS)** is the tool built for this situation: a link that gives someone narrow, temporary access to named resources. This lesson explains how a SAS works, the three kinds, how to create one safely, and how to cancel one.

### What a SAS is

A SAS is a normal storage URL with a **token**, a string of query parameters, added to the end. The token states exactly what the holder may do. A shortened example looks like this:

```text
https://stcontracts01.blob.core.windows.net/scans/2026/hr-001.pdf?sv=2024-11-04&sp=r&se=2026-12-23T14:00:00Z&spr=https&sig=<signature>
```

Reading the parts: `sv` is the version of the service rules, `sp=r` means the permission is read only, `se` is the expiry time, `spr=https` requires an encrypted connection, and `sig` is the **signature**. The signature is calculated from all the other values using a secret, which is how the service knows the link was issued by someone with real authority and has not been edited. If anyone changes `sp=r` to `sp=rw`, the signature no longer matches and the request is refused with a 403 error.

The token controls three things: which **resource** (one blob, a container, or more), which **permissions** (read, write, delete, list and so on), and the **time window**. It can also limit the caller's IP address range and force HTTPS.

### The three kinds of SAS

The kinds differ in what signs them, and that decides how safe they are:

| Kind | Signed with | Covers | Notes |
| --- | --- | --- | --- |
| User delegation SAS | A key obtained with Microsoft Entra credentials | Blob, queue, table and file resources | Recommended by Microsoft; no account key involved; cannot use a stored access policy |
| Service SAS | The storage account key | One service, such as Blob | Can use a stored access policy (up to five per container) |
| Account SAS | The storage account key | One or more services, and some account-level operations | Broadest; cannot use a stored access policy |

A **user delegation SAS** is created by someone who signs in with Entra ID and has a role that lets them ask for a temporary **user delegation key**. The SAS can never grant more than the person who signed it already holds, and it does not depend on the account key at all. A **service SAS** and an **account SAS** are signed with the account key, so anyone who can create one effectively has the key. This also means that if you later disable shared key access on the account (lesson 6), those two kinds stop working, while user delegation SAS keeps working for blobs.

### A SAS is a bearer token

The most important fact about a SAS is that it works for **whoever holds it**. It is a **bearer token**, like a cinema ticket: nobody checks who walked in with it. If the link is pasted into a chat room, forwarded in an email or saved in a log, anyone who sees it has the access it grants until it expires. Storage does not track the SAS tokens you have issued, creating one cannot be audited, and there is no direct way to tell which client used one, although you can see requests that used a SAS in the logs and tell them apart by fields such as the expiry time. Anything done with a leaked SAS is billed to your account. So the safety of a SAS comes from three habits: grant the **least permission** that does the job, use the **shortest expiry** that works, and always require HTTPS.

Compare two requests for the same job. "Read-only access to this single contract for one hour" limits the damage of a leak to one file for sixty minutes. "Full access to the whole account for a year" is as dangerous as handing out the key. Always choose the first form. Leave a small margin on the expiry, since clocks on different machines can differ by up to fifteen minutes in either direction. For the same reason, Microsoft advises setting a start time at least 15 minutes in the past, or leaving it out so the SAS is valid at once. You can also set a **SAS expiration policy** on the account, which warns anyone who creates a service or account SAS that lasts longer than your recommended limit.

### Cancelling a SAS

A leaked SAS has to be cancelled, and how depends on its kind. A service SAS can be tied to a **stored access policy** defined on the container; the SAS inherits its start, expiry and permissions from the policy, so deleting or editing the policy cancels every SAS that refers to it at once. An account SAS, or a service SAS that is not tied to a policy, can only be stopped by rotating the account key that signed it, which also breaks every other SAS and every application that uses that key. A user delegation SAS can be cancelled by revoking the user delegation keys for the account, or by removing the permissions of the person who created it. Because cancelling is awkward, short expiry times are the real protection.

In AWS the equivalent is a **presigned URL**. It is created with the permissions of the IAM user or role that signs it, and it expires after the time you set; if the signing credentials are removed or their permissions changed, the URL stops working too.

### When not to use a SAS

A SAS is for external or short-lived sharing and for cases where clients should send data straight to storage instead of through your own server. For your own applications, a managed identity with a role assignment is better: there is no token to leak, access is checked against current permissions each time, and every request is attributed to an identity. If you find yourself creating year-long SAS tokens so a script "never breaks", switch to a managed identity. An identity-based design also gives you a record of who did what, which a shared link never does.

### In practice

- Create a read-only, one-hour user delegation SAS for one blob, for the auditor:

```bash
az storage blob generate-sas --account-name stcontracts01 --container-name scans \
  --name 2026/hr-001.pdf --permissions r --expiry "$(date -u -d '+1 hour' +%Y-%m-%dT%H:%MZ)" \
  --https-only --auth-mode login --as-user --full-uri
```

`--auth-mode login --as-user` asks for a user delegation key using your sign-in, so you need a suitable data role. `--permissions r` makes it read-only, `--expiry` sets one hour from now in UTC, `--https-only` rejects plain HTTP, and `--full-uri` prints the complete link to send. The `date -u -d` part works in Bash on Linux; on other shells you would write the timestamp another way.

- And the AWS presigned URL that lasts one hour:

```bash
aws s3 presign s3://stcontracts01-example/2026/hr-001.pdf --expires-in 3600
```

The number is in seconds, so `3600` is one hour.

- A link was posted in a public channel by mistake. Decide at once which kind it was: if it was a user delegation SAS, revoke the delegation keys or remove the creator's access and check the logs for requests that used it; if it was signed with the account key, assess whether rotating the key is needed, and tell the security team.

### Common mistakes

- Creating a SAS valid for years "so it never breaks".
- Giving write and delete permissions when read is enough.
- Posting the full URL in a ticket or chat where many people can see it.
- Signing with the account key and then having no way to revoke it.

### Key ideas

- A SAS is a signed URL that grants limited, time-bound access to chosen resources.
- User delegation SAS is signed with Entra credentials and is the recommended type; service and account SAS are signed with the account key.
- A SAS is a bearer token: whoever holds it has the access, so send it over HTTPS and keep it short-lived and read-only where possible.
- Revoke a service SAS through its stored access policy; otherwise rotate the signing key.
- AWS presigned URLs do the same job; managed identities are better for your own applications.

### Key terms

- **Shared access signature (SAS)**: a signed URL granting limited, time-bound access.
- **User delegation SAS**: a SAS signed with Entra ID credentials rather than the account key.
- **Bearer token**: a credential that works for whoever presents it.
- **Stored access policy**: settings on a container that service SAS tokens can inherit and that can be changed or removed.
- **Presigned URL**: the S3 equivalent of a SAS.

## Lesson 4: Network restrictions

Identity checks decide who may use a storage account. Network rules decide who may even reach it. By default, a storage account has a public address that answers requests from any computer on the internet, and the only thing standing between an attacker and your data is the credential check. Network restrictions add a second, independent barrier: a request from an address you did not approve is refused before its credentials are looked at. This lesson explains the storage firewall and its options, how to build a safe rule set for the HR account, and the traps that lock out your own staff.

### Why add network rules when you have permissions

Think of a building with a locked door on every office. The locked doors are permissions. Network rules are the security desk in the lobby that turns away strangers before they can try any door. If a password leaks or a SAS link is shared by accident, a network rule can still stop it from working from the wrong place. The two layers support each other, and a request must pass both: it must come from an allowed network and carry valid credentials.

### The storage firewall

Every storage account has a **firewall** setting for its public endpoint. The key setting is the **default action**: **Allow** accepts traffic from all networks, **Deny** blocks everything except what your rules allow. With Deny, you then list the exceptions in three ways:

- **IP address rules** allow a public address or a range written in CIDR form, such as your office's outbound range. They are for traffic from the internet or from on-premises networks that reach Azure over the public network. An account can have up to 400 IP rules and up to 400 virtual network rules. Once a subnet has a service endpoint, its traffic uses private addresses, so an IP rule for that subnet's public address no longer has any effect.
- **Virtual network rules** allow a specific subnet of a virtual network, using a **service endpoint**: a setting on the subnet that makes traffic to Azure Storage carry the subnet's identity, so the firewall can recognise it (module 37). The endpoint named `Microsoft.Storage` reaches accounts in the same region as the virtual network, and `Microsoft.Storage.Global` reaches accounts in any region. Service endpoints do not support IPv6.
- **Resource instance rules and trusted services** let selected Azure services reach the account even when the firewall denies others. For example, some Azure services need to read a storage account's resource logs and metrics, and a trusted-service exception lets them do that without opening the firewall to everyone.

Rules apply to the public endpoint only. For the strictest isolation you create a **private endpoint** (module 37), which gives the account a private IP address inside your virtual network, and then turn off **public network access** altogether. Traffic then flows only over private addresses, and the public address answers nobody. Compare the options:

| Option | Reaches the account via | Use when |
| --- | --- | --- |
| Default Allow | Anywhere on the internet | Public content only, and even then with care |
| Deny plus IP rules | Listed public addresses | Offices and fixed partner addresses |
| Deny plus virtual network rules | Listed subnets, over the Azure backbone | Azure services in your own networks |
| Private endpoint and public access off | Private addresses only | Sensitive data; the strongest choice |

### Building the rule set in the right order

The order of steps matters, because changing the default action to Deny is immediate and applies to you too. If you set Deny first, your own administration session may be cut off, along with every application that was working a minute ago. So:

1. List who and what uses the account today: staff offices, applications and their subnets, backup and other services.
2. Add the allow rules for each of them, including your own admin address.
3. Change the default action to Deny.
4. Test from every real client, not only from your desk. Check the application, the backup job and the monitoring.

Write the plan into the change ticket before you start, together with the rollback step, which is simply to set the default action back to Allow. The portal's data view comes from your browser, so a firewall that denies your address also stops you browsing the containers in the portal, although you can still change the account's settings.

### The same idea in AWS

For S3, network control is done with **bucket policies** that use conditions. A policy can allow requests only from a specific **VPC endpoint** (the S3 counterpart of a private path) or from certain IP address ranges, and deny the rest. A separate guardrail, **S3 Block Public Access**, stops buckets from being made public through access lists or policies, whatever those policies say. Together they play the role of the storage firewall and the account-level public access setting in Azure. As in Azure, the network condition is evaluated in addition to the caller's IAM permissions: a request from an allowed endpoint still needs an IAM identity or policy that allows the action.

### Service endpoints and private endpoints compared

Both options keep traffic off the public internet, but they work differently, and the difference matters when you choose. With a **service endpoint**, the storage account keeps its public address; the subnet's traffic simply travels on the Azure backbone network and carries the subnet's identity, so a virtual network rule can match it. Anyone can still reach that public address from elsewhere unless the firewall denies them, and the account is not reachable from on-premises networks through a service endpoint. With a **private endpoint**, the account gets a private IP address such as `10.20.5.4` from your own subnet, and a private DNS name resolves to it, so on-premises networks connected by VPN can use the account too. Private endpoints cost a little more and need DNS set up correctly (module 37), but they are the stronger and more flexible choice for sensitive data.

### What a blocked request looks like

Knowing the symptoms saves time when a user reports a problem. A request that comes from a network that is not allowed is refused with an HTTP 403 status code and an error message saying that the request is not authorised to perform this operation from this network or that the firewall rules deny it. This is different from a missing role, which also gives a 403 but with a message about permissions, for example `AuthorizationPermissionMismatch`. When you see a 403, read the message, because the same status code covers both problems. If the message mentions the network or firewall, compare the caller's public address, which you can find by asking the machine for its outbound address, with the allowed list; people often work from a home connection or a different VPN exit than the one you whitelisted.

### Network rules and identity

Remember that a network rule opens a path; it does not grant permission. A request from an allowed subnet still needs a valid credential and a role that permits the action. The reverse also holds: a user with the right role who connects from an address that is not allowed gets a 403 error. If a user reports "access denied" and you have checked their role, check their network path next, especially if they are working from home or connected to a different VPN than usual.

### In practice

- Deny by default, then allow the office range and an app subnet:

```bash
az storage account update --name stcontracts01 --resource-group rg-docs --default-action Deny
az storage account network-rule add --account-name stcontracts01 --resource-group rg-docs \
  --ip-address 203.0.113.0/24
az storage account network-rule add --account-name stcontracts01 --resource-group rg-docs \
  --vnet-name vnet-shop --subnet snet-app
```

The address `203.0.113.0/24` is a documentation range; use your real office range in practice. The subnet rule only works if the subnet has the Microsoft.Storage service endpoint enabled. In a real change you would run the two `network-rule add` commands first and the `--default-action Deny` command last.

- List what is configured, and make sure the result matches your plan:

```bash
az storage account network-rule list --account-name stcontracts01 --resource-group rg-docs
```

- After the change, test from an allowed machine (the request succeeds) and from outside (the request fails with a 403 error stating that the request is not authorised from this network). Record both results in the ticket.

### Common mistakes

- Setting default action to Deny before adding the allow rules.
- Allowing `0.0.0.0/0`, which defeats the firewall.
- Forgetting the rules when a new office or app subnet appears.
- Relying on a network rule alone and leaving containers anonymous.

### Key ideas

- Network rules decide who can reach a storage account; permissions decide what they may do. A request needs both.
- Setting the default action to Deny blocks everything not explicitly allowed by IP, subnet, trusted service or resource rules.
- A private endpoint with public network access turned off gives the strongest isolation.
- Add the allow rules first, deny last, and test from real clients.
- In AWS, bucket policies with VPC endpoint or IP conditions, plus S3 Block Public Access, do the same job.

### Key terms

- **Storage firewall**: the network allow list on a storage account.
- **Default action**: what happens to traffic that matches no rule.
- **Virtual network rule**: allows a subnet through the firewall.
- **Service endpoint**: a subnet setting that lets Azure services recognise traffic from that subnet.
- **Block Public Access**: the S3 guardrail against public buckets.

## Lesson 5: Finding public exposure

News stories about leaked customer records often come down to the same cause: a storage container that anyone on the internet could read without signing in, left open by someone who meant to fix it later. Because object storage has web addresses, one wrong setting is enough, and automated scanners look for open containers all day. Finding and closing public exposure is therefore routine work for a cloud administrator, and when exposure is found, so is working out what happened. This lesson explains how anonymous access works in Azure and AWS, how to find it, how to close it, and what to do after an exposure.

### How anonymous access works in Azure

**Anonymous access** means reading data without any credential at all: a browser can open the blob's URL and download it. In Azure it is controlled at two levels, and a request is allowed only if both permit it.

The first is the **account setting**, "allow blob anonymous access" (`allowBlobPublicAccess` in commands). The second is each **container's public access level**, which has three values: **private** (no anonymous access), **blob** (anonymous users can read a blob if they know its exact URL) and **container** (anonymous users can also list the blobs in the container). Even a container set to public does nothing while the account setting is off. Anonymous access is off by default, and a request that carries a credential is judged on that credential, not on the public setting. This makes the account setting the best **guardrail**: when it is turned off, no one in the team can make any container public, by mistake or on purpose, until someone with account-level rights deliberately turns it on again. Public sharing for a genuinely public website then belongs in a separate account with its own setting.

### How it works in AWS

In S3, a bucket can become public through an **access control list (ACL)** or through a **bucket policy** that allows access to everyone. **S3 Block Public Access** has four settings that override those: `BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy` and `RestrictPublicBuckets`. You can apply them to a single bucket or to the whole account, and the account-level version is the AWS counterpart of the Azure guardrail. AWS enables Block Public Access by default on new buckets, but older buckets and changed settings can still be open, so check.

### Finding exposure

You look for exposure at two levels. First, which accounts allow it at all, because those are the ones at risk:

```bash
az storage account list --query "[?allowBlobPublicAccess!=false].{name:name, group:resourceGroup}" --output table
```

The query keeps every account where `allowBlobPublicAccess` is not false, which includes accounts where it was never set (an empty or null value is treated as allowing public access), and prints their names and resource groups. For many accounts at once, Azure Resource Graph can run a similar query much faster. In a large estate this is slow, so use central tools. **Azure Policy** (module 57) has built-in definitions that audit or deny storage accounts that allow public access. **Microsoft Defender for Cloud** raises recommendations for exposed storage, and in AWS **IAM Access Analyzer** and **AWS Config** report buckets that are shared outside the account or are public.

Second, for an account that allows it, which containers are actually public:

```bash
az storage container list --account-name stcontracts01 --auth-mode login \
  --query "[].{name:name, access:properties.publicAccess}" --output table
```

A blank or null access value means the container is private. `blob` or `container` means anonymous reads are possible, as long as the account setting allows them.

### Closing the exposure

Close at the highest level first. In Azure, turn off the account setting; in AWS, turn on Block Public Access for the whole account:

```bash
az storage account update --name stcontracts01 --resource-group rg-docs --allow-blob-public-access false
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

Then confirm from outside, for example from a phone not on your network or with `curl`, that an anonymous request for a blob now fails (it can take up to 30 seconds for the change to apply). Note the time. One exception: a static website's `$web` container is always public, whatever the account setting says. If the container was serving a real public need such as a website's images, moving those files to a dedicated account or serving them through a controlled front end is better than keeping public access on an account with other data.

### What to do when data was exposed

Closing access is only the first half. The second half is finding out whether anyone took the data, and that depends on logs that must have been switched on **before** the exposure. Azure diagnostic logs for the blob service record each request with its time, caller address and how it was authorised, and an authorisation type of `Anonymous` is the one to look for, for example with `StorageBlobLogs | where TimeGenerated > ago(7d) and AuthenticationType == "Anonymous"`. In AWS, **S3 server access logs** or **CloudTrail data events** record who requested which object. If no logging was enabled, you cannot say whether anyone downloaded anything, and you may have to assume that they did, which affects what you must report.

After closing and checking the logs, take these steps in order:

1. Work out the window: when the exposure began and ended, from the change history and the logs.
2. List what was in the exposed containers and how sensitive it is, and who owns it.
3. **Rotate** any account keys, SAS tokens or other secrets that were stored in or alongside the exposed data.
4. Tell the security team and the data owner straight away, since they decide on notifications to customers or regulators.
5. Write an incident report with the timeline, the cause, the evidence and the fix.

### Fix the cause

If a person made a container public by mistake, the fix is not to ask people to be more careful. Add the guardrail that prevents it: turn off anonymous access on the account, assign an Azure Policy that denies new accounts that allow it, and enable Block Public Access at the AWS account level. Then the next person who tries gets an error instead of a data leak. Review the guardrails every quarter, since new subscriptions and accounts are created outside existing policy scopes more often than people expect.

### In practice

- A scanner report lists a storage account as "allows public access". You run the list command, find that `stcontracts01` is not on the list but `stmarketing02` is. You check its containers with the second command: `assets` is set to `blob`, and it holds product images that are meant to be public. You record that the exposure is intended, confirm that nothing sensitive is in that container, and note the owner in the account's tags.
- A container named `exports` is set to `container`, and it holds customer lists. Close the account setting at once, check the logs for anonymous requests in the exposure window, and open the incident process.
- Check that the policy that denies public access applies to the subscription, so a fix in one account is not undone by a new account next week.

### Common mistakes

- Closing the exposure but never checking who accessed the data.
- Forgetting to rotate keys that may have been exposed.
- Fixing one container and leaving the account setting open.
- Writing no report, so the same mistake returns next quarter.

### Key ideas

- Anonymous reads in Azure need both the account setting and the container access level to allow them; turning the account setting off is the strongest guardrail.
- In AWS, S3 Block Public Access settings, at bucket or account level, stop buckets being made public.
- Find exposure with account and container listings and with Policy, Defender for Cloud and Access Analyzer.
- Logs must be on before the incident to show who accessed the data.
- After closing, rotate secrets, notify the right people, write the incident report and add a guardrail so it cannot recur.

### Key terms

- **Anonymous access**: reading data without signing in.
- **Public access level**: the container-level setting for anonymous reads.
- **Guardrail**: a control that prevents a mistake rather than reporting it afterwards.
- **Data exposure incident**: an event where data was reachable by people who should not have it.
- **Diagnostic logs**: records of requests made to a service, kept for investigation.

## Lesson 6: Disabling shared key access and using Entra-only auth

Every storage account is created with two **account keys**, long secret strings that each give complete control over everything in the account. They are convenient, which is why so many scripts, tools and connection strings use them. They are also the weakest part of storage security: whoever holds a key can read, write and delete every blob, file, queue and table, nothing records which person used it, and it never expires unless someone rotates it. This lesson explains how storage requests are authorised, how to find out what still depends on the keys, how to switch key access off safely, and what to use instead.

### Two ways to authorise a request

Every request to the data in a storage account must prove it is allowed. There are two main ways in Azure. With **Shared Key** authorisation, the client signs each request using an account key, and the service accepts it if the signature is right. With **Microsoft Entra** authorisation, the client signs in as a user, group, service principal or managed identity (module 14), obtains a token, and the service checks whether that identity has a suitable **data-plane role**, such as Storage Blob Data Reader or Storage Blob Data Contributor. Entra authorisation logs the identity of every caller and lets you remove one person's access without touching anyone else's. To protect a storage account with Conditional Access and multi-factor authentication (module 13), you must also disallow Shared Key, because a key request skips them. Microsoft recommends it.

It helps to remember the difference between the **management plane**, where you create and configure the account, and the **data plane**, where you read and write the contents. Roles such as Owner and Contributor act on the management plane. They do not by themselves let a user read blobs through Entra ID. They do, however, include the permission to list the account keys, so such a user can fall back on the key and read everything, which is one more reason keys are risky.

### What switching key access off does

The setting is called **Allow storage account key access** in the portal, or `allowSharedKeyAccess` in commands. When you set it to false, the account rejects every request authorised with an account key, with a 403 error saying that key-based authorisation is not permitted. The effects spread to shared access signatures from lesson 3: a **service SAS** and an **account SAS** are signed with the key, so they stop working too. A **user delegation SAS**, signed with Entra credentials, continues to work for blobs. Requests authorised through Entra ID are unaffected, provided the identity has a data role. Anonymous requests are a separate matter: they are controlled by the public access settings from lesson 5.

### Find out what depends on keys first

Switching keys off without checking is how a nightly job fails at 02:00 and nobody knows why. Before you change anything, find out who and what is using keys. Azure keeps two sources of evidence. **Metrics** show how many requests used each type of authorisation; in the account's Metrics view, you add the metric Transactions and filter by Authentication equal to Account Key or SAS. **Resource logs**, sent to a Log Analytics workspace through a diagnostic setting, tell you which clients made them. A query such as the one below lists the sources by address and application name:

```text
StorageBlobLogs
| where AuthenticationType in ("AccountKey", "SAS") and TimeGenerated > ago(7d)
| summarize count() by CallerIpAddress, UserAgentHeader, AccountName
| top 10 by count_ desc
```

The authentication types you will see are `AccountKey` for Shared Key, `SAS` for any kind of shared access signature, `OAuth` for Entra ID and `Anonymous`. Logging must be on before you can run this, so enable it a week or two ahead and watch the patterns. Each source you find becomes a small project: move it to a managed identity or a user account with a data role.

### Things that commonly break

A few popular uses of keys need extra planning. Old scripts and applications that carry a **connection string** with the key in it must be changed to use identity-based sign-in. Backup and copy tools may need to be reconfigured. Microsoft's documentation lists the Azure portal, AzCopy, Storage Explorer, PowerShell and the CLI as tools that can use Entra authorisation, but Storage Explorer cannot for file shares. Mounting an **Azure Files** share normally uses the account key, and by default the Azure portal itself uses Shared Key to browse file shares, so Microsoft advises either setting up identity-based access for files first, moving file shares to a separate account, or not applying the setting to accounts that serve Azure Files. Azure Cloud Shell stores its files in a file share, and those files become inaccessible if Shared Key is disallowed on that account. Several Azure services also communicate with storage using Shared Key and stop working with it off, so read the documentation for each service before you change an account that other services share.

### Doing it and enforcing it

When the logs show no remaining key or SAS users that you cannot account for, switch the setting off:

```bash
az storage account list \
  --query "[?allowSharedKeyAccess!=false].{name:name, group:resourceGroup}" --output table
az storage account update --name stshopdata --resource-group rg-shop \
  --allow-shared-key-access false
```

The first command lists accounts where the setting is not false, which includes accounts where it has never been set: the property has no value until you set it, and an empty value allows keys. The second turns it off for one account. Then give identities their data roles, and test with the signed-in identity:

```bash
az role assignment create --assignee <principal-id> \
  --role "Storage Blob Data Contributor" \
  --scope /subscriptions/<sub-id>/resourceGroups/rg-shop/providers/Microsoft.Storage/storageAccounts/stshopdata
az storage blob list --account-name stshopdata --container-name invoices --auth-mode login
```

To keep new accounts in line, assign the built-in Azure Policy **Storage accounts should prevent shared key access** (module 57). Start with the Audit effect to see which accounts fail, then change it to Deny once you have fixed them; a policy change can take up to 30 minutes to apply.

### The same principle in AWS

AWS has the same weak point: long-lived access keys belonging to IAM users. The better pattern is to let applications and people use **IAM roles**, which hand out temporary credentials that expire on their own, and to find old keys with the IAM credential report and IAM Access Analyzer so that they can be removed. The principle is identical: identity-based, temporary, attributable access instead of a permanent shared secret. A simple test of progress in either cloud is the number of long-lived keys that still exist and the number of identities that can use them, which should fall steadily towards zero.

### In practice

- Plan the change for the shop's data account. Enable diagnostic logging, wait a week, and run the query above. Say it shows three sources: a nightly invoice export script, a backup tool and a developer's laptop. You move the script to a managed identity with Storage Blob Data Contributor, reconfigure the backup tool to use Entra authentication, and ask the developer to use `--auth-mode login`.
- On the day, switch the setting off, then check that the three jobs still run and that a request with `--auth-mode key` now fails with an error. Record the date, the dependants you moved and the rollback step (setting the property back to true) in the ticket.
- Because the keys were shared widely before, rotate them as well. Switching off key access makes them useless, but if you ever turn it back on, the old keys would work again.

### Common mistakes

- Switching keys off without checking the logs, then breaking a production job at night.
- Assuming Owner or Contributor is enough to read blobs.
- Forgetting that SAS tokens signed with the account key stop working too.
- Leaving old connection strings in scripts, pipelines and documents.
- Turning the setting off but never rotating the keys that were already shared widely.

### Key ideas

- Account keys give unlimited, untraceable access; Entra authorisation is attributable, revocable and works with Conditional Access.
- Setting `allowSharedKeyAccess` to false rejects Shared Key requests, service SAS and account SAS; user delegation SAS and Entra requests keep working.
- Use metrics and storage logs to find which clients still use keys or SAS before you switch off.
- Azure Files, Cloud Shell and some Azure services use keys by default and need a plan.
- Give identities data-plane roles, enforce the rule with Azure Policy, and rotate keys that were widely shared.
- In AWS, prefer IAM roles with temporary credentials over long-lived access keys.

### Key terms

- **Account key**: a secret that gives full control of a storage account.
- **Shared Key authorisation**: signing requests with an account key.
- **Data-plane role**: an Azure role that grants access to the data inside a service.
- **User delegation SAS**: a temporary link signed with Entra credentials instead of an account key.
- **Connection string**: a text setting that holds an address and credentials, often an account key, for an application.
