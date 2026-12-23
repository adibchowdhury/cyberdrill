# Module 11: Azure RBAC: Roles and Scopes

Module 10 covered who people are in Microsoft Entra ID. This module covers what they are allowed to do to Azure resources. Azure role-based access control (RBAC) is the system that decides whether someone can read a storage account, restart a virtual machine or delete a whole resource group. Getting it right is one of the most common jobs for a junior cloud administrator, and one of the easiest to get wrong by giving too much access. The example that runs through the module is Northwind Shop, a small company whose finance team, developers, help desk and outside contractors all need different access to the same Azure subscription.

## Lesson 1: Azure RBAC in plain terms

Ana Silva has just joined Northwind Shop's finance team. On her first day she signs in to the Azure portal, finds her account works, and then sees an empty list of resources. Nothing is broken. Her account exists, and she has proved who she is, but nobody has given her permission to see anything yet. The system that gives and checks those permissions in Azure is role-based access control. By the end of this lesson you should be able to describe what a role assignment is made of, explain why access should go through groups, and tell the difference between an Entra role and an Azure role.

### The question RBAC answers

Every request that reaches Azure, whether it comes from the portal, a command or a script, passes through a service called **Azure Resource Manager**. It is the front door for creating, changing and deleting resources. Before it carries out a request, it asks one question: is this identity allowed to do this action on this resource? **Azure RBAC** is the authorization system that answers it. It controls access to Azure resources such as virtual machines, networks and storage accounts.

Notice the split from the previous module. Authentication, which Entra ID handles, proves who Ana is. Authorization, which RBAC handles, decides what she may do. A person can authenticate perfectly and still be refused, and that is what Ana sees on day one.

### The three parts of a role assignment

Azure does not keep a list that says "Ana may read the finance servers". It records **role assignments**, and every assignment has exactly three parts. The **security principal** says who receives the access. The **role definition** says what they may do. The **scope** says where it applies. A sentence such as "the group Finance Readers has the Reader role on the resource group `rg-finance`" contains all three: the principal is the group, the role is Reader and the scope is the resource group.

A security principal can be a user, a group, a service principal or a managed identity. The last two are identities for applications, which you will meet in a later module. A **role definition** is a list of operations the role permits. Azure supplies hundreds of **built-in roles**, written and maintained by Microsoft, and you can create your own **custom roles** when none fits. The scope is a place in your Azure structure, such as a subscription or a resource group, and the next lessons spend time on it because it matters so much.

### Use groups, not individuals

You could assign Ana the Reader role directly, but that is a habit to avoid. Think about what happens a year later with thirty finance staff. Every joiner needs thirty separate assignments checked, every leaver needs one removed from each place, and nobody can look at the role assignments and tell why a given person holds one. The better pattern is a group. You create a group called `SG-Finance-Readers`, assign the Reader role on `rg-finance` once, and put people in the group. Ana joins the group, and she can read the finance resources. When she moves to another team, removing her from the group removes her access everywhere the group had it. Access now follows team membership, which is how people actually change jobs.

### Two kinds of role that sound alike

Beginners often meet a puzzling situation. Someone is a Global Administrator in Entra ID, the most powerful directory role, yet they cannot see a single virtual machine. This is not a bug. Azure has two separate role systems. **Entra roles**, such as User Administrator or Global Administrator, manage the directory: users, groups, and tenant settings. **Azure roles**, such as Contributor or Reader, manage Azure resources. They are independent, so a Global Administrator has no access to subscription resources by default. A Global Administrator can choose to elevate access, which grants them a role over all subscriptions in the tenant, but that is a deliberate and logged step, not something they have automatically.

### Access is added together

The last rule to learn is that RBAC is **additive**. If Ana holds one assignment through her group and another assigned directly, she receives the combined permissions of both. In ordinary role assignments there is no "deny" setting that subtracts access. This has a practical consequence: to remove someone's access you remove the assignment that grants it, and you must find every assignment that grants it, because removing one of two leaves the other in place. Azure does have a separate concept of deny assignments, covered in lesson 5, but they are created by Azure features and not by administrators in daily work.

AWS follows the same idea with IAM policies, which you meet in module 12. The vocabulary differs, but the question is the same: who may do what, where.

