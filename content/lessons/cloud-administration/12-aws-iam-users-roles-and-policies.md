# Module 12: AWS IAM: Users, Roles and Policies

Azure is the main example in this path, but employers often run AWS too, and the ideas carry across: who is the identity, what may it do, and where. AWS Identity and Access Management (IAM) is the service that answers those questions in AWS. This module covers users, groups and the root user, policies written as JSON, roles and temporary credentials, how AWS decides between allow and deny, and IAM Identity Center for signing in staff.

## Lesson 1: IAM users, groups and the root user

Every AWS account starts with one all-powerful identity. Understanding it, and quickly moving daily work away from it, is the first AWS security task.

### Key ideas
- The **root user** is the identity created with the account, signed in with the email address used to open it. It has complete access, and IAM policies cannot limit it.
- Use the root user only for the few tasks that need it, such as changing the account's settings or closing the account. Do not use it for daily work.
- Protect root with a strong unique password and **multi-factor authentication (MFA)**. Do not create access keys for root.
- An **IAM user** is an identity inside the account for a person or application. It has a name and can have a console password and access keys.
- An **IAM group** is a collection of IAM users. You attach permissions to the group and every member receives them. A group cannot contain another group.
- Each identity has an **ARN** (Amazon Resource Name), a unique identifier such as `arn:aws:iam::111122223333:user/ana.silva`. The 12-digit number is the account ID.
- A new IAM user can do nothing until permissions are attached.
- For people, AWS recommends signing in through IAM Identity Center (Lesson 5) rather than creating long-lived IAM users. IAM users are still common in older accounts, so you must understand them.
- The Azure equivalent of the root user is closest to the account owner of a subscription, though Azure separates directory and resource access differently (Module 10 and Module 11).

### In practice
- A new account is handed over. You sign in as root once to turn on MFA, set up an administrator group, and then stop using root.
- Check whether root has MFA enabled:

```bash
aws iam get-account-summary --query "SummaryMap.AccountMFAEnabled"
```

- Create a group, add a user to it and attach a managed policy:

```bash
aws iam create-group --group-name Developers
aws iam create-user --user-name ana.silva
aws iam add-user-to-group --group-name Developers --user-name ana.silva
aws iam attach-group-policy --group-name Developers --policy-arn arn:aws:iam::aws:policy/ReadOnlyAccess
```

- Use a shared mailbox you control, not a person's email, for the root sign-in address, so that a leaver does not take the account with them.

### Common mistakes
- Using the root login for everyday work.
- Leaving root access keys in existence.
- Attaching policies to individual users instead of groups.
- Sharing one IAM user between several people, so no action can be traced to a person.

### Key terms
- **Root user**: the original identity of an AWS account, with unrestricted access.
- **IAM user**: a long-term identity inside an account.
- **IAM group**: a set of IAM users that share attached permissions.
- **ARN**: the unique name of an AWS resource or identity.

## Lesson 2: IAM policies as JSON

Permissions in AWS are written as policy documents. Reading and writing them is a core skill, and the format is the same everywhere in AWS.

### Key ideas
- A **policy** is a JSON document that lists what is allowed or denied.
- The main elements of a statement are **Effect** (`Allow` or `Deny`), **Action** (the API operations, such as `s3:GetObject`), **Resource** (what it applies to, by ARN) and an optional **Condition**.
- The `Version` element should be `"2012-10-17"`, the current policy language version.
- **Wildcards** such as `s3:Get*` or `*` match many actions. Use them carefully.
- **Identity-based policies** are attached to users, groups or roles. **Resource-based policies** are attached to a resource, such as an S3 bucket, and include a **Principal** that says who they apply to.
- **AWS managed policies** are written and maintained by AWS, such as `ReadOnlyAccess` and `AdministratorAccess`. **Customer managed policies** are ones you write and reuse. **Inline policies** are embedded in a single identity.
- By default everything is denied. Access exists only where a policy allows it.
- A policy that gives `"Action": "*"` on `"Resource": "*"` is full administrator access.
- The Azure equivalent is a role definition (Module 11), though the formats differ.

### In practice
- A read-only policy for developers that lets them look at storage and servers but change nothing:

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

- Create it as a customer managed policy and attach it to a group:

```bash
aws iam create-policy --policy-name DeveloperReadOnly --policy-document file://developer-readonly.json
aws iam attach-group-policy --group-name Developers --policy-arn arn:aws:iam::111122223333:policy/DeveloperReadOnly
```

- Prefer an AWS managed policy when it already fits. Write your own when you need something narrower.
- Add a **Condition** to narrow access further, for example to require MFA or to limit by source IP range.

### Common mistakes
- Writing `"Action": "*"` and `"Resource": "*"` "just to get it working".
- Forgetting that a policy attached to nothing does nothing.
- Getting the ARN wrong, so the statement matches no resource.
- Editing a JSON policy by hand with a missing comma or bracket, which makes the whole policy invalid.

### Key terms
- **Policy**: a JSON document that grants or denies permissions.
- **Statement**: one permission rule inside a policy.
- **Managed policy**: a standalone policy that can be attached to many identities.
- **Resource-based policy**: a policy attached to a resource that names who may use it.

## Lesson 3: Roles and temporary credentials

Long-term passwords and access keys are risky. Roles let people and services get short-lived credentials for just the access they need.

