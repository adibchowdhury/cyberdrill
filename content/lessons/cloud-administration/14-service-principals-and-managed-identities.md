# Module 14: Service Principals and Managed Identities

People are not the only things that sign in to the cloud. Scripts, pipelines, web apps and virtual machines all need to call other services, and each one needs an identity to do it. This module explains why applications need identities of their own, how app registrations and service principals work in Microsoft Entra ID, how managed identities remove stored passwords, how to handle the secrets and certificates you cannot avoid, and how AWS solves the same problem with IAM roles. Modules 9 to 12 taught how people are identified and authorised; here the same ideas are applied to software.

## Lesson 1: Why applications need identities

Imagine a nightly script at Northwind that copies sales figures from a database into a report. It runs at 02:00 with nobody watching, and it must log in to the database. Somebody has to decide whose login it uses. That small decision is behind a large share of leaked cloud credentials, which is why this lesson comes before any product feature. By the end you will be able to name the options, rank them, and spot the worst one in a script you are handed.

### Workloads are callers too

Everything you have learned about identity so far assumed a person at a keyboard. But most of the calls made to a cloud service come from software. A **workload** is any non-human thing that calls a service: a script, a scheduled job, a deployment pipeline, a web application, or a virtual machine running an application. A workload that reads a storage account or writes to a database faces the same two questions as a person. Authentication asks who is calling, and authorisation asks what that caller may do. The cloud cannot skip those questions because the caller happens to be a program, and the audit log is only useful if it records which program did what.

So each workload needs an identity: a named thing in the directory that the service can recognise, that you can assign permissions to, and that shows up in the logs. A workload identity is also called a **non-human identity**. It works through the same mechanisms as a person's, namely a sign-in followed by a token, but it uses different ways of proving itself, because a program cannot type a password into a prompt or approve a phone notification.

### Three ways to give a script a login

There are really only three choices, and they differ in how much there is to steal. The first is to borrow a person's account: the developer who wrote the script puts their own username and password in it. It is quick, and it is the worst option. When that developer changes their password, the script fails at 02:00. When they leave the company and their account is disabled, the script fails again. The logs say that a human signed in at 02:00 every night, which is untrue and makes a real investigation harder. And the script now holds a credential with all of that person's access, far more than a report needs.

The second choice is a dedicated identity for the script with a **credential** that is written down somewhere: a password, an API key or a client secret stored in the code or a configuration file. The identity can be limited to exactly what the job needs, which is a real improvement. The weakness is the written-down secret. It gets copied into source control, backups, chat messages and shared drives, it is rarely changed, and anyone who can read the file can use it from anywhere.

The third choice is an identity whose credentials the platform looks after, so that no person ever sees or stores a secret. In Azure this is a **managed identity** and in AWS it is an **IAM role**; later lessons cover both. This is the preferred choice whenever the workload runs on the cloud platform. When it cannot be used, a certificate is next best, and a secret kept in a vault and replaced on a schedule comes after that. Keep the ranking in mind through the whole module: platform-managed identity, then certificate, then vaulted secret, and never a secret in code.

### What goes wrong with a hard-coded credential

A **hard-coded credential** is a password or key written directly into code, a script or a configuration file. The danger is not only that someone might read the file today. A script is copied: to a colleague, to a repository, to a backup, to a ticket where somebody pastes it for help. Every copy holds the secret, and you cannot take the copies back. If the repository is ever made public by mistake, automated scanners that search the internet for key patterns can find the secret within minutes. Even a private repository or a shared drive is a weak shelter, because the people who can read it change over time.

For that reason you treat a discovered hard-coded password as a security incident, not as untidy code. Fixing the script is only half of the response. The exposed value must be assumed to be known, so it must be replaced at the source system, a step called **rotation**. A script that now reads a new password from a safe place, while the old password still works, has fixed nothing.

### Least privilege applies to workloads

