# Module 15: Privileged Access and Just-in-Time Access

Some accounts can change everything: create users, delete subscriptions, turn off logging. If one of those accounts is stolen, the damage is large, so these accounts need tighter control than ordinary ones. This module covers what makes an account privileged, how Microsoft Entra Privileged Identity Management (PIM) gives admin rights only when they are needed, how approvals and time limits work, how access reviews clean up old access, and why every tenant keeps a pair of break-glass accounts. Examples use Microsoft Entra ID and Azure, and the ideas carry over to AWS.

## Lesson 1: What makes an account privileged

Contoso is a small company that signed up for Microsoft 365 and Azure two years ago. On day one, Priya Nair, the first IT hire, created the tenant and became its Global Administrator. Since then, whenever something would not work, somebody asked Priya for admin rights "just to fix it", and she gave them the most powerful role because it always worked. Today six people can delete the company's subscriptions, and two of them are using the same account they use to read email on their phones. This lesson explains how to recognise a privileged account, why that matters, and what a safer starting position looks like.

### Privilege is about what an account can do

An account is **privileged** because of its permissions, not because of who owns it or what their job title is. A receptionist with no special roles is an ordinary user, and a contractor who holds a powerful role is a privileged one. The test is a question: if an attacker took over this account tonight, how much could they change? If the answer includes other people's access, security settings, logs, or large amounts of data and infrastructure, the account is privileged.

In Microsoft Entra ID, the most powerful role is **Global Administrator**, which can read and change almost everything in the tenant. Several others are also sensitive. **Privileged Role Administrator** can give roles to other people, so it can make anyone a Global Administrator. **Security Administrator** can change security settings, and **User Administrator** can reset passwords for many users. Microsoft publishes a list of roles it classes as privileged, and you should read it for the full set rather than guess.

Azure has its own set. At the level of a subscription or a management group, **Owner** can do everything including granting access, **User Access Administrator** can grant access to others without managing the resources, and **Contributor** cannot grant access but can change or delete almost every resource. Module 11 explained how scopes work. In AWS, the **root user** of an account and any identity with the `AdministratorAccess` policy or broad `iam:*` permissions are the privileged ones.

Service principals and guest users can hold these roles too. Do not look only at people.

### Why standing access is the real risk

Most administrators use their role for a few minutes a day, but the role stays attached to their account for 24 hours of every day, including nights and holidays. That always-on state is called **standing access**, also described as permanent access. It matters because an attacker does not care when you work. If a phished password lets them in at 3 a.m., a standing role is already waiting for them, and nothing separates their sign-in from yours.

The long-term answer is to hold privilege only while it is being used, which the next lessons teach with Privileged Identity Management. The first step is simpler: make the pool of privileged accounts as small as it can be, and give each of them the smallest role that fits the job.

### Least privilege and separate admin accounts

**Least privilege** means giving each person the smallest set of permissions that lets them do their work. A person whose job is to reset forgotten passwords needs **Helpdesk Administrator**, not Global Administrator. A person who only manages group membership needs **Groups Administrator**. Entra ID offers dozens of built-in roles because narrower roles exist for most tasks, and finding the right one takes a few minutes of reading. Microsoft recommends keeping Global Administrators few, fewer than five in a typical organization. Count the real number in your own tenant and be ready to explain each one.

Administrators should also use **separate accounts** for administration. An administrator's everyday account opens email, clicks links and browses the web, which is exactly where phishing arrives. If that same account holds Global Administrator, one bad click gives away the tenant. A second account, used only for admin tasks, with a name such as `priya.nair-admin@contoso.com`, has no mailbox and never visits ordinary websites, so a phished everyday account is only an ordinary compromise.

### How privilege builds up unnoticed

The slow danger is **role creep**. A role granted for a project is not removed when the project ends. A person who changes teams keeps their old access and gains new access. Contractors leave and their accounts stay. Nobody does anything wrong on any given day, yet after two years the tenant has many more privileged accounts than anyone intended. The only cure is to look: list who holds each privileged role on a regular schedule and ask whether each one still needs it. Lesson 4 turns that look into a process.

### In practice

- Contoso starts by listing who holds directory roles. In the Entra admin center, open Entra ID, then Roles & admins, select a role, then Assignments.
- The same list is available with Microsoft Graph PowerShell. The script finds the Global Administrator role definition, then lists the assignments for that role along with who holds them:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory","User.Read.All"
$gaRole = Get-MgRoleManagementDirectoryRoleDefinition -Filter "displayName eq 'Global Administrator'"
Get-MgRoleManagementDirectoryRoleAssignment -Filter "roleDefinitionId eq '$($gaRole.Id)'" -ExpandProperty Principal |
    Select-Object @{n='Who';e={$_.Principal.AdditionalProperties.displayName}}, PrincipalId
