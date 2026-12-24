# Module 61: Key Vault and Secrets Management

Passwords, API keys, connection strings and certificates are the keys to everything else in the cloud. When they sit in source code, config files or chat messages, anyone who sees them can use them. This module teaches how to keep them in a managed vault: what Azure Key Vault holds, how to create and lock one down, how to let applications read secrets without a password of their own, how to rotate them, and how to see who used them. AWS Secrets Manager and AWS KMS are covered alongside.

## Lesson 1: Secrets, keys and certificates

Every application has things it must keep private in order to work. A web app needs the password for its database. A payment integration needs an API key from the payment provider. A website needs a TLS certificate and the private key that goes with it. Together these are often called **secrets** in everyday speech, but a cloud vault treats them as three different kinds of object. Knowing which is which decides how you store, use and protect each one, and it is the vocabulary you need before the rest of this module makes sense.

### The problem a vault solves

Picture a small company, Contoso, whose payroll web app talks to a database. The developer who built it needs the database password somewhere, so the quickest option is to type it into a configuration file and commit that file to Git. Now the password is on every developer's laptop, in the build server, in backups of the repository, and in the Git history for good. If a contractor's laptop is stolen or the repository is ever shared by mistake, the database is exposed. Changing the password later is painful, because nobody is sure which copies exist or which programs use it.

A **key vault** is a service built to remove that mess. It is a protected store that holds sensitive values in one place, only hands them to callers who prove who they are and are allowed to ask, records every request, and lets you replace a value without hunting through files. Azure calls its service **Azure Key Vault**. The idea is that applications no longer carry secrets around: they ask the vault when they need one.

### Three kinds of object

Key Vault stores secrets, keys and certificates, and the difference is about what the vault does for you.

A **secret** is any small value you need to read back later: a password, an API key, a connection string. The vault treats it as an opaque block of text up to 25 KB. You store it, and an authorised caller reads it back unchanged. Nearly everything an application "needs a password for" is a secret.

A **key** is a cryptographic key, used to encrypt and decrypt data or to sign and verify it. Keys behave differently from secrets, because the point is that the key never leaves the vault. Your application does not download it; it sends data to the vault and asks it to encrypt, decrypt, sign or verify. Because the key material stays inside, a stolen application cannot walk away with it. Keys can be protected by software (the Standard tier) or by a **hardware security module**, or **HSM**, which is a tamper-resistant device built to hold keys (the Premium tier). Azure Managed HSM is a separate, dedicated service for customers who need a single-tenant HSM.

A **certificate** is an X.509 certificate, the kind that proves a website's identity to browsers, together with its private key. What the vault adds is a lifecycle. It can create a certificate or request one from a certificate authority, track when it expires and renew it before then. Behind the scenes, creating a certificate also creates a linked key and a linked secret holding the same material, which is how a web server can read the certificate with a secret-reading permission.

A quick way to sort a real list: the payroll database password is a secret, the key that encrypts a virtual machine's disk is a key, and the TLS certificate for `payroll.contoso.example` is a certificate.

### Versions and names

Every object in a vault is **versioned**. When you set a secret that already exists, the vault does not overwrite it. It creates a new version and makes that the current one, while the older version stays until you disable or delete it. Applications that ask for the secret by name get the latest version. Applications can also ask for a specific version, which is useful when you need to roll back after a bad change.

The vault itself has a name that becomes part of its web address. A vault called `kv-payroll-prod` is reached at `https://kv-payroll-prod.vault.azure.net`. Because that address is public DNS, vault names are globally unique across Azure and must be 3 to 24 characters long. That is why teams adopt a naming pattern, for example the prefix `kv`, the application, then the environment.

### How the other cloud providers map

AWS splits the same jobs across several services. **AWS Secrets Manager** stores secrets and can rotate them on a schedule. **AWS Key Management Service (KMS)** manages encryption keys and performs encryption operations for you without handing out the key. **AWS Certificate Manager** issues and renews certificates for use with AWS services. For plain configuration values and cheap secret storage, Systems Manager Parameter Store is a lower-cost option. The ideas carry over directly, so what you learn about Key Vault will help you read AWS documentation too.

