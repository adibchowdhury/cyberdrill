# Module 15: Privileged Access and Just-in-Time Access

Some accounts can change everything: create users, delete subscriptions, turn off logging. If one of those accounts is stolen, the damage is large, so these accounts need tighter control than ordinary ones. This module covers what makes an account privileged, how Microsoft Entra Privileged Identity Management (PIM) gives admin rights only when they are needed, how approvals and time limits work, how access reviews clean up old access, and why every tenant keeps a pair of break-glass accounts. Examples use Microsoft Entra ID and Azure, and the ideas carry over to AWS.

## Lesson 1: What makes an account privileged

An account is privileged when what it can do, not who owns it, makes it dangerous. You need to spot these accounts before you can protect them.

### Key ideas
- A **privileged account** holds a role that can change security settings, other people's access, or large amounts of data or infrastructure.
- In Microsoft Entra ID, **Global Administrator** is the most powerful directory role. Others are also sensitive, such as **Privileged Role Administrator**, **Security Administrator** and **User Administrator**. Check Microsoft's list of privileged roles for the full set.
- In Azure, **Owner** and **User Access Administrator** at a subscription or management group can grant access to others, and **Contributor** can change or delete almost every resource.
- In AWS, the **root user** and any identity with `AdministratorAccess` or broad `iam:*` permissions are privileged.
- **Least privilege** means giving each person the smallest role that does the job. A person who only resets passwords needs Helpdesk Administrator, not Global Administrator.
- **Standing access** (also called permanent or always-on access) means the person holds the role all day, every day, even when they are asleep or on holiday. A stolen standing admin account is dangerous at any hour.
- Microsoft recommends keeping the number of Global Administrators small, with fewer than five. Count the real number in your own tenant.
- Admins should use **separate admin accounts** for admin work, not their everyday mailbox and browser account. A phished everyday account then cannot change the tenant.

### In practice
- A new tenant has one Global Administrator, the person who created it. A year later, five people hold the role because it was the quickest way to fix problems. This is called role creep.
- List who holds directory roles in the Entra admin center under Identity, then Roles & admins, then a role, then Assignments.
- List role assignments with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory","User.Read.All"
$gaRole = Get-MgRoleManagementDirectoryRoleDefinition -Filter "displayName eq 'Global Administrator'"
Get-MgRoleManagementDirectoryRoleAssignment -Filter "roleDefinitionId eq '$($gaRole.Id)'" -ExpandProperty Principal |
    Select-Object @{n='Who';e={$_.Principal.AdditionalProperties.displayName}}, PrincipalId
