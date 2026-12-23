# Module 9: Identity and Access Fundamentals

In the cloud there is no locked server room. The thing that stands between an attacker and your data is whether the service believes the person or program asking is who it claims to be, and whether that identity is allowed to do what it is asking. This module explains the ideas behind sign-in and access, so the Microsoft Entra ID and AWS IAM modules that follow make sense. One example runs through all five lessons: Priya Nair, who joins a small company called Northwind Shop as a junior administrator, and the accounts, roles and sign-ins that follow her through her first weeks.

## Lesson 1: Authentication, authorization and accounting

On Priya's first morning, three different things happen to her before she touches a single server. Someone checks that she really is Priya. Someone decides what she may do. And somewhere, a record starts to build up of what she actually does. These are three separate jobs with three separate names, and mixing them up is the most common beginner mistake in identity. By the end of this lesson you should be able to name each job, say where it happens in Azure and AWS, and tell from an error message which of them failed.

### Three questions every system asks

Any system that more than one person uses has to answer three questions. The first is "who are you?" The second is "what are you allowed to do?" The third, asked later and often by someone else, is "what did you do?" Together they are called **AAA**, and each one has a name.

**Authentication**, often shortened to AuthN, is the process of proving who you are. When Priya types her password and approves a prompt on her phone, she is authenticating. The system does not yet know what she should be allowed to do. It only knows who is asking, or more precisely that the person asking has proved they are Priya.

**Authorization**, shortened to AuthZ, decides what an identity may do once it is known. It uses permissions, roles and policies. Priya has authenticated, so the portal now looks up what she has been given. Maybe she can restart virtual machines in the development group but cannot delete anything in production. The order always runs one way: a system cannot decide what you are allowed to do before it knows who you are.

**Accounting** is the record of what happened: who signed in, from where, what they changed and when. In the cloud this is mostly logs. Azure keeps the Activity Log for actions on resources and sign-in logs for authentication events. AWS keeps CloudTrail for actions taken through its API. Accounting is what lets you answer a question like "who deleted that database?" three weeks later.

### Who counts as an identity

An **identity** is anything the system can recognise and give permissions to. Most identities are people, but many are programs. A web application that has to read files from storage needs its own identity, because nobody should type a password for it at three in the morning. Azure has two kinds of non-human identity. A **service principal** is an identity in Microsoft Entra ID that an application or automation script uses. A **managed identity** is a service principal that Azure creates and looks after for you, so that no password has to be stored anywhere. AWS gives programs **IAM roles** for the same purpose. Later modules teach each of these in detail. For now, remember that "who is asking?" can be a person or a program, and both need the same three jobs done.

### Proving who you are: factors

A password is one way to authenticate, but passwords leak, get guessed and get reused. Authentication methods are grouped into **factors**, which are kinds of proof. Something you **know** is a password or a PIN. Something you **have** is a phone, a security key or a smart card. Something you **are** is a fingerprint or face scan. **Multi-factor authentication (MFA)** requires at least two different kinds. A password plus a code from an authenticator app is MFA, because the first is something you know and the second is something you have. Two passwords are not MFA, because both are the same kind. The value is that an attacker who steals one factor, such as a leaked password, still cannot get in without the other.

### Authentication and authorization can fail separately

Because the two jobs are separate, they fail separately, and the symptom tells you where to look. If Priya cannot get past the sign-in page, she has an authentication problem: a wrong password, an expired one, an MFA prompt she cannot approve, or a sign-in blocked by a policy. The fix is about her credentials or the rules for signing in. If she signs in fine but the portal says "You do not have access", authentication has succeeded and authorization has not. She has proved who she is, but nobody has given her permission. The fix is a role assignment, not a password reset. Resetting her password in that situation does nothing, which is a very common wasted hour.

### Why accounting needs individual accounts

Accounting is only as good as the accounts behind it. If three administrators share one account called `admin`, the log says that `admin` deleted the database, and nobody can say which of the three did it. That is why each person gets their own identity, and why shared accounts are discouraged. Logging has to be switched on and kept long enough too. Turning logs off to save money removes the evidence an investigation needs exactly when it is needed. Logs also have a retention period, the time they are kept before deletion, so check that it is long enough to cover the questions you expect to be asked.

### In practice

- Priya signs in to the Azure portal with her password and approves an MFA prompt. That is authentication. The portal then shows only the subscriptions and resources she has roles on. That is authorization.
- Every action leaves a record. A colleague asks what changed in the last day. Read the ten most recent entries from the Azure Activity Log:

```bash
az monitor activity-log list --offset 1d --max-events 10 --output table
```

`--offset 1d` looks back one day and `--max-events 10` limits the list. The table shows who (`caller`), what operation and when.

- The AWS equivalent searches CloudTrail for recent events:

```bash
aws cloudtrail lookup-events --max-results 10
```

Each event includes the identity that made the call and the name of the API action.

- A user reports "I can't get in". Ask one question first: do you reach the portal and then see an error, or are you stopped at sign-in? The answer tells you whether to look at credentials and sign-in rules or at role assignments.

### Common mistakes

- Saying "authentication" when you mean "permissions". They are different layers.
- Treating a password as enough. Passwords leak, so MFA matters.
- Using one shared account for several people. Accounting then cannot tell who did what.
- Turning logging off to save money and losing the evidence an investigation needs.
- Resetting a password to fix an "access denied" message that is really a missing role.

### Key ideas

- Authentication proves who you are, authorization decides what you may do, and accounting records what you did.
- Authentication always comes first. Each can fail on its own, with different fixes.
- An identity can be a person or a program. Azure uses service principals and managed identities, and AWS uses IAM roles.
- MFA combines at least two different kinds of proof: know, have, are.
- Individual accounts and working logs are what make accounting possible.

### Key terms

- **Authentication**: proving who you are.
- **Authorization**: deciding what you may do.
- **Accounting**: recording what was done, by whom and when.
- **Identity**: anything, a person or a program, that a system can recognise and give permissions to.
- **MFA**: multi-factor authentication, two or more kinds of proof.
- **Service principal**: an identity in Entra ID used by an application or automation rather than a person.
- **Managed identity**: a service principal that Azure creates and manages, so no password has to be stored.

## Lesson 2: Least privilege and separation of duties

Priya's manager wants her productive on day one, and the quickest way is to make her an Owner of the whole Azure subscription. Everything would work, nothing would be blocked, and nobody would have to be asked for anything. It is also how small mistakes and stolen accounts become large incidents, because everything Priya can do, so can anyone who steals her password. This lesson teaches the two long-standing rules that keep the damage small: least privilege and separation of duties. You will learn what permissions really are made of, how roles and scopes work in Azure, and how to give Priya exactly what she needs.

### The principle of least privilege

**Least privilege** means giving an identity only the permissions it needs to do its job, at the smallest place it needs them, for no longer than it needs them. Each part of that sentence matters. "Only the permissions" means choosing a narrow role instead of a powerful one. "The smallest place" is about scope. "For no longer than" is about time. The aim is that when something goes wrong, whether a mistake, a stolen password or a malicious insider, the damage is limited to what that one identity could touch.

Think about a hotel. A cleaner has a key that opens the rooms on the floors they clean, during their shift. They do not have the master key to the safe. If the cleaner's key is stolen, the thief gets bedrooms, not the safe. Least privilege is the same idea applied to cloud resources.

### Roles, permissions and scope

Cloud platforms do not grant permissions one at a time to each person. That would be unmanageable. They group permissions into **roles**, and you give a person a role. This approach is **role-based access control (RBAC)**. Azure ships many built-in roles. **Reader** can view resources but change nothing. **Contributor** can create and manage resources but cannot give others access. **Owner** can do everything, including granting access to others. There are also narrow roles such as **Virtual Machine Contributor**, which manages virtual machines but not the networks or storage they connect to. AWS reaches the same goal differently: **IAM policies**, which are documents listing allowed and denied actions, are attached to users, groups or roles.

A role by itself is not enough, because you also decide where it applies. That place is the **scope**. In Azure the scopes are, from largest to smallest, a management group, a subscription, a resource group and a single resource. A role assigned at a scope applies to everything beneath it. If Priya is a Contributor on a resource group, she can manage everything in that group and nothing outside it. If she is a Contributor on the subscription, she can manage everything in every group. The same role is a very different amount of power depending on the scope. Giving Priya Virtual Machine Contributor on `rg-shop-dev` is a far smaller grant than Contributor on the whole subscription, and it is sufficient if her task is restarting development machines.

### Time: access that expires

