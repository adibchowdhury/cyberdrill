# Module 65: Identity Threat Detection

Most serious intrusions end with an attacker using a legitimate identity: a stolen password, a forged ticket, a hijacked session. Firewalls rarely see this, because the traffic looks like normal sign-ins. This module covers the tools that watch identity activity in a Windows and Microsoft 365 environment: Microsoft Defender for Identity for on-premises Active Directory, Microsoft Entra ID Protection for cloud sign-ins, and Microsoft Sentinel for collecting and searching the data. You will learn to read alerts, decide what is real, and tune out noise. Product names and portals change often, so check Microsoft Learn for the current setup steps.

## Lesson 1: Defender for Identity sensors on domain controllers

Every sign-in to a Windows domain passes through a domain controller, which makes it the best place to watch for identity attacks. The problem is volume. A domain controller in a company of a few hundred people handles many thousands of Kerberos, NTLM and LDAP requests an hour, and nobody can read them by eye. **Microsoft Defender for Identity** (MDI) is a cloud service that does the reading for you. It learns what normal looks like for each account and computer, and raises an alert when behaviour matches a known attack. In this lesson you will learn how it gets its data, where it must be installed, what it needs from your domain, and how to check it is healthy.

### How the sensor sees the domain

MDI works through a **sensor**, a small program installed on each domain controller. The sensor does two things. First, it watches the **network traffic** going in and out of the domain controller: Kerberos tickets, NTLM authentication, LDAP queries, DNS and RPC calls. The traffic shows what actually happened between machines. Second, it reads selected events from the **Security log**, such as account and group changes. The events add detail the traffic cannot, such as which administrator made a change. The sensor sends what it collects over HTTPS to the cloud service, where the analysis is done. That means the sensor itself is light, but it needs a route out to the internet, either directly, through a proxy or through ExpressRoute.

Think of the sensor as a camera on the door and the cloud service as the person watching the footage. A camera that is missing from one door leaves that door unwatched, and attackers who know the layout will use it.

### Where to install it

Install a sensor on **every domain controller**, including read-only domain controllers and those in branch offices. Install it on **AD FS** federation servers, on **AD CS** servers that run the Certification Authority role, and on **Microsoft Entra Connect** servers, because those servers also handle identity and are attractive targets. Microsoft's documentation says to install on both the active and the staging Entra Connect server, and that offline CAs do not need one.

Microsoft has two sensor versions. Its documentation recommends the version 3.x sensor for domain controllers on Windows Server 2019 or later, and lists the version 2.x sensor for domain controllers on Windows Server 2016 and earlier. Which one you use depends on the operating system, so read the current prerequisites page before you plan the rollout. The sensor also expects the server clock to be within five minutes of the other servers, a limit you already know from Kerberos, and it needs about two processor cores and 6 GB of memory beyond what the server already uses.

### What the sensor needs from the domain

The sensor looks up users, groups and computers in Active Directory, so it needs an account to read the directory. This is the **directory service account**. Microsoft recommends a **group managed service account** (gMSA), an account whose password Active Directory creates and rotates by itself, so nobody ever knows or types it. A normal user account with a password that never expires is a poor substitute, because it is a standing credential with read access to the whole directory.

Detections also depend on **auditing**. If the Windows audit policy is not set to write the events MDI relies on, some detections do not work. The service tells you when something is missing on its **Health issues** page, and a Microsoft readiness script, Test-MdiReadiness.ps1, can check prerequisites before you start. Licensing matters as well: MDI comes with Microsoft 365 E5 and Enterprise Mobility + Security E5, among others, or as a standalone licence, so confirm what you own before you plan.

### What MDI does not do

MDI detects and alerts. It does not stop an attack by itself, although it can be paired with response actions. A person still has to look at the alert and decide, which is the subject of the next lesson. Start with a few test or low-risk domain controllers, watch performance, then continue, and tell the server team so that sensor updates and restarts are planned.

Plan for what happens when the sensor is down, too. While a domain controller's sensor is stopped, attacks against that controller go unseen, so watch the Health issues page and treat a stopped sensor with the same urgency as a stopped antivirus service.

### In practice

Check the audit configuration with the Defender for Identity PowerShell module, from a domain controller or admin workstation:

```powershell
Install-Module DefenderForIdentity
New-MDIConfigurationReport -Path C:\Reports -Mode Domain
```

Open the report and fix anything it flags. Then apply the recommended settings:

```powershell
Set-MDIConfiguration -Mode Domain -Configuration All -Identity mdi-svc
```

`-Mode Domain` creates and links Group Policy objects for the whole domain, and `-Identity` names the service account that the `EntraConnectAuditing` and `RemoteSAM` settings need, which here is the gMSA you create next. Add `-WhatIf` to see what would change without changing it, and read the module's help first. This changes audit policy and object auditing in the domain, so test and get approval before running it in production.

Create the directory service account as a gMSA. `PrincipalsAllowedToRetrieveManagedPassword` names who may fetch the password, which here is the domain controllers themselves:

```powershell
New-ADServiceAccount -Name mdi-svc -DNSHostName mdi-svc.corp.example -PrincipalsAllowedToRetrieveManagedPassword 'Domain Controllers'
```

In the Defender portal, go to **Settings > Identities > Sensors** to see which domain controllers have a sensor, and their version and health. Compare that list with the real list of domain controllers to find gaps:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, IPv4Address
```

Write a one-page deployment plan: which servers, the account, the audit settings, who monitors the health page.

### Common mistakes

- Installing sensors on some domain controllers and forgetting read-only DCs, branch-office DCs or AD CS and AD FS servers.
- Ignoring the **Health issues** page, so a sensor runs for months without the audit settings it needs.
- Using a regular user account for the directory service account, with a password that never changes.
- Assuming MDI blocks attacks. It detects and alerts, and it can be paired with response actions, but a person still has to act.
- Not telling the server team, so a sensor update or reboot is not planned.

### Key ideas

- A sensor on each domain controller sends network traffic and Security log events to the MDI cloud service.
- Cover every domain controller and the AD FS, AD CS and Entra Connect servers too.
- The sensor needs a gMSA to read the directory and the right audit settings to work.
- MDI detects. People respond.

### Key terms

- **Sensor**: the agent on a domain controller that gathers traffic and events for MDI.
- **Directory service account**: the account the sensor uses to read Active Directory.
- **gMSA (group managed service account)**: an account whose password is managed and rotated automatically by Active Directory.
- **Health issues**: the portal page that shows sensors that are not working correctly.

## Lesson 2: Reading identity alerts

An alert is a claim that something suspicious happened. It is not a verdict. A good analyst reads the alert, checks the evidence behind it, decides whether it is real, and then acts. This lesson teaches the vocabulary of identity attacks that MDI alerts use, how to read an alert from the entity outward, how to tell a real attack from harmless activity, and what to do when it is real.

### The stages of an attack

MDI groups its detections by the stage of an attack, following the **MITRE ATT&CK** framework, a public catalogue of attacker techniques. Knowing the stages tells you how serious an alert is likely to be, because an attacker works through them in order.

In **reconnaissance**, the attacker maps the environment: which accounts exist, who is in which group, which computers are reachable. In **credential access**, they try to get passwords or the equivalent: guessing passwords, or requesting Kerberos tickets that they can try to crack offline, techniques named Kerberoasting and AS-REP roasting. A **honeytoken** is a decoy account that no real person uses, so any attempt to sign in with it is an alert by definition. In **lateral movement**, the attacker uses stolen hashes or tickets, called pass-the-hash and pass-the-ticket, to move from machine to machine without needing the password. In **domain dominance**, they take lasting control. One example is **DCSync**, where a machine that is not a domain controller asks a domain controller to replicate password data, as another domain controller would. Another is a **golden ticket**, a forged Kerberos ticket that gives long-lived access.

### Reading one alert

Every alert shows who, where, when and what. The **who** is the account, the **where** is the source computer and the target, the **when** is the time, and the **what** is the behaviour the sensor saw. Begin with the entities involved and ask what they are. A normal user, an administrator, a service account and a domain controller each make the same behaviour mean something different.

Take a worked example. MDI raises a DCSync alert. The alert names the source computer `WS-0412`. A domain controller replicating from another domain controller is normal, but `WS-0412` is a workstation. A replication request from a machine that is not a domain controller is the key fact, and it makes the alert far more serious than its raw severity label suggests. Always read the raw evidence the alert shows, not only its title.

Compare the alert with what you already know about the machine. If `WS-0412` belongs to a database administrator who is allowed to run directory tools, the alert may still be a stolen session, but it is no longer proof of a new intruder. If `WS-0412` is a kiosk in a reception area, nothing legitimate explains it. The same alert, read with different facts, leads to different decisions.

### Severity, incidents and context

**Severity** is a guide, not a verdict. A low-severity reconnaissance alert on an account that is later part of a high-severity alert belongs to the same story. Defender XDR joins related alerts into an **incident**, and you should read the incident, not each alert in isolation.

Before deciding, add **context**. Is the account's behaviour normal for it? Is the source a known admin workstation or a vulnerability scanner? Was there an approved change or test? Then classify the alert. A **true positive** is real malicious activity. A **benign true positive** is real activity that was expected, such as an approved penetration test. A **false positive** means the detection was wrong. Record the classification every time, because it feeds the tuning described in Lesson 5.

### Responding to a true positive

A typical response has three parts. **Contain**: disable the account, isolate the machine, force a password reset and sign out active sessions. **Investigate scope**: find out what else the account or machine touched. **Recover**: rotate credentials, and if domain compromise is possible, reset the `krbtgt` account twice, which the forest recovery module covers. Do not delete the account you are investigating, because the evidence must be preserved.

Work out the scope before you reset anything that tells the attacker you have noticed. If the account is a service account, resetting its password can stop an application, so find out what depends on it and agree the timing. For a stolen administrator account, containment is urgent, and the cost of a short outage is worth paying. The point is to decide deliberately, and to write down each action with its time, so that the later review can see what the attacker did and what you did in reply.

### In practice

In the Defender portal, open **Incidents & alerts**, filter on **Service source: Microsoft Defender for Identity**, and open an alert. Note the entities, the timeline and the recommended actions.

Search the identity activity tables with advanced hunting, which uses a query language called KQL. The query below reads one table, keeps rows from the last day with a given action type, and chooses the columns to show:

```kusto
IdentityDirectoryEvents
| where Timestamp > ago(1d)
| where ActionType == "Security group membership changed"
| project Timestamp, AccountName, TargetAccountDisplayName, AdditionalFields
```

Look at the sign-ins by an account that raised an alert, counted by device and logon type:

```kusto
IdentityLogonEvents
| where Timestamp > ago(7d) and AccountName == "jsmith"
| summarize Count = count() by DeviceName, LogonType, Protocol
| order by Count desc
```

Check the matching event on the domain controller itself, for example failed Kerberos pre-authentication (event 4771, from the auditing module):

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4771 } -MaxEvents 20 | Select-Object TimeCreated, Message
```