```

- List Azure Owners on a subscription with the Azure CLI:

```bash
az role assignment list --role Owner --scope /subscriptions/<subscription-id> --output table
```

### Common mistakes
- Giving Global Administrator because it "always works", instead of finding the smaller role.
- Using one account for email, browsing and administration.
- Forgetting service principals and guests, which can also hold privileged roles.
- Never reviewing who holds a role after a project ends or a person changes job.

### Key terms
- **Privileged account**: an account whose permissions can change security, access or infrastructure at scale.
- **Least privilege**: giving only the permissions needed for the task.
- **Standing access**: a role that is held permanently, whether or not it is being used.
- **Role creep**: roles building up over time because nobody removes them.

## Lesson 2: Just-in-time access with PIM

Instead of holding a powerful role all the time, a person can ask for it when they need it and lose it automatically afterwards. This is **just-in-time (JIT) access**.

{{visual:pim-activation}}

### Key ideas
- **Privileged Identity Management (PIM)** is the Entra feature that provides JIT access. It needs a Microsoft Entra ID P2 or Microsoft Entra ID Governance license for the people it manages. Check the current licensing page before you promise it to a customer.
- PIM has two kinds of assignment. An **eligible** assignment means the person *can* get the role, but does not hold it yet. An **active** assignment means the person holds the role now.
- To use an eligible role the person **activates** it. They choose the role, give a reason and, depending on the rules, complete MFA or wait for approval. The role then lasts for a set time and expires by itself.
- Both kinds can be **permanent** or **time-bound**, with a start and end date. A contractor might be eligible only until the end of their contract.
- PIM covers more than Entra roles. It also manages **Azure resource roles** (such as Owner on a subscription) and **PIM for Groups**, where membership of a group that carries access can be eligible.
- Every activation is recorded in the **audit history**, so you can see who held which role, when and why.
- The aim is that, at any moment, almost nobody is an active Global Administrator. An attacker who steals an account that is only *eligible* has to get past MFA and the activation rules first.
- AWS has no feature called PIM. The same idea is built with **IAM roles** that people **assume** for a short session (temporary credentials from AWS STS), often through **IAM Identity Center** permission sets with a short session duration.

### In practice
- Open the Entra admin center, then Identity governance, then Privileged Identity Management, then Microsoft Entra roles.
- A support engineer who needs to reset a privileged user's password goes to **My roles**, selects **Eligible assignments**, chooses Activate, types "INC-4812 reset password for finance admin", and the role is active for the next few hours.
- Check who holds a role right now by listing active schedule instances:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory"
Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance -All |
    Select-Object PrincipalId, RoleDefinitionId, AssignmentType, StartDateTime, EndDateTime
```

- List who is eligible, but not currently active:

```powershell
Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance -All |
    Select-Object PrincipalId, RoleDefinitionId, StartDateTime, EndDateTime
```

### Common mistakes
- Making people eligible but leaving the old permanent assignment in place. They then still hold standing access.
- Turning PIM on without telling admins how to activate a role, so they cannot work during an outage.
- Forgetting that a role takes a moment to apply after activation, and that a token may need a fresh sign-in to show the new role.
- Assuming PIM replaces MFA. It adds to it.

### Key terms
- **Just-in-time (JIT) access**: access granted only when needed and removed afterwards.
- **PIM**: Privileged Identity Management, the Entra service for eligible and time-bound roles.
- **Eligible assignment**: permission to request a role.
- **Active assignment**: a role the person holds now.
- **Activation**: the act of turning an eligible role into an active one.

## Lesson 3: Approval workflows and time limits

PIM lets you set rules per role. Strong rules on the highest roles, and lighter ones on lower roles, keep security without slowing everyone down.

### Key ideas
- Each role has its own **role settings**. They cover activation, assignment and notifications.
- **Maximum activation duration** is how long an activation lasts. The default is 8 hours, and an admin can change it (the allowed range runs from 30 minutes to 24 hours). Shorter is safer.
- **Require justification** makes the person explain why they need the role. **Require ticket information** adds a ticket number so the activation can be matched to a request.
- **Require Azure MFA on activation** forces a fresh multi-factor check at the moment of activation. Admins who signed in with MFA hours earlier must prove themselves again.
- **Require approval** sends the request to one or more **approvers** before the role is given. Use it for the highest-risk roles such as Global Administrator. A request that nobody approves in time expires.
- Use **Conditional Access authentication context** if a role needs a particular sign-in strength, such as a phishing-resistant method, on activation.
- **Notifications** email the admins, the requester and approvers when a role is activated, so a surprise activation is noticed.
- Pick limits by risk. A common pattern is 1 to 4 hours with justification and MFA for ordinary admin roles, and approval for Global Administrator and Privileged Role Administrator.
- Approvers must be reachable. An approval rule is worth nothing if the one approver is on holiday during an outage.

### In practice
- A change request says: "Auditors want a second person to approve any Global Administrator use." In PIM, open the role's settings, turn on **Require approval to activate**, and choose two approvers. Set the maximum duration to 2 hours and require a ticket number.
- Test the rule yourself with a test account before you tell everyone. Activate the role, check the approver sees the request, and check the role disappears when time runs out.
- Record what you changed in a change record: old setting, new setting, who approved the change, and the date.

