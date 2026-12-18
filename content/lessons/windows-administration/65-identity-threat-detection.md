# Module 65: Identity Threat Detection

Most serious intrusions end with an attacker using a legitimate identity: a stolen password, a forged ticket, a hijacked session. Firewalls rarely see this, because the traffic looks like normal sign-ins. This module covers the tools that watch identity activity in a Windows and Microsoft 365 environment: Microsoft Defender for Identity for on-premises Active Directory, Microsoft Entra ID Protection for cloud sign-ins, and Microsoft Sentinel for collecting and searching the data. You will learn to read alerts, decide what is real, and tune out noise. Product names and portals change often, so check Microsoft Learn for the current setup steps.

## Lesson 1: Defender for Identity sensors on domain controllers

**Microsoft Defender for Identity** (MDI) watches the traffic and events on your domain controllers to find attacks against Active Directory. It does this with a **sensor** installed on each domain controller, which sends activity to the cloud service for analysis.

### Key ideas
- The sensor reads **network traffic** to and from the domain controller (Kerberos, NTLM, LDAP, DNS, RPC) and **Windows events** from the Security log. Both are needed: the traffic shows what happened, the events give extra detail such as who made a change.
- Install a sensor on **every domain controller**, plus on AD FS and AD CS servers and on Microsoft Entra Connect servers if you have them. A domain controller with no sensor is a blind spot an attacker can use.
- Microsoft has two generations of sensor. The newer one is deployed through the **Microsoft Defender XDR** portal and onboards through Defender for Endpoint on the server, while the classic sensor is a separate installer. Use the current one in the Microsoft documentation for new deployments and confirm the prerequisites there.
- The sensor needs a **directory service account** (a **group managed service account** is recommended) with read access to Active Directory, which it uses to look up users, groups and computers.
- MDI depends on **auditing** being enabled. If the right advanced audit policies and object auditing are not set, some detections do not work. The **Health issues** page in the portal tells you when a sensor is missing audit settings.
- The service needs the sensor to reach the cloud over HTTPS. Plan firewall and proxy access, and check the sensor's health after installing.
- Licensing: MDI is included in some Microsoft 365 E5 and EMS E5 bundles, or bought as a standalone licence. Confirm what your organisation has.
- Install on test or low-risk domain controllers first, watch performance, then continue.

### In practice
- Check the prerequisite auditing configuration with the Defender for Identity PowerShell module, from a domain controller or admin workstation:

```powershell
Install-Module DefenderForIdentity
New-MDIConfigurationReport -Path C:\Reports -Mode Domain
```

Open the report and fix anything it flags. Then apply the recommended settings:

```powershell
Set-MDIConfiguration -Mode Domain -Configuration All
```