If the alert is a true positive, disable the account, then follow your incident process:

```powershell
Disable-ADAccount -Identity jsmith
```

Write a short triage note for each alert: what was detected, evidence checked, verdict, action taken.

### Common mistakes

- Closing an alert because the severity is low, without reading related alerts in the incident.
- Marking everything from a known admin machine as benign and so never noticing when that admin account is stolen.
- Disabling or deleting accounts before collecting the evidence the investigation needs.
- Resetting one password and not signing the user out of active sessions and tokens.
- Not recording the classification, so the same false positive appears every week.

### Key ideas

- Alerts follow attack stages: reconnaissance, credential access, lateral movement and domain dominance.
- Read an alert from its entities and raw evidence. Severity alone is not a verdict.
- Read the incident, add context, then classify as true positive, benign true positive or false positive.
- Contain, investigate scope, then recover, and keep the evidence.

### Key terms

- **Honeytoken**: a decoy account that no one should use, so any sign-in with it is an alert.
- **DCSync**: abuse of directory replication to copy password data from a domain controller.
- **Incident**: a group of related alerts that tell one story.
- **True positive / false positive**: the alert was correct, or the alert was wrong.

## Lesson 3: Entra ID Protection signals

Your staff also sign in to Microsoft 365 and other cloud services from their homes, hotels and phones. Those sign-ins never touch your domain controllers, so MDI cannot see them. **Microsoft Entra ID Protection** watches them instead. It examines each cloud sign-in and each account, gives them a **risk level**, and lets you decide automatically what happens: allow, ask for more proof, or block. This lesson explains the two kinds of risk, where the signals come from, how risk-based policies work, and how to introduce them without locking yourself out.