### In practice

- Ana needs to read the finance application's resources. You do not give her a role directly. You add her to `SG-Finance-Readers`, which already has Reader on the finance resource group.
- A person who cannot see a resource in the portal often just lacks any role at that scope. The fix is an assignment, not a new account and not a password reset.
- To see what a signed-in identity holds, list its assignments. `--assignee` is the user's sign-in name and `--all` includes every subscription:

```bash
az role assignment list --assignee ana.silva@example.com --all --output table
```

The table lists each role, the scope it applies to and how it was granted. Remember to also look at the groups the user belongs to, because a group's assignment is not listed against the person directly unless you ask for it.

### Common mistakes

- Assuming a Global Administrator can manage every subscription.
- Looking for a deny setting to remove access, instead of removing the assignment that grants it.
- Assigning roles to individuals, which becomes unmanageable as people join and leave.
- Mixing up authentication and authorization when troubleshooting "access denied".

### Key ideas

- Azure RBAC is the authorization system for Azure resources, enforced by Azure Resource Manager.
- A role assignment has three parts: a security principal, a role definition and a scope.
- A principal can be a user, group, service principal or managed identity. Assign to groups so access follows team membership.
- Entra roles manage the directory, Azure roles manage resources, and the two are separate.
- Assignments are additive, so removing access means removing every assignment that grants it.

### Key terms

- **Azure Resource Manager**: the Azure service that receives and authorizes requests to create, change and delete resources.
- **Azure RBAC**: the Azure authorization system that grants access through role assignments.
- **Role assignment**: the link between a principal, a role and a scope.
- **Security principal**: a user, group, service principal or managed identity that can receive access.
- **Role definition**: the list of operations a role allows.
- **Additive**: describes permissions that combine, so one assignment never takes away what another gives.

## Lesson 2: Owner, Contributor, Reader and other built-in roles

Northwind Shop has a long list of people who want access. A developer deploys the shop's web application. A help desk technician restarts virtual machines. The finance manager wants to review spending. An outside contractor builds the network. Each needs a different role, and the choice of role decides whether a small need stays small. Most work uses a handful of built-in roles, and knowing exactly what each one can and cannot do is the heart of least privilege. This lesson teaches the main roles, the narrower ones you will use more, and the difference between management permissions and data permissions.

### The four roles to learn first

**Owner** has full access to all resources and, importantly, the right to assign roles to other people. **Contributor** has full access to create and manage resources, but it cannot assign roles or change who has access. **Reader** can view resources but change nothing. **User Access Administrator** is the opposite of Contributor: it can manage who has access, through role assignments, but cannot manage the resources themselves.

The difference between Owner and Contributor trips up many beginners. A Contributor can build and delete almost anything, so it is a powerful role, but they cannot hand a colleague access. If Priya is a Contributor and asks to share a resource group with a teammate, she will find she cannot, and the request goes to someone with Owner or User Access Administrator. This is deliberate: it keeps control of who has access separate from control of the resources.

Owner is the dangerous one. Because it includes the power to grant roles, an Owner can give themselves or anybody else any access they like. A stolen Owner account is therefore the worst case. Keep the number of Owners small, and rarely assign it at a large scope.

### Roles for one job

The broad roles are blunt. Azure also provides hundreds of narrower **resource-specific roles**, and using them is how you practise least privilege. **Virtual Machine Contributor** manages virtual machines but not the networks or storage they connect to. **Network Contributor** manages networks. **Storage Account Contributor** manages storage accounts. **Monitoring Reader** can read monitoring data. **Cost Management Reader** can view cost information, which suits the finance manager who needs to review spending but must not change resources.

When a person has one job, look for a role that matches it. When none does, you can create a custom role, which lesson 5 covers. A quick way to decide is to write the job as a sentence, such as "restart virtual machines in the development group", and then look for the role whose name and permissions match that sentence and nothing more. If you find two candidates, take the one with fewer permissions, and see whether the person can still do the job. If they cannot, you will find out within a day, and widening a role later is easy. Narrowing it after a year of habit is much harder, because people come to depend on access they never needed. Do not choose a role by its name alone. Names are not always what they sound like, so read the permissions the role lists before you assign it, as shown in the commands below.

