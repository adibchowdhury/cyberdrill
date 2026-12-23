# Module 12: AWS IAM: Users, Roles and Policies

Azure is the main example in this path, but employers often run AWS too, and the ideas carry across: who is the identity, what may it do, and where. AWS Identity and Access Management (IAM) is the service that answers those questions in AWS. This module covers users, groups and the root user, policies written as JSON, roles and temporary credentials, how AWS decides between allow and deny, and IAM Identity Center for signing in staff. Module 9 explained authentication and authorization in general, and module 11 showed how Azure answers the same questions with role assignments. Keep that comparison in mind as you read: the vocabulary changes, but the questions do not.

## Lesson 1: IAM users, groups and the root user

Imagine you have just opened an AWS account for your company, Northwind. You typed in an email address and a password, and a moment later you were looking at the AWS console with the power to create anything and delete everything. That first sign-in is the most dangerous identity in the account, and the first job of a careful administrator is to understand it and then stop using it. This lesson explains the root user, the ordinary identities you create instead, and how groups keep their permissions manageable.

### The root user: powerful and not for daily use

Every AWS account is created with one identity called the **root user**. You sign in as root with the email address you used to open the account. Root has complete access to everything in the account, and ordinary IAM permissions cannot limit it. There is no policy you can attach to root that says "everything except deleting the database". That is exactly why you should not work as root. Any mistake or stolen password has unlimited effect.

Use root only for the small number of tasks that genuinely require it, such as changing the root email address or password of a standalone account, closing a standalone account, or restoring permissions when the only IAM administrator has locked themselves out. Other account settings, such as the account name and contact details, do not need root. AWS publishes the full list, and inside AWS Organizations the management account can do several of these tasks for member accounts. Everything else, including all day-to-day administration, is done by ordinary identities with limited permissions.

Protect root properly. Give it a long unique password, turn on **multi-factor authentication (MFA)**, which asks for a second proof of identity such as a code from a phone app or a hardware key, and do not create access keys for it unless you have a task that needs them. Access keys are long-lived credentials that scripts use in place of a password, and a root access key left in a file is a disaster waiting to happen. Also use an email address that a team controls, such as a shared mailbox, instead of one person's address. If the person who opened the account leaves, you want the account recovery emails to stay with the company.

### IAM users and what they can do

An **IAM user** is an identity inside the account that stands for a person or an application. It has a name, such as `ana.silva`, and can have two kinds of credentials: a console password for signing in to the web console, and **access keys** for the command line and programs. A brand new IAM user can do nothing at all. AWS starts from denial, and access exists only where a policy gives it. You will write those policies in lesson 2.

Every identity and resource in AWS has an **ARN**, an Amazon Resource Name, which is its unique full name. For Ana it looks like this: `arn:aws:iam::111122223333:user/ana.silva`. Read it from left to right: the partition `aws`, the service `iam`, a region field that is empty because IAM is not tied to one region, the 12-digit account ID `111122223333`, and then the type and name of the thing. You will see ARNs in every policy, so it pays to be able to read them.

AWS now recommends that people do not use IAM users for daily work at all, and sign in through IAM Identity Center instead, which lesson 5 covers. IAM users are still everywhere in older accounts, and applications outside AWS sometimes need them, so you must understand how they work and how to keep them safe.

### Groups: attach permissions once

Suppose Northwind has twelve developers. If you attach permissions to each IAM user, you repeat the work twelve times, and when the rules change you repeat it again. An **IAM group** is a collection of IAM users. You attach permissions to the group, and every member receives them. Add a thirteenth developer to the group and they have the right access at once. Remove someone, and it all goes.

A group is only a container for users. It cannot contain another group, it is not an identity that can sign in, and it cannot be named as a principal in a resource policy. Its job is to make permissions manageable, in the same spirit as the Entra ID groups you met in module 10. This is the Azure comparison to remember: Azure splits people (Entra ID) from resource permissions (Azure RBAC), while an AWS account holds its own users and groups together with their permissions. The closest Azure idea to root is the owner of a subscription, but the match is loose, because Azure separates directory access from resource access, as modules 10 and 11 showed.