The third part of least privilege is duration. Some people need powerful access only occasionally. A database administrator may need elevated rights twice a month. **Just-in-time access** gives a high role only when it is requested, for a limited time, and removes it afterwards. In Azure this is done with Privileged Identity Management, which needs a Microsoft Entra ID P2 or Microsoft Entra ID Governance licence. Between those two times, an attacker who steals the account finds an account with ordinary rights. The person asks for the role, states a reason, and the role switches itself off after a few hours, so a forgotten elevation cannot linger for months.

### Separation of duties

**Separation of duties** is a different rule with a related goal. It splits a sensitive task into parts so that no single person can complete it alone. In a finance team, the person who creates a payment should not be the person who approves it. In a cloud team, the developer who writes a change should not be the only person who can release it to production. The point is not distrust of Priya. It is that a stolen account, a mistake or a dishonest person must get through two people instead of one. If one team writes the code and another approves the release, an attacker who steals an account from either team cannot ship changes alone.

### Access drifts, so review it

Permissions grow over time. Someone helps on a project and is given extra access, then moves to another team and keeps it. A year later they hold rights no job needs. For that reason least privilege is not a one-time setup. It needs **access reviews**: a regular check, perhaps every quarter, of who holds which roles, followed by removing what is no longer needed. Keep the Owner role for as few people as possible, because it can both change everything and grant access to others.

### In practice

- Priya will restart development virtual machines. Rather than Contributor on the subscription, give her a role limited to that on one group. First look at who already holds roles at that scope, as a baseline:

```bash
az role assignment list --scope /subscriptions/<subscription-id>/resourceGroups/rg-shop-dev --output table
```

The table lists each principal, the role they hold and the scope, so you can see who already has access before adding anyone.

- Give her the narrow role on that one resource group. `--assignee` is her sign-in name, `--role` is the role's name and `--scope` is the resource ID of the place where the role applies, here the resource group:

```bash
az role assignment create --assignee priya@example.com --role "Virtual Machine Contributor" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-shop-dev
```

- Separation of duties example: one team writes the code and another approves the release to production. Neither team's accounts can ship changes alone.
- Once a quarter, list the Owners of each subscription and ask whether each still needs it. Remove the ones that do not.

### Common mistakes

- Giving Owner or Contributor at subscription scope "to make things work".
- Never removing access when someone moves teams or leaves.
- Sharing one powerful account between administrators.
- Treating least privilege as one-off. It needs regular review.
- Granting a role at a wide scope when a resource group would do.

### Key ideas

- Least privilege means the narrowest role, at the smallest scope, for the shortest time.
- Roles bundle permissions. Azure has Reader, Contributor, Owner and many narrow built-in roles, and AWS uses IAM policies.
- The same role is more powerful at a larger scope, because it applies to everything below.
- Just-in-time access gives high roles temporarily, which in Azure needs an Entra ID P2 or Entra ID Governance licence.
- Separation of duties makes sure no one person can finish a sensitive task alone.
- Permissions accumulate, so access reviews are part of the job.

### Key terms

- **Least privilege**: only the access needed, nothing more.
- **Role**: a named group of permissions that you assign to an identity.
- **Scope**: the level at which a permission applies, from a whole subscription to a single resource.
- **RBAC**: role-based access control.
- **IAM policy**: an AWS document that lists the actions that are allowed or denied.
- **Separation of duties**: splitting a sensitive task between people.
- **Just-in-time access**: elevated access granted only for a limited time.
- **Access review**: a regular check of who holds which access.

## Lesson 3: Directories and single sign-on

By her second week, Priya needs six things: email, the HR system, the ticketing tool, the sales dashboard, the Azure portal and the chat app. If each one kept its own list of users and passwords, she would have six passwords to remember, the IT team would create six accounts for her, and when she eventually leaves they would have to find and disable six accounts. Someone will forget one. The solution is to keep identities in one place and let the apps rely on it. This lesson explains directories, single sign-on and the vocabulary around them, so that you can follow what happens when you click "Sign in with your work account".

### The directory: one list of identities

A **directory** is a central store of identities and information about them. It holds users, groups, devices and applications, along with attributes such as name, department and manager. The company keeps one record per person, and many systems read from it.

On premises, Microsoft's directory is **Active Directory Domain Services**, which runs on Windows servers in the company's own building. In the cloud, the equivalent service is **Microsoft Entra ID**. It was previously named Azure Active Directory, so older documents and tutorials use that name. AWS offers **IAM Identity Center** for signing in the workforce to AWS accounts and other applications. The names differ but the job is the same: be the single list of who is who.