The principle from module 9 holds without change. Give the workload identity only the permissions the job needs, at the smallest scope that works. The report script needs to read one database, so it should not be able to delete databases or touch other subscriptions. Workload identities are often over-permitted because nobody is signing in as them and it is tempting to grant a broad role "to make it work". The effect is that a leaked credential becomes a leaked administrator. A dedicated identity per workload also means you can disable one without touching any other, and the logs name the exact program that acted.

### In practice

- You are handed a deployment script and asked whether it is safe to keep. First search it for credential patterns before you change anything:

```powershell
Select-String -Path .\deploy.ps1 -Pattern 'password|secret|apikey|connectionstring' -CaseSensitive:$false
```

- `Select-String` is PowerShell's text search. Each match prints the file, the line number and the line. A line such as `$dbPassword = "Summer2026!"` is the finding you are looking for.
- Note three things about each find: which system the credential belongs to, which account it is for, and who could have read the file. A password that sat on a shared drive for a year is more urgent than one in a file only you can open.
- The fix has four steps: give the workload a proper identity, grant it the narrowest role, remove the secret from the code, and rotate the exposed password at the source system. The next lessons teach each step in turn.

### Common mistakes

- Fixing the script but not rotating the password that was exposed.
- Reusing one identity for many unrelated workloads, so a single leak affects all of them.
- Giving a workload an administrator role because it is quicker.
- Treating a private repository or shared drive as a safe place for secrets.

### Key ideas

- A workload is any non-human caller, and each one needs its own identity so its access can be limited, logged and removed.
- Borrowing a person's account for a script breaks when the person changes and makes the logs misleading.
- A hard-coded credential spreads into every copy of the file and cannot be recalled.
- Prefer a platform-managed identity, then a certificate, then a vaulted and rotated secret.
- Least privilege applies to workloads exactly as it does to people.
- After exposure, rotate the secret at its source as well as fixing the code.

### Key terms

- **Workload**: any non-human thing that calls a cloud service, such as a script, job, pipeline, app or virtual machine.
- **Non-human identity**: an identity that represents a workload instead of a person.
- **Hard-coded credential**: a password or key written into code or a configuration file.
- **Least privilege**: giving an identity only the access its job requires.
- **Rotation**: replacing a secret with a new value, so the old one stops working.

## Lesson 2: App registrations and service principals

Suppose Northwind builds an internal expenses app and wants it to read the company directory in Microsoft Entra ID. Entra ID must know the app exists before it can recognise it, decide what it may do, or log what it did. Microsoft Entra ID describes an application using two objects, and the difference between them confuses almost every beginner. This lesson explains both, how they relate, and how an application proves who it is when it signs in.

### Two objects for one application

An **app registration** is the definition of the application. It records the app's display name, its **application (client) ID**, which is a unique GUID that identifies the app everywhere, and the ways the app is allowed to sign in. Creating one is how you tell Entra ID "this software exists". An app registration lives in exactly one tenant, called its home tenant, and it is the thing a developer manages.

A **service principal** is the application's identity inside a particular tenant. It is the object you assign roles to, the one that is disabled when you block the application, and the one that appears in sign-in logs. If the app registration is the definition of what the application is, the service principal is the application's presence in a tenant, like an employee badge that was issued at one office.

A good way to remember it is that the app registration is the class and the service principal is an instance of it. When you register an app in the Azure portal, Entra ID creates a service principal for it in the same tenant automatically. If the same application is used by other tenants, for example a vendor's software that many companies use, then each of those tenants gets its own service principal that points back to the one app registration. That is why a customer can disable or limit the vendor's access in their own tenant without any effect on other customers.

Because there are two objects, there are several identifiers to tell apart. The application (client) ID is shared by the registration and every service principal made from it. The registration has its own **object ID**, and each service principal has a different object ID again. When an error message asks for an ID, working out which of the three it wants is half the diagnosis. Commands that assign roles usually want the service principal's object ID, while sign-in code usually wants the application ID.

### How an application proves who it is

A person proves who they are with a password and a second factor. An application has three ways. It can use a **client secret**, which is a generated password that belongs to the app registration. It can use a **certificate**, where the app holds a private key and proves possession of it, so that the key itself is never sent anywhere. Or it can use a **federated credential**, which trusts a token from another identity provider and removes the stored secret entirely; lesson 6 covers that.