### Why accountability matters

Every IAM user should belong to exactly one person. When several people share one login, a log entry that says "ana.silva deleted the bucket" tells you nothing, because you cannot tell who was at the keyboard. Individual identities make the audit trail useful, and they let you disable one person's access without disturbing anyone else. This is also why a shared account that "everyone knows the password to" is a finding in almost every security review. Remember also that access keys are credentials: rotate them, never put them in code, and delete any key that is not used.

### In practice

- A new account is handed over to you. You sign in as root once, turn on MFA, create an administrators group and your own IAM user in it, and then sign out of root and do not use it again.
- Check whether root has MFA enabled:

```bash
aws iam get-account-summary --query "SummaryMap.AccountMFAEnabled"
```

- The answer is `1` when root has MFA and `0` when it does not. Treat `0` as an urgent problem to fix.
- Create a group, add a user to it and attach an AWS managed policy to the group:

```bash
aws iam create-group --group-name Developers
aws iam create-user --user-name ana.silva
aws iam add-user-to-group --group-name Developers --user-name ana.silva
aws iam attach-group-policy --group-name Developers --policy-arn arn:aws:iam::aws:policy/ReadOnlyAccess
```

- Ana can now read most of the account and change nothing, because she is in a group that holds `ReadOnlyAccess`.
- List the access keys a user has, so unused ones can be deleted:

```bash
aws iam list-access-keys --user-name ana.silva
```

### Common mistakes

- Using the root login for everyday work.
- Leaving root access keys in existence.
- Attaching policies to individual users instead of groups.
- Sharing one IAM user between several people, so no action can be traced to a person.

### Key ideas

- The root user has complete access in its account, and IAM policies inside that account cannot limit it (only an organization's service control policies can restrict a member account's root user), so protect it with MFA, give it no access keys and use it rarely.
- An IAM user is a named identity in the account. It can do nothing until a policy allows it.
- An ARN is the unique name of anything in AWS, and the 12-digit number in it is the account ID.
- Groups hold permissions for many users and cannot be nested.
- One person, one identity: shared logins destroy accountability.

### Key terms

- **Root user**: the original identity of an AWS account, with unrestricted access.
- **IAM user**: a long-term identity inside an account.
- **IAM group**: a set of IAM users that share attached permissions.
- **ARN**: the unique name of an AWS resource or identity.
- **Access key**: a long-lived credential for the command line or a program.

## Lesson 2: IAM policies as JSON

Ana is in the Developers group, and she has been told she can "look at the servers and the storage but not change anything". Someone now has to turn that sentence into something AWS can enforce. In AWS, permissions are written as **policy documents** in a data format called JSON. Reading a policy and spotting what it allows is one of the most useful skills in AWS administration, because every permission, in every service, uses the same format. This lesson teaches the parts of a policy, how AWS reads them, and how to write a sensible one.

### What a policy statement says

A **policy** is a JSON document that lists permissions. JSON is a way of writing data as named fields in curly braces, and it is strict: a missing comma or bracket makes the whole document invalid. A policy contains a `Version` and a list of **statements**. Each statement is one rule, and each rule answers four questions.

`Effect` says whether the rule allows or denies: its value is either `Allow` or `Deny`. `Action` says which operations it covers. Actions are named after the service and the call, for example `s3:GetObject` to read a file from the S3 storage service, or `ec2:DescribeInstances` to list virtual machines. `Resource` says what the rule applies to, given as one or more ARNs, or `*` for everything. An optional `Condition` limits when the rule applies, such as only when the request comes from a certain address or only when the person signed in with MFA.

The `Version` should always be `"2012-10-17"`. That is the date of the current policy language, not the date you wrote the policy, and leaving it out means features such as policy variables do not work.

