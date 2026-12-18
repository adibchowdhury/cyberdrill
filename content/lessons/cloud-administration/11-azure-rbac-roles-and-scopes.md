# Module 11: Azure RBAC: Roles and Scopes

Module 10 covered who people are in Microsoft Entra ID. This module covers what they are allowed to do to Azure resources. Azure role-based access control (RBAC) is the system that decides whether someone can read a storage account, restart a virtual machine or delete a whole resource group. Getting it right is one of the most common jobs for a junior cloud administrator, and one of the easiest to get wrong by giving too much access.

## Lesson 1: Azure RBAC in plain terms

Azure RBAC answers one question for every request to Azure: is this identity allowed to do this action on this resource? The answer comes from role assignments.

### Key ideas
- **Azure RBAC** is the authorization system built on Azure Resource Manager. It controls access to Azure resources, such as virtual machines, networks and storage.
- A **role assignment** has three parts: a **security principal** (who), a **role definition** (what they can do) and a **scope** (where it applies).
- A security principal can be a user, a group, a service principal or a managed identity. Prefer groups, so access follows team membership.
- A **role definition** is a list of permitted operations. Azure includes hundreds of **built-in roles**, and you can write your own.
- RBAC is **additive**. If a person has two assignments, they get the combined permissions of both. There is no "deny" in a normal role assignment.
- Azure RBAC is separate from **Entra roles**. Entra roles (such as User Administrator) manage the directory. Azure roles (such as Contributor) manage resources. A Global Administrator has no access to subscription resources by default.
- Authentication proves who you are. Authorization, which RBAC performs, decides what you can do. A user can sign in successfully and still be refused.
- AWS has the same idea in IAM policies, which Module 12 covers.

### In practice
- A new starter in the finance team needs to read the finance application's resources. You do not give them a role directly. You add them to the group `SG-Finance-Readers`, which already has the Reader role on the finance resource group.
- A person who cannot see a resource in the portal often just lacks any role at that scope. The fix is an assignment, not a new account.
- See what a signed-in identity holds:

```bash
az role assignment list --assignee ana.silva@contoso.com --all --output table
```

### Common mistakes
- Assuming a Global Administrator can manage every subscription.
- Looking for a deny setting to remove access, instead of removing the assignment that grants it.
- Assigning roles to individuals, which becomes unmanageable as people join and leave.
- Mixing up authentication and authorization when troubleshooting "access denied".

### Key terms
- **Azure RBAC**: the Azure authorization system that grants access through role assignments.
- **Role assignment**: the link between a principal, a role and a scope.
- **Security principal**: a user, group, service principal or managed identity that can receive access.
- **Role definition**: the list of operations a role allows.

## Lesson 2: Owner, Contributor, Reader and other built-in roles

Most work uses a small set of built-in roles. Knowing exactly what each one can and cannot do is the heart of least privilege.

### Key ideas
- **Owner**: full access to all resources, and the right to assign roles to others.
- **Contributor**: full access to create and manage resources, but it cannot assign roles or manage who has access.
- **Reader**: can view resources but change nothing.
- **User Access Administrator**: can manage access (role assignments) but cannot manage the resources themselves.
- Many **resource-specific roles** are narrower, such as Virtual Machine Contributor, Network Contributor, Storage Account Contributor and Monitoring Reader. Use them when a person has one job.
- **Data roles** are separate from management roles. Storage Blob Data Reader allows reading blob contents. Contributor on a storage account allows managing the account, but does not by itself grant rights to read the data through Entra sign-in.
- Roles list their permissions as **Actions** (management operations) and **DataActions** (operations on the data inside a resource).
- Owner is dangerous because it includes the power to grant itself and others anything. Keep the number of Owners small.
- Role names are not always what they sound like. Read the role's permissions before assigning it.

### In practice
- A developer who deploys web apps for one project needs Contributor on that project's resource group, not Owner on the subscription.
- A help desk technician who restarts virtual machines needs Virtual Machine Contributor, or a custom role, on the relevant resource group.
- A manager who reviews spending needs a reader role, such as Cost Management Reader, rather than any ability to change resources.
- Look up what a role allows before you assign it:

```bash
az role definition list --name "Contributor" --output json
```

- Browse the list of all built-in roles by name:

```bash
az role definition list --query "[?roleType=='BuiltInRole'].roleName" --output tsv
```

### Common mistakes
- Using Owner "to be safe" because it always works.
- Expecting Contributor to be able to give a colleague access.
- Granting a management role and expecting it to open the data inside a storage account or key vault.
- Choosing a role by its name without reading its permissions.

### Key terms
- **Owner**: the role with full access plus the right to assign roles.
- **Contributor**: the role that manages resources but cannot assign roles.
- **Reader**: the role that can only view resources.
- **Built-in role**: a role provided and maintained by Microsoft.
- **DataActions**: permissions on the data inside a resource, separate from management permissions.

## Lesson 3: Scopes and inheritance

A role assignment applies to a scope. Choosing the narrowest scope that works is how you stop a small need from becoming broad access.

### Key ideas
- Azure has four levels of scope, from broadest to narrowest: **management group**, **subscription**, **resource group** and **resource**.
- Permissions **inherit downward**. A role assigned on a subscription applies to every resource group and resource inside it. A role assigned on a single resource applies only to that resource.
- Inheritance cannot be switched off. If someone should not have access to one resource group, do not assign them the role above it.
- A scope is written as a path. A resource group scope looks like `/subscriptions/<subscription-id>/resourceGroups/rg-finance`.
- **Management groups** let you organize many subscriptions and assign a role to all of them at once. A tenant has one top-level **root management group**.
- A person's **effective access** at a resource is the union of every assignment at that scope and every scope above it.
- Subscriptions have a limit on the number of role assignments, so assigning to groups and at higher scopes also keeps you under it.
- Good structure makes good scoping easy. Resource groups built around one project or one team (Module 7) mean you can grant access to just that group.

### In practice
- A contractor builds the networking for the project. Give the contractor's group Network Contributor on `rg-network-prod`. They cannot touch `rg-finance`.
- Security auditors need to read everything. Give a group Reader at the subscription, or at a management group if there are several subscriptions.
- When access is unexpectedly missing or too wide, check each level from the resource upwards. The cause is usually an assignment at a higher scope you forgot about.
- List the assignments at a scope, including those inherited from above:

```bash
az role assignment list --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance --include-inherited --output table
```

### Common mistakes
- Assigning at the subscription because it is quicker than finding the right resource group.
- Removing a role at a resource and not noticing the same access still comes from a higher scope.
- Using Reader at the root scope for "everyone" without thinking about what they can then see.
- Building a flat structure with every resource in one group, so there is no narrow scope to use.

### Key terms
- **Scope**: the set of resources a role assignment applies to.
- **Inheritance**: the rule that an assignment at one scope also applies to every scope below it.
- **Management group**: a container above subscriptions used to apply access and policy to many at once.
- **Effective access**: everything a principal can do after all assignments are combined.

## Lesson 4: Assigning and removing roles

Assigning roles is a routine change. Doing it carefully, with the right permissions and a record, is what separates routine from risky.

### Key ideas
- To assign a role you need permission to write role assignments at that scope. In practice that means Owner, User Access Administrator or Role Based Access Control Administrator at that scope or above.
- The **Role Based Access Control Administrator** role can assign roles but, unlike Owner, it can be limited with conditions, such as only allowing certain roles to be assigned.
- In the portal, open the resource, resource group or subscription, choose **Access control (IAM)**, then **Add role assignment**. The **Check access** tab shows what a person can do at that scope.
- Every assignment has a unique ID, and Azure records changes in the **Activity log**, which gives you a trail of who changed access and when.
- Role assignment changes can take a few minutes to take effect, so a user may need to wait or sign in again before the change shows.
- You can remove an assignment without affecting the person's account, or the group, or the role.
- Use the group's **object ID** when scripting, which avoids ambiguity if two groups have similar names.
- Make changes through a ticket or change record, so the reason for access is written down.