### What not to do

Do not put secrets in source code, container images, wiki pages, tickets or chat. Git history keeps a value forever even after you delete the line that contained it, so a secret that was ever committed must be treated as leaked, replaced with a new value, and moved into the vault. Also do not use the vault as a general file store or a place for ordinary settings. It is built for small, sensitive values, and it has request limits that bulk use will hit.

### In practice

- Sort a list of items into the right object type before you create anything: a database password (secret), the key that encrypts a disk (key), the TLS certificate for `app.example.com` (certificate).
- Search a repository for secrets that should not be there before you move them. This command prints the patch for every commit and keeps only lines that mention common secret names, so each hit is a line you must investigate:

```bash
git log -p | grep -i -E "password|secret|apikey|connectionstring" | head
```

- Treat any secret found in code as leaked. Move it into the vault and rotate it, because the old value is still in history.

### Common mistakes

- Putting a secret in an environment variable in a template or pipeline file that is committed to Git.
- Using a secret when a managed identity (module 14) would remove the need for one.
- Using the vault for large files or ordinary configuration.
- Sharing one secret across many applications, so rotating it breaks all of them at once.

### Key ideas

- A secret is a small private value the vault returns to authorised callers; a key stays inside the vault, which does the cryptographic work for you; a certificate is a managed X.509 certificate with a lifecycle.
- Every object is versioned, and asking by name returns the latest version.
- Vault names are globally unique, 3 to 24 characters, and form the vault's web address.
- AWS equivalents are Secrets Manager, KMS and Certificate Manager.
- A secret that was ever in source code is leaked and must be replaced.

### Key terms

- **Secret**: a small private value such as a password or API key.
- **Key**: a cryptographic key that stays in the vault and performs operations for you.
- **Certificate**: a managed X.509 certificate with a private key and lifecycle.
- **HSM**: a hardware security module, a tamper-resistant device that holds keys.

## Lesson 2: Creating and securing a key vault

Creating a vault takes one command, but a vault is only worth having if it is created with the right protections and cannot be reached from anywhere on the internet. Because it will hold the most sensitive values you own, mistakes here are costly. This lesson walks through the choices that matter: protection against deletion, how permissions work, who is allowed to connect, and how to organise vaults.

### Protection against deletion

Imagine an administrator deleting the wrong vault at the end of a long day, or an attacker with stolen credentials deleting a vault to cause an outage. If deletion were instant and permanent, the keys that encrypt your data would be gone and so would the data. Key Vault guards against this with two features.

**Soft delete** means a deleted vault or object is not removed at once. It moves into a deleted state and stays recoverable for a retention period of 7 to 90 days, with 90 as the default. Soft delete is on for every new vault and cannot be switched off. You choose the retention period when the vault is created, and it cannot be changed afterwards. While an object is soft-deleted you cannot create another with the same name, so a deleted vault keeps its name reserved until the period ends.

**Purge protection** goes one step further. Without it, a user holding the purge permission can permanently remove a soft-deleted vault straight away. With purge protection on, nobody can, not even an administrator, until the retention period has passed. Turn it on for production vaults, especially any that hold keys used to encrypt other services, because many Azure services require it. The catch is that it cannot be turned off once enabled, and it keeps the vault's name reserved, so avoid it on throw-away test vaults.

### Who may do what: the two planes

Key Vault separates two kinds of operation. The **management plane** (Microsoft calls it the control plane) is where you manage the vault itself: create it, delete it, change its settings, set tags. The **data plane** is where you work with what is inside: read a secret, create a key, sign with it. They have separate permissions.

This catches almost every beginner. You create a vault, open it in the portal and see "You are unauthorized to view these contents". Being the Owner of the vault, a management-plane role, does not allow you to read its secrets. You must also hold a data-plane role. The reason is deliberate: the people who run your cloud should not automatically be able to read your passwords.

