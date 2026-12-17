# Module 52: Key Vault and Secrets Management

Passwords, API keys, connection strings and certificates are the keys to everything else in the cloud. When they sit in source code, config files or chat messages, anyone who sees them can use them. This module teaches how to keep them in a managed vault: what Azure Key Vault holds, how to create and lock one down, how to let applications read secrets without a password of their own, how to rotate them, and how to see who used them. AWS Secrets Manager and AWS KMS are covered alongside.

## Lesson 1: Secrets, keys and certificates

Key Vault stores three kinds of object. Knowing which is which decides how you store, use and protect each one.

### Key ideas
- A **secret** is any small value you must keep private: a password, API key or connection string. Key Vault stores it as an opaque value (up to 25 KB) and returns it to authorised callers.
- A **key** is a cryptographic key used to encrypt, decrypt, sign or verify. The key itself stays in the vault, and you ask the vault to do the operation. Software-protected keys are in the Standard tier, and HSM-protected keys are in Premium. Azure Managed HSM is a separate, dedicated service.
- A **certificate** is an X.509 certificate with its private key and a lifecycle: Key Vault can create, renew and track expiry of it. Behind the scenes, a certificate also creates a linked key and secret.
- Each object is **versioned**. Setting a secret again creates a new version, and the old one remains until you disable or delete it.
- Vault names are globally unique, 3 to 24 characters.
- The AWS mapping: **AWS Secrets Manager** stores secrets (and can rotate them), **AWS KMS** manages encryption keys, and **AWS Certificate Manager** handles certificates. Systems Manager Parameter Store can hold simple configuration values and secrets at lower cost.
- Do not put secrets in source code, container images, wiki pages, tickets or chat. Git history keeps them forever, even after you delete the line.

### In practice
- Sort a list of items into the right object type: a database password (secret), the key that encrypts a disk (key), the TLS certificate for `app.example.com` (certificate).
- Search a repository for secrets that should not be there before you move them:

```bash
git log -p | grep -i -E "password|secret|apikey|connectionstring" | head
```

- Treat any secret found in code as leaked. Move it into the vault and rotate it, because the old value is still in history.

### Common mistakes
- Putting a secret in an environment variable in a template or pipeline file that is committed to Git.
- Using a secret when a managed identity (module 14) would remove the need for one.
- Using the vault for large files or ordinary configuration.
- Sharing one secret across many applications, so rotating it breaks all of them at once.

### Key terms
- **Secret**: a small private value such as a password or API key.
- **Key**: a cryptographic key that stays in the vault and performs operations for you.
- **Certificate**: a managed X.509 certificate with a private key and lifecycle.
- **HSM**: a hardware security module, a tamper-resistant device that holds keys.

## Lesson 2: Creating and securing a key vault

A vault only helps if it is created with the right protections and cannot be reached from anywhere.

### Key ideas
- **Soft delete** keeps a deleted vault or object recoverable for a retention period of 7 to 90 days. It is on by default and cannot be turned off.
- **Purge protection** stops anyone, even an administrator, permanently deleting a vault or object before the retention period ends. Turn it on for production. Once enabled, it cannot be disabled.
- Use **Azure RBAC** for the vault's data plane instead of the older access policies. RBAC gives one permission model across Azure (module 11), supports scopes down to a single secret, and works with Privileged Identity Management (module 15).
- Creating a vault does not give you permission to read its secrets. Management-plane roles such as Owner do not allow data access, so you must assign yourself a data role such as **Key Vault Administrator**.
- Restrict **network access** with the vault firewall, or disable public access and use a **private endpoint** (module 33).
- Use **one vault per application and environment** (for example `kv-payroll-prod`), so access, logging and blast radius stay small.
- In AWS, secrets live in a Region. Access is controlled by IAM policies (module 12) and optionally a resource policy on the secret. A customer managed KMS key encrypts the secrets, and its own key policy has to allow it.

### In practice
- Create a vault with RBAC and purge protection, and give yourself data access:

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

- Close the vault to the internet and allow one trusted subnet or address:

```bash
az keyvault update --name kv-payroll-prod --default-action Deny --bypass AzureServices
az keyvault network-rule add --name kv-payroll-prod --ip-address 203.0.113.10/32
```

- Create an AWS secret:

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

### Key terms
- **Soft delete**: keeps deleted vaults and objects recoverable for a retention period.
- **Purge protection**: blocks permanent deletion until the retention period ends.
- **Data plane**: the operations that read and write the vault's contents, separate from managing the vault itself.
- **Private endpoint**: a private IP address inside your network for reaching a service.

## Lesson 3: Giving apps access

An application should read secrets without carrying a secret of its own. Managed identities make that possible.