### Key ideas
- An **IAM role** is an identity with permissions but no password or access keys of its own. Something trusted **assumes** the role and receives **temporary credentials**.
- Each role has two policies: a **trust policy**, which says who may assume the role, and **permission policies**, which say what the role can do.
- Credentials come from the **AWS Security Token Service (STS)** and expire. The default session is one hour, and the role's maximum session duration can be set between one and twelve hours.
- Roles are used for **EC2 instances and other services** (so code on a server needs no stored keys), for **cross-account access**, and for people signing in through a single sign-on service.
- A role assumed on an EC2 instance is passed through an **instance profile**.
- Temporary credentials are safer than access keys. A leaked set stops working when it expires.
- Azure has the same idea in **managed identities** (Module 14).

### In practice
- A trust policy that lets identities in another account assume a role:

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

- Create the role and attach a permission policy:

```bash
aws iam create-role --role-name DeveloperReadOnlyRole --assume-role-policy-document file://trust.json
aws iam attach-role-policy --role-name DeveloperReadOnlyRole --policy-arn arn:aws:iam::aws:policy/ReadOnlyAccess
```

- Assume the role, then confirm who you are:

```bash
aws sts assume-role --role-arn arn:aws:iam::111122223333:role/DeveloperReadOnlyRole --role-session-name ana-session
aws sts get-caller-identity
```

- For code running on EC2, attach a role through an instance profile rather than putting access keys in a file on the server.

### Common mistakes
- Putting access keys into code, scripts or a shared drive, when a role would avoid them.
- Writing a trust policy that lets any account assume the role.
- Confusing the trust policy (who may use the role) with the permission policy (what the role can do).
- Forgetting that credentials expire and a script then fails with an access error.

### Key terms
- **IAM role**: an identity that is assumed and gives temporary credentials.
- **Trust policy**: the policy that says who may assume a role.
- **STS**: the AWS service that issues temporary credentials.
- **Instance profile**: the container that passes a role to an EC2 instance.

## Lesson 4: Permission boundaries and policy evaluation

When several policies apply at once, AWS has clear rules for the outcome. Knowing them is how you work out why a request was allowed or refused.

### Key ideas
- Every request starts as an **implicit deny**. An **explicit allow** in a policy can override that.
- An **explicit deny** in any policy always wins over any allow.
- A **permission boundary** is a policy set on a user or role that defines the most it can ever do. A boundary does not grant anything on its own. The identity gets only the permissions that both its policies and its boundary allow.
- Boundaries let you delegate. You can let a team create roles, as long as every role they create carries the boundary.
- **Service control policies (SCPs)** in AWS Organizations set the maximum permissions for whole accounts, and apply even to the root user of a member account. They also grant nothing by themselves.
- **Session policies** limit the permissions of a single assumed-role session.
- Within one account, the result depends on the identity policies, any resource-based policy, any boundary, any SCP and any session policy.
- When troubleshooting, ask which of three outcomes applies: no allow was found, an allow was cut back by a boundary or SCP, or an explicit deny matched.

### In practice
- A developer has a policy that allows `s3:*`, but a boundary that allows only `s3:Get*` and `s3:List*`. They can read and list but not delete, because delete is outside the boundary.
- A security team adds a deny statement to a policy to stop anyone, however privileged, from turning off logging.
- Test a policy without risking real changes:

```bash
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::111122223333:user/ana.silva \
  --action-names s3:GetObject s3:DeleteObject \
  --resource-arns "arn:aws:s3:::example-bucket/*"
```

- Read the error message. An access-denied response often says whether it was an identity-based policy, a boundary or an explicit deny.

### Common mistakes
- Thinking an allow can override a deny.
- Expecting a boundary to give permissions.
- Forgetting an SCP limits an account and blaming the user's own policy.
- Adding more and more allows to fix an error caused by one deny.

### Key terms
- **Implicit deny**: the default refusal when nothing allows a request.
- **Explicit deny**: a deny statement, which overrides every allow.
- **Permission boundary**: the maximum permissions an identity can have.
- **Service control policy**: an Organizations policy that limits permissions across accounts.

## Lesson 5: IAM Identity Center for single sign-on

Creating an IAM user in every account for every person does not scale. IAM Identity Center is AWS's way of signing in staff once and giving them access to many accounts.

### Key ideas
- **AWS IAM Identity Center** (the successor to AWS Single Sign-On) is the service AWS recommends for workforce access to AWS accounts.
- It works with **AWS Organizations**, so one place manages access across all of your accounts.
- Users and groups can live in Identity Center itself, or come from an external identity provider such as Microsoft Entra ID.
- A **permission set** is a template of permissions, such as read-only or administrator. You **assign** a user or group to an account with a permission set.
- When someone signs in, Identity Center creates a role in the account for that permission set, and the person gets temporary credentials.
- People use the **AWS access portal**, a web page listing the accounts and roles they can use.
- Removing someone from the group removes their access everywhere, which is far safer than hunting through accounts for IAM users.
- MFA is set up once in Identity Center and applies to every sign-in.

### In practice
- A company with a development, test and production account makes three groups. `Developers` gets a read-only permission set in production and a power-user permission set in development.
- Sign in from the command line:

```bash
aws configure sso
aws sso login --profile dev-readonly
aws sts get-caller-identity --profile dev-readonly
```

- When a developer leaves, disable them once in the directory and every account closes to them.
- Write down the sign-in process for staff: where to go, which MFA to use and who to ask when they are locked out.

### Common mistakes
- Creating individual IAM users in every account when Identity Center would avoid it.
- Giving everyone an administrator permission set.
- Not recording who is in each group and why.
- Failing to keep a break-glass way in for when the identity provider is down.

### Key terms
- **IAM Identity Center**: the AWS service for single sign-on to many accounts.
- **Permission set**: a reusable template of permissions assigned to users or groups.
- **AWS access portal**: the web page where people choose an account and role.
- **Identity provider**: the system that holds the users and signs them in.