### In practice
- Give a group read access to a resource group:

```bash
az role assignment create \
  --assignee-object-id <group-object-id> \
  --assignee-principal-type Group \
  --role "Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance
```

- Remove a role assignment:

```bash
az role assignment delete \
  --assignee <group-object-id> \
  --role "Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance
```

- The same tasks in Azure PowerShell:

```powershell
New-AzRoleAssignment -ObjectId <group-object-id> -RoleDefinitionName "Reader" -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
Get-AzRoleAssignment -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
Remove-AzRoleAssignment -ObjectId <group-object-id> -RoleDefinitionName "Reader" -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
```

- To find every Owner on a subscription, which is often the first step in an access clean-up:

```bash
az role assignment list --role "Owner" --scope /subscriptions/<subscription-id> --query "[].{who:principalName, type:principalType, scope:scope}" --output table
```

- Add the new, narrower assignments before you remove the old broad one, so nobody loses access in the middle of the day.

### Common mistakes
- Removing a broad role first and leaving people locked out before the replacement is in place.
- Assigning a role to a person when a group would be better.
- Making a change with no ticket, so nobody knows why the access exists a year later.
- Retesting before the change has taken effect and deciding it failed.

### Key terms
- **Access control (IAM)**: the portal page where role assignments are viewed and changed.
- **Check access**: the portal tool that shows what a person can do at a scope.
- **Activity log**: the Azure record of management operations, including role changes.
- **Role Based Access Control Administrator**: a role that assigns roles, which can be restricted with conditions.

## Lesson 5: Custom roles and reading effective access

Built-in roles cover most needs. When none fits, you can define your own, and you should always be able to explain exactly why someone has the access they do.

### Key ideas
- A **custom role** is a role you define when no built-in role matches the job. Create one only after checking that a built-in role does not already fit.
- A role definition is JSON with these main fields: `Name`, `Description`, `Actions`, `NotActions`, `DataActions`, `NotDataActions` and `AssignableScopes`.
- **Actions** use the pattern `Provider/resourceType/operation`, for example `Microsoft.Compute/virtualMachines/start/action`. A wildcard such as `Microsoft.Compute/*` covers a whole provider.
- **NotActions** subtract permissions from the allowed set. It is not a deny rule: if another assignment grants the same permission, the person still has it.
- **AssignableScopes** list where the custom role can be assigned, such as one subscription.
- **Deny assignments** do exist, but you cannot create them directly with a normal role assignment. Azure creates them for features such as managed applications and deployment stacks, and they block access even where a role would allow it.
- **Resource locks** are a different control. A `CanNotDelete` or `ReadOnly` lock stops deletion or changes whatever someone's role says.
- To explain someone's access, check every assignment for them at the scope and above, including assignments made to groups they belong to.

### In practice
- A help desk team needs to start and restart virtual machines but not delete or resize them. A custom role does that:

```json
{
  "Name": "Virtual Machine Operator",
  "IsCustom": true,
  "Description": "View, start, restart and deallocate virtual machines.",
  "Actions": [
    "Microsoft.Compute/virtualMachines/read",
    "Microsoft.Compute/virtualMachines/start/action",
    "Microsoft.Compute/virtualMachines/restart/action",
    "Microsoft.Compute/virtualMachines/deallocate/action"
  ],
  "NotActions": [],
  "AssignableScopes": ["/subscriptions/<subscription-id>"]
}
```

- Create it from the file, then list your custom roles:

```bash
az role definition create --role-definition vm-operator.json
az role definition list --custom-role-only true --output table
```

- When a user asks "why can I see this?", list the assignments for their groups as well as for the user, and check inherited scopes with `--include-inherited`.
- Record each change in your ticket: the principal, the role, the scope and the reason. Keep a before-and-after list for any clean-up.