A wildcard `*` matches many things. `s3:Get*` means every action whose name starts with `s3:Get`. `"Action": "*"` with `"Resource": "*"` allows every action on every resource, which is full administrator access. Wildcards are convenient, and they are also how permissions grow far beyond what anyone intended.

### Reading a policy line by line

Look at this policy, which expresses Ana's sentence "look but do not change":

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:Get*",
        "s3:List*",
        "ec2:Describe*"
      ],
      "Resource": "*"
    }
  ]
}
```

Read it as a sentence: allow the actions that read or list S3 data and describe EC2 resources, on every resource. It says nothing about creating, changing or deleting, and because everything not allowed is denied by default, those actions fail. Notice what makes it a read-only policy: not a "read-only" setting, but the absence of any write action. If a colleague later adds `s3:PutObject` to the list, the policy quietly stops being read-only, so changes to policies deserve the same review as changes to code.

### Where a policy is attached

Policies attach in two main ways. An **identity-based policy** is attached to a user, a group or a role, and says what that identity can do. A **resource-based policy** is attached to a resource, such as an S3 bucket, and says who may use it. Because it names who the rule is for, a resource-based policy has an extra element, `Principal`. Identity policies do not need one, because the identity they are attached to is the principal.

There are also three ways to package an identity-based policy. **AWS managed policies** are written and maintained by AWS, such as `ReadOnlyAccess` and `AdministratorAccess`, and are the right choice when one already fits. **Customer managed policies** are ones you write and can attach to many identities, so a fix in one place applies everywhere. **Inline policies** are embedded in a single user, group or role and live and die with it, which suits a rare one-off exception and makes a poor default.

The Azure comparison is the role definition from module 11, which also lists allowed actions, but AWS puts each permission in a separate JSON document and attaches it to the identity, instead of assigning a named role at a scope.

### Writing narrow policies

A good policy gives the least access that does the job. Start from what the person must do, name those actions, and restrict the resource to the specific ARNs where you can. Writing `"Action": "*"` on `"Resource": "*"` to "just get it working" is the policy equivalent of giving everyone the master key. You can narrow a statement further with a condition. For example, `"Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }` makes the rule apply only to people who signed in with MFA, and an `IpAddress` condition on `aws:SourceIp` limits a rule to an office network range.

### In practice

- Save the read-only policy above as `developer-readonly.json`, create it as a customer managed policy and attach it to the group:

```bash
aws iam create-policy --policy-name DeveloperReadOnly --policy-document file://developer-readonly.json
aws iam attach-group-policy --group-name Developers --policy-arn arn:aws:iam::111122223333:policy/DeveloperReadOnly
```

- `file://` tells the command to read the policy from a file. The first command prints the new policy's ARN, which you pass to the second. Note the account ID in the ARN is yours, and an AWS managed policy has `aws` in that position instead.
- If the JSON is invalid, `create-policy` refuses it with a message that names the problem, so read the message before editing blindly.
- Prefer an AWS managed policy when it already fits. Write your own when you need something narrower, for instance one limited to a single bucket's ARN.

### Common mistakes

- Writing `"Action": "*"` and `"Resource": "*"` "just to get it working".
- Forgetting that a policy attached to nothing does nothing.
- Getting the ARN wrong, so the statement matches no resource.
- Editing a JSON policy by hand with a missing comma or bracket, which makes the whole policy invalid.

### Key ideas

- A policy is JSON with a `Version` and statements, and each statement has an Effect, Action, Resource and optional Condition.
- Everything is denied until a policy allows it, so a read-only policy is simply one with no write actions.
- Identity-based policies attach to users, groups and roles. Resource-based policies attach to resources and name a Principal.
- AWS managed, customer managed and inline policies differ in who maintains them and how many identities can share them.
- Narrow actions and resources, and use conditions where they help.

### Key terms

- **Policy**: a JSON document that grants or denies permissions.
- **Statement**: one permission rule inside a policy.
- **Managed policy**: a standalone policy that can be attached to many identities.
- **Inline policy**: a policy embedded in a single identity.
- **Resource-based policy**: a policy attached to a resource that names who may use it.