### Two kinds of risk

**Sign-in risk** is the likelihood that one particular sign-in was not made by the account's owner. It is judged at the moment of signing in. **User risk** is the likelihood that the account itself has been compromised, regardless of any single sign-in. The distinction matters for the response. A risky sign-in can be answered with an extra check there and then, such as multifactor authentication. A risky user needs a stronger fix, such as a forced password change.

Each is rated **low**, **medium** or **high**. Microsoft's guidance is to treat high as a strong signal to act.

### Where the risk comes from

Risk is built from **detections**, individual suspicious signals. Microsoft's documentation lists many. A few that you will meet constantly: **anonymous IP address**, a sign-in from something like the Tor browser or an anonymising VPN; **atypical travel**, two sign-ins from places too far apart for one person to have travelled between; **unfamiliar sign-in properties**, where the IP address, device or browser does not match the user's history; **password spray**, where an attacker tries a few common passwords across many accounts; and **leaked credentials**, where a username and password were found in a published data breach and matched against your tenant. Some detections run in real time, during the sign-in. Others are calculated afterwards, offline, so a risk can appear minutes or hours after the event.

Two details from the documentation help you read them correctly. The password spray detection fires only when the attacker has successfully validated a password, so it signals that a password was found, not that the account was used. And a newly created user is in a learning period for unfamiliar sign-in properties, of at least five days, because the system has no history yet. Many of the detections also depend on licensing: full details on most of them need Microsoft Entra ID P2, while tenants without it see an "Additional risk detected" entry with no detail.

### Risk-based policies

The main use of the risk level is in **Conditional Access**, the policy engine that decides whether a sign-in is allowed and what extra checks it needs. A sign-in-risk policy can require **multifactor authentication** (MFA) when a sign-in looks risky. A user-risk policy can require a secure password change when a user is high risk. The reports show **risky users**, **risky sign-ins** and **risk detections**, and you can mark a risky user as dismissed, confirmed compromised or confirmed safe, which feeds back into later detections.

### Introducing the policies safely

A policy that blocks sign-ins can lock out every employee, or you. Start in **report-only** mode, which records what the policy would have done without enforcing it, and read the results for a week. Exclude one or two **emergency access (break-glass) accounts** from the policy, so an administrator can still get in if the policy or the MFA service fails. Keep those accounts' credentials safe and monitor every sign-in with them.

Finally, remember that a detection is a reason to ask a question. An employee on holiday triggers atypical travel. Confirm with the user before you treat the account as stolen.

A practical way to handle this is to check four things for any risky sign-in: where it came from, which device and browser were used, which application was reached, and whether the user recognises it. A sign-in from the user's usual city on a managed laptop, flagged only for a new browser, is probably fine. A sign-in from an anonymous IP address to the mail service at 3 a.m., followed by a new inbox forwarding rule, is probably not. When you are unsure, ask the user through a channel the attacker could not also be controlling, such as a phone call to a number you already had.

### In practice

In the Microsoft Entra admin centre, open **Protection > Identity Protection**, then **Risky users**, **Risky sign-ins** and **Risk detections**. With Microsoft Graph PowerShell, list current high-risk users. The `-Scopes` value is the permission you are asking for:

```powershell
Connect-MgGraph -Scopes 'IdentityRiskyUser.Read.All'
Get-MgRiskyUser -Filter "riskLevel eq 'high'" |
    Select-Object UserPrincipalName, RiskLevel, RiskState, RiskLastUpdatedDateTime
```

List recent risk detections:

```powershell
Connect-MgGraph -Scopes 'IdentityRiskEvent.Read.All'
Get-MgRiskDetection -Top 20 | Select-Object RiskEventType, RiskLevel, UserPrincipalName, IPAddress, DetectedDateTime
```

Create a Conditional Access policy in **report-only** mode: users = all users (with the break-glass accounts excluded), conditions = sign-in risk medium and high, grant = require multifactor authentication. Watch the results for a week. Practise the response to a confirmed-compromised user, which invalidates the user's refresh tokens and browser session cookies, so the user, and anyone holding a stolen session, must sign in again. An access token already issued can still work until it expires, so follow this with a credential reset:

```powershell
Connect-MgGraph -Scopes 'User.RevokeSessions.All'
Revoke-MgUserSignInSession -UserId jsmith@corp.example
```