```

If the output lists six names for a company of forty people, ask who really needs it.

- List the Owners of an Azure subscription with the Azure CLI. The `--scope` is the subscription's path, and the output table shows each assignee:

```bash
az role assignment list --role Owner --scope /subscriptions/<subscription-id> --output table
```

### Common mistakes

- Giving Global Administrator because it "always works", instead of finding the smaller role.
- Using one account for email, browsing and administration.
- Forgetting service principals and guests, which can also hold privileged roles.
- Never reviewing who holds a role after a project ends or a person changes job.

### Key ideas

- An account is privileged when its permissions could change security, access or infrastructure at scale.
- Global Administrator, Privileged Role Administrator, Azure Owner and the AWS root user are among the most powerful.
- Standing access leaves a powerful role open to an attacker at any hour.
- Least privilege means the narrowest role that does the job, and separate admin accounts keep risky browsing away from it.
- Role creep builds up quietly, so privileged assignments must be listed and checked regularly.

### Key terms

- **Privileged account**: an account whose permissions can change security, access or infrastructure at scale.
- **Least privilege**: giving only the permissions needed for the task.
- **Standing access**: a role that is held permanently, whether or not it is being used.
- **Role creep**: roles building up over time because nobody removes them.

## Lesson 2: Just-in-time access with PIM

Priya now knows Contoso has too many Global Administrators, but removing the role from people who really do use it a few times a month will make their work harder. There is a middle path: instead of holding the role all the time, a person asks for it when they need it, uses it for an hour or two, and loses it automatically. This is called **just-in-time (JIT) access**, and in Microsoft Entra ID the feature that provides it is **Privileged Identity Management**, or PIM. By the end of this lesson you should be able to explain how it works, the difference between eligible and active roles, and what an engineer does to use one.

### The problem JIT solves

Consider the two ways to run the same task. In the first, an engineer is a permanent Global Administrator. Their account holds that power around the clock. In the second, the engineer is a regular user who is **eligible** for the role. When a ticket needs it, they activate the role for two hours, do the work and the role disappears. The work done is identical, but for the other 22 hours a day, an attacker who steals that account gets an ordinary user, and to use the role the attacker would first have to pass activation checks such as MFA and a justification that is logged and may raise an alert.

JIT does not make the account harder to steal. It makes the account worth much less when stolen.

### Eligible and active assignments

PIM adds a second dimension to a role assignment. An **eligible** assignment means the person can have the role but does not hold it now. An **active** assignment means the person holds the role right now. Both kinds can be **permanent** or **time-bound**. A contractor who works until 30 June could be eligible until that date, after which the eligibility ends by itself.

To turn an eligible role into an active one the person **activates** it. They go to PIM, choose the role, write the reason, and depending on the settings complete MFA again, enter a ticket number or wait for an approver. The role then stays active for a set time, usually a few hours, and expires on its own. If the work finishes sooner, they can deactivate it manually, though PIM does not allow deactivation within five minutes of activation. Follow this sequence in the diagram, from the request through the checks to the time-limited role.

{{visual:pim-activation}}

Every activation is written to the **audit history**, which records who held which role, when, for how long and with what reason. That history is also the evidence auditors ask for.

### What the engineer sees on the day

It helps to walk through one activation. Dana is a support engineer who is eligible for User Administrator. A manager phones: a new starter cannot sign in, and the account needs repairing. Dana opens PIM and sees two tabs of roles, those she is eligible for and those that are active. She selects Activate beside User Administrator. PIM asks for a reason and, because the role requires it, a fresh MFA check, so she approves a prompt on her phone. She chooses the duration, for example two hours. PIM adds the active assignment within seconds. Until she signs out and back in, her current session may not show the new permission, because her access token was issued before the role existed. Dana repairs the account, and when two hours pass the role is removed on its own. Nobody had to remember to take her permission away.

### What PIM covers and what it needs

PIM is not limited to Entra directory roles. It can also manage **Azure resource roles**, such as Owner on a subscription, and **PIM for Groups**, where membership of a group that carries access can itself be eligible. Lesson 6 covers these. PIM requires **Microsoft Entra ID P2** or **Microsoft Entra ID Governance** licensing for the people it manages, so check Microsoft's current licensing page before promising it to a customer.

The goal for a tenant is that, at any moment, almost nobody is an active Global Administrator. The people who might need the role are eligible, and the break-glass accounts of Lesson 5 are the deliberate exception.

### Doing the same on AWS

AWS has no feature named PIM, but it builds the same idea differently. Engineers sign in with a low-privilege identity and **assume** a more powerful IAM role when they need it. Assuming a role gives temporary credentials, issued by the AWS Security Token Service (STS), that expire after a session length set on the role. In larger setups the roles are published as permission sets in **IAM Identity Center** with a short session duration. The shape is the same: privilege is borrowed, not owned.

### In practice

- In the Entra admin center, open ID Governance, then Privileged Identity Management, then Microsoft Entra roles. Here you manage assignments and role settings.
- A support engineer who must reset a finance administrator's password opens PIM, goes to My roles, selects Eligible assignments, chooses Activate beside Helpdesk Administrator, types "INC-4812 reset password for finance admin", completes MFA and has the role for the duration set on that role.
- Check who holds a role right now by listing the active schedule instances. This returns each current assignment with its type and end time:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory"
Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance -All |
    Select-Object PrincipalId, RoleDefinitionId, AssignmentType, StartDateTime, EndDateTime
```