## Lesson 3: Roles and temporary credentials

Northwind has a web application running on an EC2 virtual machine, and the application must read files from an S3 bucket. The quick way is to create an IAM user, generate access keys and paste them into a configuration file on the server. Now a long-lived secret sits on a disk. If the server is copied, the file is committed to a code repository by mistake or someone leaves the company, the secret is still valid and still powerful, and nobody knows where it went. AWS has a better design: give the server a **role**, and let it ask for short-lived credentials that expire on their own. This lesson explains what a role is, how it is trusted, and how temporary credentials work.

### What a role is

An **IAM role** is an identity that has permissions but no password and no access keys of its own. Instead of belonging to one person, a role is something that a trusted person, application or service **assumes**. When it assumes the role, AWS hands it **temporary credentials**: an access key, a secret and a session token that stop working after a time. Anything that acts through the role gets the role's permissions for that session and nothing more.

Every role has two kinds of policy, and keeping them apart is the key to understanding roles. The **permission policies** say what the role can do, in the same JSON as lesson 2. The **trust policy** says who is allowed to assume the role. If the permission policy is the list of what is inside the room, the trust policy is the list of who may open the door.

### How temporary credentials work

The credentials come from the **AWS Security Token Service (STS)**. When something assumes a role, STS checks the trust policy, and if the caller is allowed it returns the credentials. The default session lasts one hour, and a role can be configured with a maximum session duration of up to twelve hours. When the time ends, the credentials stop working and the caller must assume the role again.

This is what makes roles safer than access keys. A leaked key keeps working until someone finds and deletes it, but leaked temporary credentials die by themselves within hours. A program can simply request fresh ones whenever it needs them, and the AWS SDKs and command line do this automatically.

### Trust policies in practice

Here is a trust policy that lets identities in account `111122223333` assume a role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

It looks as though it names the root user, but in a trust policy, `:root` after an account ID means the whole account. The statement says: the account `111122223333` is trusted to assume this role. The people inside that account still need their own identity policy to allow `sts:AssumeRole` on this role, so trust is a two-key arrangement. The role's owner opens the door, and the caller's own account has to let its identity walk through.

This two-key idea is what makes **cross-account access** possible. Northwind's central security account can have a role that the production account trusts, so staff sign in to one account and assume a role in another, with nothing copied between them.

### Why the caller needs permission too

A common surprise is that a correct trust policy is not enough. Imagine Ana tries to assume the role and is refused, although the trust policy names her account. The reason is usually on her side. Her own identity needs a policy that allows `sts:AssumeRole` on that role's ARN, because AWS wants both the owner of the role and the owner of the caller to agree. When you debug a failed assume-role, check both documents, the trust policy on the role and the identity policy on the caller, before touching anything else.

### Where roles are used

Roles appear in three main situations. The first is **services**: an EC2 instance, a Lambda function or a container assumes a role so that code running there needs no stored keys. For EC2 the role is passed to the instance through an **instance profile**, a small container that holds the role, which the console creates for you. The second is cross-account access, as above. The third is people signing in through a single sign-on service, which lesson 5 covers: the person signs in once, and the service gives them a role in each account.

The Azure equivalent of the first case is a **managed identity**, which you will meet in module 14. The idea is the same: code gets an identity from the platform and does not hold a secret.

### In practice

- Write the trust policy above to `trust.json`, create a role that uses it, and give the role read-only permissions:

```bash
aws iam create-role --role-name DeveloperReadOnlyRole --assume-role-policy-document file://trust.json
aws iam attach-role-policy --role-name DeveloperReadOnlyRole --policy-arn arn:aws:iam::aws:policy/ReadOnlyAccess
```

- Now assume the role and confirm who you are:

```bash
aws sts assume-role --role-arn arn:aws:iam::111122223333:role/DeveloperReadOnlyRole --role-session-name ana-session
aws sts get-caller-identity
```