Record each investigation: the detection, what you checked (location, device, whether the user confirmed), and how you set the risk state.

### Common mistakes

- Turning on a block policy for all users without report-only testing, locking out staff or the admin.
- Having no emergency access accounts, or including them in risk policies.
- Never dismissing or confirming risky users, so the report fills with old entries.
- Treating "password reset" as enough while old sessions and refresh tokens are still valid.
- Assuming the cloud tool sees on-premises attacks. Entra ID Protection sees cloud sign-ins, and MDI sees on-premises Active Directory. You need both.

### Key ideas

- Sign-in risk judges one sign-in, and user risk judges the whole account.
- Risk comes from detections such as anonymous IP, atypical travel, password spray and leaked credentials.
- Conditional Access uses risk to require MFA or a password change.
- Test in report-only mode and keep emergency access accounts out of the policies.

### Key terms

- **Sign-in risk / user risk**: the likelihood that a sign-in, or an entire account, is not under the owner's control.
- **Risk detection**: a single suspicious signal, such as an anonymous IP address.
- **Conditional Access**: the policy engine that decides whether a sign-in is allowed, and what extra checks it needs.
- **Emergency access account**: an account kept out of normal policies so administrators can still sign in if a policy fails.

## Lesson 4: Sending identity logs to Microsoft Sentinel

By now you have three places to look: Defender for Identity for the domain, Entra ID Protection for the cloud, and the Security logs on your servers. An attacker does not respect those boundaries. A stolen password may be tried in the cloud, then used on a domain controller. **Microsoft Sentinel** is a **SIEM**, a security information and event management service, which collects logs from many sources into one place where you can search them together, join them, and raise alerts on the combined picture. This lesson shows how the data gets in, which tables hold identity data, how to query it, and what it costs.

### How data reaches Sentinel

Sentinel is built on a **Log Analytics workspace** in Azure, a store of data organised into tables. Data arrives through **data connectors**, and each connector fills one or more tables. A connector that stops sending is a silent failure, because a missing log source looks exactly like a quiet network, so verifying that data keeps arriving is part of the job.

For identity, three sources matter. The **Microsoft Entra ID** connector fills tables such as `SigninLogs` (interactive sign-ins), `AuditLogs` (changes in the directory) and `AADNonInteractiveUserSignInLogs`. You switch these on in the Entra diagnostic settings. The **Microsoft Defender XDR** connector brings in Defender for Identity data, with tables such as `IdentityLogonEvents` and `IdentityDirectoryEvents`, plus alerts and incidents. And **Windows Security events** from servers arrive through the Azure Monitor Agent into the `SecurityEvent` table, which is how events 4624, 4625, 4728 and 1102 from the auditing module reach Sentinel. Defender for Identity data does not replace this last source, since MDI sees traffic and selected events, not the full Security log.

Because it is the one most often forgotten, it is worth saying how it works. A domain controller needs the Azure Monitor Agent installed and a rule that says which events to send. Sending every event from every server is expensive, so collect a defined set, such as sign-ins, account and group changes, and log clearing, and add more only when a detection needs it.

### Querying with KQL

The language for all of this is **KQL**, the Kusto Query Language. A query names a table and then pipes the rows through operators one after another. `where` keeps rows that match a condition. `summarize` groups rows and counts or aggregates them. `project` chooses which columns to display. `order by` sorts. Reading a KQL query from top to bottom tells you what it does: start with this table, keep these rows, group them like this, show me the biggest first.

Time is the first thing to filter on, because it limits how much data the query has to read. `TimeGenerated > ago(1h)` keeps only the last hour, and a query without such a limit scans the whole retained history, which is slow and can be costly. Get into the habit of starting every query with a time filter and widening it only when you need to.

### Turning queries into alerts

An **analytics rule** is a query that Sentinel runs on a schedule. If it returns results, Sentinel creates an alert, and related alerts become an **incident**. Microsoft supplies built-in templates for common identity threats, such as sign-ins from many countries or a user added to a privileged role. When you write your own, map the **entities**, the accounts and IP addresses, so that the incident shows who and where.