It is easy to assume that Entra ID is simply Active Directory moved to the cloud. It is not. Active Directory is built mainly around the Kerberos and LDAP protocols, which work well inside a company network. Entra ID is built for the internet, and uses web protocols such as SAML, OpenID Connect and OAuth 2.0. Both can exist in the same company and be connected, as described below, but they are different products with different strengths.

### Single sign-on: sign in once

With a directory in place, you can add **single sign-on (SSO)**. SSO means that a user authenticates once to a trusted service, and every connected app accepts that result instead of asking for its own password. The trusted service is the **identity provider (IdP)**: it checks who you are and vouches for you to the apps. In Priya's case, Entra ID is the identity provider. Each app that relies on it is called a **service provider** or **relying party**.

Follow what happens when Priya opens the HR system for the first time that morning. The HR system does not know her. It sends her browser to the identity provider. The provider checks her password and MFA, since she has not signed in yet today, and sends her back to the HR system with a signed statement that this is Priya. The HR system accepts it and lets her in. Later she opens the ticketing tool. That app also redirects her to the identity provider, but this time the provider already knows her from the morning sign-in, so it sends her straight back with a new statement and she gets in without typing anything. Lesson 4 explains what that signed statement is.

### Why SSO improves security, not just convenience

It sounds like a convenience feature, but the security benefits are larger. Fewer passwords means fewer to reuse or write on notes. MFA and other protections are enforced in one place, so every app gets them at once instead of each app needing its own. And when someone leaves, disabling the one directory account cuts off access to every app that uses SSO at the same time. This is why attackers who steal one directory password are dangerous, and why that password should always be protected with MFA.

SSO does not mean one password for everything, which some beginners assume. It means one sign-in to the identity provider. If an app keeps a local password alongside SSO, that local account remains a back door, because disabling the directory account will not remove it.

### Adding apps and trusting other organizations

In Entra ID, an app that uses SSO is registered as an **enterprise application**. You then decide who may use it by assigning users or groups, so access to the HR system is a list you control from the directory.

**Federation** extends the same trust between separate organizations. If a partner company's staff need to sign in to Northwind Shop's app, the two identity systems can be set up to trust each other, so that the partner's employees authenticate at their own company and are accepted here, without receiving separate accounts.

### Hybrid identity

Many companies have both: an older on-premises Active Directory and Entra ID. **Hybrid identity** connects them so that staff use the same account in both places. A common tool is **Microsoft Entra Connect**, which copies identities from the on-premises directory to Entra ID and keeps them in step. Priya's account is created once, on premises, and also exists in the cloud. When she changes her password or leaves the company, the change in the on-premises directory is carried to the cloud copy, so the two never disagree for long. A later module covers this in detail.

### In practice

- A new employee signs in to the company's directory and then opens email, the HR system and a sales app without typing a password again. Each app sent them to the identity provider, saw they were already signed in, and accepted the result.
- When someone leaves, you disable the single account in the directory. Check that the apps are connected to SSO first. An app with a local password still lets them in.
- Before you change anything in Azure, confirm which tenant and user your command-line tool is using. A **tenant** is your organization's own instance of Entra ID:

```bash
az account show --query "{tenant:tenantId, user:user.name}" --output table
```

`az account show` prints details of the current sign-in. The query keeps only the tenant ID and the user name, so you can compare them with what you expect. Signing in to the wrong tenant is a common cause of "I can't see my resources".

- To let a team use a newly connected app, open it under Enterprise applications in the Entra admin centre and assign a group to it, instead of adding people one by one.

### Common mistakes

- Thinking SSO means one password for everything. It means one sign-in to the identity provider, which should be protected with MFA.
- Leaving apps with their own local passwords after SSO is set up, which creates a back door.
- Disabling an account in one app but forgetting the directory.
- Treating Entra ID and Active Directory as the same product.

### Key ideas

- A directory is the central list of identities that many systems rely on. In Microsoft's world that is Active Directory on premises and Entra ID in the cloud.
- Entra ID uses web protocols (SAML, OpenID Connect, OAuth 2.0), while Active Directory mainly uses Kerberos and LDAP.
- With SSO, apps send users to a trusted identity provider and accept its answer.
- SSO reduces passwords, enforces MFA in one place and lets you cut off access in one place.
- Federation links separate organizations. Hybrid identity links an on-premises directory with Entra ID.