A client secret is the easiest to use and the weakest. It is shown only once, when it is created, and it can be copied and used from any machine. It also has an expiry date, which defaults to a few months and cannot exceed two years in the portal, and an application whose secret expires simply stops working. Certificates are stronger because the private key does not travel and can be stored in a vault or on the machine. Federated credentials are strongest because there is nothing to steal. A sensible order of preference for an application that cannot use a managed identity is therefore federated credential, then certificate, then secret.

### Giving a service principal access

Signing in only proves who the application is. What it may do is decided separately, in the same two places as for a person. For Azure resources, you give the service principal an Azure role at a scope, exactly as module 11 taught: a role such as Storage Blob Data Reader, assigned at the scope of one resource group, not the whole subscription. For Microsoft Entra and Microsoft 365 data, such as reading users through Microsoft Graph, the application is granted **API permissions**, and some of them require an administrator's consent.

In the portal, the two kinds of object are in different places, which helps when you are lost. App registrations lists the definitions you own. Enterprise applications lists the service principals in your tenant, including those created from other companies' applications. When you want to know what an application can do in your tenant, or to switch it off, you work on the service principal.

### Ownership and tidiness

Service principals do not belong to a person, so they are easy to forget. A service principal created for a project two years ago may still hold a role on a production resource group, with a secret nobody remembers. Give each one a clear name that says what it does, such as `sp-backup-job`, and record an owner who can answer whether it is still needed. Review the list regularly and delete what is unused. Part of module 17 is exactly this review.

### In practice

- Create a service principal for a backup job and give it a role on one resource group, using the Azure CLI:

```bash
az ad sp create-for-rbac --name sp-backup-job \
  --role "Storage Blob Data Reader" \
  --scopes /subscriptions/<subscription-id>/resourceGroups/rg-backups
```

- This creates the app registration and the service principal together, assigns the role at the scope you gave, and prints the application ID (`appId`), the tenant ID and a generated secret (`password`). The secret is printed only once, so store it straight into a vault. You cannot read it again later.
- List service principals whose name starts with a prefix, in PowerShell with the Az module:

```powershell
Get-AzADServicePrincipal -DisplayNameBeginsWith 'sp-'
```

- Each result shows an `Id` (the object ID) and an `AppId` (the application ID). Notice that they differ, and check which one a command needs.
- To see what a service principal can do in Azure, list its role assignments with `az role assignment list --assignee <app-id>` and look at the Role and Scope columns. Anything at subscription scope deserves a second look.

### Common mistakes

- Mixing up the application ID, the object ID of the app registration and the object ID of the service principal.
- Granting the Owner or Contributor role at the subscription scope "to make it work".
- Leaving old service principals in place after the project ends.
- Creating a secret that never expires, or forgetting that a secret that does expire will break the app.

### Key ideas

- An app registration defines an application, and a service principal is its identity in one tenant.
- Roles are assigned to the service principal, never to the registration.
- One application ID is shared, but the object IDs differ, so always check which one a command wants.
- Applications authenticate with a secret, a certificate or a federated credential, in rising order of strength.
- Sign-in proves who the app is, and roles or API permissions decide what it may do.
- Every service principal needs a clear name and an owner.

### Key terms

- **App registration**: the definition of an application in its home tenant.
- **Service principal**: the identity of an application inside a tenant, which receives roles.
- **Application (client) ID**: the unique GUID that identifies an application.
- **Client secret**: a generated password that an application uses to sign in.
- **Enterprise application**: the portal view of the service principals in a tenant.

## Lesson 3: Managed identities

A service principal with a secret solves the sharing problem of lesson 1 but still leaves a secret that someone must store, protect and replace. Now picture a virtual machine at Northwind that runs the report script. The machine is already inside Azure, and Azure knows exactly which machine it is. A **managed identity** uses that fact: Azure gives the resource an identity and handles its credentials, so there is no password anywhere for a person to find.

### What a managed identity is