- `assume-role` prints the temporary `AccessKeyId`, `SecretAccessKey`, `SessionToken` and an `Expiration` time. These are not used automatically by the second command, which still reports your own user until you set the three values as environment variables or use a profile. After that, `get-caller-identity` shows an ARN containing `assumed-role/DeveloperReadOnlyRole/ana-session`, which proves the role is in effect.
- For code running on EC2, attach a role through an instance profile rather than putting access keys in a file on the server.

### Common mistakes

- Putting access keys into code, scripts or a shared drive, when a role would avoid them.
- Writing a trust policy that lets any account assume the role.
- Confusing the trust policy (who may use the role) with the permission policy (what the role can do).
- Forgetting that credentials expire and a script then fails with an access error.

### Key ideas

- A role is an identity with permissions and no credentials of its own. A trusted caller assumes it and gets temporary credentials.
- The trust policy says who can assume the role. The permission policies say what it can do.
- STS issues the credentials. They last one hour by default, up to the role's maximum session duration of twelve hours, and then expire. A role assumed from another role (role chaining) is limited to one hour.
- Cross-account access works because one account trusts another, and the caller's own account must also allow the assume action.
- Services use roles, through instance profiles on EC2, so no keys are stored.

### Key terms

- **IAM role**: an identity that is assumed and gives temporary credentials.
- **Trust policy**: the policy that says who may assume a role.
- **STS**: the AWS service that issues temporary credentials.
- **Instance profile**: the container that passes a role to an EC2 instance.
- **Assume**: to take on a role and receive its temporary credentials.

## Lesson 4: Permission boundaries and policy evaluation

Ana runs a command and AWS answers "access denied". Her group has a policy that seems to allow it. Why was it refused? In a real account several kinds of policy can apply to one request at once, and the answer depends on how AWS combines them. This lesson teaches the decision rules, then the extra layers that can narrow permissions, so you can work out why a request was allowed or refused instead of guessing.

### The decision rules

AWS evaluates every request the same way, and there are only three outcomes to remember.

Every request starts as an **implicit deny**. If no policy mentions the action, it is refused. An **explicit allow** in an applicable policy can lift that default. But an **explicit deny**, a statement with `"Effect": "Deny"` that matches the request, always wins over every allow, wherever the allow comes from. A deny cannot be overridden by anything else.

Put together, a request is allowed only if it is not explicitly denied anywhere and is explicitly allowed somewhere. Anything else is refused. This is why adding more allows rarely fixes an error caused by a single deny, and why a security team can add one deny statement to stop everyone, however powerful, from doing one dangerous thing.

### Layers that narrow permissions

Beyond the policies attached to an identity, several layers set a ceiling on what can be allowed. None of them grants permission by itself, and each one only removes possibilities.

A **permission boundary** is a policy you set on a user or role to define the most it can ever do. Suppose Ana's policy allows `s3:*`, but her boundary allows only `s3:Get*` and `s3:List*`. She can read and list, but not delete, because deletion is outside the boundary. The effective permissions are those allowed by both her policies and her boundary. Boundaries let you delegate safely: you can allow a team to create roles for their applications, on the condition that every role they create carries the boundary, so no role can exceed it.

**Service control policies (SCPs)** work at a larger scale. They belong to AWS Organizations, the service that groups many accounts, and set the maximum permissions for whole accounts. They apply to every identity in a member account, including its root user, but not to the organization's management account. A **session policy** goes the other way, narrowing a single assumed-role session below what the role normally allows.

So within one account, a request is checked against identity policies, any resource-based policy, any permission boundary, any SCP and any session policy, and an explicit deny in any of them ends it. Same-account resource-based policies can also grant access on their own to a named user, which is why a bucket policy sometimes works when the user has no policy at all.

### An example with all the layers