### Management permissions and data permissions

A subtle point deserves attention now because it causes many support tickets. A role lists its permissions in two groups. **Actions** are management operations, such as creating, changing or deleting a resource. **DataActions** are operations on the data inside a resource, such as reading the contents of a file. Contributor on a storage account lets you manage the account, for example delete it or change its settings, but it does not by itself grant the right to read the files inside through Entra sign-in. For that you need a data role such as **Storage Blob Data Reader**. Lesson 6 explains this split fully. For now, remember that a management role and a data role are different things.

### Matching roles to people

For Northwind Shop the choices become straightforward. The developer who deploys web apps for one project gets Contributor on that project's resource group, not Owner on the subscription. The help desk technician who restarts machines gets Virtual Machine Contributor on the relevant group, or a custom role that allows only starting and restarting. The finance manager gets Cost Management Reader. Each of these grants is small and explainable, and if an auditor later asks why the help desk can restart machines, the answer is one sentence long. In every case the question to ask is the same: what is the smallest role that lets this person do their actual job?

### In practice

- You are setting up the contractor. They only build networking, so give them Network Contributor, not Contributor.
- Before assigning any role you are not sure about, read what it allows. This prints the full definition of Contributor as JSON, where `Actions` lists what is allowed and `NotActions` lists what is carved out:

```bash
az role definition list --name "Contributor" --output json
```

You will see that Contributor allows everything with `*` and then subtracts the permissions to manage authorization, which is why it cannot assign roles.

- List the names of all built-in roles to find one that fits. `--query` filters the output and `--output tsv` prints one name per line:

```bash
az role definition list --query "[?roleType=='BuiltInRole'].roleName" --output tsv
```

Add `| grep -i network` on Linux or macOS, or `| Select-String network` in PowerShell, to narrow the list.

### Common mistakes

- Using Owner "to be safe" because it always works.
- Expecting Contributor to be able to give a colleague access.
- Granting a management role and expecting it to open the data inside a storage account or key vault.
- Choosing a role by its name without reading its permissions.

### Key ideas

- Owner has full access and can assign roles. Contributor has full resource access but cannot assign roles. Reader only views. User Access Administrator manages access only.
- Narrow roles such as Virtual Machine Contributor and Cost Management Reader exist for single jobs, so use them when a person has one job.
- Roles list Actions for management operations and DataActions for operations on data.
- A management role does not by itself open the data inside a resource.
- Owner includes the power to grant any access, so keep Owners few.

### Key terms

- **Owner**: the role with full access plus the right to assign roles.
- **Contributor**: the role that manages resources but cannot assign roles.
- **Reader**: the role that can only view resources.
- **User Access Administrator**: the role that manages role assignments but not resources.
- **Built-in role**: a role provided and maintained by Microsoft.
- **Actions**: the management operations a role permits.
- **DataActions**: permissions on the data inside a resource, separate from management permissions.

## Lesson 3: Scopes and inheritance

Northwind Shop's subscription has several resource groups: `rg-finance`, `rg-network-prod`, `rg-shop-prod` and `rg-shop-dev`. When the contractor needs to work on the network, the quickest way to give them access is to assign a role on the whole subscription. It is also the way to give them access to the finance servers, which they have no reason to see. A role assignment always applies to a scope, and choosing the narrowest scope that works is how you stop a small need from becoming broad access. This lesson teaches the four scope levels, how inheritance moves access downwards, and how to work out why access is present or missing.

### The four levels of scope

A **scope** is the set of resources a role assignment applies to. Azure has four levels, from broadest to narrowest. At the top is the **management group**, a container that holds subscriptions. Below it is the **subscription**. Inside a subscription are **resource groups**, and inside those are the individual **resources**. A tenant has a single top-level **root management group**, and other management groups hang under it. A company with several subscriptions can use management groups to organise them, for example one for production and one for development.

Scopes are written as paths. The scope for the finance resource group looks like `/subscriptions/<subscription-id>/resourceGroups/rg-finance`. You will see these paths in portal pages, error messages and commands, and reading them from left to right tells you where you are in the structure: this subscription, then this resource group.

### Inheritance flows downward