A managed identity is a service principal that Azure creates and looks after for you. You do not see its secret, you do not store it, and you do not rotate it, because Azure keeps and renews it. A resource such as a virtual machine, an App Service web app or an Azure Function can use its managed identity to sign in to any service that supports Microsoft Entra authentication, including Azure Storage, Azure SQL Database and Key Vault.

The key point is that a managed identity can only be used from the Azure resource it is attached to. A client secret can be copied to a laptop and used from anywhere. A managed identity token can only be requested from inside the resource, so stealing the script gives an attacker nothing; they would need to run code on your machine. That is the reason managed identities sit at the top of the ranking from lesson 1.

### System-assigned and user-assigned

There are two kinds. A **system-assigned** managed identity is switched on for one resource. It is created with that setting and is deleted automatically when the resource is deleted. It is the simplest choice: one resource, one identity, and no clean-up needed.

A **user-assigned** managed identity is a separate resource that you create yourself. You can attach it to several resources, and it continues to exist if one of them is deleted. Choose system-assigned when a single resource has its own needs. Choose user-assigned when several resources need the same access, for example three web servers behind a load balancer that all read the same storage account, or when you want to set up the role assignment before the resource exists, so that a deployment can succeed on first run.

The choice is also a safety decision. One user-assigned identity shared by every resource gives them all the same wide access, which brings back the risk of a shared login. Share an identity only between resources that really do the same job.

### How the token is obtained

Nothing is stored, so how does the code get a login? Azure provides a local service. On a virtual machine, the **Instance Metadata Service** answers on a fixed address, `169.254.169.254`, that is reachable only from inside the machine. When the code asks it for a token for a given service, Azure checks which resource is asking, and returns a short-lived **token**: a signed proof of identity that lasts a limited time, usually about a day, and is refreshed automatically. The code then sends that token with its request to the storage account, and the storage account checks it with Entra ID.

You rarely write that request by hand. The Azure SDKs and tools such as `Connect-AzAccount -Identity` perform it for you, which is why the script can simply say "use the identity of the place I am running". Look at the diagram below and follow the numbered steps: the app asks the local endpoint, Entra ID issues a token, and the token is presented to the target service.

{{visual:managed-identity-token}}

### An identity still needs permission

A new managed identity has no access at all. It is a service principal like any other, and everything from lesson 2 applies: you must assign it a role at a scope, as module 11 taught. A common first failure is an "authorization failed" message straight after enabling the identity, which only means the identity exists but has not been given a role. The role assignment may also take a few minutes to take effect, so wait briefly before deciding something is broken.

Also check that the service you are connecting to accepts Microsoft Entra authentication. Most do, but a few still require a key or connection string. And remember that a managed identity belongs to Azure resources. A workload running on a laptop or in another cloud cannot use one; lesson 6 covers that case.

### In practice

- Turn on a system-assigned identity for a virtual machine, then give it read access to the blobs in one storage account:

```bash
az vm identity assign --resource-group rg-app --name vm-app01

az role assignment create \
  --assignee-object-id <principal-id-from-previous-output> \
  --assignee-principal-type ServicePrincipal \
  --role "Storage Blob Data Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-app/providers/Microsoft.Storage/storageAccounts/stappdata01
```

- The first command prints a `systemAssignedIdentity` value, which is the identity's principal ID. The second command uses it to grant a narrow role on one storage account. Giving the principal type explicitly avoids a delay while Entra ID replicates a brand-new identity.
- Inside the virtual machine, the script signs in as the machine:

```powershell
Connect-AzAccount -Identity
```

- With `-Identity` there is no username or password to supply. The old password can then be deleted from the script, because the script no longer needs one.
- If you get an authorisation error, check in order: is the identity enabled on this resource, does it have a role assignment, is the scope right, and has a few minutes passed?

### Common mistakes

- Enabling a managed identity but forgetting to assign a role, then seeing "authorization failed".
- Using one user-assigned identity for everything, so every resource has the same wide access.
- Assuming a managed identity works outside Azure. It does not.
- Not waiting for a new role assignment to take effect before concluding it failed.

### Key ideas