(Read the module's help first. This changes audit policy and object auditing in the domain, so test and get approval before running it in production.)

- Create the directory service account, a gMSA, in the domain:

```powershell
New-ADServiceAccount -Name mdi-svc -DNSHostName mdi-svc.corp.example -PrincipalsAllowedToRetrieveManagedPassword 'Domain Controllers'
```

- In the Defender portal, go to **Settings > Identities > Sensors** to see which domain controllers have a sensor, and their version and health.
- Compare the list of sensors to the list of domain controllers to look for gaps:

```powershell
Get-ADDomainController -Filter * | Select-Object Name, IPv4Address
```

- Write a one-page deployment plan: which servers, the account, the audit settings, who monitors the health page.

### Common mistakes
- Installing sensors on some domain controllers and forgetting read-only DCs, branch-office DCs or AD CS and AD FS servers.
- Ignoring the **Health issues** page, so a sensor runs for months without the audit settings it needs.
- Using a regular user account for the directory service account, with a password that never changes.
- Assuming MDI blocks attacks. It detects and alerts, and it can be paired with response actions, but a person still has to act.
- Not telling the server team, so a sensor update or reboot is not planned.

### Key terms
- **Sensor**: the agent on a domain controller that gathers traffic and events for MDI.
- **Directory service account**: the account the sensor uses to read Active Directory.
- **gMSA (group managed service account)**: an account whose password is managed and rotated automatically by Active Directory.
- **Health issues**: the portal page that shows sensors that are not working correctly.

## Lesson 2: Reading identity alerts

An alert is a claim that something suspicious happened. A good analyst reads it, checks the evidence, decides if it is a true positive or a false positive, and acts. MDI groups its detections along the stages of an attack.

### Key ideas
- Alerts are grouped by attack phase, in the style of the **MITRE ATT&CK** framework:
  - **Reconnaissance**: attackers list accounts, groups and sessions (for example, user and group membership reconnaissance, or network mapping through DNS).
  - **Credential access**: password guessing, Kerberoasting and AS-REP roasting attempts, and sign-in with a **honeytoken** account.
  - **Lateral movement**: use of stolen hashes or tickets (pass-the-hash, pass-the-ticket) to move to other machines.
  - **Domain dominance**: replication of password data from a domain controller (**DCSync**), forged tickets (golden ticket), and changes to the directory that give lasting control.
- Each alert shows **who** (the account), **where** (source computer and target), **when**, and **what** was observed, and a link to the entities involved. Start with the entity: is it a normal user, an admin, a service account, a domain controller?
- **Severity** is a guide, not a verdict. A "low" reconnaissance alert from an account that is later involved in a "high" alert is part of the same story. Look at the **incident**, which groups related alerts from Defender XDR.
- An alert needs **context** before a decision. Check the account's normal behaviour, whether the source machine is a known admin workstation or a scanner, and whether a change was approved.
- Common outcomes: **true positive** (real malicious activity), **benign true positive** (real activity, expected, such as a penetration test), **false positive** (the detection was wrong). Classify each alert, because the classification feeds tuning.
- For a true positive, a typical response is: **contain** (disable the account, isolate the machine, force password reset and sign-out), **investigate scope** (what else did the account touch), and **recover** (rotate credentials, and the `krbtgt` account twice if domain compromise is possible, which is covered in the forest recovery module).
- Always read the raw evidence. For example, a DCSync alert names the source machine. A replication request from a machine that is not a domain controller is the key fact.

### In practice
- In the Defender portal, open **Incidents & alerts**, filter on **Service source: Microsoft Defender for Identity**, and open an alert. Note the entities, the timeline and the recommended actions.
- Search the identity activity tables with advanced hunting (a query language called KQL):

```kusto
IdentityDirectoryEvents
| where Timestamp > ago(1d)
| where ActionType == "Security group membership changed"
| project Timestamp, AccountName, TargetAccountDisplayName, AdditionalFields
```

- Look at the sign-ins by an account that raised an alert:

```kusto
IdentityLogonEvents
| where Timestamp > ago(7d) and AccountName == "jsmith"
| summarize Count = count() by DeviceName, LogonType, Protocol
| order by Count desc
```

- Check the matching event on the domain controller itself, for example failed Kerberos pre-authentication:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4771 } -MaxEvents 20 | Select-Object TimeCreated, Message
```

- If the alert is a true positive, disable the account and reset sessions:

```powershell
Disable-ADAccount -Identity jsmith
```

Then follow your incident process. Do not delete the account, because the evidence must be preserved.

- Write a short triage note for each alert: what was detected, evidence checked, verdict, action taken.

### Common mistakes
- Closing an alert because the severity is low, without reading related alerts in the incident.
- Marking everything from a known admin machine as benign and so never noticing when that admin account is stolen.
- Disabling or deleting accounts before collecting the evidence the investigation needs.
- Resetting one password and not signing the user out of active sessions and tokens.
- Not recording the classification, so the same false positive appears every week.

### Key terms
- **Honeytoken**: a decoy account that no one should use, so any sign-in with it is an alert.
- **DCSync**: abuse of directory replication to copy password data from a domain controller.
- **Incident**: a group of related alerts that tell one story.
- **True positive / false positive**: the alert was correct, or the alert was wrong.

## Lesson 3: Entra ID Protection signals

**Microsoft Entra ID Protection** watches sign-ins and accounts in the cloud. It looks for signs that an account is at risk and gives each sign-in and each user a **risk level**, which you can use to require extra checks or block access.

### Key ideas
- Two kinds of risk. **Sign-in risk** is the likelihood that this particular sign-in was not made by the account owner. **User risk** is the likelihood that the account itself has been compromised.
- Risk comes from **detections**. Examples: **anonymous IP address** (such as Tor), **atypical travel**, **unfamiliar sign-in properties**, **password spray**, **leaked credentials** (the credentials were found in a published data leak), **suspicious token** or session behaviour, and signals from Defender products. Some detections are real time, others are calculated offline.
- Risk levels are **low**, **medium** and **high**. Microsoft's guidance is to treat high risk as a strong signal to act.
- **Risk-based Conditional Access policies** are the main use. A sign-in-risk policy can require **multifactor authentication (MFA)** when the sign-in looks risky. A user-risk policy can require a secure **password change** when a user is high risk. Policies replace the old standalone risk policies in the product.
- Reports show **risky users**, **risky sign-ins** and **risk detections**. Each risky user can be **dismissed**, **confirmed compromised**, or **confirmed safe**, and this feedback improves future detection.
- Features and reports depend on licensing. Full risk-based policies and reports need Microsoft Entra ID P2. Free or P1 tenants see a subset.
- Start in **report-only** mode for Conditional Access policies, review who would have been affected, and then turn them on. Exclude one or two **emergency access (break-glass) accounts** so you cannot lock yourself out.
- Risk detections are not proof. An employee on holiday triggers atypical travel. Treat the detection as a reason to ask a question, not a reason to punish.

### In practice
- In the Microsoft Entra admin centre, open **Protection > Identity Protection**, then **Risky users**, **Risky sign-ins** and **Risk detections**.
- With Microsoft Graph PowerShell, list current high-risk users:

```powershell
Connect-MgGraph -Scopes 'IdentityRiskyUser.Read.All'
Get-MgRiskyUser -Filter "riskLevel eq 'high'" |
    Select-Object UserPrincipalName, RiskLevel, RiskState, RiskLastUpdatedDateTime