A rule needs a sensible schedule and look-back window as well. A rule that runs every hour and looks back one hour sees each event once. A rule that runs every hour but looks back a day will raise the same alert repeatedly, and a rule that looks back less than its schedule interval can miss events. Test a new rule against historical data before you enable it, to see how many alerts it would have produced.

### Cost, access and the portal

Cost depends on volume. Every gigabyte ingested and kept has a price, set per workspace and per table, so connect what you will use. Identity logs and domain controller security events are usually worth collecting. Give analysts read and incident roles, and keep the right to change connectors and rules to a small group. Microsoft has also been moving Sentinel into the unified Defender portal, so screens may differ from older tutorials. Follow the current documentation.

Retention deserves a decision too. Hot, searchable data is more expensive than archived data, so keep recent months searchable for investigations and archive older data you only need for compliance. Whatever you choose, make sure it covers the longest time an intruder might go unnoticed in your environment, because an investigation that needs data from six months ago is useless if you kept thirty days.

### In practice

In Sentinel, open **Content hub**, install the **Microsoft Entra ID** solution, then connect the data connector. In Entra, **Monitoring & health > Diagnostic settings** sends sign-in and audit logs to the workspace. Then check that identity data is flowing, counting the last hour's sign-ins by result (a `ResultType` of `0` is success):

```kusto
SigninLogs
| where TimeGenerated > ago(1h)
| summarize Events = count() by ResultType
| order by Events desc
```

Find a possible password spray, many accounts failing from one address:

```kusto
SigninLogs
| where TimeGenerated > ago(1h) and ResultType != "0"
| summarize FailedAccounts = dcount(UserPrincipalName), Attempts = count() by IPAddress
| where FailedAccounts > 10
| order by FailedAccounts desc
```

Find additions to privileged groups on domain controllers, using the Security events:

```kusto
SecurityEvent
| where TimeGenerated > ago(1d) and EventID in (4728, 4732, 4756)
| project TimeGenerated, Computer, EventID, SubjectUserName, MemberName, TargetUserName
```

Create a scheduled analytics rule from one of these queries with a sensible frequency, such as every hour, and map account and IP entities. Add a check that alerts when a table stops receiving data, such as no `SigninLogs` for an hour.

### Common mistakes

- Connecting every log source on the first day and being surprised by the bill.
- Writing rules that do not map entities, so incidents do not show the user or IP address.
- Forgetting that a domain controller needs an agent to send its Security log. Defender for Identity data does not replace that.
- Giving a wide group permission to edit analytics rules and connectors.
- Never testing detection, so a rule that returns nothing is trusted to be working.

### Key ideas

- Sentinel collects logs into a Log Analytics workspace through data connectors.
- Entra sign-in and audit logs, Defender identity tables and Windows Security events together cover cloud and domain.
- KQL reads a table and pipes it through where, summarize, project and order by.
- Analytics rules turn queries into alerts, and ingestion volume sets the cost.

### Key terms

- **SIEM**: a system that collects logs from many sources for search, correlation and alerting.
- **Data connector**: the Sentinel component that brings in data from one source.
- **KQL**: the query language used in Sentinel and Defender advanced hunting.
- **Analytics rule**: a scheduled query that creates alerts and incidents when it finds a match.

## Lesson 5: Tuning out false positives

A detection system that raises too many wrong alerts is worse than a quiet one, because analysts learn to ignore it, and the day a real attack arrives, it is buried in the pile. **Tuning** is making alerts accurate without making them blind. The aim is fewer false positives while keeping real attacks visible. This lesson shows how to find where the noise comes from, how to remove it narrowly, and how to keep those removals from becoming holes.

### Measure before changing anything

Do not tune by instinct. Count alerts by type and by classification over a few weeks. A handful of alert types will usually produce most of the noise, and those are where the effort pays off. A count also gives you a baseline, so later you can show that tuning reduced the noise rather than hid it.

Split the counts by classification as well. If an alert type is 95 percent false positives, it is a tuning candidate. If it is mostly true positives, it is working and the volume is a staffing question, not a tuning one. If nobody has classified the alerts, that is the first thing to fix, because without classifications you cannot tell noise from signal.

### Find the cause

Most false positives have a known source. A vulnerability scanner touches every machine and looks like reconnaissance. A monitoring tool queries the directory constantly. A backup service signs in to many servers. An IT administrator's workstation does unusual things all day. A service account with an old password fails to sign in every five minutes. Open several alerts of the noisy type and look for what they share: the same source computer, the same account, the same time of day.