- A managed identity is a service principal whose credentials Azure creates, stores and rotates.
- System-assigned is tied to one resource and deleted with it. User-assigned is a separate resource that several resources can share.
- Tokens come from a local endpoint that only the attached resource can reach, so a copied script is useless elsewhere.
- A managed identity has no access until you assign a role at a sensible scope.
- Not every service accepts Entra authentication, so check before you plan around it.

### Key terms

- **Managed identity**: an Azure-managed service principal attached to a resource, with no secret to store.
- **System-assigned**: a managed identity tied to the lifecycle of one resource.
- **User-assigned**: a managed identity created separately and shared by several resources.
- **Token**: a short-lived signed proof of identity that a service accepts in place of a password.
- **Role assignment**: the link between an identity, a role and a scope that grants access.

## Lesson 4: Secrets, certificates and rotating them

Even in a well-run cloud there are things that need a secret: a third-party payment API key, a partner's password, a certificate for an older application that cannot use Entra ID. You cannot design every secret away, so the goal changes. Keep each secret out of code, store it where access is controlled and logged, and replace it on a schedule before anyone has to ask. This lesson shows how.

### Secrets and certificates

A **secret** is any value that must be kept private: a password, an API key, a connection string or a client secret. Whoever holds the value can act as the owner, so it is a credential. A **certificate** proves identity differently. It is built on a key pair, a public part that you can share and a private part that stays with its owner. The owner proves it holds the private key without ever sending it, so a certificate is harder to leak than a secret, and for service principals it is the better choice when a managed identity is not possible.

Both kinds of credential share one weakness: they last. A password that never changes is dangerous because every copy that has ever existed still works. This is why the second half of the lesson matters as much as the first.

### Keeping secrets in a vault

A **key vault** is a service built to hold secrets, keys and certificates. **Azure Key Vault** controls who can read each item, logs every access, and can keep old versions. The AWS equivalents are AWS Secrets Manager, which can also rotate secrets for supported databases, and AWS Systems Manager Parameter Store. A vault is a better place for a secret than a file for three reasons: access is checked against an identity instead of anyone who can read the file, every read is logged, and the value can be replaced in one place without editing code.

The vault itself needs a login, and this is where it connects to lesson 3. The application reads the secret from the vault at run time, authenticating with its managed identity, so no password for the vault exists either. If you put the vault's own key into the script, you have recreated the original problem one step later. Give the managed identity the **Key Vault Secrets User** role on the vault, which allows it to read secret values and nothing else.

### Rotation

**Rotation** means replacing a secret or certificate with a fresh one on a regular schedule, and at once after any suspected exposure. Its purpose is to limit damage: if a secret leaked six months ago without anyone noticing, a thirty-day rotation means the leaked copy is already useless. Rotation also forces you to find every place a secret is used, which is valuable in itself.

Expiry makes rotation unavoidable. An Entra client secret or a certificate has an end date, and when it passes, every application that uses it fails at once. A secret that expired unnoticed is one of the most common causes of a sudden outage that "nobody changed anything" for. Track the expiry dates, put an alert on them well ahead, and treat renewal as routine work.

The way to rotate without downtime is to overlap the old and the new. The steps are: add the new secret next to the old one, update the application, or the vault entry it reads, to use the new one, confirm that the application works, and only then delete the old one. Deleting first, and updating second, causes the outage you wanted to avoid. Setting an expiry of many years, or none, to avoid doing this work only postpones and enlarges the problem.

### Never expose the secret in passing

Handling matters as much as storage. Do not print a secret to the screen or write it to a log while you are testing, because logs are kept and copied. Do not paste it into a chat or a ticket. When a command must accept a secret, read it from the vault into a variable and avoid putting it on a command line that is saved in shell history. If a secret does end up somewhere it should not be, such as a log file or a ticket, do not just delete the line. Logs are backed up and ticket history is kept, so assume the value has been seen, and rotate it. The vault makes this cheap: you add a new version of the secret in one place, and every application that reads from the vault picks it up, instead of someone editing ten scripts by hand.

### In practice

- Create a vault and store a secret in it. The vault name must be globally unique:

```bash
az keyvault create --name kv-app-prod-01 --resource-group rg-app --location westeurope
az keyvault secret set --vault-name kv-app-prod-01 --name PartnerApiKey --value "<the-key>"
```

- The first command creates the vault. The second stores the value under the name `PartnerApiKey`, and creates a new version if the name already exists, which is how a rotated value is added.
- Allow the virtual machine's managed identity to read secrets by assigning it the Key Vault Secrets User role at the vault's scope, the same way you assigned the storage role in lesson 3.
- Read the secret inside a script without writing it to disk:

```powershell
$key = Get-AzKeyVaultSecret -VaultName 'kv-app-prod-01' -Name 'PartnerApiKey' -AsPlainText
```

- `-AsPlainText` returns the value as ordinary text, which the script can pass to the partner's API. Use it only inside the script and never display it.
- List when the credentials on an application expire, so you can renew them first:

```powershell
Get-AzADApplication -DisplayName 'sp-backup-job' | Get-AzADAppCredential
```

- Each row shows the credential's start and end dates. Anything ending in the next month belongs on this week's to-do list.

### Common mistakes

- Putting the vault's own access key into the script, which recreates the original problem.
- Setting secrets to expire in many years, or never, to avoid the work of rotation.
- Printing a secret to a log or to the screen while testing.
- Deleting the old secret before the application uses the new one.

### Key ideas

- A secret is a private value that works as a password, and a certificate proves identity with a key pair whose private half stays put.
- A key vault stores secrets with controlled, logged access, and the application reads them using its managed identity.
- Rotation replaces credentials on a schedule and after any exposure, so leaked copies stop working.
- Expiry dates cause outages unless you track them and renew early.
- Rotate by overlapping: add new, switch the application, verify, then remove old.

### Key terms

- **Secret**: a private value, such as a password or API key, that grants access.
- **Certificate**: a credential built on a key pair that proves identity without sending the private key.
- **Key Vault**: the Azure service that stores secrets, keys and certificates with controlled access.
- **Rotation**: replacing a credential with a new one, on a schedule or after exposure.
- **Expiry**: the end date after which a credential no longer works.

## Lesson 5: AWS roles for EC2 and Lambda

AWS meets the same problem with the same idea and different names. A program running on an EC2 virtual machine, or inside a Lambda function, must call other AWS services such as S3 or DynamoDB. The wrong answer is the familiar one: create an IAM user, generate an access key, and paste it onto the server. The right answer is to give the workload an IAM role and let AWS supply temporary credentials. This lesson shows how the pieces fit, and finishes the project's last step: removing and rotating the old password.

### Roles instead of stored keys

An **IAM role**, which module 12 introduced, is an identity with permissions that something else can assume. A role has no password and no long-lived access keys. When a workload takes on a role it receives **temporary credentials**: an access key, a secret key and a session token that expire after a short time, commonly within hours, and are renewed automatically. A copied credential stops working once it expires, which limits the damage if one leaks. The comparison with Azure is direct. A role attached to a single resource corresponds to a system-assigned managed identity, and the temporary credentials correspond to the tokens Azure issues.

### How EC2 gets its role

You cannot attach a role directly to an EC2 instance. You attach an **instance profile**, which is a container that holds one role. When you create an EC2 role in the console, AWS creates the instance profile for you with the same name. With the CLI, you create the role, create the instance profile and add the role to it, as shown below.

Once the profile is attached to the instance, the software on it receives credentials from the **instance metadata service**, a local endpoint at `169.254.169.254` that only the instance can reach. This is the same idea as Azure's local identity endpoint. The AWS SDKs and the AWS CLI look there automatically and refresh the credentials before they expire, so your code contains no keys. Current guidance is to require the more secure second version of the service, IMDSv2, which asks for a session token first and therefore blocks a class of attacks where a web flaw tricks a server into fetching its own credentials.

### How Lambda gets its role

A **Lambda function** is code that AWS runs on demand without a server you manage. Each function has an **execution role**, and the function runs with that role's permissions. There is nothing for you to store or fetch; the role is selected when you create the function. A new function needs at least permission to write its own logs, which the AWS managed policy `AWSLambdaBasicExecutionRole` provides. You add the further permissions the function really needs, such as reading one S3 bucket.