Data-plane permissions can be given in two ways. The older way is a vault **access policy**, a list inside each vault. The recommended way is **Azure role-based access control (RBAC)**, the same permission system you used in module 11, with built-in roles such as **Key Vault Administrator** (all data operations), **Key Vault Secrets Officer** (manage secrets), **Key Vault Secrets User** (read secret values) and **Key Vault Reader** (see metadata but not values). RBAC gives you one permission model for all of Azure, works at the scope of a vault or even a single secret, and works with Privileged Identity Management (module 15). Microsoft has made RBAC the default for newly created vaults from Key Vault API version 2026-02-01, but older tools and templates still create vaults that use access policies, so state it explicitly in your commands so the result does not depend on the version. Note that switching an existing vault to RBAC makes its old access policies stop working, which can break applications until equivalent roles are assigned.

### Who may connect: the network

By default a vault has a public address that anyone on the internet can try to reach. They still need to authenticate, but "needs a password anyway" is weak comfort for your most sensitive store. Use the vault's **firewall** to allow only named IP addresses or virtual network subnets, or switch public access off and reach the vault through a **private endpoint**, which gives the vault a private IP address inside your own network (module 37). The setting `--bypass AzureServices` lets trusted Microsoft services, such as backup, still reach a vault that is otherwise closed.

### How many vaults

Microsoft's guidance is one vault per application per environment, such as `kv-payroll-dev` and `kv-payroll-prod`, with roles assigned at the vault scope. A single shared vault for everyone means one wrong permission exposes everything, one noisy application can exhaust the request limit for all, and the audit log is hard to read. Separate small vaults keep access, logging and the damage from a mistake contained. It also makes clean-up simple: when the payroll app is retired, you delete its vaults and nothing else is touched. Roles assigned on individual secrets are possible, but Microsoft recommends them only for narrow cases, such as one secret shared by two applications, because they are hard to review. If two teams need to be kept apart, give them separate vaults, since anyone who can manage a vault's network and settings can affect everything inside it.

### The same job on AWS

In AWS, a secret lives in a Region. Who may read it is controlled by IAM policies (module 12) and, optionally, a resource policy on the secret itself. Secrets are encrypted with a KMS key, and if you use a customer managed key, that key's own policy must also allow the caller, or reads fail even though the IAM policy looks right. This double check is a common source of confusing "access denied" errors for people who know IAM well but forget that the key is a separate resource with its own rules. A secret encrypted with the default AWS managed key avoids the second policy, at the cost of less control over who can use the key and no way to share the secret with another account.

### In practice

- Create a production vault with RBAC and purge protection, then give yourself a data role. The first command creates it; `az keyvault show` finds its resource ID, which the role assignment uses as its scope:

```bash
az keyvault create --name kv-payroll-prod --resource-group rg-payroll \
  --location uksouth \
  --enable-rbac-authorization true \
  --enable-purge-protection true \
  --retention-days 90

KV_ID=$(az keyvault show --name kv-payroll-prod --query id --output tsv)
az role assignment create --assignee "admin@contoso.example" \
  --role "Key Vault Administrator" --scope "$KV_ID"
```

- Close the vault to the internet and allow one trusted address. After this, a request from anywhere else fails with a forbidden error even for an administrator:

```bash
az keyvault update --name kv-payroll-prod --default-action Deny --bypass AzureServices
az keyvault network-rule add --name kv-payroll-prod --ip-address 203.0.113.10/32
```

- Create an AWS secret from a local JSON file holding the login, and remember to delete the file afterwards:

```bash
aws secretsmanager create-secret --name prod/payroll/db \
  --description "Payroll database login" \
  --secret-string file://db-secret.json
```

### Common mistakes

- Leaving the vault open to all networks because it "needs authentication anyway".
- Forgetting to give yourself a data role, then wondering why the portal shows "You are unauthorized to view these contents".
- Enabling purge protection on a throw-away test vault, which then keeps its name reserved for the retention period.
- Putting every application's secrets in one big shared vault.