Take Northwind's production account. The organization's SCP allows everything except turning off logging. Ana's group policy allows `s3:*` and `ec2:*`. Her role has a permission boundary that allows only S3 and read-only EC2 actions. She asks to terminate an EC2 instance. The identity policy allows it, so the first check passes. The boundary does not include `ec2:TerminateInstances`, so the request fails at the second. The SCP would have allowed it, but it never matters, because every layer must agree. If she asks to read an S3 object, all three layers allow it, and the request goes through. Working through the layers in turn, as AWS does, is how you find the one that said no. It also shows why changing Ana's own policy would not have helped: the layer that refused was not the one she was looking at.

### Diagnosing a denial

Do not guess. Work through three questions. Is there an allow for this action at all? If not, you have an implicit deny and need to add one. Is there an allow that something above it, such as a boundary or SCP, has cut back? Then the identity's own policy looks right and still fails. Is there an explicit deny that matches? That overrides everything, and you must remove or narrow the deny, not add more allows.

Recent AWS error messages help: for same-account requests they usually say whether access was denied "because no identity-based policy allows" the action, or "with an explicit deny", and which type of policy it was. Read the full message before opening any policy.

### In practice

- A developer has a policy that allows `s3:*` and a boundary that allows only `s3:Get*` and `s3:List*`. They can read and list the bucket, but a delete is refused. The fix is not to edit the developer's policy, but to ask whether the boundary should allow deletion.
- A security team adds a statement that denies `cloudtrail:StopLogging` to everyone except one role. Even administrators cannot switch off the audit log, because the deny wins.
- Test what a user may do without making changes:

```bash
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::111122223333:user/ana.silva \
  --action-names s3:GetObject s3:DeleteObject \
  --resource-arns "arn:aws:s3:::example-bucket/*"
```

- The result lists each action with an `EvalDecision` of `allowed`, `implicitDeny` or `explicitDeny`. That tells you which of the three outcomes applies. The simulator is a good guide, but it may not reflect every layer, such as an SCP or a session policy, so confirm important results with a real request.

### Common mistakes

- Thinking an allow can override a deny.
- Expecting a boundary to give permissions.
- Forgetting an SCP limits an account and blaming the user's own policy.
- Adding more and more allows to fix an error caused by one deny.

### Key ideas

- Every request is denied by default, an allow can open it, and an explicit deny always wins.
- A permission boundary, an SCP or a session policy only narrows. None of them grants anything.
- Effective permissions are the overlap of what each layer allows.
- To diagnose a denial, find whether there is no allow, a cut-back allow or an explicit deny.
- The policy simulator tests permissions without changing anything.

### Key terms

- **Implicit deny**: the default refusal when nothing allows a request.
- **Explicit deny**: a deny statement, which overrides every allow.
- **Permission boundary**: the maximum permissions an identity can have.
- **Service control policy**: an Organizations policy that limits permissions across accounts.
- **Session policy**: a policy that narrows the permissions of one assumed-role session.

## Lesson 5: IAM Identity Center for single sign-on

Northwind has grown to a development account, a test account and a production account, and forty staff. If you create an IAM user for each person in each account, that is a hundred and twenty identities, each with its own password and access keys. When someone leaves, you must find and delete every one, and one missed account leaves a door open. **AWS IAM Identity Center** exists to remove that problem: people sign in once, in one place, and choose the account and role they need. This lesson explains how it works and how to set up access through it.

### One place to sign in

AWS IAM Identity Center is the service AWS recommends for giving staff access to AWS accounts. It was previously named AWS Single Sign-On, so older material uses that name. It works together with **AWS Organizations**, the service that groups your accounts, so access across all your accounts is managed in one place and does not need an IAM user in each.

The people and groups it knows about can come from three places: the directory built into Identity Center itself, a Microsoft Active Directory, or an external identity provider such as Microsoft Entra ID, which you met in module 10. Using Entra ID is common for companies that already manage people there: new starters and leavers are handled once, and the change flows to AWS.

### Permission sets and assignments