- List who is eligible but not currently active:

```powershell
Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance -All |
    Select-Object PrincipalId, RoleDefinitionId, StartDateTime, EndDateTime
```

### Common mistakes

- Making people eligible but leaving the old permanent assignment in place. They then still hold standing access.
- Turning PIM on without telling admins how to activate a role, so they cannot work during an outage.
- Forgetting that a role takes a moment to apply after activation, and that a token may need a fresh sign-in to show the new role.
- Assuming PIM replaces MFA. It adds to it.

### Key ideas

- Just-in-time access means a role is held only while it is needed and then removed.
- PIM is the Entra feature for it. It requires Entra ID P2 or ID Governance licensing.
- An eligible assignment is permission to request a role. An active assignment is a role held now.
- Activation requires a reason and often MFA or approval, and every activation is audited.
- AWS achieves the same result with assumed IAM roles and short sessions.

### Key terms

- **Just-in-time (JIT) access**: access granted only when needed and removed afterwards.
- **PIM**: Privileged Identity Management, the Entra service for eligible and time-bound roles.
- **Eligible assignment**: permission to request a role.
- **Active assignment**: a role the person holds now.
- **Activation**: the act of turning an eligible role into an active one.

## Lesson 3: Approval workflows and time limits

Once Contoso has turned on PIM, Priya faces a design question that decides whether it will be used or avoided. Should activating Global Administrator be as easy as activating Helpdesk Administrator? Clearly not, because the damage a Global Administrator can do is far greater. But if every role needs two approvers, admins will hate the system and find ways round it. PIM answers this by letting you set rules for each role separately. This lesson explains what each rule does and how to choose them by risk.

### Role settings

Every role in PIM has its own **role settings**. They fall into three groups: activation (what the person must do to turn the role on), assignment (what is allowed when an administrator makes someone eligible or active) and notification (who is told). You can change them at any time, and a new setting applies from the next activation.

The activation settings are the ones that matter most. **Maximum activation duration** is how long an activation lasts before it ends automatically. The allowed range runs from one hour to 24 hours. A short duration is safer, because the window an attacker could use a stolen session is smaller, but it must be long enough to finish the usual task without constant reactivation.

### Proving who is asking and why

Several settings add evidence at the time of activation. **Require justification** makes the person write why they need the role. **Require ticket information** also asks for a ticket number and a ticket system, so every activation can be matched to a request in your service desk. PIM only records this text and does not check it against your ticketing system, which is why the approver or a later review has to look the ticket up. When an auditor asks why someone was Global Administrator on a Tuesday afternoon, the activation record points to ticket INC-4812.

**On activation, require multifactor authentication** asks for a multi-factor check at the moment of activation. Without it, an administrator who signed in with MFA at 8 a.m. could activate a powerful role at 4 p.m. without proving anything new, even if the session has since been taken over by someone else. Microsoft notes that the prompt can be skipped when the person already used strong credentials or MFA earlier in the same session, so if you need a new proof every time, use the authentication context option below. If the role needs a particular strength of sign-in, such as a phishing-resistant method from Module 13, you can require a Conditional Access **authentication context** on activation instead.

### Approval

**Require approval to activate** sends the request to one or more **approvers** before the role is given. The role is not active until an approver accepts, and a request that nobody answers in time expires. Approval is slower and takes another person's time, so keep it for the roles where a second pair of eyes is worth that cost: Global Administrator, Privileged Role Administrator and similar roles. The approvers themselves should not hold the role being approved, or approval becomes one person agreeing with themselves. They must also be reachable: a single approver who is on holiday during an outage turns a safeguard into a barrier.