### Key ideas

- Soft delete is always on and keeps deleted vaults and objects for 7 to 90 days; purge protection stops early permanent deletion and cannot be undone.
- The management plane manages the vault; the data plane reads and writes its contents; Owner does not grant data access.
- Prefer Azure RBAC over access policies, and assign roles at the vault.
- Restrict network access with the firewall or a private endpoint.
- Use one vault per application and environment.

### Key terms

- **Soft delete**: keeps deleted vaults and objects recoverable for a retention period.
- **Purge protection**: blocks permanent deletion until the retention period ends.
- **Data plane**: the operations that read and write the vault's contents, separate from managing the vault itself.
- **Private endpoint**: a private IP address inside your network for reaching a service.

## Lesson 3: Giving apps access

You have a vault with secrets in it. Now the application needs to read them, and this is where many designs quietly fail. If the application must present a password to open the vault, you have only moved the problem: the password that unlocks the vault now sits in the app's configuration, exactly where you did not want a secret. The way out is to give the application an identity that Azure vouches for, so there is no stored credential at all.

### Managed identities remove the first secret

A **managed identity** is an identity in Microsoft Entra ID that belongs to an Azure resource, such as a web app, a virtual machine or a function (module 14). Azure creates it, stores its credentials where you cannot see them, and rotates them automatically. When code running on the resource wants a token, it asks a local endpoint provided by the platform, and Azure hands one back because the request came from that resource. Your code never sees a password, and nobody can copy one out of a config file because none exists.

Compare two ways the payroll web app could read its database password. With a client secret, the app needs an ID and a secret string in its settings, and that string must be rotated and protected like any other. With a managed identity, the app needs nothing stored. You switch the identity on, grant it a role on the vault, and the app calls the vault with a token the platform supplies. Whenever the choice exists, managed identity wins.

### Granting the identity only what it needs

Having an identity is not the same as having access. The identity starts with no permissions, and you grant them with a role assignment, as with any other user or service. The principle is **least privilege**: give the identity only what the job needs, at the smallest scope that works. An app that reads secrets should get **Key Vault Secrets User**, which reads secret values and does nothing else. An app that encrypts data with a key needs **Key Vault Crypto User**. A tool that renews certificates might need **Key Vault Certificates Officer**. Giving the app Key Vault Administrator, or Contributor on the subscription, would let a bug or an attacker who takes over the app read, change or delete far more than it should.

After you create a role assignment, allow a few minutes. Role changes take time to apply, and a test run seconds later will fail with a forbidden error even though the setup is right.

### Reading secrets from the app

There are two ways an app can get a secret. The first is in code: the app uses an Azure SDK, authenticates with its managed identity, and calls the vault's address to fetch the secret by name. The second needs no code change on **App Service** and **Azure Functions**: a **Key Vault reference**. Instead of the real value, you put a special string in the app setting, such as `@Microsoft.KeyVault(SecretUri=https://kv-payroll-prod.vault.azure.net/secrets/db-password/)`. When the app starts, the platform sees the reference, calls the vault using the app's managed identity, and gives your code the real value as if it were an ordinary setting. Other services, such as virtual machines, Azure Kubernetes Service and Container Apps, can also use a managed identity to call Key Vault.

One design choice matters later. If the app reads the secret once at startup, a changed secret is not picked up until the app restarts. A Key Vault reference that names no version is refreshed by App Service about every 24 hours, and any change to the app's configuration restarts the app and fetches the referenced values again, so a new secret version can take up to a day to arrive unless you force it. If you rotate often, read on demand or refresh on a timer, so a new value reaches the app without an outage.

### The same pattern on AWS

