# Module 14: Service Principals and Managed Identities

People are not the only things that sign in to the cloud. Scripts, pipelines, web apps and virtual machines all need to call other services, and each one needs an identity to do it. This module explains why applications need identities, how app registrations and service principals work in Microsoft Entra ID, how managed identities remove stored passwords, how to handle the secrets and certificates you cannot avoid, and how AWS solves the same problem with IAM roles.

## Lesson 1: Why applications need identities

A script that reads a database or an app that writes to storage must prove who it is, just as a person does. The question is how, and the wrong answer is the most common cause of leaked cloud credentials.

### Key ideas
- A **workload** is any non-human thing that calls a cloud service: a script, a scheduled job, a pipeline, a web app or a virtual machine.
- Each workload should have its own identity, so that its access can be limited, logged and removed without touching anyone else.
- Sharing a person's account with a script is a bad pattern. The script breaks when that person leaves or changes their password, and the logs show a human who did nothing.
- The weakest approach is a **hard-coded credential**: a password or key written into code, a script or a config file. It is copied into source control, backups and chat messages, and it rarely changes.
- The better approaches are, in order of preference: an identity the platform manages for you (a managed identity or an IAM role), then a certificate, then a secret that is stored in a vault and rotated.
- The same principle from Module 9 applies: give the identity only the permissions the job needs, at the smallest scope that works.

### In practice
- Search a script for credentials before you change anything. A quick look for common patterns shows the problem:

```powershell
Select-String -Path .\deploy.ps1 -Pattern 'password|secret|apikey|connectionstring' -CaseSensitive:$false
```

- Note where the exposed value is used, who could have read the file, and which account it belongs to. That tells you how urgent the rotation is.
- A hard-coded password is a security incident, not just untidy code. Assume anyone who could read the file has the password.

### Common mistakes
- Fixing the script but not rotating the password that was exposed.
- Reusing one identity for many unrelated workloads.
- Giving a workload an administrator role because it is quicker.
- Treating a private repository or shared drive as a safe place for secrets.

### Key terms
**Workload**, **non-human identity**, **hard-coded credential**, **least privilege**

## Lesson 2: App registrations and service principals

In Microsoft Entra ID an application is described in two places, and the difference confuses almost every beginner.

### Key ideas
- An **app registration** is the definition of an application: its name, its **application (client) ID**, and how it signs in. It lives in one home tenant.
- A **service principal** is the application's identity inside a tenant. It is the object you assign roles to and that appears in sign-in logs.
- A simple way to remember it: the app registration is the class, and the service principal is an instance of it in a particular tenant.
- Creating an app registration in the portal also creates a service principal in that tenant. An application used in other tenants gets a service principal in each of them.
- An application can sign in with a **client secret** (a password), a **certificate**, or a federated credential. Certificates and federated credentials are stronger than secrets.
- A service principal gets access the same way a user does: an Azure role assignment at a scope (Module 11), and, for Microsoft Graph, API permissions.
- Azure's Enterprise applications view lists service principals, and App registrations lists the definitions you own.

### In practice
- Create a service principal and give it a role on one resource group, using the Azure CLI:

```bash
az ad sp create-for-rbac --name sp-backup-job \
  --role "Storage Blob Data Reader" \
  --scopes /subscriptions/<subscription-id>/resourceGroups/rg-backups
```

- The command prints a client secret once. Store it straight into a vault; you cannot read it again later.
- In PowerShell with the Az module, list the service principals whose names start with a prefix:

```powershell
Get-AzADServicePrincipal -DisplayNameBeginsWith 'sp-'
```

- Give each service principal a clear name that says what it does, and record an owner, so that someone can decide later whether it is still needed.

### Common mistakes
- Mixing up the application ID, the object ID of the app registration and the object ID of the service principal.
- Granting the Owner or Contributor role at the subscription scope "to make it work".
- Leaving old service principals in place after the project ends.
- Creating a secret that never expires.

### Key terms
**App registration**, **service principal**, **application (client) ID**, **client secret**, **enterprise application**

## Lesson 3: Managed identities

A managed identity is a service principal whose credentials Azure creates, stores and rotates for you. There is no password for anyone to find.

### Key ideas
- A **managed identity** can be used by an Azure resource to sign in to services that support Microsoft Entra authentication, without any secret in your code.
- A **system-assigned** managed identity is tied to one resource. It is created with the resource and deleted with it.
- A **user-assigned** managed identity is a separate resource. You create it once and attach it to several resources, and it survives if one of them is deleted.
- Use system-assigned for a single resource with its own needs. Use user-assigned when several resources need the same access or when you want to set up the access before the resource exists.
- A managed identity has no access until you assign it a role, exactly like any other principal.
- A managed identity can only be used from the Azure resource it is attached to. That is why it is safer than a secret that can be copied anywhere.
- Many Azure services support them, including virtual machines, App Service, Azure Functions and Azure Automation. Check that the service you are connecting to accepts Entra authentication; a few still require a key or connection string.