### Common mistakes
- Setting the longest duration, 24 hours, for every role "so nobody is annoyed". That brings back standing access.
- Choosing approvers who are themselves holders of the role being approved, or a single approver with no backup.
- Requiring approval on every role, so admins find ways around PIM.
- Changing settings with no test and no record.

### Key terms
- **Role settings**: the activation and assignment rules of a single role in PIM.
- **Maximum activation duration**: how long an activation lasts before it ends.
- **Approver**: a person who accepts or rejects an activation request.
- **Justification**: the written reason given for activating a role.

## Lesson 4: Access reviews

Access piles up. People change teams, projects end and guests are forgotten. An **access review** asks the right person, on a schedule, whether access is still needed.

### Key ideas
- An **access review** is a recurring check of who has access to a group, an application, an access package or a privileged role.
- Access reviews belong to **Microsoft Entra ID Governance**, so check licensing before you plan them.
- Choose the **reviewers**. They can be the resource owners, the users' managers, selected people, or the users themselves (self-review). For privileged roles, a security lead or a role owner is more reliable than self-review.
- Set a **schedule** (weekly, monthly, quarterly or annual) and a **duration** during which reviewers can respond.
- Reviewers choose **Approve** or **Deny**, and can give a reason. You can ask for a reason on every decision.
- You decide what happens when nobody answers. With **auto apply results** on, denied users lose access when the review ends, and you can set the default for no response (for example, remove access). Without it, an administrator applies the results by hand.
- **PIM access reviews** target role assignments, so you can review who is eligible for Global Administrator each quarter.
- Reviews are especially valuable for **guest users**, who often remain long after a collaboration has ended.
- AWS has no single equivalent. Teams review IAM with **IAM Access Analyzer** (including unused access findings), credential reports and last-used data, plus their own review process.

### In practice
- A manager asks for a quarterly review of all admin roles. In the Entra admin center, open Identity governance, then Access reviews, then New access review. Choose Teams + Groups or Azure resources and Entra roles as the scope, select the roles, pick the reviewers, set it to recur every 3 months, and turn on auto apply.
- Run a first review on a smaller scope, such as a single role, to check reviewers understand it before it reaches everyone.
- Keep the results. Auditors ask for the review history, who decided and what changed.

### Common mistakes
- Letting reviewers approve everything in a click because they do not know what each person does. Give them context, and a short guide.
- Setting no default for "no response", so unreviewed access stays.
- Reviewing too much at once, which gives reviewers fatigue.
- Never closing the loop by checking that denied users actually lost access.

### Key terms
- **Access review**: a scheduled check of who should keep access.
- **Reviewer**: the person who decides whether access continues.
- **Auto apply**: automatically removing access that was denied.
- **Review fatigue**: reviewers approving without thinking because there are too many requests.

## Lesson 5: Break-glass accounts

PIM, MFA and Conditional Access all depend on the cloud sign-in working. If a bad policy locks every admin out, you need a way back in. This is the **break-glass** (or **emergency access**) account.

### Key ideas
- A **break-glass account** is a highly privileged account kept for emergencies, such as a Conditional Access mistake, an MFA service outage, or loss of the people who hold admin rights.
- Microsoft recommends at least **two** emergency access accounts, so one lost credential does not leave you locked out.
- They should be **cloud-only** accounts on the tenant's initial `*.onmicrosoft.com` domain, not synced from on-premises Active Directory, and not tied to a single person, so they still work if the on-premises directory or federation fails.
- They hold the **Global Administrator** role as a **permanent active** assignment. PIM is not used, because PIM itself depends on sign-in.
- Each one has a **long, random password** (stored in two sealed places, such as a safe), or, in current guidance, a **passkey or FIDO2 key** that is phishing-resistant. Because Microsoft now requires MFA for admin portals, plan how these accounts will meet that requirement, and check Microsoft's current emergency access guidance.
- Keep them out of normal use. A break-glass account is not a spare admin login for convenience.
- **Monitor** them closely. Send an alert whenever either one signs in, using sign-in log queries or an alert rule in Azure Monitor, so any use is noticed at once.
- **Test** them regularly, such as every few months, and record the test. A break-glass account that has never been tested may not work on the day.
- Excluding break-glass accounts from some Conditional Access policies is a common design, so a mistake in a policy cannot lock them out. Treat that as a deliberate exception, protect them in other ways, and document it.
- In AWS, protect the **root user** in a similar way: strong MFA, no access keys, and use only for the few tasks that need it.