AWS uses an **IAM role** attached to the workload. A Lambda function, ECS task or EC2 instance assumes the role automatically and receives short-lived credentials. The role's policy allows `secretsmanager:GetSecretValue` on that one secret, plus `kms:Decrypt` on the key if the secret uses a customer managed key. The ideas map one to one: identity attached to the resource, narrow permission, no stored password. The credentials the role provides are temporary and are refreshed by the platform, so there is nothing to leak from a configuration file. If a role is allowed to read every secret in the account, it has the same problem as an over-broad Azure role, so name the secret in the policy rather than using a wildcard, or at least limit the policy to a naming prefix such as `prod/payroll/`.

### What to check when it does not work

When an app cannot read a secret, work through it in order. Is the managed identity switched on? Does its role assignment exist on the vault, with the right role? Has a few minutes passed? Does the vault's firewall allow the app's network, or is the app calling from an address the firewall blocks? Is the secret's name spelled right, including in the reference string? The vault's audit log, covered in lesson 5, shows the exact result of each attempt and usually points straight at the cause.

### In practice

- Give a web app an identity and let it read secrets from the vault. The first command switches the identity on, the second reads its ID, and the third grants it the read-only role:

```bash
az webapp identity assign --name app-payroll-prod --resource-group rg-payroll

PRINCIPAL_ID=$(az webapp identity show --name app-payroll-prod \
  --resource-group rg-payroll --query principalId --output tsv)

az role assignment create --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope "$KV_ID"
```

- Store a secret and point an app setting at it. Your own role needs to allow writing secrets, such as Key Vault Secrets Officer or Administrator:

```bash
az keyvault secret set --vault-name kv-payroll-prod --name db-password --file db-password.txt

az webapp config appsettings set --name app-payroll-prod --resource-group rg-payroll \
  --settings "DB_PASSWORD=@Microsoft.KeyVault(SecretUri=https://kv-payroll-prod.vault.azure.net/secrets/db-password/)"
```

- Check that the setting resolves. In the portal, the app setting shows a green tick for a working reference.

### Common mistakes

- Giving the app a broad role such as Key Vault Administrator or Contributor on the whole subscription.
- Typing the secret on the command line with `--value`, which is saved in shell history. Read it from a file or a prompt, then delete the file.
- Using a client secret to authenticate to the vault when a managed identity is available.
- Forgetting that role assignments take a few minutes to apply, then assuming the setup is broken.

### Key ideas

- A managed identity lets an app authenticate to the vault with no stored credential.
- Grant the identity the narrowest role at the smallest scope; Key Vault Secrets User only reads secrets.
- Key Vault references let App Service and Functions read vault secrets into settings with no code change.
- On AWS, attach an IAM role that allows reading one secret, and decrypting with its key if needed.
- Apps that read secrets only at startup need a restart to see a new value.

### Key terms

- **Managed identity**: an Azure-managed identity for a resource, with no password to store.
- **Key Vault reference**: an app setting that points at a vault secret and is resolved by the platform.
- **Least privilege**: giving only the permissions needed for the job.
- **Principal**: a user, group or service that can be given permissions.

## Lesson 4: Rotation and expiry

A secret that never changes stays valuable to an attacker for years. A password copied by a former employee, or captured in an old backup, works as long as nobody replaces it. **Rotation** limits that window: if secrets change regularly, a leaked value soon stops working. This lesson explains how to rotate safely, because a careless rotation causes outages, and what Azure and AWS can do automatically.

### Why rotate, and when

Rotate on a schedule, for example every 90 days, and immediately after any suspected leak or when someone who had access leaves. A schedule limits the damage from leaks nobody noticed. An immediate rotation is the response to one you did notice, and a known leak should never wait for the next scheduled date.

Rotation is also a test. A team that rotates often finds out which applications cannot cope with a new value long before an emergency forces it. A team that has never rotated a secret usually discovers during an incident that nobody knows everything that depends on it.

### Safe rotation uses two valid credentials

The usual mistake is rotating in one step: change the password in the vault and in the database at the same moment. Between those two moments, and until every application has fetched the new value, something is using the wrong password and fails. The safe method overlaps the old and the new. Many services make that easy by offering two credentials, such as a primary and secondary key. Say the payroll app talks to a partner service that has two API keys. The steps are:

1. Create a new key in the partner service, so both the old and the new work.
2. Store the new value as a new version of the secret in the vault.
3. Make sure every application has picked up the new version, restarting those that read at startup.
4. Check the audit log to confirm nothing is still using the old key.
5. Delete or disable the old key.

If the system has only one credential slot, such as a database login, a common approach is to alternate between two accounts, so one is always valid while the other is changed.

### Expiry dates and reminders

Every secret and certificate can have an **expiry date**. It does not always stop the value working, but it makes the deadline visible and lets you build alerts. Vault events can be sent through **Event Grid**, and one of them, `Microsoft.KeyVault.SecretNearExpiry`, fires 30 days before a secret's expiry. Keys and certificates have matching events, and you must subscribe to them on the vault to receive them. Connect it to an action group, a Logic App or an Azure Function (module 48) that opens a ticket, tells the owner, or even performs the rotation. An expiry date with no alert on it only tells you when the outage will start.

### What can be automatic

Keys in Key Vault can have a **rotation policy** that creates a new version on a schedule, for example 90 days after creation. Services that use a customer managed key, such as disk encryption, can then pick up the new version. Certificates from a supported certificate authority can renew themselves, according to a policy that says to renew a number of days before expiry or at a percentage of lifetime. Secrets are harder, because the vault cannot know how to change a password inside someone else's system, so rotation of a secret usually needs code or a function you provide.

AWS goes further here. **AWS Secrets Manager** can rotate a secret on a schedule by calling a Lambda function, and for supported databases it provides ready-made rotation functions, so it can change the password in both the database and the secret. **AWS KMS** can rotate customer managed symmetric encryption keys automatically, by default once a year and at a period you choose between 90 and 2,560 days, keeping the older key material so data encrypted earlier can still be decrypted.

### Rotating a database password in practice

Database logins show why secrets are harder than keys. Suppose the payroll app logs in to its database as `payroll_app`. To rotate, you cannot just store a new string in the vault: the database must be told the new password, and the app must learn it, and the two must happen without a gap. A common design uses two database accounts, `payroll_app_a` and `payroll_app_b`. The vault always holds the credentials of the one currently in use. A rotation job, which could be an Azure Function triggered by the near-expiry event, changes the password of the idle account, writes it to the vault as a new secret version, and switches the "current" pointer. Apps that read on demand move over within minutes, and the previous account stays valid until the next cycle, which gives slow apps time to catch up. Test this in a non-production environment first, with the app running, because a rotation script that has never run under load is a likely cause of an outage.

### Do not rotate what you can remove

The best secret is one that does not exist. A managed identity has no password to rotate, and short-lived tokens expire in minutes by themselves. Where a design can use them, it replaces a recurring chore and a recurring risk with nothing at all. Ask of every secret in the vault whether it could be removed: can the database use Microsoft Entra authentication, can the storage account be reached with a managed identity instead of an account key? Each yes shortens the list you have to rotate.

### In practice

- Set an expiry on a secret when you create it, then list what expires soon. The `--query` expression picks just the name and expiry columns so the table is easy to scan:

```bash
az keyvault secret set --vault-name kv-payroll-prod --name partner-api-key \
  --file partner-api-key.txt --expires 2027-06-30T00:00:00Z

az keyvault secret list --vault-name kv-payroll-prod \
  --query "[].{name:name, expires:attributes.expires}" --output table
```

- Turn on automatic rotation for a key, using a policy file. This one creates a new version 90 days after creation and sets each version to expire two years after it is made:

```bash
cat > rotation-policy.json <<'JSON'
{
  "lifetimeActions": [
    { "trigger": { "timeAfterCreate": "P90D" }, "action": { "type": "Rotate" } }
  ],
  "attributes": { "expiryTime": "P2Y" }
}
JSON
az keyvault key rotation-policy update --vault-name kv-payroll-prod \
  --name disk-key --value @rotation-policy.json
```