{{visual:managed-identity-token}}

### In practice
- Turn on a system-assigned identity for a virtual machine and give it read access to a storage account:

```bash
az vm identity assign --resource-group rg-app --name vm-app01

az role assignment create \
  --assignee-object-id <principal-id-from-previous-output> \
  --assignee-principal-type ServicePrincipal \
  --role "Storage Blob Data Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-app/providers/Microsoft.Storage/storageAccounts/stappdata01
```

- Inside the VM, code asks the local identity endpoint for a token, and the Azure SDKs do this for you. In PowerShell:

```powershell
Connect-AzAccount -Identity
```

- The old password can then be deleted from the script, because the script no longer needs one.

### Common mistakes
- Enabling a managed identity but forgetting to assign a role, then seeing "authorization failed".
- Using a user-assigned identity for everything, so every resource has the same wide access.
- Assuming a managed identity works outside Azure. It does not; for workloads elsewhere, use a certificate or a federated credential.
- Role assignments can take a few minutes to take effect. Wait before assuming it is broken.

### Key terms
**Managed identity**, **system-assigned**, **user-assigned**, **token**, **role assignment**

## Lesson 4: Secrets, certificates and rotating them

Some things still need a secret: a third-party API key, a partner's password, a certificate for a legacy app. The job is to keep them out of code and change them on a schedule.

### Key ideas
- A **secret** is a value you must keep private, such as a password, API key or client secret. A **certificate** proves identity with a key pair, and the private key never leaves its owner.
- **Azure Key Vault** stores secrets, keys and certificates, controls who can read them, and logs every access. The AWS equivalents are AWS Secrets Manager and AWS Systems Manager Parameter Store.
- The application reads the secret from the vault at run time, using its managed identity to authenticate. No secret is stored in the app.
- **Rotation** means replacing a secret or certificate with a new one on a schedule, and immediately after any suspected exposure.
- Entra client secrets have an expiry date. A secret that expires without anyone noticing is a common cause of sudden outages, so track expiry dates and set alerts.
- Rotate without downtime by overlapping: add the new secret, update the application to use it, check it works, then remove the old one.
- Prefer certificates or federated credentials to client secrets for service principals, because they are harder to leak and easier to prove who holds them.

### In practice
- Create a vault and store a secret in it:

```bash
az keyvault create --name kv-app-prod-01 --resource-group rg-app --location westeurope
az keyvault secret set --vault-name kv-app-prod-01 --name PartnerApiKey --value "<the-key>"
```

- Allow the VM's managed identity to read secrets by assigning it the **Key Vault Secrets User** role on the vault.
- Read the secret in a script without ever writing it to disk:

```powershell
$key = Get-AzKeyVaultSecret -VaultName 'kv-app-prod-01' -Name 'PartnerApiKey' -AsPlainText
```

- List when the secrets on an app registration expire:

```powershell
Get-AzADApplication -DisplayName 'sp-backup-job' | Get-AzADAppCredential
```

### Common mistakes
- Putting the vault's own access key into the script, which recreates the original problem.
- Setting secrets to expire in many years, or never, to avoid the work of rotation.
- Printing a secret to a log or to the screen while testing.
- Deleting the old secret before the application uses the new one.

### Key terms
**Key Vault**, **secret**, **certificate**, **rotation**, **expiry**

## Lesson 5: AWS roles for EC2 and Lambda

AWS uses the same idea with different names. Instead of storing access keys, you give the workload an IAM role and it receives temporary credentials.

### Key ideas
- An **IAM role** (Module 12) is an identity with permissions that something else can assume. It has no password or long-lived keys of its own.
- An **instance profile** is the container that attaches a role to an **EC2** instance. When you create a role for EC2 in the console, the instance profile is created for you.
- Software on the instance receives temporary credentials from the instance metadata service and the AWS SDKs and CLI refresh them automatically.
- A **Lambda function** has an **execution role**. The function runs with that role's permissions, and there is nothing to store.
- Two policies matter: the role's **permissions policy** says what it can do, and its **trust policy** says who can assume it, for example the EC2 or Lambda service.
- The Azure comparison is direct: a system-assigned managed identity corresponds to a role attached to a single resource, and the temporary credentials correspond to Azure's access tokens.
- Do not put IAM user access keys on instances or in function code. If a workload outside AWS needs access, use IAM Roles Anywhere or a federated identity instead of a long-lived key.