### Two policies on every role

A role has two different policies, and mixing them up is the most common confusion. The **permissions policy** says what the role may do, for example `s3:GetObject` on one bucket. The **trust policy** says who may assume the role. For an EC2 role the trusted party is the EC2 service, written as `ec2.amazonaws.com`, and for a Lambda role it is `lambda.amazonaws.com`. If the trust policy is wrong, nothing can use the role no matter how generous its permissions are. If the trust policy is too wide, for example it trusts any principal in the account, then more people and programs can take the role than you intended.

### Retiring the old credential

Moving to a role is half of the job. If the workload used to carry an IAM user's access key, finish by removing it. Confirm the application now works through the role, deactivate the old key, watch for failures for a short time, and then delete the key and, if nothing else uses it, the IAM user. Deactivating first gives you a way back if something still used it. This is the same sequence as in the Azure case: new identity first, proof it works, then remove and rotate the old secret. If the old credential was ever exposed, treat it as compromised and check the account's CloudTrail log for activity you do not recognise.

A workload running outside AWS cannot use an instance profile. For that case, use IAM Roles Anywhere, which lets a certificate-holding workload receive role credentials, or the federation approach in lesson 6, and not a long-lived key.

### In practice

- Create a role that EC2 can assume, give it read access to one bucket, and package it into an instance profile:

```bash
aws iam create-role --role-name app-ec2-role \
  --assume-role-policy-document file://trust-ec2.json

aws iam put-role-policy --role-name app-ec2-role --policy-name read-appdata \
  --policy-document file://read-appdata.json

aws iam create-instance-profile --instance-profile-name app-ec2-profile
aws iam add-role-to-instance-profile --instance-profile-name app-ec2-profile --role-name app-ec2-role
```

- `create-role` takes the trust policy, so it decides who may assume the role. `put-role-policy` adds an inline permissions policy. The last two commands create the profile and put the role inside it.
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

- The output includes an `Arn` that contains `assumed-role/app-ec2-role`. That proves the instance is using the role, not an IAM user key. If you see `user/` instead, an old access key is still being picked up from a file or environment variable, and must be removed.

### Common mistakes

- Creating an IAM user and pasting its access keys onto a server.
- Writing a trust policy that lets any principal in the account assume the role.
- Giving the role `*` actions on all resources.
- Forgetting that a role attached to an instance applies to every program on it, so one compromised app can use all of the role's access.

### Key ideas

- An IAM role has no stored keys. Workloads receive temporary credentials that expire and renew.
- EC2 uses an instance profile that holds a role, and credentials come from the instance metadata service. Lambda uses an execution role.
- The permissions policy says what the role can do, and the trust policy says who can assume it.
- A system-assigned managed identity in Azure and a role on a resource in AWS play the same part.
- After moving to a role, deactivate and delete the old key, and rotate any secret that was exposed.

### Key terms

- **IAM role**: an identity with permissions that a trusted workload or person can assume.
- **Instance profile**: the container that attaches an IAM role to an EC2 instance.
- **Execution role**: the role a Lambda function runs with.
- **Trust policy**: the policy that states who may assume a role.
- **Temporary credentials**: short-lived access keys with a session token, issued when a role is assumed.

## Lesson 6: Workload identity federation

Managed identities and roles work for code that runs on the same cloud as the target. But a deployment pipeline on GitHub, a program in another cloud or a cluster in a datacentre also needs to deploy to Azure, and none of them is an Azure resource. The old answer was a client secret stored in the pipeline's settings, which brings back every problem from lesson 1. Workload identity federation removes that secret, and it is how current pipelines should sign in.

### The idea: trust a token someone else issued

The outside system already has an identity provider. GitHub Actions, for example, can issue each running job a signed token that says which repository and branch the job belongs to. **Workload identity federation** lets Azure or AWS trust that token. Instead of holding a secret, the pipeline presents its GitHub token, the cloud checks the signature and the claims in it against a rule you wrote, and, if they match, exchanges it for a short-lived cloud access token. The standard used for this is **OIDC**, OpenID Connect, an identity layer built on top of OAuth.