Sometimes the right fix is not in the security tool at all. If a service account fails every five minutes because of an old password, correcting the service removes the alert and a real fault together.

### Exclude narrowly and write it down

Where the activity is legitimate, add an **exclusion**, and make it as narrow as you can: one alert type, one account or computer, one stated reason. A narrow exclusion hides one thing. A broad one, such as a whole subnet or every administrator, creates a blind spot that an attacker can stand in. Never exclude identities because of their privilege: exempting administrators from detection exempts exactly the accounts an attacker wants.

Every exclusion goes in a register: the alert, the entity, the reason, who approved it, the date and a review date. Review them every few months, because the server or tool that justified one may be gone. For high-severity detections, a second person should approve the exclusion.

### Use lists and feedback

In Sentinel, keep a **watchlist** of approved scanner and administration hosts and refer to it from your rules, so adding a host changes a list and not the rule's code. In the Defender products, mark known scanner addresses so that reconnaissance alerts are not raised for them.

The advantage of a list over a hard-coded exception is that it can be reviewed. Anyone can open the watchlist and see every host that is currently trusted, who added it and why. Give each entry a note and an owner, and remove it when the host is retired. A watchlist that nobody reviews slowly turns into a list of every machine an attacker might want to hide behind. And use feedback honestly: closing an alert as a false positive with a reason, and marking risky users safe or compromised, teaches the service.

### Keep some alerts untouched

Some alerts should be rare enough that you read every one. A sign-in with a honeytoken account, replication requests from something that is not a domain controller, and a cleared audit log each have almost no legitimate cause. Do not tune these, because if they fire often something is wrong and needs fixing.

The reason is simple. If a honeytoken sign-in fires every week, either someone is using the decoy account on purpose, which defeats its use, or something is probing your directory every week, which you want to know about. In both cases the answer is to investigate and fix the cause, not to silence the alert. Finally, test that your tuning has not made you blind. Run an approved exercise, such as a red team or controlled test, and confirm the alerts still fire.

### In practice

Count alerts by name and source over the last 30 days in Sentinel to find the noisy ones:

```kusto
SecurityAlert
| where TimeGenerated > ago(30d)
| summarize Alerts = count() by AlertName, ProviderName
| order by Alerts desc
```

Use a **watchlist** of approved scanner and admin hosts, and exclude it in a rule. The first line loads the list, and `!in` drops any address on it:

```kusto
let ApprovedScanners = _GetWatchlist('ApprovedScanners') | project IPAddress = tostring(SearchKey);
SigninLogs
| where TimeGenerated > ago(1h) and ResultType != "0"
| where IPAddress !in (ApprovedScanners)
| summarize FailedAccounts = dcount(UserPrincipalName) by IPAddress
| where FailedAccounts > 10
```

In the Defender portal, look under **Settings > Identities** for entity tags and exclusions, to add a sensitive account tag or a narrow exclusion with a written reason. The exact menu names change, so follow the current documentation. Create an exclusions register as a table: alert, entity excluded, reason, approver, date added, review date. Run a quarterly review: for each exclusion, is it still needed, is it still narrow, and does the alert still fire when tested?

### Common mistakes

- Closing alerts in bulk to clear the queue, without classifying them.
- Excluding an entire subnet or all domain admins because a few alerts came from there.
- Leaving exclusions forever after the tool or server that needed them is gone.
- Treating a low alert volume as proof of security, when the cause may be a connector that stopped sending data.
- Tuning alone with no review. A second person should approve exclusions on high-severity detections.

### Key ideas

- Measure alerts by type and classification, then work on the noisiest few.
- Find the cause, and fix the underlying fault when there is one.
- Exclude narrowly, record each exclusion with a reason and a review date, and never exclude by privilege.
- Leave rare, high-value alerts alone and test regularly that they still fire.

### Key terms

- **Tuning**: adjusting detections and exclusions to reduce false positives without losing real alerts.
- **Exclusion**: a rule that stops a specific alert for a specific account, computer or address.
- **Watchlist**: a list of known values, such as approved scanner addresses, that rules can refer to.
- **Alert fatigue**: the loss of attention that happens when analysts see too many unimportant alerts.