The central rule is that permissions **inherit downward**. A role assigned on a subscription applies to every resource group and every resource inside it. A role assigned on a resource group applies to everything in that group. A role assigned on one resource applies only to that resource. Access can only flow down, never up: a role on a virtual machine says nothing about the group above it.

You cannot switch inheritance off. This is the point beginners miss. If somebody should not have access to `rg-finance`, you must not give them the role on the subscription above it, because there is no way to carve `rg-finance` out of it afterwards with an ordinary assignment. The remedy is to assign at the lower scopes where they do need access, or to restructure. This is also why good structure matters. If every resource lives in one resource group, there is no narrow scope to use. Groups built around one project or one team, as the resource group module taught, make precise access easy.

### Effective access

A person's **effective access** at a resource is everything they can do once all assignments are combined. Because assignments add together, it is the union of every assignment at that scope and every scope above it, including assignments made to groups the person belongs to. Suppose the contractor's group has Network Contributor on `rg-network-prod`, and an old assignment gives the same group Reader on the whole subscription. At the finance resource group the contractor can read, because of the subscription assignment, even though nobody meant that. Effective access is the thing to check, not any one assignment on its own.

### Choosing the scope

For each request, find the smallest scope that works. The contractor builds networking, so give their group Network Contributor on `rg-network-prod`. They cannot touch `rg-finance`. The security auditors need to read everything, so give their group Reader at the subscription, or at a management group if there are several subscriptions. Assigning high is correct there, because the need really is broad. The skill is not always going narrow. It is matching the scope to the real shape of the need, so that a broad need gets a broad grant of a weak role such as Reader, and a narrow need gets a narrow grant of a stronger role.

There is also a practical reason to prefer groups and higher scopes over many small assignments. Each subscription has a limit on the number of role assignments it can hold, so hundreds of individual assignments on single resources can eventually hit it. A few assignments to groups, at sensible scopes, keep you well below the limit.

### Working out unexpected access

When access is missing, or wider than you expect, the cause is nearly always an assignment you forgot at another scope. Check each level from the resource upwards: the resource, its group, the subscription and the management groups above. Remember to check the groups the person belongs to, as well as the person. A worked example: a developer reports that they can delete resources in `rg-shop-prod`, which they should not. Look at the group first. Nothing there. Look at the subscription and you find that their team's group was given Contributor there months ago for a one-off project and never removed. The group holds the role at a higher scope, and inheritance carries it down to production. The fix is to remove that assignment and add a narrower one on `rg-shop-dev`, in that order.

### In practice

- Give the contractor's group access to the network group only. They cannot see or touch `rg-finance`.
- A manager says "I removed Dev's access but they can still delete things". The assignment was removed at the resource group, but the same group still holds Contributor on the subscription. Find it by listing assignments at the subscription scope.
- List the assignments that apply at a scope, including those inherited from above. `--include-inherited` is what shows the ones from higher scopes:

```bash
az role assignment list --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance --include-inherited --output table
```

Read the `Scope` column. A row whose scope is shorter than the one you asked about is an inherited assignment, and that is where surprises hide.

### Common mistakes

- Assigning at the subscription because it is quicker than finding the right resource group.
- Removing a role at a resource and not noticing the same access still comes from a higher scope.
- Using Reader at the root scope for "everyone" without thinking about what they can then see.
- Building a flat structure with every resource in one group, so there is no narrow scope to use.

### Key ideas

- Scope has four levels: management group, subscription, resource group and resource.
- An assignment applies to its scope and everything below it. Inheritance cannot be turned off.
- Effective access is the union of every assignment at the scope and above, including those through groups.
- Choose the narrowest scope that works, and use management groups for broad access across subscriptions.
- When access is unexpected, check each level upwards.

### Key terms

- **Scope**: the set of resources a role assignment applies to.
- **Management group**: a container above subscriptions used to apply access and policy to many at once.
- **Root management group**: the single top-level management group of a tenant.
- **Inheritance**: the rule that an assignment at one scope also applies to every scope below it.
- **Effective access**: everything a principal can do after all assignments are combined.

## Lesson 4: Assigning and removing roles