Nothing secret is stored anywhere. The outside token lasts only minutes, so there is nothing to rotate, nothing to expire silently, and nothing to leak. This fixes the weakness lesson 4 had to manage around.

### The three values that define the trust

In Microsoft Entra ID, the trust is a **federated identity credential** added to an app registration or a user-assigned managed identity. It records three things. The **issuer** is the address of the system that signs the outside token; for GitHub Actions it is `https://token.actions.githubusercontent.com`. The **subject** says which workload the token is about; for GitHub it names a repository and a branch, tag, environment or pull request. The **audience** is who the token is intended for, and for Entra ID the usual value is `api://AzureADTokenExchange`.

The subject is the real security control. A subject limited to one repository and its `main` branch means a pull request from a fork, or any other repository, cannot get a token. A broad or wildcard subject, for example one that accepts any repository in the organisation, gives access to everybody who can create a repository. Treat the subject like a firewall rule and keep it exact.

### Federation only proves who is calling

As with every other identity in this module, federation answers who and not what. The service principal behind the credential has no access until you assign it a role, at the smallest scope that works. A pipeline that deploys one application needs a role on one resource group, not Owner on the subscription. Giving it more because it is quicker defeats the purpose of removing the secret.

You also choose how narrow the subject should be. A subject naming a branch, such as `main`, suits a pipeline that deploys on every merge. A subject naming a GitHub environment, such as `production`, is stronger when that environment requires a person to approve the deployment first, because the token is then only issued after the approval. A subject for pull requests lets code under review sign in, so give it only read access, or do not allow it at all. One federated credential can hold only one subject, so a pipeline that needs several, for example `main` and a `staging` environment, gets one credential for each, and each can be tied to a different role.

### The same pattern in AWS

AWS has an equivalent. You first register the outside provider in IAM as an **IAM OIDC identity provider**. Then you create a role, as in lesson 5, whose trust policy allows the outside token to call `sts:AssumeRoleWithWebIdentity`, and uses conditions on the audience and subject to say which workload may do so. The caller receives temporary credentials for the role. The comparison is exact: the issuer and subject conditions in the AWS trust policy do the same job as the federated credential in Entra ID.

### What can go wrong

Most failures come from small mistakes in the values. A subject mistyped by one character fails to match, and the error message names the subject the cloud received, so compare it with what you configured. A GitHub job that has not been allowed to request an identity token, using the setting `id-token: write`, never gets an outside token at all. And a team that has working federation but leaves the old client secret in the pipeline "just in case" has gained nothing. Delete it once the new sign-in works. The point of federation is that no stored credential remains to be found, so confirm that the application's secrets list is empty and the old secret has really been deleted, not merely unused. Then record in the pipeline's documentation which repository and branch can sign in, so the next engineer can audit it.

### In practice

- Create a federated credential so that one GitHub repository's `main` branch can sign in as an app registration. Save this as `credential.json`:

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

- The first command adds the trust, and the second lists the credentials so you can check the subject. Here `contoso/shop-infra` is an example repository name.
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

### Key ideas

- Federation lets a cloud trust a token from an outside identity provider, so the pipeline stores no secret.
- The trust record has an issuer, a subject and an audience, and the subject is the control to keep narrow.
- The outside token lasts minutes, so there is nothing to rotate or leak.
- Federation proves who the caller is, and a role assignment still decides what it may do.
- AWS does the same with an IAM OIDC identity provider and `AssumeRoleWithWebIdentity`.

### Key terms

- **Workload identity federation**: trusting an outside identity provider's token instead of a stored secret.
- **Federated identity credential**: the issuer, subject and audience trust record on an app registration or managed identity.
- **Issuer / subject / audience**: who signed the token, who it is about, and who it is for.
- **OIDC**: OpenID Connect, the token standard the outside providers use.
- **AssumeRoleWithWebIdentity**: the AWS call that swaps an outside token for role credentials.