PIM can also send an email whenever a role is activated, to the administrators, to the requester and to the approvers. A surprise activation of Global Administrator at 2 a.m. should be noticed by a person, not discovered months later in a log review. Notifications cost nothing and make misuse visible, which also discourages casual misuse by the administrators themselves.

### What a request looks like to the approver

Approval only works if the approver can judge the request quickly. When Dana requests an approval-protected role, PIM emails the approver and shows the request with the role, the requester, the duration, the justification and the ticket number. The approver compares these to the ticket system: does INC-4812 exist, is it open, and does it need this role? If so they approve, and the role is given for the time requested or less. If the ticket does not exist or the reason is vague, they deny with a comment. This is why the ticket requirement matters: it turns a vague "trust me" into something the approver can verify in seconds.

### Choosing settings by risk

Not every role deserves the same weight, and uniform rules fail in one of two ways: too strict and people avoid PIM, or too loose and it protects nothing. Match the controls to the damage a stolen role could do. A reasonable pattern for Contoso is shown in the table, and the reasoning behind it matters more than the exact numbers.

| Role type | Duration | Justification and ticket | MFA on activation | Approval |
| --- | --- | --- | --- | --- |
| Lower-risk admin roles (Helpdesk Administrator) | 4 hours | Justification | Yes | No |
| Higher-risk roles (Security Administrator, User Administrator) | 2 hours | Justification and ticket | Yes | No |
| Highest-risk roles (Global Administrator, Privileged Role Administrator) | 1 to 2 hours | Justification and ticket | Yes | Yes, two approvers |

The numbers are examples and not rules. What matters is the logic: stronger controls where the damage would be greater.

### In practice

- Auditors say any use of Global Administrator must be approved by a second person. In PIM, open the role's settings, turn on Require approval to activate and choose two approvers, set the maximum duration to 2 hours and require a ticket number.
- Test with a test account before announcing. Activate the role, confirm the approver sees the request, approve it, confirm the role works and confirm it disappears when the time ends.
- Record the change in your change system: old setting, new setting, the person who approved the change, and the date.

### Common mistakes

- Setting the longest duration, 24 hours, for every role "so nobody is annoyed". That brings back standing access.
- Choosing approvers who themselves hold the role being approved, or a single approver with no backup.
- Requiring approval on every role, so admins find ways around PIM.
- Changing settings with no test and no record.

### Key ideas

- Each role has its own settings, so rules can follow risk.
- Maximum activation duration limits how long the role is held; shorter is safer.
- Justification, ticket information and MFA on activation record why and prove who.
- Approval suits the highest-risk roles, and approvers must be independent and reachable.
- Notifications make unexpected activations visible.

### Key terms

- **Role settings**: the activation and assignment rules of a single role in PIM.
- **Maximum activation duration**: how long an activation lasts before it ends.
- **Approver**: a person who accepts or rejects an activation request.
- **Justification**: the written reason given for activating a role.
- **Authentication context**: a Conditional Access label that can require a particular sign-in strength at a sensitive step.

## Lesson 4: Access reviews

A year after Contoso set up PIM, the board asks a simple question: "Who can access the finance system, and should they?" Priya can list the members of the group, but she cannot say whether each one still needs it. Two have changed departments, one left the company in the spring but is a guest account on a partner's list, and a project team that finished last quarter still has access. Access piles up, because adding it is a task someone is asked to do, and removing it is a task nobody is asked to do. An **access review** is the process that asks the right person, on a schedule, whether access is still needed. By the end of this lesson you should be able to plan a review and explain what happens to the answers.

### What a review is

An access review is a recurring check of who has access to a group, an application, an access package or a privileged role. Entra ID sends the review to chosen reviewers, each of whom looks at a list of people and answers for each one. When the review ends, the results are applied. Access reviews belong to **Microsoft Entra ID Governance**, so check the licensing before you plan them for a tenant.

The point is accountability. Rather than relying on a central administrator who does not know what everyone does, a review puts the decision with someone who does.

### Choosing reviewers

The reviewer is the most important choice, because a review is only as good as the person answering it. Options include the **resource owner**, the **manager** of each user, a **selected person** or group, or the **users themselves** in a self-review. Self-review is quick but weak, since few people volunteer to remove their own access. For privileged roles, a security lead or the owner of the role is more reliable. For guests, the sponsor or the group owner who invited them knows whether the collaboration is still active.

### Schedule, answers and defaults

A review has a **schedule** (one time, weekly, monthly, quarterly or annual) and a **duration**, the number of days reviewers have to respond. For each person, the reviewer chooses **Approve** to keep access or **Deny** to remove it, and can be asked to give a reason. Offering reviewers recommendations, such as "this user has not signed in for 30 days", gives them something to base the decision on.