- Rotate an AWS secret every 30 days (the command also starts one rotation straight away) and turn on automatic rotation of a KMS key, which happens yearly unless you set `--rotation-period-in-days`:

```bash
aws secretsmanager rotate-secret --secret-id prod/payroll/db \
  --rotation-lambda-arn arn:aws:lambda:eu-west-2:111122223333:function:rotate-db \
  --rotation-rules AutomaticallyAfterDays=30
aws kms enable-key-rotation --key-id 1234abcd-12ab-34cd-56ef-1234567890ab
```

`enable-key-rotation` takes the key ID or the full key ARN, not an alias name such as `alias/payroll-data`. Look the ID up first with `aws kms describe-key --key-id alias/payroll-data`, which does accept an alias.

### Common mistakes

- Rotating the secret in the vault but not updating the database or API that must accept the new value.
- Replacing the old credential before every app has switched over.
- Setting an expiry and never alerting on it, so the secret lapses in production.
- Rotating on a schedule but ignoring the one case that matters: a known leak needs rotation now.

### Key ideas

- Rotate on a schedule and at once after a leak or a departure.
- Rotate with two valid credentials in overlap: add the new one, move every app over, then remove the old one.
- Expiry dates and Event Grid near-expiry events turn a hidden deadline into an alert.
- Key Vault can rotate keys and renew certificates automatically; secrets usually need your own function, while AWS Secrets Manager can automate this with Lambda.
- Managed identities and short-lived credentials leave nothing to rotate.

### Key terms

- **Rotation**: replacing a credential with a new one on a schedule or after an incident.
- **Expiry date**: the date after which a secret or certificate should no longer be used.
- **Rotation policy**: a rule that tells a vault when to create a new key version.
- **Key material**: the actual bytes of a cryptographic key.

## Lesson 5: Auditing access

A vault that holds your most valuable secrets also needs a record of who used them. When something goes wrong, such as a leaked password or a suspicious login, the first questions are who read that secret, when, from where, and was it normal. Auditing answers them afterwards and, with alerts, can warn you while it is happening. The trap is that Key Vault does not keep this record unless you switch it on.

### Turning the log on

Key Vault does not store a history of reads by default. You create a **diagnostic setting** (module 47) on the vault that sends the **AuditEvent** log category somewhere you can query it: a Log Analytics workspace, a storage account or an Event Hub. Choose Log Analytics if you want to search and alert on it, and a storage account if you mainly need to keep a long, cheap archive. Until you do this, a question like "who read the database password last Tuesday?" has no answer.

Each audit record shows the operation, such as `SecretGet` or `SecretSet`, the identity that made the call, the IP address it came from, the result and the time. The result matters as much as the operation: a stream of refused requests is as interesting as a successful one.

### Asking useful questions with KQL

Once logs are in Log Analytics you query them with **KQL**, the Kusto Query Language (module 49). A query reads like a pipeline: start with a table, then filter and summarise step by step. Useful questions include who read a given secret in the last day, which callers were refused, and which identities appear for the first time. The first counts reads grouped by caller; the second filters on failures. Be careful reading the results: a normal application reads its secrets at startup, so a few reads from its own address is expected, while a burst of reads from an address you do not recognise is not.

### Alerting on what looks wrong

Logs nobody reads do not protect anything. Turn the questions you care about into alert rules (module 48): a sudden jump in `SecretGet` calls, access from an address outside your network, or repeated results with a `Forbidden` status, which may be someone probing for access. Keep the alerts few and meaningful, or they get ignored.

The vault's own log covers data-plane actions. Management actions, such as someone being given a role on the vault, appear in the **Azure activity log**. Look at both: an attacker who cannot read secrets directly may first give themselves a role.

### Protecting the record itself

