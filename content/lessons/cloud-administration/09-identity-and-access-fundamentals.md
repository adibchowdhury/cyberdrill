# Module 9: Identity and Access Fundamentals

In the cloud there is no locked server room. The thing that stands between an attacker and your data is whether the service believes the person or program asking is who it claims to be, and whether that identity is allowed to do what it is asking. This module explains the ideas behind sign-in and access, so the Microsoft Entra ID and AWS IAM modules that follow make sense.

## Lesson 1: Authentication, authorization and accounting

Three questions come up every time someone uses a system: who are you, what are you allowed to do, and what did you do? They have three names, and mixing them up is the most common beginner mistake in identity.

### Key ideas
- **Authentication** (often written AuthN) proves who someone is. A password, a code from an authenticator app, a fingerprint or a security key are all ways to authenticate.
- **Authorization** (AuthZ) decides what an authenticated identity may do. It happens after authentication and uses permissions, roles and policies.
- **Accounting** records what happened: sign-ins, changes and actions, with who and when. Together the three are called **AAA**. In the cloud, accounting is mostly logs, such as the Azure Activity Log and sign-in logs, or AWS CloudTrail.
- An **identity** can be a person, but also a program. Azure calls these non-human identities **service principals** and **managed identities**. AWS uses **IAM roles** for the same job.
- **Multi-factor authentication (MFA)** combines at least two kinds of proof: something you know (a password), something you have (a phone or key) and something you are (a fingerprint).
- Authentication can succeed while authorization fails. A signed-in user who sees "access denied" has proved who they are but has not been given permission.

### In practice
- You sign in to the Azure portal with a password and an MFA prompt. That is authentication. The portal then shows only the subscriptions and resources your account has roles on. That is authorization.
- Every action leaves a record. You can read recent administrative actions in the Azure Activity Log:

```bash
az monitor activity-log list --offset 1d --max-events 10 --output table
```

- The AWS equivalent searches CloudTrail for recent events:

```bash
aws cloudtrail lookup-events --max-results 10
```

- The two error types look different. In Azure, a failed sign-in is an authentication problem (wrong password or blocked by policy). A sign-in that works but shows "You do not have access" is an authorization problem. Fix them in different places.

### Common mistakes
- Saying "authentication" when you mean "permissions". They are different layers.
- Treating a password as enough. Passwords leak, so MFA matters.
- Using one shared account for several people. Accounting then cannot tell who did what.
- Turning logging off to save money and losing the evidence an investigation needs.

### Key terms
- **Authentication**: proving who you are.
- **Authorization**: deciding what you may do.
- **Accounting**: recording what was done, by whom and when.
- **MFA**: multi-factor authentication, two or more kinds of proof.
- **Service principal**: an identity in Entra ID used by an application or automation rather than a person.

## Lesson 2: Least privilege and separation of duties

Giving everyone full access is easy, and it is how small mistakes and stolen accounts become large incidents. Two long-standing rules keep damage small.

### Key ideas
- **Least privilege** means giving an identity only the permissions it needs for its job, at the smallest scope, for as long as it needs them.
- **Scope** matters as much as the role. In Azure, a role can be assigned to a management group, subscription, resource group or single resource. Assigning it to a resource group is far safer than to the whole subscription.
- **Role-based access control (RBAC)** grants permissions through roles instead of one person at a time. Azure has built-in roles such as Reader, Contributor and Owner. AWS uses IAM policies attached to users, groups and roles.
- **Separation of duties** splits a sensitive task so that no single person can complete it alone. The person who approves a payment should not be the person who creates it.
- **Just-in-time access** gives a high role only when it is needed and removes it afterwards. In Azure this is Privileged Identity Management, which needs an Entra ID P2 licence.
- Permissions grow over time. People change jobs and keep old access, so reviews are part of least privilege.

### In practice
- A support technician who restarts virtual machines needs a role limited to that, on the one resource group, rather than Contributor on the whole subscription.
- To see who holds a role at a scope, list its assignments:

```bash
az role assignment list --scope /subscriptions/<subscription-id>/resourceGroups/rg-shop-dev --output table
```

- Give a person a narrow role on one resource group:

```bash
az role assignment create --assignee user@example.com --role "Virtual Machine Contributor" --resource-group rg-shop-dev
```

- Separation of duties example: one team writes the code, another approves the release to production. A stolen account in either team cannot ship changes alone.
- Keep the Owner role for as few people as possible, and review assignments on a regular schedule.

### Common mistakes
- Giving Owner or Contributor at subscription scope "to make things work".
- Never removing access when someone moves teams or leaves.
- Sharing one powerful account between administrators.
- Treating least privilege as one-off. It needs regular review.

### Key terms
- **Least privilege**: only the access needed, nothing more.
- **Scope**: the level at which a permission applies, from a whole subscription to a single resource.
- **RBAC**: role-based access control.
- **Separation of duties**: splitting a sensitive task between people.
- **Just-in-time access**: elevated access granted only for a limited time.

## Lesson 3: Directories and single sign-on

An organization with fifty apps cannot keep fifty separate user lists. A directory holds identities in one place, and single sign-on lets one sign-in unlock many apps.

### Key ideas
- A **directory** is a central store of identities (users, groups, devices and applications) and their attributes. On premises, Microsoft's directory is Active Directory Domain Services. In the cloud it is **Microsoft Entra ID**. AWS offers IAM Identity Center for workforce sign-in.
- Entra ID is not Active Directory in the cloud. It uses modern web protocols such as SAML, OpenID Connect and OAuth 2.0, while Active Directory mainly uses Kerberos and LDAP.
- **Single sign-on (SSO)** means a user authenticates once to a trusted **identity provider (IdP)**, and each app trusts that provider instead of keeping its own passwords.
- The app that relies on the IdP is the **service provider** or **relying party**.
- SSO benefits: fewer passwords, one place to enforce MFA, and one place to disable an account when someone leaves.
- **Federation** is trust between separate identity systems, so that one organization's users can sign in to another's apps.
- **Hybrid identity** syncs an on-premises Active Directory to Entra ID, usually with Microsoft Entra Connect, so staff use the same account in both places.

### In practice
- A new employee signs in to the company's directory, and then opens email, the HR system and a sales app without typing a password again. Each app sent them to the IdP, saw they were already signed in, and accepted the result.
- Disabling the one account in the directory cuts off access to every app that uses SSO. This is why SSO improves security as well as convenience.
- Apps are added to Entra ID as **enterprise applications**, and you choose who may use them by assigning users or groups.
- Confirm which tenant and user you are using before you change anything:

```bash
az account show --query "{tenant:tenantId, user:user.name}" --output table
```

### Common mistakes
- Thinking SSO means one password for everything. It means one sign-in to the identity provider, which should be protected with MFA.
- Leaving apps with their own local passwords after SSO is set up, which creates a back door.
- Disabling an account in one app but forgetting the directory.
- Treating Entra ID and Active Directory as the same product.

### Key terms
- **Directory**: a central store of identities and their attributes.
- **Identity provider (IdP)**: the service that authenticates users and vouches for them to apps.
- **SSO**: single sign-on, one sign-in used across many apps.
- **Federation**: trust between separate identity systems.
- **Microsoft Entra ID**: Microsoft's cloud identity and access service, formerly Azure Active Directory.

## Lesson 4: Tokens, OAuth and OpenID Connect in plain terms

When you click "Sign in with Microsoft" on a website, the site never sees your password. It receives a **token**. Knowing the basic vocabulary lets you read sign-in errors and logs.