The more important design choice is what happens when nobody answers. Settings include whether to **auto apply results** and what the **default** is for no response: for example, remove access, keep access or take the reviewer's recommendation. If auto apply is off, an administrator must apply the results by hand, and a tired administrator may never do it. For sensitive access, the default for no response should be to remove, so silence cannot keep access alive.

### What happens after the review

When the duration ends, Entra ID collects the answers. For each person denied, auto apply removes them from the group or role. For each person approved, nothing changes. For each person nobody answered about, the default setting applies. Priya then checks the results page to see how many were reviewed, how many were denied and whether any reviewer failed to respond. A reviewer who ignores two reviews in a row is a process problem and not a technical one, so raise it with their manager. Finally she spot-checks that someone who was denied really lost the access, because a review that does not remove anything is only a report.

Run reviews often enough that access cannot drift far, but not so often that reviewers stop reading. Quarterly suits privileged roles. Annual suits low-risk groups. A new guest can be reviewed after 90 days, because that is when forgotten collaborations show up.

### Reviews for roles and for guests

A PIM access review targets role assignments, so you can review every quarter who is eligible for Global Administrator and drop those who no longer need it. Reviews are also especially valuable for **guest users**, the people from other organizations invited into your tenant. Guests often stay long after a collaboration has ended because nothing triggers their removal.

AWS has no single equivalent. Teams use **IAM Access Analyzer**, which can show unused access, along with credential reports and last-used information, and then run their own review meeting.

### In practice

- Priya sets up a quarterly review of all admin roles. In the Entra admin center, she opens ID Governance, then Access Reviews, then New access review. She chooses the scope, selects the roles, picks reviewers, sets the review to recur every three months and turns on auto apply.
- Start with a smaller scope, such as one role, so reviewers learn the process before it reaches everyone.
- Keep the results. Auditors will ask for the review history: who decided, what they decided and what changed afterward.

### Common mistakes

- Letting reviewers approve everything in a click because they do not know what each person does. Give them context and a short guide.
- Setting no default for "no response", so unreviewed access stays.
- Reviewing too much at once, which gives reviewers fatigue.
- Never closing the loop by checking that denied users actually lost access.

### Key ideas

- An access review is a recurring check of who should keep access, with the decision made by someone who knows.
- Reviews are part of Entra ID Governance.
- The reviewer choice decides quality: owners and managers beat self-review for sensitive access.
- The default for no response and auto apply decide whether silence removes or keeps access.
- Reviews matter most for privileged roles and guest users.

### Key terms

- **Access review**: a scheduled check of who should keep access.
- **Reviewer**: the person who decides whether access continues.
- **Auto apply**: automatically applying the review's results, such as removing denied access.
- **Review fatigue**: reviewers approving without thinking because there are too many requests.

## Lesson 5: Break-glass accounts

Everything so far depends on sign-in working: PIM needs you to sign in to activate, Conditional Access decides who can sign in, and MFA needs the phone or key to be available. Suppose a Friday evening change creates a Conditional Access policy that blocks every sign-in, including every administrator's. Nobody can sign in to fix the policy that blocks everybody. This is not an unusual story, and the answer is planned in advance: the **break-glass** account, also called an **emergency access** account. The name comes from the glass-fronted fire alarm: you hope never to need it, and you must know where it is. By the end you should be able to describe how to build, protect and test one.

### When you need one

An emergency access account is for a situation where normal administrator access has failed. A Conditional Access mistake can lock everyone out. The MFA service or the sign-in method most admins rely on can be unavailable. Federation or the on-premises directory that normal accounts depend on can fail. The people who hold admin roles can be on leave, unreachable or gone. A break-glass account does not depend on any of those things. Think of it as insurance against your own mistakes as much as against outages: most real lockouts are caused by an administrator changing a policy and getting it wrong, which is why the account must be reachable without passing through the policy that failed. It works only because it is kept separate from everything else, and that separation must be kept up as the tenant changes.

### How to build one

Microsoft recommends at least **two** emergency access accounts so a lost credential does not leave you locked out. Their design follows from what they must survive.

They are **cloud-only** accounts on the tenant's own `onmicrosoft.com` domain, because an account synced from on-premises Active Directory would fail with the on-premises directory. They are **not tied to a person**, so they still work when the people who hold admin roles are away or have left. They hold the **Global Administrator** role as a **permanent active** assignment. PIM is not used here, since PIM relies on sign-in and an activation workflow that may be the very thing that is broken.

Each account needs credentials that meet Microsoft's mandatory MFA requirement. Microsoft's current guidance recommends a **passkey (FIDO2)**, which resists phishing, or certificate-based authentication if you already run a public key infrastructure. Keep the credentials in secure, fireproof safes in separate locations, known only to the few people authorized to use them, and use a different method from the one your ordinary administrators use. Check Microsoft's current emergency access guidance for the details that apply to your tenant.