Northwind Shop's finance manager asks for a new colleague to be given read access to the finance resources by the end of the day. This is a routine change, and doing it carefully, with the right permissions and a record, is what separates routine from risky. This lesson shows how to assign and remove roles in the portal and on the command line, what permission you need to do it, how to check the result, and why the order of changes matters in a clean-up.

### Who may assign roles

Assigning a role is itself an action that needs permission. You must be allowed to write role assignments at the scope in question, or above it. In practice this means one of three roles: Owner, User Access Administrator, or **Role Based Access Control Administrator**. The last one is newer and more careful than the first two. It can assign roles but can be restricted with conditions, such as allowing it to assign only a short list of roles. That makes it suitable for delegating routine access work to a team without giving them the power of Owner.

This is also why a Contributor cannot give a colleague access, which lesson 2 explained. They do not have the permission to write role assignments.

### Doing it in the portal

The portal route is the same at every scope. Open the resource, resource group or subscription you want to change, choose **Access control (IAM)** from the menu, and select **Add role assignment**. You pick the role, choose who receives it and confirm. The same page has a **Check access** tab, which is the tool to reach for when someone asks why they can or cannot do something: enter a person's name and it shows the roles they hold at that scope.

Changes do not always take effect instantly. A new or removed assignment can take a few minutes to apply, and a user may need to sign out and back in, or refresh their session, before they see it. So when you test a change and it seems to have failed, wait a few minutes before you conclude it did.

### Doing it from the command line

Scripts and repeatable changes use the command line. When you name a group in a script, use its **object ID**, the unique identifier Entra gives every object, instead of its display name. Two groups can have similar names, and an ID cannot be mistaken for another. You also say what type of principal it is, so Azure does not have to guess.

Whichever route you take, check the result. In the portal, use Check access for the person at the scope you changed. On the command line, list the assignments at that scope and confirm that the new row is there with the role and principal you expected. A command that returns without an error has told you that the request was accepted, not that the access works the way the requester needs, so ask the person to try the task they were stuck on. If the person reaches a resource through a group, remember that they must be a member of that group before the assignment helps them.

Removing an assignment is the reverse. It removes the link between the principal, role and scope, but it does not delete the person's account, the group or the role definition, so it is safe in that sense. It will, however, remove access, so check what depends on it first.

### Leave a trail and change in a safe order

Every role change is recorded in the **Activity log**, which shows who made the change and when. That is useful, but the log only shows what happened, not why. So make role changes through a ticket or change record that states the reason. Write down who asked, who approved, which principal, role and scope you used, and, for temporary access, the date it should end. Diary the removal. Temporary access that nobody removes is the most common way for permissions to pile up, and a calendar reminder costs far less than finding it in an audit. Some organizations go further and let Privileged Identity Management hand out roles for a fixed time, which removes the need to remember. A year from now somebody will find an assignment and wonder if it can be removed, and the ticket is the only thing that can tell them.

The order of changes matters too. Suppose you are replacing a broad Contributor assignment on the subscription with narrower ones on specific groups. If you remove the broad one first, people lose access in the middle of the working day before the replacements exist. So add the new, narrower assignments first, check that they work, and then remove the old broad one.

### In practice

- Give the group read access to the finance resource group. `--assignee-object-id` is the group's ID, `--assignee-principal-type` says it is a group and `--scope` is where it applies:

```bash
az role assignment create \
  --assignee-object-id <group-object-id> \
  --assignee-principal-type Group \
  --role "Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance
```

- Remove the same assignment later:

```bash
az role assignment delete \
  --assignee <group-object-id> \
  --role "Reader" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance
```

- The same tasks in Azure PowerShell, creating, listing and removing in turn:

```powershell
New-AzRoleAssignment -ObjectId <group-object-id> -RoleDefinitionName "Reader" -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
Get-AzRoleAssignment -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
Remove-AzRoleAssignment -ObjectId <group-object-id> -RoleDefinitionName "Reader" -Scope "/subscriptions/<subscription-id>/resourceGroups/rg-finance"
```

- Find every Owner on a subscription, often the first step in an access clean-up. The query keeps the name, the type and the scope of each assignment:

```bash
az role assignment list --role "Owner" --scope /subscriptions/<subscription-id> --query "[].{who:principalName, type:principalType, scope:scope}" --output table
```