### In practice
- Create a role that EC2 can assume, and give it read access to one S3 bucket:

```bash
aws iam create-role --role-name app-ec2-role \
  --assume-role-policy-document file://trust-ec2.json

aws iam put-role-policy --role-name app-ec2-role --policy-name read-appdata \
  --policy-document file://read-appdata.json

aws iam create-instance-profile --instance-profile-name app-ec2-profile
aws iam add-role-to-instance-profile --instance-profile-name app-ec2-profile --role-name app-ec2-role
```

- The trust policy file allows the EC2 service to assume the role:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "ec2.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
```

- On the instance, check which identity the CLI is using:

```bash
aws sts get-caller-identity
```

### Common mistakes
- Creating an IAM user and pasting its access keys onto a server.
- Writing a trust policy that lets any principal in the account assume the role.
- Giving the role `*` actions on all resources.
- Forgetting that a role attached to an instance applies to every program on it, so one compromised app can use all of the role's access.

### Key terms
**IAM role**, **instance profile**, **execution role**, **trust policy**, **temporary credentials**

## Lesson 6: Workload identity federation

Managed identities only work for code running on Azure. A deployment pipeline on GitHub, or a program in another cloud, still needs to prove who it is. The old answer was a client secret stored in the pipeline. Workload identity federation removes that secret.

### Key ideas
- **Workload identity federation** lets an app registration or a user-assigned managed identity trust tokens issued by an outside identity provider, such as GitHub Actions, a Kubernetes cluster or another cloud. The outside workload swaps its token for a short-lived Entra access token.
- The trust is set up as a **federated identity credential** on the app registration or managed identity. It records three things: the **issuer** (who signs the outside token), the **subject** (which workload the token is about) and the **audience** (who the token is meant for).
- For Entra ID the usual audience is `api://AzureADTokenExchange`. For GitHub Actions the issuer is `https://token.actions.githubusercontent.com`, and the subject names a repository and a branch, tag, environment or pull request.
- The subject is the security control. A subject limited to one repository and the `main` branch means a fork, or another branch, cannot get a token.
- Nothing secret is stored. The outside token lasts minutes, so there is nothing to rotate, expire or leak, which fixes the main weakness from Lesson 4.
- The service principal still needs a role assignment (Module 11) at the smallest scope that works. Federation only proves who the caller is. It grants no access.
- AWS offers the same pattern: an **IAM OIDC identity provider** lets an outside workload call `sts:AssumeRoleWithWebIdentity` and receive temporary credentials for a role, as in Lesson 5. The role's trust policy decides which outside subject may assume it.

### In practice
- Create a federated credential so one GitHub repository's `main` branch can sign in as an app registration. Save the credential as `credential.json`:

```json
{
  "name": "github-main",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:contoso/shop-infra:ref:refs/heads/main",
  "audiences": ["api://AzureADTokenExchange"]
}
```

```bash
az ad app federated-credential create --id <app-object-id> --parameters credential.json
az ad app federated-credential list --id <app-object-id> --output table
```

- Give the app's service principal only the role it needs, on one resource group:

```bash
az role assignment create --assignee <app-client-id> --role "Contributor" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-prod-shop
```

- In the GitHub workflow, allow the job to request an identity token and sign in with the `azure/login` action. The three values are identifiers, not secrets:

```yaml
permissions:
  id-token: write
  contents: read
steps:
  - uses: azure/login@v2
    with:
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
```

- On AWS, the role's trust policy limits the caller to one repository's `main` branch (the identity provider must exist in IAM first):

```json
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:contoso/shop-infra:ref:refs/heads/main"
    }
  }
}
```

### Common mistakes
- Keeping a client secret in the pipeline "just in case" after federation works.
- Using a wildcard or a whole-organisation subject, so any repository in the organisation can sign in.
- Mistyping the subject by one character. The sign-in then fails with an error that names the subject it received, and that value is the one to compare.
- Forgetting `id-token: write`, so the job never gets an outside token.
- Giving the federated identity Owner on the subscription because it is quicker.

### Key terms
- **Workload identity federation**: trusting an outside identity provider's token instead of a stored secret.
- **Federated identity credential**: the issuer, subject and audience trust record on an app registration or managed identity.
- **Issuer / subject / audience**: who signed the token, who it is about, and who it is for.
- **OIDC**: OpenID Connect, the token standard the outside providers use.
- **AssumeRoleWithWebIdentity**: the AWS call that swaps an outside token for role credentials.