### In practice
- Create `bg-admin-01@contoso.onmicrosoft.com` and `bg-admin-02@contoso.onmicrosoft.com`, assign Global Administrator, set long random passwords and register a FIDO2 key for each. Store each key and password in a separate, sealed location, and record who may open them.
- Create an alert that fires on any sign-in by those accounts. Find the sign-ins in the Entra admin center under Monitoring and health, then Sign-in logs, filtered by user.
- Write a short runbook: when to use the account, who authorises it, and what to do afterwards (rotate the password, review what was changed, record the incident).

### Common mistakes
- Creating only one break-glass account.
- Setting a phone number or personal mobile as its only MFA method, so the account depends on one person.
- Never testing the account, or testing it and forgetting to alert.
- Using the account for everyday work, so its use stops being a warning sign.
- Leaving it out of PIM discussions entirely, so the auditors and the team do not know it exists.

### Key terms
- **Break-glass (emergency access) account**: a protected, permanent admin account used only when normal access fails.
- **Cloud-only account**: an account that exists only in the cloud directory, not synced from on-premises.
- **Runbook**: a written step-by-step procedure for a known situation.
- **Root user (AWS)**: the account owner identity with unrestricted access to an AWS account.

## Lesson 6: PIM for groups and Azure resources

Lesson 2 used PIM for Microsoft Entra roles. The same just-in-time idea also covers two other things: membership of groups, and roles on Azure resources. Knowing which one you are looking at keeps you from protecting the wrong layer.

### Key ideas
- PIM manages three kinds of assignment: **Microsoft Entra roles** (directory roles such as Global Administrator), **Azure resources** (Azure RBAC roles on a management group, subscription, resource group or resource) and **groups** (membership or ownership of a role-assignable or security group).
- **PIM for Groups** (also called privileged access groups) lets a person be an **eligible** member or owner of a group and activate that membership when needed. The group can in turn hold Entra roles, Azure roles or access to an app, so one activation can grant several permissions at once.
- Using a group as the middleman means you set the approval rules, time limit and justification requirements **once on the group**, instead of repeating them for each role.
- To give a group Entra directory roles, create it as a **role-assignable group**. This option can only be chosen when the group is created.
- For **Azure resources**, you first **discover** and onboard a subscription or management group in PIM. After that, you can make an Azure RBAC assignment eligible instead of permanent, for example Owner on a production subscription.
- Role settings are separate for each role and scope. Typical settings are the maximum activation duration, whether justification, a ticket number, MFA or approval is required, and who is notified.
- Activation is time-bound. When the time runs out, the permission is removed without anyone having to remember.
- PIM needs **Microsoft Entra ID P2** or Microsoft Entra ID Governance licensing. Check Microsoft's current licensing page before you promise it to a customer.
- AWS has a similar pattern but not one feature: engineers sign in with low-privilege roles and **assume** a more powerful IAM role for a limited session (the session length is set on the role, and tools such as IAM Identity Center permission sets can enforce it).