### Protect, watch and test

These accounts sit outside the normal controls, so they are protected in other ways. Treat the credentials as you would a safe's combination: the fewer people who can reach them, the better, and every access should leave a record. Do not use them for daily work. A break-glass account that signs in routinely is no longer an alarm. **Monitor** them, so that any sign-in raises an alert at once, using sign-in log queries or an alert rule in Azure Monitor. In normal life nobody should sign in with them, so a sign-in is either a real emergency or an attack.

**Test** them regularly, at least every 90 days, by signing in, confirming the role works and then recording the test. A break-glass account that has never been tested may have an expired password or a failed device on the day it is needed.

A common design excludes emergency accounts from some Conditional Access policies, so one wrong policy cannot lock them out. That is a deliberate exception and it carries risk, so protect the accounts with strong credentials, monitoring and storage, and write the exception down.

### The AWS equivalent

In AWS, the account's **root user** plays a similar role. It is the identity created with the account, holds unrestricted access, and cannot be limited by normal IAM permissions. Protect it with strong MFA, delete or never create access keys for it, and use it only for the few tasks that truly require it, such as closing the account or changing its support plan. Day-to-day administration uses IAM roles, and a separate emergency role, protected and monitored in the same way as the Azure accounts above, covers the case where the normal sign-in route fails.

### In practice

- Priya creates `bg-admin-01@contoso.onmicrosoft.com` and `bg-admin-02@contoso.onmicrosoft.com`, assigns Global Administrator to both, and registers a FIDO2 key for each. Each key goes in a separate sealed location, with a record of who may open them.
- She creates an alert that fires on any sign-in by those accounts. The sign-ins appear in the Entra admin center under Monitoring & health, then Sign-in logs, when filtered by user.
- She writes a short runbook: when to use the account, who authorizes it, and what to do afterwards (rotate the password, review what was changed, record the incident).

### Common mistakes

- Creating only one break-glass account.
- Setting a phone number or personal mobile as its only MFA method, so the account depends on one person.
- Never testing the account, or testing it and forgetting to alert.
- Using the account for everyday work, so its use stops being a warning sign.
- Leaving it out of PIM discussions entirely, so the auditors and the team do not know it exists.

### Key ideas

- A break-glass account restores access when normal administrator sign-in fails.
- Build at least two: cloud-only, on the onmicrosoft.com domain, not tied to a person, permanently Global Administrator.
- Register a passkey (FIDO2) or certificate for each account and store it securely in separate places.
- Alert on every sign-in and test the accounts regularly.
- On AWS, protect the root user the same way and avoid using it day to day.

### Key terms

- **Break-glass (emergency access) account**: a protected, permanent admin account used only when normal access fails.
- **Cloud-only account**: an account that exists only in the cloud directory, not synced from on-premises.
- **Runbook**: a written step-by-step procedure for a known situation.
- **Root user (AWS)**: the account owner identity with unrestricted access to an AWS account.

## Lesson 6: PIM for groups and Azure resources

Lesson 2 used PIM for Microsoft Entra roles. Contoso also has a problem Priya has not solved yet: a team of platform engineers needs occasional Contributor access to the production Azure subscription, and every one of them currently holds it permanently. The same just-in-time idea also covers two other things: roles on Azure resources and membership of groups. Knowing which one you are looking at keeps you from protecting the wrong layer. By the end of this lesson you should be able to choose between a direct eligible Azure role and a group, and explain why groups often win.

### The three things PIM manages

PIM manages three kinds of assignment, and the portal lists each separately. **Microsoft Entra roles** are directory roles such as Global Administrator. **Azure resources** are Azure RBAC roles assigned on a management group, subscription, resource group or resource, such as Owner on a production subscription (Module 11 covered these roles and scopes). **Groups** are membership or ownership of a group that can itself carry access. A tenant that protects only the first kind and leaves permanent Owner on subscriptions has protected the directory and left the infrastructure wide open.

### Azure resources in PIM

To bring Azure roles under PIM, you first **discover** and onboard the subscription or management group in PIM. When you do, PIM creates its own service principal and gives it the User Access Administrator role on that resource, so it can manage assignments. After that, an Azure RBAC role assignment can be made **eligible** instead of permanent, so an engineer who needs Owner on production activates it for a few hours with justification, in the same way as an Entra role. Each role at each scope has its own settings, so Owner on production can require approval while Reader on a test subscription needs nothing.

### PIM for Groups