### Key ideas
- A **token** is a small, signed piece of data that proves something. The service that issued it signs it, and other services can check the signature.
- **OAuth 2.0** is a framework for **authorization**. It lets an app act on a user's behalf, or on its own, with limited access, without handing over a password. The result is an **access token**.
- **OpenID Connect (OIDC)** is a thin layer on top of OAuth 2.0 for **authentication**. It adds an **ID token** that tells the app who signed in.
- **SAML** is an older XML-based standard for SSO, still common for business apps.
- Many tokens are **JSON Web Tokens (JWTs)**. A JWT has a header, a payload of **claims** (such as the user, the audience and the expiry time) and a signature.
- Access tokens are short lived, usually around an hour in Entra ID. A longer-lived **refresh token** can get a new one, so users are not asked to sign in constantly.
- **Scopes** and **roles** in a token describe what the app may do.
- A token is like a ticket. Anyone who holds a valid one can use it, so tokens must be kept secret and sent only over HTTPS.

### In practice
- You sign in to a new app with your work account. The app redirects you to Entra ID. You authenticate with your password and MFA. Entra ID sends back an ID token for the app and, if the app needs to call an API, an access token.
- You can ask the Azure CLI for the access token it uses for Azure Resource Manager. Never paste a real one into a ticket, chat or document:

```bash
az account get-access-token --resource https://management.azure.com --query expiresOn
```

- That command prints only when the token expires. Printing the whole token would expose a working credential.
- An "invalid audience" error means a token was issued for a different API than the one receiving it. A "token expired" error means the access token lived out its lifetime.

### Common mistakes
- Saying OAuth is an authentication protocol. OAuth authorizes, and OpenID Connect adds authentication.
- Pasting tokens into support tickets, chats or public code. Treat them as passwords.
- Storing long-lived secrets in code instead of using managed identities.
- Assuming a decoded JWT is proof it is valid. Decoding is not verifying the signature.

### Key terms
- **Token**: a signed piece of data issued after sign-in that proves identity or permission.
- **OAuth 2.0**: a framework for delegating limited access without sharing passwords.
- **OpenID Connect**: an authentication layer built on OAuth 2.0.
- **Claim**: a fact in a token, such as the user's name or the token's expiry.
- **Refresh token**: a long-lived token used to get new access tokens.

## Lesson 5: Why identity is the new perimeter

For years, security meant a firewall around the company network: inside was trusted, outside was not. Cloud services, remote work and personal devices removed that edge. What is left to check is who is asking.

### Key ideas
- A **perimeter** is the boundary between trusted and untrusted. Traditionally it was the office network.
- Cloud apps are reached over the internet from anywhere, so network location no longer proves trust. **Identity** becomes the control point.
- **Zero Trust** is a model built on three ideas: verify explicitly, use least privilege, and assume breach. Every request is checked, wherever it comes from.
- **Conditional Access** in Entra ID decides at sign-in whether to allow, require MFA or block, based on signals such as user, device, location and risk. It needs an Entra ID P1 licence or higher.
- Attackers target identities because stolen credentials are cheaper than breaking in. Phishing and password reuse are the usual routes.
- Strong identity security layers several controls: MFA, least privilege, conditional policies, monitored sign-ins and prompt removal of old accounts.
- The network still matters. Firewalls and private networks are one layer, not the only layer.

### In practice
- A staff member signs in from an unfamiliar country. A conditional policy can require MFA or block the sign-in, even with the right password.
- The same policy can require a managed, compliant laptop before allowing access to finance data.
- Review sign-in logs for failures and unusual locations. In the Azure portal this is under Microsoft Entra ID, then Sign-in logs.
- Administrator accounts get the strictest rules: MFA always, separate from daily accounts, and few of them. Microsoft recommends keeping at least two emergency "break-glass" accounts that are excluded from normal policies, protected with very strong credentials and monitored, so a policy mistake cannot lock everyone out.

### Common mistakes
- Believing a firewall alone protects a cloud service.
- Trusting any request from the corporate network by default.
- Exempting senior staff from MFA.
- Creating no emergency access account, then locking every administrator out with a policy mistake.

### Key terms
- **Perimeter**: the boundary between trusted and untrusted parts of a network.
- **Zero Trust**: a model that verifies every request and assumes breach.
- **Conditional Access**: Entra ID policies that decide access using signals at sign-in.
- **Break-glass account**: an emergency administrator account kept for lockouts.