If the list is long, or contains individual users instead of a small group, that is your first finding.

### Common mistakes

- Removing a broad role first and leaving people locked out before the replacement is in place.
- Assigning a role to a person when a group would be better.
- Making a change with no ticket, so nobody knows why the access exists a year later.
- Retesting before the change has taken effect and deciding it failed.

### Key ideas

- Assigning roles needs permission to write role assignments: Owner, User Access Administrator or Role Based Access Control Administrator.
- The portal route is Access control (IAM), then Add role assignment, and Check access shows what someone can do.
- Scripts should use object IDs and state the principal type.
- Changes can take a few minutes to take effect.
- Removing an assignment does not delete the account, group or role.
- Add the new narrower assignments first, then remove the broad one, and record the reason in a ticket.

### Key terms

- **Access control (IAM)**: the portal page where role assignments are viewed and changed.
- **Check access**: the portal tool that shows what a person can do at a scope.
- **Object ID**: the unique identifier Entra ID gives to a user, group or other object.
- **Activity log**: the Azure record of management operations, including role changes.
- **Role Based Access Control Administrator**: a role that assigns roles, which can be restricted with conditions.

## Lesson 5: Custom roles and reading effective access

The help desk at Northwind Shop needs to start and restart virtual machines, nothing else. Virtual Machine Contributor is too broad, because it can also delete and resize machines. No built-in role matches exactly, so this is a case for a custom role. This lesson shows how a role definition is written, how Azure matches permissions, why `NotActions` is not a deny, and which other controls can block someone whose role looks correct. It ends with the skill that ties the module together: explaining exactly why a person has the access they do.

### When to create a custom role

A **custom role** is a role you define yourself when no built-in role matches the job. Create one only after checking that a built-in role does not already fit, because every custom role is something you must maintain: when Azure adds new operations, your role does not pick them up automatically. If a built-in role is close but slightly too broad, the right answer is often a custom role, as here. If one fits well, use it. Before you write a role, find out which operations exist. Every Azure resource provider publishes the operations it supports, and you can list them from the command line, so you are choosing from the real names and not guessing at them.

### What a role definition contains

A role definition is a JSON document. Its main fields are these. `Name` and `Description` identify it. `Actions` lists the management operations the role allows. `NotActions` lists operations to subtract from that allowed set. `DataActions` and `NotDataActions` do the same for operations on data inside resources. `AssignableScopes` lists where the role may be assigned, such as one subscription.

An action is a string in the pattern `Provider/resourceType/operation`. For example, `Microsoft.Compute/virtualMachines/start/action` means "start a virtual machine". A wildcard covers many at once: `Microsoft.Compute/*` allows every operation in the compute provider, which includes creating and deleting virtual machines. Wildcards are convenient and easy to get wrong, so check what they include. A role that lists `Microsoft.Compute/virtualMachines/*` includes delete, which is exactly what the help desk must not have, whereas four explicit action names include nothing else. When you are unsure, prefer the explicit list and add to it as real needs appear.

### NotActions is not a deny

`NotActions` confuses nearly everyone at first. It does not create a deny. It subtracts permissions from the same role's allowed set. Contributor, for example, allows everything with a wildcard and then lists the authorization actions in `NotActions`, which is why it cannot assign roles. But if a person has a second assignment, from another role or through another group, that grants the same permission, they still have it, because assignments add together. So `NotActions` is a way to shape one role, not a way to forbid something to a person.

### Other things that can block access

Azure does have real deny controls, and they explain why someone with an apparently correct role is still refused. **Deny assignments** do exist, but you cannot create them with a normal role assignment. Azure creates them itself for features such as managed applications and deployment stacks, and they block access even where a role would allow it. **Resource locks**, from the resource organization module, are a different control: a `CanNotDelete` or `ReadOnly` lock stops deletion or change whatever someone's role says. Neither appears in the role assignment list, so when a person who should have access is refused, look at locks and deny assignments as well. The error message usually helps: a lock error names the lock, and a role problem names the missing action, for example that the client does not have authorization to perform `Microsoft.Compute/virtualMachines/delete/action`. That action name is exactly what you need to compare with your role definition.

### Explaining someone's access