### Key ideas
- If the app needs a password to open the vault, you have only moved the problem. Use a **managed identity** (module 14): Azure gives the app an identity that it uses automatically, and there is no credential to store.
- Give the identity the **least privilege** it needs. **Key Vault Secrets User** can read secret values, and nothing else. Use **Key Vault Crypto User** for key operations and **Key Vault Certificates Officer** for managing certificates. Assign roles at the smallest scope that works.
- **Key Vault references** let App Service and Azure Functions read a secret into an app setting with no code change. The setting holds `@Microsoft.KeyVault(SecretUri=...)`, and the platform fetches the value with the app's managed identity.
- Other Azure services such as virtual machines, AKS and Container Apps can also use a managed identity to call Key Vault.
- On AWS, attach an IAM role to the workload with `secretsmanager:GetSecretValue` for that one secret (and `kms:Decrypt` on its key if it uses a customer managed key). Lambda, ECS and EC2 roles all work this way.
- Reading a secret at **startup** is simple, but the app needs a restart to pick up a new value. Reading on demand, or on a schedule, is better if you rotate often.

### In practice
- Give a web app an identity and let it read secrets from the vault:

```bash
az webapp identity assign --name app-payroll-prod --resource-group rg-payroll

PRINCIPAL_ID=$(az webapp identity show --name app-payroll-prod \
  --resource-group rg-payroll --query principalId --output tsv)

az role assignment create --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" --scope "$KV_ID"
```

- Store a secret and point an app setting at it:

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

### Key terms
- **Managed identity**: an Azure-managed identity for a resource, with no password to store.
- **Key Vault reference**: an app setting that points at a vault secret and is resolved by the platform.
- **Least privilege**: giving only the permissions needed for the job.
- **Principal**: a user, group or service that can be given permissions.

## Lesson 4: Rotation and expiry

Secrets that never change are secrets that stay valuable to an attacker for years. Rotation limits how long a leaked value works.

### Key ideas
- **Rotation** replaces a secret or key with a new one and updates everything that uses it. Do it on a schedule and immediately after any suspected leak or when someone with access leaves.
- Set an **expiry date** on secrets and certificates. It does not stop a secret working in all cases, but it makes the date visible and lets you alert before it lapses.
- Safe rotation uses **two valid credentials** during the change: add the new one, move the apps over, then remove the old one. Rotating in one step is how outages happen.
- Keys can have an automatic **rotation policy** in Key Vault. Services that use a customer managed key can pick up the new version.
- Azure can send **Event Grid** events such as `Microsoft.KeyVault.SecretNearExpiry`. Connect them to an action group, a Logic App or a Function that rotates or notifies (module 43).
- Certificates from a supported certificate authority can renew automatically, based on the percentage of lifetime or days before expiry in the certificate's policy.
- **AWS Secrets Manager** can rotate a secret automatically on a schedule through a Lambda function. For supported databases it provides ready-made rotation functions. AWS KMS can rotate customer managed symmetric keys automatically, with the older key material kept so existing data can still be decrypted.
- Prefer **short-lived credentials** and managed identities where possible, because there is nothing to rotate.

### In practice
- Set an expiry on a secret when you create it, then list what expires soon:

```bash
az keyvault secret set --vault-name kv-payroll-prod --name partner-api-key \
  --file partner-api-key.txt --expires 2027-06-30T00:00:00Z

az keyvault secret list --vault-name kv-payroll-prod \
  --query "[].{name:name, expires:attributes.expires}" --output table
```

- Turn on automatic rotation for a key, using a policy file:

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

- Rotate an AWS secret every 30 days and turn on annual rotation of a KMS key:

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

### Key terms
- **Rotation**: replacing a credential with a new one on a schedule or after an incident.
- **Expiry date**: the date after which a secret or certificate should no longer be used.
- **Rotation policy**: a rule that tells a vault when to create a new key version.
- **Key material**: the actual bytes of a cryptographic key.

## Lesson 5: Auditing access

You should know who read each secret, when, and whether the access was normal. Auditing proves it and helps you spot abuse.

### Key ideas
- Key Vault does not keep a log of reads unless you ask it to. Create a **diagnostic setting** (module 42) that sends the **AuditEvent** category to a Log Analytics workspace, a storage account or an Event Hub.
- Audit entries show the operation (such as `SecretGet`), the caller identity, the source IP address, the result and the time.
- Query the logs with KQL (module 44). Useful questions: who read a given secret, who was refused, and which new identities have appeared.
- Alert on unusual behaviour: a burst of `SecretGet` calls, access from an unexpected address, or repeated `Forbidden` results.
- Alongside the vault's own log, the **Azure activity log** records management actions, such as role assignments on the vault.
- On AWS, every Secrets Manager and KMS API call is recorded in **AWS CloudTrail**. Use it to see who called `GetSecretValue` or `Decrypt`, and use CloudWatch (module 42) to alert on the results.
- Review who has access on a schedule. Remove people and identities that no longer need it.

### In practice
- Send a vault's audit logs to a Log Analytics workspace:

```bash
az monitor diagnostic-settings create --name kv-audit \
  --resource "$KV_ID" \
  --workspace "<log-analytics-workspace-resource-id>" \
  --logs '[{"category":"AuditEvent","enabled":true}]'
```

- Find who read secrets in the last day, and who was refused:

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

### Key terms
- **AuditEvent**: the Key Vault log category that records data-plane operations.
- **Diagnostic setting**: a rule that sends a resource's logs and metrics to a destination.
- **CloudTrail**: the AWS service that records API calls in an account.
- **KQL**: Kusto Query Language, used to query Azure logs.