You do not write a role in every account by hand. You define a **permission set**, a reusable template of permissions, such as "read-only" or "administrator", which can use AWS managed policies or your own. Then you **assign** a user or a group to an account together with a permission set. The combination says: these people have this level of access in that account.

When assigned people sign in, Identity Center creates a role in the target account from the permission set and gives them temporary credentials for it. This is the roles and STS mechanism from lesson 3, hidden behind a friendly sign-in. The role has a name beginning `AWSReservedSSO_`, and the session lasts as long as the permission set's session duration, an hour unless you change it. Nobody holds a long-lived key.

People reach their access through the **AWS access portal**, a web page that lists every account and role assigned to them. They choose one and arrive in the console, or copy temporary credentials for the command line.

### Signing in day to day

Here is what a developer sees. Ana opens the access portal address her company gave her, signs in with her work account and her second factor, and sees a list such as "development: PowerUser" and "production: ReadOnly". She chooses one and lands in the console with only that role's access. The same list offers the temporary command-line credentials. Later that day she can switch between accounts without any new password. When her session expires, usually after about an hour, she signs in again through the portal, and nothing she needs to keep safe was ever stored on her laptop for longer than that. This everyday simplicity is why people adopt it willingly, which matters, because a safe system that people avoid is not safe. Your own role as administrator is to keep the groups, permission sets and assignments tidy, so that what Ana sees in her list is exactly what she needs.

### What this means for security

The security benefits are the reason AWS recommends it. There are no long-lived IAM passwords or access keys for people. MFA is configured once, centrally, and applies to every sign-in. And removing a person from a group, or disabling them in the directory, takes away their access to every account at once. Compare that with finding every IAM user across several accounts. Identity Center also makes access easy to read: to see who can use production, look at the assignments for that account.

Design the assignments around groups rather than people, in the same way as in lesson 1 and module 10. A `Developers` group could get a read-only permission set in production and a power-user permission set in development, and nobody needs to touch individual accounts again.

One honest caution: your whole workforce now depends on one sign-in service. Keep a documented **break-glass** way in, such as a protected IAM user or role with MFA, kept in a safe, for the day when the identity provider is down or misconfigured. It should be rarely used, monitored and tested.

### In practice

- Northwind makes three groups, `Developers`, `Testers` and `Admins`. `Developers` get the read-only permission set in production and a power-user permission set in development. Assigning the group, not each person, means a new developer only needs adding to a group.
- Set up and use the command line with Identity Center:

```bash
aws configure sso
aws sso login --profile dev-readonly
aws sts get-caller-identity --profile dev-readonly
```

- `aws configure sso` asks for your access portal address, the Region and which account and role to use, then saves them as a named profile. `aws sso login` opens a browser so you can sign in and approve, and `get-caller-identity` should show an assumed role whose name begins with `AWSReservedSSO_`.
- When a developer leaves, disable them once in the directory and every account closes to them.
- Write down the sign-in process for staff: where to go, which MFA to use and who to ask when they are locked out.

### Common mistakes

- Creating individual IAM users in every account when Identity Center would avoid it.
- Giving everyone an administrator permission set.
- Not recording who is in each group and why.
- Failing to keep a break-glass way in for when the identity provider is down.

### Key ideas

- Identity Center gives staff single sign-on to many AWS accounts, managed through AWS Organizations.
- Users and groups come from Identity Center's own directory, Active Directory or an external provider such as Entra ID.
- A permission set is a template. Assigning a group to an account with a permission set creates a role there.
- People get temporary credentials through the access portal, with no long-lived keys.
- Removing someone once removes access everywhere. Plan a break-glass route for outages.

### Key terms

- **IAM Identity Center**: the AWS service for single sign-on to many accounts.
- **Permission set**: a reusable template of permissions assigned to users or groups.
- **AWS access portal**: the web page where people choose an account and role.
- **Identity provider**: the system that holds the users and signs them in.
- **Break-glass access**: an emergency way in kept for when normal sign-in is unavailable.