### Key terms

- **Directory**: a central store of identities and their attributes.
- **Active Directory Domain Services**: Microsoft's on-premises directory service.
- **Identity provider (IdP)**: the service that authenticates users and vouches for them to apps.
- **Relying party**: an app that trusts an identity provider instead of keeping its own passwords.
- **SSO**: single sign-on, one sign-in used across many apps.
- **Enterprise application**: an app connected to Entra ID for sign-in.
- **Federation**: trust between separate identity systems.
- **Tenant**: an organization's own instance of Entra ID.
- **Microsoft Entra ID**: Microsoft's cloud identity and access service, formerly Azure Active Directory.

## Lesson 4: Tokens, OAuth and OpenID Connect in plain terms

When Priya clicks "Sign in with Microsoft" on a website, that website never sees her password. It still ends up knowing who she is. In lesson 3, we said the identity provider sends back a signed statement. This lesson explains what that statement is, why modern sign-in is built on it, and the vocabulary you need to read a sign-in error. You do not need to implement any of it. You need to recognise the words, because they appear in error messages, logs and documentation every day.

### The problem tokens solve

Imagine an app wants to read Priya's calendar. The old approach was to ask for her password and log in as her. That is dangerous: the app now holds a credential that gives it everything she can do, forever, and she cannot take back just the calendar access without changing the password. Modern sign-in solves this with a **token**. A token is a small piece of data, issued after sign-in, that says something specific and is signed by the service that issued it. Other services can check the signature to be sure the token is genuine and unchanged, without ever seeing a password.

The simplest picture is a ticket to an event. You show your identity to the box office once and get a ticket. The door staff do not need to know you or your bank details. They look at the ticket, check it is genuine and let you in to the right area. Anyone holding a valid ticket can use it, which is the most important thing to remember about tokens: they must be kept secret and sent only over HTTPS, the encrypted form of web traffic.

### OAuth 2.0: delegated authorization

**OAuth 2.0** is a framework for **authorization**. It lets an app obtain limited access to something, on a user's behalf or on its own, without being given a password. The result is an **access token**, which the app presents to an API, a service that exposes data or actions to programs. The access token says what the holder may do, using **scopes**, which are named permissions such as "read calendar", or roles.

Notice the word authorization. OAuth was designed to answer "may this app do this?", not "who is this person?". Saying that OAuth is an authentication protocol is a common error.

### OpenID Connect: adding authentication

When an app does need to know who signed in, it uses **OpenID Connect (OIDC)**, a thin layer built on top of OAuth 2.0 for **authentication**. It adds an **ID token**, which tells the app who the user is and when they signed in. So the two work together: OIDC says who you are, and OAuth says what the app may do. A sign-in with "Sign in with Microsoft" often returns both an ID token for the app and, if the app has to call an API, an access token.

**SAML** is an older standard that does a similar job for sign-in. It uses XML and is still very common for business applications. When you set up SSO for an older enterprise app, you may meet SAML. For new apps, OIDC is the usual choice.

### What is inside a token

Many tokens are **JSON Web Tokens (JWTs)**. A JWT has three parts, separated by dots: a header that describes the signature method, a payload, and the signature. The payload holds **claims**, which are facts about the token. Common claims say who the user is, which API the token is meant for (the **audience**), who issued it, and when it expires. Because the token is signed, anyone can read the payload but nobody can change it without breaking the signature. Reading a token is called decoding. It is not the same as checking the signature, which is verifying. A tool that decodes a token for you does not prove that it is genuine.

### Lifetime and refresh

Because a stolen token works like a stolen ticket, tokens are given a short life. Access tokens in Entra ID by default last a random time between 60 and 90 minutes, 75 on average. That would be annoying if you had to sign in again every hour, so the identity provider also issues a longer-lived **refresh token**, which the app can swap for a new access token without bothering the user. If a refresh token is revoked, for example after a password reset or an account being disabled, the app can no longer renew and the user is asked to sign in again.

### Reading token-related errors

These ideas turn error messages into clues. An **invalid audience** error means a token was issued for a different API than the one receiving it, so the app asked for the wrong resource. A **token expired** error means the access token reached the end of its life and the app did not renew it. A **missing scope** or insufficient permission error means the token is valid but does not carry the permission the API needs. In each case the token proves something other than what was needed.

### In practice