An audit log is only useful if it cannot be quietly changed. Send it to a workspace or storage account that application administrators cannot edit, set a retention period that covers how long you need to investigate (some regulations specify one), and consider an immutable storage setting for the archive. A log stored beside the thing it audits, with the same people able to delete it, will not help in the incident where it matters most. A common arrangement is a central logging subscription owned by the security team, where vault logs from every application arrive and where only that team can change retention or delete data. Application teams can then read their own logs but cannot erase the evidence.

### Following one suspicious read

Suppose an alert fires: `SecretGet` on `db-password` came from an address nobody recognises. Work through it step by step. First, find the caller in the audit record: is it an application's identity or a person? If it is a known app identity, the address may mean the app is running somewhere unexpected, or its identity has been misused. Second, look at what else that identity did in the activity log and in the vault log around the same time, such as listing every secret, which suggests someone exploring. Third, check the role assignments to see how it got access. Fourth, whatever the answer, treat the secret as exposed: rotate it using the safe method from lesson 4, then remove or fix the access that allowed the read. The log turned a vague worry into a short list of facts, and that is exactly its purpose.

### Reviewing who has access

Auditing is also a regular check on permissions. On a schedule, list who holds data roles on each vault and remove those who no longer need them: people who changed teams, projects that ended, test identities. Old role assignments are quiet, easy to forget and exactly what an attacker hopes to find. Pay particular attention to roles given to individual people rather than groups, to anyone with a role that can change permissions, and to identities whose names nobody recognises. Many teams run this review every quarter and record who signed it off, which is also the kind of evidence an auditor asks for.

### Auditing on AWS

On AWS, every Secrets Manager and KMS call is recorded as an event in **AWS CloudTrail**, the service that logs API calls in an account. You can look up who called `GetSecretValue` on a secret or `Decrypt` with a key, and use CloudWatch (module 47) to alert on the results. As on Azure, the point is to make sure the trail is switched on, kept somewhere safe, and actually looked at. An organisation trail, which records events for every account in one place, makes this easier than relying on each team to configure its own. The events show the calling identity, the source address and the time, just as in Azure, so the same questions apply: was this caller expected, was the address normal, and did anyone ask for far more secrets than usual?

### In practice

- Send a vault's audit logs to a Log Analytics workspace. The `--logs` value enables the AuditEvent category:

```bash
az monitor diagnostic-settings create --name kv-audit \
  --resource "$KV_ID" \
  --workspace "<log-analytics-workspace-resource-id>" \
  --logs '[{"category":"AuditEvent","enabled":true}]'
```

- Find who read secrets in the last day, and with what result. Each output row is one caller and result, so an unexpected caller or a large count stands out:

```kusto
AzureDiagnostics
| where ResourceProvider == "MICROSOFT.KEYVAULT"
| where OperationName == "SecretGet"
| where TimeGenerated > ago(1d)
| summarize reads = count() by CallerIPAddress, identity_claim_appid_g, ResultSignature
| order by reads desc
```

- Look for AWS reads in CloudTrail:

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=GetSecretValue \
  --max-results 20
```

- List who holds data roles on the vault:

```bash
az role assignment list --scope "$KV_ID" --output table
```

### Common mistakes

- Assuming the vault logs everything by default.
- Sending the logs to the same vault or subscription an attacker could also tamper with, with no retention period.
- Collecting the logs but never creating an alert or a review.
- Leaving old role assignments after an employee or project has gone.

### Key ideas

- A vault logs data-plane activity only after you create a diagnostic setting for the AuditEvent category.
- Each record shows the operation, caller, source address, result and time.
- Query the logs with KQL and turn the important questions into alerts.
- The activity log shows management actions such as role changes; check both.
- Keep logs where they cannot be edited, retain them long enough, and review role assignments regularly.
- On AWS, CloudTrail records Secrets Manager and KMS calls.

### Key terms

- **AuditEvent**: the Key Vault log category that records data-plane operations.
- **Diagnostic setting**: a rule that sends a resource's logs and metrics to a destination.
- **CloudTrail**: the AWS service that records API calls in an account.
- **KQL**: Kusto Query Language, used to query Azure logs.