```

- List recent risk detections:

```powershell
Connect-MgGraph -Scopes 'IdentityRiskEvent.Read.All'
Get-MgRiskDetection -Top 20 | Select-Object RiskEventType, RiskLevel, UserPrincipalName, IPAddress, DetectedDateTime
```

- Create a Conditional Access policy in **report-only** mode: users = all users (with the break-glass accounts excluded), conditions = sign-in risk medium and high, grant = require multifactor authentication. Watch the results for a week.
- Practise the response to a confirmed-compromised user: revoke their sessions and reset their credentials.

```powershell
Connect-MgGraph -Scopes 'User.ReadWrite.All'
Revoke-MgUserSignInSession -UserId jsmith@corp.example
```

- Record each investigation: the detection, what you checked (location, device, whether the user confirmed), and how you set the risk state.

### Common mistakes
- Turning on a block policy for all users without report-only testing, locking out staff or the admin.
- Having no emergency access accounts, or including them in risk policies.
- Never dismissing or confirming risky users, so the report fills with old entries.
- Treating "password reset" as enough while old sessions and refresh tokens are still valid.
- Assuming the cloud tool sees on-premises attacks. Entra ID Protection sees cloud sign-ins, and MDI sees on-premises Active Directory. You need both.

### Key terms
- **Sign-in risk / user risk**: the likelihood that a sign-in, or an entire account, is not under the owner's control.
- **Risk detection**: a single suspicious signal, such as an anonymous IP address.
- **Conditional Access**: the policy engine that decides whether a sign-in is allowed, and what extra checks it needs.
- **Emergency access account**: an account kept out of normal policies so administrators can still sign in if a policy fails.

## Lesson 4: Sending identity logs to Microsoft Sentinel

Each Microsoft tool has its own console. **Microsoft Sentinel** is a **SIEM** (security information and event management) service that collects logs from many sources into one place, where you can search them, join them together and raise alerts. Joining identity data to endpoint, network and cloud data lets you follow an attacker across systems.

### Key ideas
- Sentinel runs on a **Log Analytics workspace** in Azure. Data arrives through **data connectors**, and each connector fills one or more tables.
- Identity-related sources and the tables they fill include:
  - **Microsoft Entra ID**: `SigninLogs`, `AuditLogs`, `AADNonInteractiveUserSignInLogs`, `AADRiskyUsers` and others. You turn these on in the Entra diagnostic settings.
  - **Microsoft Defender XDR** (the connector that brings Defender for Identity data): tables such as `IdentityLogonEvents`, `IdentityDirectoryEvents` and `IdentityQueryEvents`, and alerts and incidents.
  - **Windows Security events** from servers, collected by the Azure Monitor Agent, into `SecurityEvent`. This is how events like 4624, 4625, 4728 and 1102 reach Sentinel.
- The query language is **KQL** (Kusto Query Language). A query reads a table, then pipes the result through operators such as `where`, `summarize` and `project`.
- **Analytics rules** run queries on a schedule and create **alerts** and **incidents**. Microsoft provides built-in templates for common identity threats, such as sign-ins from many countries, or a user added to a privileged role.
- **Cost depends on volume.** Collect what you will actually use. Identity logs and domain controller security events are usually worth collecting. Ingest charges and retention are set per workspace and per table, so check pricing before connecting everything.
- **Role-based access** applies. Give analysts read and incident roles. Do not give everyone the ability to change connectors and rules.
- Microsoft has been moving Sentinel into the unified Defender portal. The screens and names may differ from older tutorials, so follow the current documentation.
- Check that data is arriving. A connector that stopped sending is a silent failure, and a silent log source means a blind spot.

### In practice
- In Sentinel, open **Content hub**, install the **Microsoft Entra ID** solution, then connect the data connector. In Entra, **Monitoring & health > Diagnostic settings** sends `SignInLogs` and `AuditLogs` to the workspace.
- Check that identity data is flowing (KQL, in the Logs blade):

```kusto
SigninLogs
| where TimeGenerated > ago(1h)
| summarize Events = count() by ResultType
| order by Events desc
```

- Find a possible password spray, many accounts failing from one address:

```kusto
SigninLogs
| where TimeGenerated > ago(1h) and ResultType != "0"
| summarize FailedAccounts = dcount(UserPrincipalName), Attempts = count() by IPAddress
| where FailedAccounts > 10
| order by FailedAccounts desc
```

- Find additions to privileged groups on domain controllers, using the Security events:

```kusto
SecurityEvent
| where TimeGenerated > ago(1d) and EventID in (4728, 4732, 4756)
| project TimeGenerated, Computer, EventID, SubjectUserName, MemberName, TargetUserName
```

- Create a scheduled analytics rule from one of these queries with a sensible frequency, such as every hour, and map account and IP entities so incidents link properly.
- Add a check that alerts when a table stops receiving data, such as no `SigninLogs` for an hour.

### Common mistakes
- Connecting every log source on the first day and being surprised by the bill.
- Writing rules that do not map entities, so incidents do not show the user or IP address.
- Forgetting that a domain controller needs an agent to send its Security log. Defender for Identity data does not replace that.
- Giving a wide group permission to edit analytics rules and connectors.
- Never testing detection, so a rule that returns nothing is trusted to be working.

### Key terms
- **SIEM**: a system that collects logs from many sources for search, correlation and alerting.
- **Data connector**: the Sentinel component that brings in data from one source.
- **KQL**: the query language used in Sentinel and Defender advanced hunting.
- **Analytics rule**: a scheduled query that creates alerts and incidents when it finds a match.

## Lesson 5: Tuning out false positives

A detection system that raises too many wrong alerts is worse than a quiet one, because analysts learn to ignore it. **Tuning** is the process of making alerts accurate without making them blind. The aim is fewer false positives while keeping real attacks visible.

### Key ideas
- **Measure first.** Count alerts by type and by classification over a few weeks. The few alert types that produce most of the noise are where tuning pays off.
- **Find the cause.** Most false positives have a known source: a vulnerability scanner, a monitoring tool, a backup service, an IT admin workstation, or a legitimate application that makes unusual LDAP or SAMR queries.
- **Be as narrow as possible.** Prefer an exclusion for one alert type, one account or computer, and one reason, over turning the whole detection off. A narrow exclusion hides one thing. A broad one creates a hole an attacker can use.
- **Document every exclusion.** Record the alert, the reason, who approved it, the date and a review date. Review exclusions every few months, because the tool or server may have been retired.
- **Do not exclude identities by their privilege.** Exempting "all admins" from detections exempts exactly the accounts an attacker wants.
- **Tune the data and the rule, not only the alert.** For example, mark known scanner IP addresses in Defender for Identity so reconnaissance alerts are not raised for them, and add a watchlist of approved admin hosts to your Sentinel rule so it skips them.
- **Use classification feedback.** In Defender and Entra, closing an alert as a false positive with a reason, and marking users safe or compromised, helps the service improve.
- **Reduce noise upstream where possible.** If a service account causes failed sign-ins every five minutes because of an old password, fix the service. That removes the alert and a real problem.
- **Keep some alerts untouched.** Alerts on honeytoken use, DCSync from a non-domain-controller, and cleared audit logs should be rare and are worth reading every time.
- Check that tuning has not hidden real threats. Re-test regularly with an approved exercise, such as a red team or a controlled test, and confirm that the alerts still fire.

### In practice
- Count alerts by title and status over the last 30 days in Sentinel:

```kusto
SecurityAlert
| where TimeGenerated > ago(30d)
| summarize Alerts = count() by AlertName, ProviderName
| order by Alerts desc
```

- Use a **watchlist** of approved scanner and admin hosts, and exclude it in a rule:

```kusto
let ApprovedScanners = _GetWatchlist('ApprovedScanners') | project IPAddress = tostring(SearchKey);
SigninLogs
| where TimeGenerated > ago(1h) and ResultType != "0"
| where IPAddress !in (ApprovedScanners)
| summarize FailedAccounts = dcount(UserPrincipalName) by IPAddress
| where FailedAccounts > 10
```

- In the Defender portal, open **Settings > Identities > Entity tags** and **Exclusions** to add a sensitive account tag or a narrow exclusion, with a written reason.
- Create an exclusions register as a table: alert, entity excluded, reason, approver, date added, review date.
- Run a quarterly review: for each exclusion, is it still needed, is it still narrow, and does the alert still fire when tested?

### Common mistakes
- Closing alerts in bulk to clear the queue, without classifying them.
- Excluding an entire subnet or all domain admins because a few alerts came from there.
- Leaving exclusions forever after the tool or server that needed them is gone.
- Treating a low alert volume as proof of security, when the cause may be a connector that stopped sending data.
- Tuning alone with no review. A second person should approve exclusions on high-severity detections.

### Key terms
- **Tuning**: adjusting detections and exclusions to reduce false positives without losing real alerts.
- **Exclusion**: a rule that stops a specific alert for a specific account, computer or address.
- **Watchlist**: a list of known values, such as approved scanner addresses, that rules can refer to.
- **Alert fatigue**: the loss of attention that happens when analysts see too many unimportant alerts.