The skill that ties the module together is explaining why a person has the access they have. Work through it in order. Find the person's group memberships. List the assignments for the person and for each of their groups, at the scope you care about and at every scope above it. Combine them. Then check for locks and deny assignments. If you can name each assignment that contributes and why it exists, you have an answer. If you cannot, you have found something to clean up. Keep the finished explanation in the ticket, because the next person to ask the same question will save an hour by reading it.

### In practice

- The help desk needs to view, start, restart and deallocate virtual machines, but not delete or resize them. Define a custom role that lists exactly those four actions and can be assigned in one subscription:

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

- Create it from the file, then list your custom roles to confirm it exists:

```bash
az role definition create --role-definition vm-operator.json
az role definition list --custom-role-only true --output table
```

- A user asks "why can I see this?". List the assignments for their groups as well as for the user, and use `--include-inherited` to see assignments from above. Record each finding in your ticket: the principal, the role, the scope and the reason.
- To see the real operation names for a provider before you write them in a role, list them. This prints the operations of the compute provider, and you can filter for the ones you want:

```bash
az provider operation show --namespace Microsoft.Compute --query "resourceTypes[?name=='virtualMachines'].operations[].name" --output tsv
```

- Test the role before you roll it out. Assign it to one help desk person and check that they can restart a machine but that a delete is refused.

### Common mistakes

- Creating a custom role when a built-in one already fits, which leaves you maintaining it.
- Treating NotActions as a deny.
- Writing wildcards that grant much more than intended.
- Forgetting that a lock or a deny assignment can block someone whose role looks correct.
- Finishing an access clean-up without keeping a record of what it replaced.

### Key ideas

- Create a custom role only when no built-in role fits, and expect to maintain it.
- A role definition is JSON with Actions, NotActions, DataActions, NotDataActions and AssignableScopes.
- Actions follow the pattern Provider/resourceType/operation, and wildcards cover many operations at once.
- NotActions subtracts from one role's allowed set. It is not a deny, and another assignment can still grant the permission.
- Deny assignments and resource locks can block access that roles allow.
- To explain access, combine every assignment for the person and their groups at the scope and above, then check locks and deny assignments.

### Key terms

- **Custom role**: a role you define yourself in JSON.
- **NotActions**: permissions removed from the role's allowed set, which is not a deny.
- **AssignableScopes**: the scopes where a custom role can be assigned.
- **Deny assignment**: a block created by Azure features that overrides role assignments.
- **Resource lock**: a setting that prevents a resource being deleted or changed.
- **Wildcard**: the `*` character, which stands for any operation in an action pattern.

## Lesson 6: Control plane and data plane roles

A Northwind Shop developer is a Contributor on the shop's resource group. They create a storage account for product images without trouble. Then they open a container in the portal and see "You do not have permission to list the data". They are confused, and the ticket says "I am a Contributor but I cannot open the file". Nothing is broken. Every Azure service has two layers of operations, and a role usually grants one layer or the other. This lesson explains the two layers, the roles that belong to each, the traps that come with them, and how to fix this ticket correctly.

### Two layers of operations

The **control plane** manages the resource itself: create it, resize it, change its settings, delete it. Requests to the control plane go to Azure Resource Manager, the same management endpoint that the portal, the command line and templates use. The **data plane** works with what is inside the resource: read a blob, send a message to a queue, read a secret from a key vault. Data plane requests go to the service's own address, such as a storage account's blob endpoint or a key vault's URL, and they are authorized by the service.

An analogy is a storage unit. The control plane is the rental office. It decides who rents the unit, how big it is, and when it is closed. The data plane is what happens at the door of the unit: who may open it and take things out. Being allowed to rent the unit does not by itself give you a key to the others' boxes.

### How roles describe the two layers

Azure RBAC covers both layers, and a role definition keeps them apart. Control plane permissions are listed under `Actions` and `NotActions`. Data plane permissions are listed under `DataActions` and `NotDataActions`. The roles you met first, **Owner**, **Contributor** and **Reader**, are control plane roles. Contributor can create and delete a storage account, but it does not by itself include permission to read the blobs in it through Microsoft Entra authorization.