### In practice
- A team needs occasional Contributor access to a production subscription. Create a group `grp-prod-contributors`, assign it Contributor on the subscription as a permanent role, then in PIM for Groups make the engineers **eligible** members. They activate for a few hours, with a justification, when they need it.
- To make a direct Azure role eligible, open the subscription in the Azure portal, then Access control (IAM), then Role assignments, and add an assignment of type **Eligible**. You can also manage this from Privileged Identity Management in the Entra admin center.
- Check what is happening with the PIM audit history, and watch for people who activate every day. Those roles may need to be permanent for that group, or the task may need a different design.

### Common mistakes
- Protecting Entra roles with PIM and leaving permanent **Owner** on subscriptions, which is just as powerful.
- Creating a normal group and later finding it cannot hold directory roles because it was not created as role-assignable.
- Making someone eligible and permanently active in the same role, which defeats the point.
- Setting a 24-hour maximum activation for a task that takes ten minutes.

### Key terms
- **PIM for Groups**: just-in-time, eligible membership or ownership of a group.
- **Role-assignable group**: a group that can be assigned Microsoft Entra directory roles.
- **Eligible assignment**: a role or membership the person can activate when needed.
- **Active assignment**: a role or membership that applies now, either permanently or until it expires.

## Lesson 7: Entra roles and Azure roles side by side

New cloud administrators often mix up two role systems that sound alike. They are separate, they protect different things, and PIM can manage both. Understanding the split explains many "I am Global Administrator but cannot see the subscription" tickets.

### Key ideas
- **Microsoft Entra roles** control the **directory**: users, groups, applications, Conditional Access, domains and tenant settings. Examples are Global Administrator, User Administrator and Application Administrator.
- **Azure RBAC roles** control **Azure resources**: virtual machines, storage accounts, networks and so on. Examples are Owner, Contributor and Reader. They are assigned at a scope (management group, subscription, resource group or resource) and inherited downward.
- The two systems are **independent**. A Global Administrator does not automatically get access to subscriptions. A Global Administrator can **elevate access** (a switch in the Entra admin center properties) to be given User Access Administrator at the root scope, which is a deliberate, logged action for emergencies. Turn it back off afterwards.
- Different tools show different assignments. Entra roles appear under Roles and administrators in Entra. Azure roles appear under Access control (IAM) on the resource.
- Least privilege means choosing the **narrowest role at the narrowest scope**. For Entra, prefer roles like Helpdesk Administrator or Groups Administrator over Global Administrator. For Azure, prefer Reader or a specific role over Owner.
- **Owner** and **User Access Administrator** can grant access to others, so treat them like privileged directory roles.
- Both systems can be made just-in-time with PIM, with separate eligible assignments and separate settings for each.
- AWS combines both ideas differently. IAM controls who can use the account, and IAM policies control what they can do to resources, with no separate directory-versus-resource split inside one account.

### In practice
- A new engineer asks for "admin on everything". Ask what they need to do. Resetting passwords needs an Entra role such as Helpdesk Administrator. Restarting a VM needs an Azure role such as Virtual Machine Contributor on that resource group.
- Check a user in both places. In Entra, open the user, then Assigned roles. In Azure, open the subscription, then Access control (IAM), then Check access, and enter the user's name.
- Review the permanent assignments of both kinds quarterly (see lesson 4) and move the strong ones to eligible.

```bash
# List Azure role assignments for a user at a scope
az role assignment list --assignee user@contoso.com --scope /subscriptions/<subscription-id> --output table
```

### Common mistakes
- Assuming a Global Administrator can manage every subscription.
- Giving Owner on a subscription to solve a problem that needed a narrow role on one resource group.
- Leaving the elevated-access switch turned on after an emergency.
- Reviewing only one of the two role systems, so powerful assignments in the other go unnoticed.

### Key terms
- **Microsoft Entra role**: a role that controls tenant directory tasks.
- **Azure RBAC role**: a role that controls actions on Azure resources at a scope.
- **Scope**: the level at which a role applies, and from which it is inherited.
- **Elevate access**: a logged, temporary way for a Global Administrator to gain User Access Administrator at the root scope.