### Common mistakes
- Creating a custom role when a built-in one already fits, which leaves you maintaining it.
- Treating NotActions as a deny.
- Writing wildcards that grant much more than intended.
- Forgetting that a lock or a deny assignment can block someone whose role looks correct.
- Finishing an access clean-up without keeping a record of what it replaced.

### Key terms
- **Custom role**: a role you define yourself in JSON.
- **NotActions**: permissions removed from the role's allowed set, which is not a deny.
- **AssignableScopes**: the scopes where a custom role can be assigned.
- **Deny assignment**: a block created by Azure features that overrides role assignments.
- **Resource lock**: a setting that prevents a resource being deleted or changed.


## Lesson 6: Control plane and data plane roles

Every Azure service has two layers of operations. The **control plane** manages the resource itself: create it, resize it, delete it. The **data plane** works with what is inside it: read a blob, send a queue message, read a secret. Azure RBAC covers both, but a role usually grants one layer or the other, and mixing them up is one of the most common causes of "I am the Owner but I cannot open the file".

### Key ideas
- Control plane requests go to Azure Resource Manager, the same management endpoint the portal, the CLI and templates use. Data plane requests go to the service's own endpoint, for example a storage account's blob endpoint or a key vault's address.
- A role definition lists control plane permissions under `Actions` and `NotActions`, and data plane permissions under `DataActions` and `NotDataActions`.
- **Owner**, **Contributor** and **Reader** are control plane roles. Contributor can create and delete a storage account, but it does not by itself include permission to read the blobs in it through Microsoft Entra authorisation.
- Data plane roles are named for the job. Examples: **Storage Blob Data Reader**, **Storage Blob Data Contributor**, **Storage Queue Data Message Sender** and, for Key Vault when it uses Azure RBAC, **Key Vault Secrets User** and **Key Vault Administrator**.
- A person with a control plane role can often give themselves data access in other ways. A user who can list a storage account's access keys can read all its data with the key, which is why **Contributor** on a storage account deserves care.
- Some services have their own access model alongside RBAC. A Key Vault can use Azure RBAC or the older **access policies**; a storage account can accept account keys and shared access signatures as well as Entra authorisation. Check which model a resource uses before you assign roles.
- Scopes and inheritance work the same for both layers. A data role assigned at a resource group applies to every storage account in it.
- Assign data roles as narrowly as the task allows: one container or one vault is better than a whole subscription.

### In practice
- A developer is Contributor on a resource group and can create a storage account, but the portal shows "You do not have permission to list the data" when they open a container. The fix is to assign **Storage Blob Data Contributor** at the storage account or container scope.
- An application's managed identity needs to read secrets. Assign **Key Vault Secrets User** on that one vault, not Contributor on the subscription.
- Look at what a role allows before you assign it:

```bash
az role definition list --name "Storage Blob Data Reader" \
  --query "[0].{actions:permissions[0].actions, dataActions:permissions[0].dataActions}"
```

- Assign a data role at the narrowest useful scope:

```bash
az role assignment create \
  --assignee <user-or-principal-object-id> \
  --role "Storage Blob Data Reader" \
  --scope <storage-account-resource-id>
```

- After assigning a role, allow a few minutes for it to take effect before you decide it did not work.

### Common mistakes
- Granting Owner or Contributor to fix a data access error. It either does not fix it or grants far more than needed.
- Forgetting that a role assigned in the control plane layer says nothing about data, and the other way round.
- Assigning a data role at subscription scope for convenience, so every storage account and vault below it opens to that person.
- Assuming a Key Vault uses RBAC when it is set to access policies, so the new role assignment has no effect.
- Leaving account keys enabled and shared, which bypass the role assignments you carefully made.

### Key terms
- **Control plane**: the management layer used to create, configure and delete resources.
- **Data plane**: the layer used to work with the data inside a resource.
- **Actions / DataActions**: the control plane and data plane permissions a role definition lists.
- **Storage Blob Data Reader**: a built-in data plane role that allows reading blobs and containers.
- **Access policy**: the older Key Vault permission model that sits beside Azure RBAC.