**PIM for Groups**, sometimes called privileged access groups, lets a person be an eligible member or owner of a group and activate the membership when needed. This is powerful because a group can hold many permissions at once. Suppose `grp-prod-contributors` is assigned Contributor on the production subscription, access to a key vault, and a role in an application. Making the engineers eligible members of that group means a single activation grants all three, and one set of rules (time limit, justification, approval) governs the lot. Without it, Priya would set up the same rules on each role separately and they would drift apart over time.

There is one detail to know. If a group is going to hold Microsoft Entra directory roles, it must be created as a **role-assignable group**. That option can only be chosen when the group is created, and it cannot be added later, so a normal group cannot simply be converted.

### Choosing between them

Use a direct eligible assignment when one person needs one role at one scope, such as a database administrator who needs a particular role on a single subscription. Use PIM for Groups when a team needs a bundle of access, when the team changes often so membership is easier to manage than role assignments, or when the same access appears at many places. In both cases activation is **time-bound**: when the time runs out, the permission is removed without anyone having to remember.

The same licensing rule applies as before. PIM needs Microsoft Entra ID P2 or Microsoft Entra ID Governance, so check Microsoft's current licensing page before you promise it to a customer.

### The AWS pattern

AWS has a similar pattern without a single feature for it. Engineers sign in with low-privilege roles and **assume** a more powerful IAM role for a limited session. The maximum session length is set on the role, and tools such as IAM Identity Center permission sets can enforce it. What AWS does not provide out of the box is the approval workflow and activation history in one place, so teams often add their own approval step, for example a ticket that must be approved before an automation grants access, and rely on AWS CloudTrail to record every assumption of the role.

### A worked example

Follow Contoso's platform team through one week. On Monday nothing needs production, so nobody holds Contributor and the group has no active members. On Tuesday an engineer, Lee, needs to scale up a service. He opens PIM, selects Groups, finds `grp-prod-contributors` and activates his membership for three hours with the ticket number in the justification. Once the activation has applied and his session picks up the change, which can take a little while, he holds Contributor on the production subscription. When he finishes, or when three hours pass, the membership ends and Contributor goes with it. On Friday, the weekly review of the PIM audit history shows Lee activated twice and the others not at all, which is just what the team expected. Had every engineer activated daily, Priya would have asked why, because that pattern suggests the access should be redesigned.

### In practice

- For the platform team, Priya creates `grp-prod-contributors`, assigns it Contributor on the production subscription as a permanent role, and in PIM for Groups makes the engineers eligible members. They activate for a few hours, with a justification, when needed.
- To make a direct Azure role eligible, open the subscription in the Azure portal, go to Access control (IAM), then Role assignments, and add an assignment of type **Eligible** (the Assignment type tab appears only when the tenant has Entra ID P2 or ID Governance, and eligible assignments cannot be created for applications, service principals or managed identities). You can also manage this from Privileged Identity Management in the Entra admin center.
- Review the audit history and watch for people who activate every day. Those roles may need a different design: a permanent but narrower role, or a separate service identity for the repeated task.

### Common mistakes

- Protecting Entra roles with PIM and leaving permanent **Owner** on subscriptions, which is just as powerful.
- Creating a normal group and later finding it cannot hold directory roles because it was not created as role-assignable.
- Making someone eligible and permanently active in the same role, which defeats the point.
- Setting a 24-hour maximum activation for a task that takes ten minutes.

### Key ideas

- PIM manages Entra roles, Azure resource roles and group membership.
- Azure roles must be onboarded to PIM before they can be made eligible.
- PIM for Groups lets one activation grant a bundle of access under one set of rules.
- A group that will hold Entra roles must be created as role-assignable.
- Activation is time-bound, and PIM needs Entra ID P2 or ID Governance.

### Key terms

- **PIM for Groups**: just-in-time, eligible membership or ownership of a group.
- **Role-assignable group**: a group that can be assigned Microsoft Entra directory roles.
- **Eligible assignment**: a role or membership the person can activate when needed.
- **Active assignment**: a role or membership that applies now, either permanently or until it expires.

## Lesson 7: Entra roles and Azure roles side by side

A new Contoso administrator, Sam, is made Global Administrator and says: "I am the most powerful person in the tenant, but I cannot see any of the Azure subscriptions." Nothing is broken. New cloud administrators often mix up two role systems that sound alike. They are separate, they protect different things, and PIM can manage both. Understanding the split explains many tickets that start "I am Global Administrator but cannot...". By the end of this lesson you should know which system a given task belongs to and how to find the right narrow role in each.

### Two systems, two questions

**Microsoft Entra roles** control the **directory**: users, groups, applications, Conditional Access policies, domains and tenant settings. The question they answer is "what may you change about identities and the tenant?" Examples are Global Administrator, User Administrator and Application Administrator.