Data plane roles are named for the job they do. For storage they include **Storage Blob Data Reader**, **Storage Blob Data Contributor** and **Storage Queue Data Message Sender**. For Key Vault, when it uses Azure RBAC, they include **Key Vault Secrets User**, which can read secrets, and **Key Vault Administrator**, which can manage nearly everything in the vault's data. The names tell you which layer and which job, so read them.

### Why it matters for security

The two layers are not entirely separate, and the gap between them is where mistakes hide. A person with a control plane role can often reach the data in other ways. A storage account has **access keys**, long secret strings that give complete access to its data. Contributor includes the permission to list those keys, so a Contributor can fetch a key and read every file with it. This is why Contributor on a storage account deserves the same care as a data role, and why leaving shared account keys enabled can undermine the role assignments you carefully made, since keys bypass them.

Some services also have more than one access model. A key vault can use Azure RBAC or the older **access policies**, and only one is in force at a time. A storage account can accept account keys and shared access signatures as well as Entra authorization. Before you assign a role, check which model the resource uses. If a key vault is set to access policies, a new role assignment will appear to do nothing, which is a classic way to lose an afternoon.

### Scope and the narrowest grant

Scopes and inheritance work for the data plane exactly as they do for the control plane. A data role assigned at a resource group applies to every storage account in that group. So assign data roles as narrowly as the task allows. A single container or a single vault is better than a whole subscription, and a role that lets one application read secrets from one vault is far safer than one that lets it read everything in the subscription.

### Fixing the ticket

Return to the developer. They have a control plane role and need a data plane role. The fix is to assign **Storage Blob Data Contributor** to them at the scope of the storage account, or of the specific container if only one is needed. They do not need Owner, and giving them Owner would not be the right fix, because it still would not necessarily include data actions. Then wait a few minutes for the assignment to take effect before testing again.

### In practice

- The developer cannot list the data in a container. Assign the data role at the storage account scope, then ask them to try again in a few minutes.
- An application's managed identity needs to read secrets. Assign **Key Vault Secrets User** on that one vault, not Contributor on the subscription.
- Before you assign a role, look at what it allows in each layer. This prints the control plane `actions` and the data plane `dataActions` of the role:

```bash
az role definition list --name "Storage Blob Data Reader" \
  --query "[0].{actions:permissions[0].actions, dataActions:permissions[0].dataActions}"
```

For this role you should see only read operations under `dataActions`, and none that change anything.

- Assign a data role at the narrowest useful scope. `<storage-account-resource-id>` is the long ID of the account, which `az storage account show --query id` prints:

```bash
az role assignment create \
  --assignee <user-or-principal-object-id> \
  --role "Storage Blob Data Reader" \
  --scope <storage-account-resource-id>
```

- Before concluding that the assignment failed, check that the vault or account uses the access model you expected.

### Common mistakes

- Granting Owner or Contributor to fix a data access error. It either does not fix it or grants far more than needed.
- Forgetting that a role assigned in the control plane layer says nothing about data, and the other way round.
- Assigning a data role at subscription scope for convenience, so every storage account and vault below it opens to that person.
- Assuming a Key Vault uses RBAC when it is set to access policies, so the new role assignment has no effect.
- Leaving account keys enabled and shared, which bypass the role assignments you carefully made.

### Key ideas

- The control plane manages resources through Azure Resource Manager. The data plane works with what is inside them, at the service's own endpoint.
- Roles list control plane permissions as Actions and data plane permissions as DataActions.
- Owner, Contributor and Reader are control plane roles. Data roles such as Storage Blob Data Reader and Key Vault Secrets User cover the data plane.
- A control plane role can sometimes reach data through account keys, so treat it with care.
- Check whether a resource uses Azure RBAC or an older model, such as Key Vault access policies, before assigning roles.
- Assign data roles at the narrowest scope that works.

### Key terms

- **Control plane**: the management layer used to create, configure and delete resources.
- **Data plane**: the layer used to work with the data inside a resource.
- **Actions / DataActions**: the control plane and data plane permissions a role definition lists.
- **Storage Blob Data Reader**: a built-in data plane role that allows reading blobs and containers.
- **Access key**: a long secret that gives full access to a storage account's data.
- **Access policy**: the older Key Vault permission model that sits beside Azure RBAC.