- Priya signs in to a new app with her work account. The app redirects her to Entra ID. She authenticates with her password and MFA. Entra ID sends back an ID token for the app and, if the app needs to call an API, an access token.
- You can ask the Azure CLI for the access token it uses to call Azure Resource Manager, the service behind the portal. Never paste a real one into a ticket, chat or document, because it works like a password until it expires:

```bash
az account get-access-token --resource https://management.azure.com --query expiresOn
```

`--resource` names the API the token is for, which becomes the audience. The `--query expiresOn` part prints only the expiry time, as a local date and time. The Azure CLI documents that a token it hands out is valid for at least 5 minutes and at most 60. Printing the whole token would expose a working credential.

- A developer shows you an error saying the audience is invalid. Ask which API the app called and which resource it requested the token for. They almost always differ.
- A user must sign in again every day on one app only. Check whether that app is receiving refresh tokens. Expiry times and Conditional Access policies decide how often it happens.

### Common mistakes

- Saying OAuth is an authentication protocol. OAuth authorizes, and OpenID Connect adds authentication.
- Pasting tokens into support tickets, chats or public code. Treat them as passwords.
- Storing long-lived secrets in code instead of using managed identities.
- Assuming a decoded JWT is proof it is valid. Decoding is not verifying the signature.

### Key ideas

- A token is a signed piece of data issued after sign-in. Services check the signature and never need the password.
- OAuth 2.0 handles authorization and produces access tokens with scopes or roles. OpenID Connect adds authentication with an ID token. SAML is the older XML alternative.
- A JWT has a header, a payload of claims and a signature. Claims include the user, the audience, the issuer and the expiry time.
- Access tokens are short lived, by default 60 to 90 minutes in Entra ID. Refresh tokens get new ones.
- Anyone holding a valid token can use it, so tokens are secrets and travel over HTTPS only.

### Key terms

- **Token**: a signed piece of data issued after sign-in that proves identity or permission.
- **Access token**: a token that an app presents to an API to show what it may do.
- **ID token**: an OpenID Connect token that tells an app who signed in.
- **OAuth 2.0**: a framework for delegating limited access without sharing passwords.
- **OpenID Connect**: an authentication layer built on OAuth 2.0.
- **SAML**: an older XML-based single sign-on standard.
- **JWT**: JSON Web Token, a common token format with a header, payload and signature.
- **Claim**: a fact in a token, such as the user's name or the token's expiry.
- **Audience**: the API or app a token is meant for.
- **Refresh token**: a long-lived token used to get new access tokens.

## Lesson 5: Why identity is the new perimeter

Northwind Shop used to have a simple security plan. Everyone worked in one office, the servers sat in a room down the hall, and a firewall guarded the connection to the internet. Anyone inside the building was trusted and anyone outside was not. Then the company moved its systems to the cloud, half the staff started working from home, and Priya reads her email on her own phone. The building is no longer the edge. This lesson explains what replaced it, what Zero Trust and Conditional Access mean, and why administrator accounts deserve the strictest rules.

### The old model: a wall around the network

A **perimeter** is the boundary between the trusted part of a system and the untrusted part. For decades the perimeter was the company network. Firewalls stood at its edge, and anything inside was assumed to be friendly. That model was simple and it worked reasonably when everyone and everything was inside the same walls.

It breaks down in three ways. Cloud apps are reached over the internet from anywhere, so they are not behind the company firewall at all. Staff work from homes, cafés and airports on devices the company does not fully control. And once an attacker gets a foothold inside, for example through one phished laptop, the assumption that "inside is safe" lets them move freely. Location on a network no longer proves that a request is legitimate.

### Identity as the control point

What remains reliable is the question every cloud service asks first: who is making this request? Whatever the person's location or device, the request has to carry an identity, and the service decides what to do about it. That is why identity is often called the new perimeter. The sign-in, the token and the permissions you read about in the earlier lessons are now the main line of defence, not one of several.

This explains why attackers focus on identities. Stealing a valid password is cheaper than breaking through technical defences, and it gives them a real account that looks like a real user. The usual routes are phishing, where a fake page tricks someone into typing their password, and password reuse, where a password stolen from one website is tried on others. This is also why a single protection is never enough. Strong identity security is layered: MFA, least privilege, rules about when and how people may sign in, monitoring of sign-ins, and prompt removal of accounts that are no longer needed.

### Zero Trust