**Azure RBAC roles** control **Azure resources**: virtual machines, storage accounts, networks, databases and the like. The question they answer is "what may you do to this resource?" They are assigned at a **scope**, which is a management group, subscription, resource group or single resource, and permissions are inherited downward, as Module 11 described. Examples are Owner, Contributor and Reader.

The easiest way to remember it: Entra roles are about who people are and how they sign in, and Azure roles are about the things they build and run.

### They are independent

The two systems do not automatically give each other's powers. A Global Administrator can create users and change every Conditional Access policy, but is not automatically an Owner of any subscription. Sam can therefore see everything in the directory and nothing in Azure. The reverse is also true: an Azure Owner can do anything to a subscription's resources, but cannot create a user in the directory unless an Entra role grants it.

There is a deliberate bridge for emergencies. A Global Administrator can **elevate access**, a setting in the Entra admin center properties, which grants them User Access Administrator at the root scope so they can give themselves or others access to every subscription. The action is logged, and the switch should be turned back off afterwards. It exists for the case where nobody has access to a subscription, for instance when its only Owner has left the company.

### Choosing the narrowest role at the narrowest scope

Least privilege works the same way in both systems, with two choices to make each time: the role and the scope. For the directory, prefer a role like Helpdesk Administrator or Groups Administrator over Global Administrator. For Azure, prefer Reader, or a specific role such as Virtual Machine Contributor, over Owner, and prefer a resource group over a whole subscription when the work only touches one group.

Treat Azure's **Owner** and **User Access Administrator** roles like privileged directory roles, because they can give access to other people. A tenant that has carefully limited Global Administrator but hands out Owner on subscriptions freely has just moved the risk.

### A worked example: Sam's ticket

Sam's complaint can be solved in three steps, and each shows a rule from this lesson. First, confirm the diagnosis: Sam's Entra role list shows Global Administrator, but Access control (IAM) on the subscription shows no role for Sam, so the two systems really are independent. Second, ask what Sam needs. If Sam only needs to look at costs, the answer is Reader or Cost Management Reader on the subscription, not Owner. Third, grant the narrowest role at the narrowest scope, and make it eligible if it is powerful. Using elevate access would have worked as a shortcut, but it would have given Sam power over every subscription in the tenant, which is far more than the task needed, and Priya would have had to remember to turn it off again.

### Looking in both places

The tools show different assignments, which is why people miss one half. Entra roles appear in the Entra admin center under Roles & admins, or on the user's Assigned roles page. Azure roles appear under Access control (IAM) on the subscription, resource group or resource, where **Check access** answers the question for a particular person. When someone says "give her admin", ask what they need to do, and then ask which system the action lives in.

Both systems can be made just-in-time with PIM, with separate eligible assignments and separate settings for each, so a review of privileged access needs to look at both.

In AWS the split is different. IAM controls who can use the account, and IAM policies control what they can do to resources, so there is no separate directory-versus-resource split inside one account.

### In practice

- A new engineer asks for "admin on everything". Ask what they need to do. Resetting passwords needs an Entra role such as Helpdesk Administrator. Restarting a VM needs an Azure role such as Virtual Machine Contributor on that resource group.
- Check a user in both places. In Entra, open the user, then Assigned roles. In Azure, open the subscription, then Access control (IAM), then Check access, and enter the user's name.
- Review the permanent assignments of both kinds every quarter (see Lesson 4) and move the strong ones to eligible.
- List a user's Azure role assignments at a scope. The command prints each role the user holds there, including inherited ones:

```bash
az role assignment list --assignee user@contoso.com --scope /subscriptions/<subscription-id> --output table
```

### Common mistakes

- Assuming a Global Administrator can manage every subscription.
- Giving Owner on a subscription to solve a problem that needed a narrow role on one resource group.
- Leaving the elevated-access switch turned on after an emergency.
- Reviewing only one of the two role systems, so powerful assignments in the other go unnoticed.

### Key ideas

- Entra roles control the directory and tenant. Azure RBAC roles control resources at a scope.
- The two systems are independent. Global Administrator does not give access to subscriptions.
- Elevate access is a logged emergency bridge and should be switched off afterwards.
- Least privilege means the narrowest role at the narrowest scope in both systems.
- Review and protect both systems, with PIM available for each.

### Key terms

- **Microsoft Entra role**: a role that controls tenant directory tasks.
- **Azure RBAC role**: a role that controls actions on Azure resources at a scope.
- **Scope**: the level at which a role applies, and from which it is inherited.
- **Elevate access**: a logged, temporary way for a Global Administrator to gain User Access Administrator at the root scope.