Microsoft and others describe this approach as **Zero Trust**. It rests on three ideas. **Verify explicitly** means every request is checked using all available information, including who the user is, what device they use and where the request comes from, instead of being trusted for being inside the network. **Use least privilege** repeats lesson 2: limit access to what is needed. **Assume compromise** (Microsoft's older name for this was assume breach) means designing as though an attacker is already inside, so that damage is contained and unusual activity is noticed quickly. The word "zero" refers to having no automatic trust, not to having no security.

### Conditional Access

The practical tool for this in Microsoft's world is **Conditional Access** in Entra ID. A Conditional Access policy decides, at the moment of sign-in, whether to allow the request, ask for more proof such as MFA, or block it. It decides using **signals**: who the user is, what group they belong to, what device they are on, where they are signing in from, what app they are trying to reach, and how risky the sign-in looks. A policy takes the form "if these conditions are true, then require this". For example: if a user signs in from outside the country, require MFA; if anyone opens the finance app, require a company-managed, compliant laptop. Conditional Access needs an Entra ID P1 licence or higher.

The result is that the same correct password can lead to different outcomes. Priya signs in from the office on her usual laptop and goes straight through. A sign-in with her password from an unfamiliar country triggers an MFA prompt or a block. The attacker with the password does not get what Priya gets.

### Administrators need the strictest rules

An administrator account that is stolen gives an attacker the keys to the environment, so these accounts get stricter treatment than ordinary ones: MFA every time, no exceptions for senior staff, a separate account for administration apart from the daily email account, and as few of them as possible. There is a trap on the other side. A badly written policy can block every administrator at once, including the one who needs to fix it. Microsoft therefore recommends keeping at least two emergency access accounts, often called **break-glass accounts**. They are cloud-only administrator accounts that are excluded from the Conditional Access policies that block or restrict sign-in, so that a policy mistake cannot lock them out. To make up for that, they are protected with a phishing-resistant method such as a passkey (FIDO2 security key), their credentials are stored securely, and every sign-in is monitored so that an alert fires whenever one is used. They exist for the day a policy mistake locks everyone out, and they must not be used for daily work.

### The network still matters

None of this means firewalls and private networks are obsolete. They remain a useful layer: a database that is not reachable from the internet at all is safer than one protected only by a password. The change is that the network is one layer among several, no longer the only one. Later modules on networking show how to build those layers. A sensible design uses both: the network limits what can be reached at all, and identity decides who may use what is reachable, so an attacker has to defeat each layer in turn.

### In practice

- A staff member signs in from an unfamiliar country. A Conditional Access policy can require MFA or block the sign-in, even with the right password.
- The same policy can require a managed, compliant laptop before allowing access to finance data.
- To look for trouble, review the sign-in logs for repeated failures and unusual locations. In the Azure portal this is under Microsoft Entra ID, then Sign-in logs. Filter by a user's name and look at the location, the app and whether the result was success or failure.
- When you plan a new policy, first switch it to report-only mode, which records what it would have done without enforcing it, and check the results before you turn it on. This avoids the lock-out described above.
- Confirm that two break-glass accounts exist, that they are excluded from the policy, and that someone is alerted when they are used.

### Common mistakes

- Believing a firewall alone protects a cloud service.
- Trusting any request from the corporate network by default.
- Exempting senior staff from MFA.
- Creating no emergency access account, then locking every administrator out with a policy mistake.
- Switching on a new Conditional Access policy for everyone without testing it first.

### Key ideas

- The old perimeter was the company network. Cloud apps, remote work and personal devices made network location a poor proof of trust.
- Identity is now the main control point, so attackers go after credentials with phishing and password reuse.
- Zero Trust means verify explicitly, use least privilege and assume compromise, which Microsoft used to call assume breach.
- Conditional Access uses signals such as user, device, location and risk to allow, challenge or block a sign-in. It needs Entra ID P1 or higher.
- Administrator accounts get the strictest rules, plus at least two monitored break-glass accounts.
- Firewalls and private networks are still a useful layer, but not the only one.

### Key terms

- **Perimeter**: the boundary between trusted and untrusted parts of a network.
- **Zero Trust**: a model that verifies every request and assumes compromise.
- **Conditional Access**: Entra ID policies that decide access using signals at sign-in.
- **Signal**: a piece of information, such as location or device, that a policy uses to decide.
- **Phishing**: a fake message or page that tricks someone into giving away a password or approving a sign-in.
- **Break-glass account**: an emergency administrator account kept for lockouts.
