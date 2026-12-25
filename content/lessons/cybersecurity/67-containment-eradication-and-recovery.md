# Module 67: Containment, Eradication and Recovery

Once an incident is confirmed (module 66), the clock is running. **Containment** stops the damage from spreading, **eradication** removes the cause, and **recovery** returns systems to normal safely. NIST SP 800-61 treats these as one stage of the response lifecycle, and they overlap in practice. This module covers choosing a containment strategy, isolating hosts and accounts, preserving evidence while you act, removing the attacker's foothold, and returning to normal without letting them back in. Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Only run these steps on systems you are authorised to manage.

## Lesson 1: Containment strategies and their trade-offs

At 09:40 an analyst at Brightwater Logistics, a made-up freight company, confirms that a finance user's laptop is sending data to an address on the internet nobody recognises. The incident is real, the user is mid-way through month-end, and the laptop holds files the auditors need. Someone says "pull the plug". Someone else says "wait, we need to see what it's doing". Both are describing containment, and both are partly right. This lesson teaches how to choose between the options, so the choice is made on purpose and not in a panic.

### What containment is for

**Containment** limits how far an incident can spread and how much harm it can do, while you work out the full picture. Be clear about what it is not. It does not remove the attacker, repair anything or explain what happened. It buys time. The more accurate your containment, the more time you buy and the less damage the business takes while you use it.

Think of a burst pipe: closing the right valve stops the flood and leaves the rest of the building running, while shutting off the water to the whole site stops the flood too but halts everyone's work. The skill in containment is closing the smallest valve that works, and being ready to close a bigger one if the first does not hold.

### The range of options

Containment actions run from light to heavy. **Monitoring only** means watching the attacker without interfering, to learn their goals and find every machine they have touched. It is risky and only suitable when you have strong visibility and approval from the incident lead. **Restricting** is a narrow cut: block one IP address, disable one account, remove one firewall rule. **Isolating** cuts a whole host or network segment off, so it can no longer talk to the rest of the network. **Shutting down** means taking a whole service or system offline, the heaviest step, and is used when nothing lighter will stop the harm.

It also helps to distinguish short-term from long-term containment. **Short-term containment** is the immediate stop, such as isolating the laptop from the network. **Long-term containment** is the stable holding position that lasts until eradication is ready, for example moving a clean replacement machine into service while the infected one waits in a quarantine segment for investigation.

### The trade-offs to weigh

Every option stops something and costs something, so weigh the same questions each time. What is the business impact? Isolating the finance laptop stops one person's work; shutting down the file server stops a hundred. How quickly could the damage spread if you wait? Ransomware encrypting a share is a matter of minutes, while a single odd sign-in may allow an hour of scoping. Will you lose **volatile evidence**, meaning data that exists only while a machine is running, such as memory contents and active network connections? Will the attacker notice and react, for example by deleting logs, switching to another tool or triggering ransomware early? And for how long can this option stay in place before the business cannot tolerate it?

Some incidents have a clock that overrides the other questions. Active ransomware is contained at once, even at the cost of evidence and uptime. A quiet compromise of a low-value account can be watched while you map it. Judge by what is happening, not by a fixed order.

Take the two in turn at Brightwater. If the laptop's traffic shows the attacker copying files to the internet right now, the cost of waiting is more stolen data every minute, so the team isolates it at once and accepts that the user loses an hour. If instead the only sign is one unusual sign-in to a rarely used account, the team can keep watching the account for a short time, with the incident lead's agreement, to learn what the attacker is after, and disable it when the picture is clear. Neither choice is always right. What matters is that someone makes the choice deliberately, writes down why, and reviews it as new facts arrive.

### Who decides

The decision belongs to the incident lead and the business owner of the system, not to the first analyst on the scene, unless the plan allows certain actions in advance (module 66). That is the purpose of a **playbook**: a written, pre-approved set of steps for a type of incident, such as "isolate any host the EDR flags as ransomware, then call the incident lead". Pre-approving the common actions means nobody argues about authority at 3 a.m. and the first analyst can act within minutes.

A good playbook also names the people to call and the limits of the pre-approval. For example, an analyst may isolate any single workstation without asking, but must ask the incident lead before isolating a server or disabling an executive's account, because the cost of getting those wrong is much higher.

### In practice

For Brightwater's laptop, the team applies these questions in order. What is affected? One laptop and the finance user's account. What can the attacker do next? Reach file shares as that user. What will isolating it break? One person's work, which the finance manager agrees to. Can it be undone? Yes. So the analyst isolates the laptop from the network using the EDR tool, which keeps it running and reachable by the security console, and records the time and the action in the incident timeline.

- Ask four questions before acting: What is affected? What can the attacker do next? What will this action break? Can I undo it?
- Record the time and the exact action as you take it. The incident timeline is also your evidence trail.
- Prefer reversible actions first: disable rather than delete, block rather than wipe, isolate rather than power off.

### Common mistakes

- Powering a machine off "to be safe". This destroys memory evidence and can lose details of running malware. Isolate from the network instead, unless the plan says otherwise.
- Containing too narrowly. Blocking one malicious address while the attacker has three other routes in only tips them off.
- Acting without telling the business, then discovering the "compromised" server runs payroll on Friday.

### Key ideas

- Containment limits spread and harm while you investigate; it fixes nothing.
- Options run from monitoring, through restricting and isolating, to shutting down.
- Weigh business impact, speed of spread, lost volatile evidence, attacker reaction and how long the action can last.
- The incident lead and system owner decide, or a playbook pre-approves the action.

### Key terms

- **Containment**: limiting the spread and impact of an incident.
- **Volatile evidence**: data lost when a system loses power, such as memory and active connections.
- **Short-term and long-term containment**: the immediate stop, and the stable holding position until eradication.
- **Playbook**: a written, pre-approved set of response steps for a type of incident.

## Lesson 2: Isolating hosts and accounts

Most containment comes down to two cuts: cutting a machine off from the network, and cutting an identity off from the systems it can use. Both are needed because an attacker who loses the laptop but keeps the password simply signs in from somewhere else, and one who loses the password but keeps the laptop still has a foothold inside the network. This lesson covers how each cut is made, what each leaves behind and how to avoid cutting yourself off too.

### Isolating a host

**Host isolation** removes a machine's ability to talk to others while keeping it powered on, so its memory and running processes are preserved. There are several ways to do it. You can unplug the network cable or turn off Wi-Fi, move the switch port to a **quarantine VLAN** (a network segment with no route to production systems), apply a firewall rule that blocks all traffic to and from the host, or use the **endpoint detection and response (EDR)** tool's isolate function. EDR isolation is usually the best choice for laptops and servers: it blocks all network traffic except the connection to the security console, so you can still collect data from the machine and run commands on it remotely.

Isolate carefully when the host provides a service. Isolating a domain controller or a database server takes down everything that depends on it. In those cases, restrict first, for example by blocking only the attacker's source address, and plan the heavier step with the system owner.

A domain controller answers sign-in requests for the whole company, so cutting it off can lock everyone out; a database server may sit behind the finance system, the website and the reports that depend on it. When the host is that important, the usual order is to restrict first and isolate later: block the attacker's source address, disable the specific accounts they are using and tighten the firewall rules around the server, and keep it serving users while you prepare a clean replacement.

### Containing an account

An account is more than a password. When a user signs in, the system issues a **token**, a stored proof of sign-in that apps present instead of asking for the password again. A token can keep working after the password changes until it expires or is revoked. That is why account containment has three layers, and all three matter. First, **disable the account** so no new sign-ins can start. Second, **end its active sessions**, which revokes the tokens already issued, so every client must sign in again. Third, **reset its credentials**, so the old password and any other secret the attacker knows stop working.

In Microsoft Entra ID, revoking sign-in sessions invalidates refresh tokens, which are the long-lived tokens used to get new short-lived ones. A short-lived access token may still work for a while afterwards, often up to an hour, unless the service supports continuous access evaluation, so plan for that gap. Cloud identity is covered in module 62.

### Non-human identities

People are not the only accounts. Servers hold **service accounts**, API keys, database passwords and certificates. If an attacker had a foothold on a server, assume every secret stored on it, or reachable by it, is exposed. Plan to rotate them (module 54), and do so in a controlled order, because disabling a service account that ten applications depend on causes an outage of its own. Find out what uses it first.

A practical way to do that is to look in the logs for which hosts have signed in with that account in the last month, and to ask the application owners before the change, not after the outage. Where the account cannot simply be replaced, create a new credential, update each application to use it, confirm each works, and only then retire the old one. That takes longer than a single click, which is why it should start early in the incident, in parallel with containment.

### Privileged accounts

If the account is an administrator's, the scope grows at once. The attacker may have used its rights to create other accounts, read secrets or change settings. Contain the account, and then treat the systems it could reach as suspect and check them for new accounts and changes (module 57).

Look specifically for accounts created or added to privileged groups since the first suspicious activity, for changed group memberships and for new scheduled tasks or services on servers that the account signed in to. If the directory itself may be compromised, say so early to the incident lead, because the response is then much larger and may need outside help.

### Do not cut off your own team

In a panic it is tempting to isolate everything. Resist it. The investigators need a working path to the security console, the SIEM and the log store. Isolating the management network or the logging servers blinds the people trying to understand the incident. Keep a clean, separate channel to coordinate too, because if the attacker has read access to email and chat, they can read your plans.

Agree on a separate way to talk, such as a phone bridge or a chat workspace the attacker cannot reach, before you need it. And remember that every containment step is visible to someone watching the network or the account: a sudden block of an address, or a password reset email landing in a mailbox the attacker is reading, tells them they have been found. Where you can, make the cuts together, in one short window, so the attacker has little time to react.

### In practice

Disable and check an Active Directory account (needs the ActiveDirectory module and permission). The first line blocks new sign-ins, and the second confirms the account shows as disabled and shows its last sign-in time:

```powershell
Disable-ADAccount -Identity jsmith
Get-ADUser jsmith -Properties Enabled, LastLogonDate
```

Block a Microsoft Entra user and revoke their sessions with Microsoft Graph PowerShell. The first command disables the account, and the second invalidates its refresh tokens:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
Update-MgUser -UserId jsmith@example.com -AccountEnabled:$false
Revoke-MgUserSignInSession -UserId jsmith@example.com
```

Lock a Linux account and end its sessions. `usermod -L` locks the password, `chage -E 0` sets the account to expire immediately and `loginctl terminate-user` ends any logged-in sessions:

```bash
sudo usermod -L jsmith
sudo chage -E 0 jsmith
sudo loginctl terminate-user jsmith
```

Block an attacker's address at a Linux host firewall (192.0.2.50 is a documentation address standing in for the attacker). This adds a rule that drops packets from that source, assuming a table named `filter` with an `input` chain already exists:

```bash
sudo nft add rule inet filter input ip saddr 192.0.2.50 drop
```

### Common mistakes

- Resetting the password but leaving sessions, refresh tokens and app passwords alive.
- Isolating the host but leaving its user account active, so the attacker simply signs in elsewhere.
- Isolating every machine in a panic and cutting off the tools the team needs to investigate.
- Disabling a shared service account without finding out what depends on it.

### Key ideas

- Host isolation keeps the machine powered on but cuts its network; EDR isolation preserves a channel to the console.
- Account containment has three layers: disable, revoke sessions and reset credentials.
- Tokens can outlive a password change, so revoke them.
- Rotate service accounts and keys after a server compromise, with a plan.
- Keep the investigation team's own tools and channels working.

### Key terms

- **Host isolation**: cutting a machine off from the network while keeping it running.
- **EDR**: endpoint detection and response, software that monitors endpoints and can isolate them remotely.
- **Session token**: proof of an earlier sign-in that can outlive a password change.
- **Quarantine VLAN**: a network segment with no access to production systems.

## Lesson 3: Preserving evidence while acting

You need to stop the attack and keep the proof of what happened. These aims pull in opposite directions: stopping an attack changes the system, and changing the system can destroy the proof. Both are possible if you plan the order. This lesson explains why evidence matters, which evidence disappears first, how to collect it so it stays trustworthy, and how to do the minimum on the machine itself.

### Why evidence matters

During the incident, evidence answers the questions that decide what you do next: how the attacker got in, which accounts and machines they touched and what they took. Afterwards it may be needed to report to a regulator, support an insurance claim, or back a disciplinary or legal case. You cannot know at the start which of these will matter, so handle evidence as if all of them will. Note that this lesson is an introduction for responders; a serious case usually involves a trained forensic examiner, covered from module 69.

### The order of volatility

Not all evidence lasts. RFC 3227, the internet guidance on evidence collection, lists the **order of volatility**: collect the data that disappears fastest first. RFC 3227's example order is: processor registers and cache; then the routing table, ARP cache, process table, kernel statistics and memory; then temporary file systems; then disk; then remote logging and monitoring data; then physical configuration and network topology; and finally archival media, which are the most durable. A reboot or power-off loses the first group at once. This is why Lesson 1 warned against "pulling the plug": the memory of an infected machine can show the malware's decrypted code, its network connections and keys that are never written to disk.

### Keeping evidence trustworthy

Evidence is only useful if others can believe it. Two ideas provide that. **Chain of custody** is a written record of who collected each item, when and from where, and who has handled it since. Without it, anyone can challenge whether the item was changed. **Integrity** is shown with a **hash**, a fixed-size fingerprint calculated from a file or disk image. If you calculate it when you collect the item and the same value appears later, the content has not changed by a single bit. Compute the hash at collection time, record it, and work on copies, never on the original.

Treat logs from the compromised machine with caution, because an attacker with administrator rights can edit or delete them. Rely on copies already sent to a central SIEM or log store (module 34 onward), and export the relevant ones for the case straight away, since many services keep sign-in and audit logs for a limited time.

### Keep a timeline

Start a **timeline** at the first alert and keep it current: time of detection, each action taken, who took it and what was seen. Use UTC and record the clock source, so entries from different systems line up. The timeline serves the investigation now and the lessons-learned review later.

A useful entry names the time, the system, the action and the person: "14:07 UTC, FIN-LT-0231, laptop isolated through the EDR console, analyst R. Okafor". When someone asks later why the file server was unreachable on Tuesday afternoon, or whether the attacker was still active when the account was disabled, the timeline answers without anyone having to rely on memory. Include what you saw as well as what you did, because a finding recorded at the moment is more reliable than one reconstructed afterwards.

### Minimal footprint on the suspect machine

Everything you do on a suspect machine changes it: running a command creates files, uses memory and writes log entries. So keep your actions few, deliberate and written down. Run trusted tools from removable media or through your EDR, not from the machine's own disk, which an attacker may have tampered with.

Even a normal command such as `ls` or `ps` can be replaced by a modified version on a machine the attacker controls, which is why trusted copies matter. Write down the commands you ran and the order you ran them in, so that someone reading your notes can tell which changes on the machine were yours and which were the attacker's. If you must touch the machine, favour actions that read rather than write, and do the minimum you need to answer the question in front of you. Save the output somewhere else, not on the suspect machine, because writing to its disk overwrites data you may want.

### In practice

If the plan allows it, capture what exists only now, and then isolate. The Linux commands record the time, the running processes, the network connections and who is logged in, and then fingerprint the output file. They write to a mounted location that is not the suspect disk:

```bash
date -u > case-0417-volatile.txt
ps auxww >> case-0417-volatile.txt
ss -tunap >> case-0417-volatile.txt
who -a >> case-0417-volatile.txt
sha256sum case-0417-volatile.txt > case-0417-volatile.sha256
```

On Windows, the equivalent records processes and connections to a removable drive and hashes the files:

```powershell
Get-Process | Out-File E:\case-0417\processes.txt
Get-NetTCPConnection | Out-File E:\case-0417\connections.txt
Get-FileHash E:\case-0417\*.txt -Algorithm SHA256
```

For a serious case, have a trained responder or a forensic tool take a full memory and disk image rather than improvising. Label every item with the case number, host, collector, UTC time and hash.

### Common mistakes

- Running tools from the suspect machine's own disk, which changes it.
- Wiping and rebuilding first and asking what happened afterwards.
- Saving evidence on the compromised machine itself.
- Forgetting to export cloud logs before they roll off.

### Key ideas

- Collect the most short-lived evidence first: memory and connections before disk and logs.
- Chain of custody and hashes keep evidence trustworthy.
- Rely on logs already stored centrally, and export the relevant ones early.
- Keep a UTC timeline, and keep your footprint on the suspect machine small.

### Key terms

- **Order of volatility**: collecting the most short-lived evidence first.
- **Chain of custody**: the record of who handled evidence and when.
- **Hash**: a fixed-size fingerprint that shows data has not changed.
- **Forensic image**: an exact copy of a disk or memory.

## Lesson 4: Eradication: removing the cause

Containment stops the bleeding. Eradication removes what let the attacker in and what they left behind. Suppose Brightwater's isolated laptop was infected by a document that a user opened from a phishing email. Deleting the malware file the antivirus found is the beginning of the job, not the end: the attacker may have added another way in, stolen passwords from the machine, and moved on to others. This lesson shows how to find all of it and how to decide between cleaning and rebuilding.

### Why the root cause matters

**Eradication** removes malware, malicious accounts and unauthorised changes, and it fixes the **root cause**: the underlying weakness that let the incident happen, such as a missing patch, a weak or stolen credential, an exposed service or a successful phishing email. If you remove the malware but not the way in, the attacker, or a different one using the same hole, comes back. Treat the root cause as part of the task. A write-up that says "malware removed" without saying how it arrived is not finished.

To find the root cause, work backwards from the first sign of trouble. At Brightwater the laptop's first odd connection happened a few minutes after the user opened an attachment, so the question becomes why the email reached the inbox, why the attachment ran and why nothing stopped it. Each answer points to a fix: a mail filter rule, a setting that blocks macros in documents from the internet, or an EDR policy that was not applied to that machine. Without that chain, you will clean the same kind of infection again next month.

### Persistence: how attackers stay

Attackers expect to be discovered and set up ways of returning. **Persistence** is any method that keeps their access after a reboot or password reset. MITRE ATT&CK lists these under its Persistence tactic (module 40). On a machine, look at scheduled tasks and cron jobs, services that start automatically, startup entries in the Windows registry and folders, and SSH keys added to a user's `authorized_keys` file. In directory and cloud systems, look for new local or cloud accounts, extra multi-factor methods, mailbox forwarding and inbox rules, and OAuth app consents, which are permissions a user granted to an application that keep working after a password reset.

### Scope before you clean

Before changing anything widely, find out how far the compromise goes. Search other machines and accounts for the same **indicators of compromise (IOCs)**: file hashes, domain names, IP addresses, scheduled task names and account names seen in the incident (module 38). One infected laptop is often not the only one, and cleaning it while another remains infected just brings the infection back. Do the search first, and then clean everything in one coordinated step so the attacker has no chance to adapt.

A coordinated clean-up also keeps the work visible: one list of every affected machine and account, one person tracking each, and one moment when the team confirms that the same indicators no longer appear anywhere. Cleaning piecemeal over several days teaches the attacker which of their tools were found, and they change them.

### Clean or rebuild

For a machine with deep compromise, **rebuilding from a known-good image** is safer than cleaning. You cannot be sure what an attacker with administrator rights changed, and malware can hide in places a cleaner does not look. Rebuild, reinstall applications from trusted sources and restore the user's data from a backup taken before the compromise began, scanning it first (module 65). Cleaning is acceptable for a simple, well-understood infection on a low-value machine, where the persistence is known and the attacker never held administrator rights.

Rebuilding is also usually quicker than people expect when machines are built from a standard image and users keep their data on file servers or in the cloud, which is a good reason to design environments that way before an incident, not during one. Whichever you choose, record the decision and the reason in the timeline so a reviewer can see it was a judgement, not a shortcut.

### Credentials and order

Assume that any credential the attacker could reach is now theirs: those cached on the machine, saved in browsers or stored in files. Reset them, but in the right order. Close the entry point first, remove persistence second, and change secrets last. Resetting a password while the attacker still has a foothold lets them read the new one.

For example, if malware on the laptop is capturing keystrokes, the new password typed on that laptop goes straight to the attacker, so the laptop must be rebuilt or isolated before the user sets it. In the same way, rotating an API key that is still stored in a compromised configuration file just exposes the new key. Keep a list of every secret you rotate and where each one is stored, so that nothing is forgotten and nothing is changed twice.

### In practice

Check a Windows machine for persistence. The commands list enabled scheduled tasks, services that start automatically and the classic registry "Run" key for programs started at sign-in:

```powershell
Get-ScheduledTask | Where-Object State -ne 'Disabled' | Select TaskName, TaskPath
Get-CimInstance Win32_Service | Where-Object StartMode -eq 'Auto' | Select Name, PathName
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
```

On Linux, check cron jobs, SSH keys and enabled services:

```bash
crontab -l; sudo ls /etc/cron.* /var/spool/cron
cat ~/.ssh/authorized_keys
systemctl list-unit-files --state=enabled
```

For a compromised mailbox, review inbox rules and forwarding. The command shows each rule's name, where it forwards and whether it deletes messages, a common way to hide attacker replies:

```powershell
Get-InboxRule -Mailbox jsmith@example.com | Select Name, ForwardTo, DeleteMessage
```

Then fix the root cause and write it down: patch the vulnerability, enforce multi-factor authentication, close the port or retrain on phishing.

### Common mistakes

- Declaring victory after removing the one file the antivirus found.
- Cleaning a machine that should be rebuilt, because it is faster.
- Forgetting cloud persistence: a malicious mail rule or app consent survives every password reset.
- Resetting passwords before the entry point is closed.

### Key ideas

- Eradication removes malware, malicious accounts and changes and fixes the root cause.
- Check every persistence place: tasks, services, startup entries, keys, accounts, mail rules, MFA methods and app consents.
- Search the whole estate for the same IOCs before cleaning, then clean together.
- Rebuild from a known-good image when you cannot trust the machine.
- Close the entry, remove persistence, then change secrets.

### Key terms

- **Eradication**: removing the attacker's access and tools and fixing the root cause.
- **Persistence**: a method that keeps access across reboots and resets.
- **Root cause**: the underlying weakness that allowed the incident.
- **IOC**: an indicator of compromise, such as a hash or domain, used to search for the same activity elsewhere.

## Lesson 5: Recovery and returning to normal

Recovery brings systems back into service, but only when you are confident they are clean, and it watches closely afterwards. It is the stage where rushing hurts most. The business wants its servers and staff back, and a premature return can let the attacker straight back in or restore the problem from a bad backup. This lesson explains how to decide the order, how to check a system is ready, how to return it in stages, and how to finish the incident properly.

### What recovery includes

**Recovery** restores systems and data, re-enables accounts that were contained and removes the temporary controls put in place during containment, such as quarantine rules and blocked addresses. It is done in an agreed order based on business priority, which is the list of recovery priorities from module 65: the systems that must come back first are the ones the business cannot operate without. Agree the order with the business owners before you start, because everyone will say their system is first.

A useful rule is to bring back what supports other recovery work first, such as the directory and name services, then the systems that earn or protect money, then convenience services. Agree who may approve each return, and write the order on a single page so that nobody decides under pressure from the loudest manager.

### Validating before return

Before any system goes back into service, **validate** it against a short checklist. It is patched, rebuilt or properly cleaned. Secrets that were exposed have been rotated. The root cause has been fixed. Monitoring covers it. And it works for the business, which means testing the application the way a user would use it, not only checking that the machine boots. A server that starts but cannot reach its database is not recovered.

Ask the business owner to confirm it, too: an accountant who signs in and runs the month-end report is a better test than any technician's check. Where the incident was ransomware, also confirm that the data is complete and not just present, since a restore that finds files but not the latest week of work is a different kind of failure.

Backups need particular care. A backup taken after the attacker arrived may contain their malware or persistence, so you need to know when the compromise began and restore from before it, as module 65 explained. Scan restored data before connecting it to the network. In a ransomware case, restore into an isolated network first, test it and only then reconnect.

### Returning in stages

Do not return everything at once. Bring back one system or a small group of users first, watch what happens and then widen. If the attacker is still inside, or the fix was incomplete, you find out while the impact is small. Increase logging and add alerts for the specific IOCs and behaviours seen in the incident, and keep them for a defined period, often 30 days or more, which is **heightened monitoring**. Someone must own that watching; otherwise the extra alerts go unread.

### Re-enabling accounts

Return a contained account to service only with a **fresh credential and fresh multi-factor registration**. Tell the user through a channel you trust, such as a phone call to a known number, not an email sent from or to the account that was taken over. Confirm it is really the user, and tell them what happened and what to watch for.

Give the user practical advice too: expect to be asked to sign in again on every device, be suspicious of messages about the incident that arrive by email, and report anything odd at once. Users who understand what happened are the best monitoring you have, and they are far more willing to follow new security steps when they have been told why. Keep the sign-in alert on that account until the monitoring period ends.

### Closing the incident

Recovery is not the end. The **lessons-learned** review (module 66) turns the timeline into improvements: detection that came late, steps that were slow, playbooks that were missing and controls that failed. Hold it within a couple of weeks while memories are fresh. Write down each change, who owns it and by when, and track the actions to completion, because an incident whose lessons are not acted on will repeat. Close the incident only when the incident lead signs off and the timeline is complete.

### In practice

A recovery checklist for a compromised account, such as the one in this module's project:

```text
[ ] Account disabled, sessions revoked, evidence exported (UTC times logged)
[ ] Mail rules, MFA methods, app consents and devices reviewed and cleaned
[ ] Root cause identified (for example reused password, no MFA)
[ ] New password set; MFA re-registered with the user, verified by phone
[ ] Account re-enabled; sign-in alert watching it for 30 days
[ ] Timeline, actions and follow-ups written up and sent to the incident lead
```

Read it from top to bottom: stop, clean, find the cause, restore safely, watch and report.

### Common mistakes

- Restoring from a backup that already contains the attacker's persistence. Know when the compromise began.
- Returning everything at once and finding the attacker is still inside.
- Skipping the write-up because the system is working again.
- Re-enabling an account with its old credentials.

### Key ideas

- Recover in the order of business priority agreed in advance.
- Validate that a system is clean, patched, monitored and working before it returns.
- Return in stages and keep heightened monitoring for a defined period.
- Re-enable accounts with fresh credentials and MFA, confirmed through a trusted channel.
- Finish with a lessons-learned review and owned actions.

### Key terms

- **Recovery**: restoring systems and data to normal operation after eradication.
- **Validation**: confirming a system is clean and working before it returns to service.
- **Heightened monitoring**: extra alerts kept in place for a period after recovery.
- **Lessons learned**: the review that turns an incident into improvements.

## Lesson 6: Containing an identity compromise

When an attacker has a working username and password, or a stolen session, the account itself is the thing to contain. Disabling a laptop does nothing if the attacker is signed in from somewhere else. Identity compromise is now one of the most common incidents, because so many systems live in the cloud and the sign-in is the front door. This lesson gathers what the earlier ones taught and applies it to one worked case: a user, Jordan Lee, whose mailbox has been taken over.

### What an identity compromise is

An **identity compromise** means someone other than the owner can authenticate as that account. There are several ways it happens: a phished password, a multi-factor prompt approved by mistake because the user was tired of the pop-ups, a stolen session token copied from a browser, or a malicious app that the user granted access to. Containment must stop all of them, not only the password, because the attacker may hold more than one.

Treat the first sign as the visible part of a larger picture. If Jordan's password was phished, the attacker may also have captured a session token at the same time, and may already have used the account to read mail for days before anything unusual showed up in the logs.

### Disable, then revoke

**Disabling an account** blocks new sign-ins. But the attacker may already be signed in, and the tokens issued to them can keep working until they expire. **Revoking sessions** invalidates the long-lived refresh tokens, so every client has to sign in again. Short-lived access tokens, often valid for about an hour, can still work briefly unless the service supports **continuous access evaluation**, a mechanism that lets a service end a session soon after a risk event instead of waiting for expiry. Plan for that gap, and expect to see activity from the account for a short time after the cut.

### Why a password reset is not enough

Changing the password is the obvious step, and it is the one attackers prepare for. They add **persistence** that survives it: an extra MFA method registered under their control, a mail forwarding or inbox rule that sends copies of everything to an outside address, an OAuth app consent that gives an application standing access to mail and files, a registered device that counts as trusted, or new credentials added to a service principal the user owns (module 56). Each must be found and removed. If you only reset the password, the attacker keeps reading the mailbox.

### Order matters

Do things in this order. First stop access: disable or block sign-in and revoke sessions. Second, preserve evidence: export sign-in and audit logs and note the timeline (Lesson 3), because resetting or deleting things first can destroy logs and warn the attacker. Third, remove persistence. Fourth, reset credentials and restore access. Resetting the password first, before the other three, is the most common error: it alerts the attacker and can erase the very evidence that shows what they did.

It also makes the investigation harder, because the next sign-in from the attacker fails and the trail of what they could still reach goes cold. Preserving evidence takes only minutes if the export steps are rehearsed, and it is worth doing before any change that cannot be undone.

### When the account is privileged

A compromised administrator account widens the scope considerably. Contain it, and then treat every system it could reach as suspect and check them for new accounts and changed settings. If a domain administrator, or the directory itself, is compromised, eradication may include resetting the password of the `krbtgt` account (the account whose secret signs Kerberos tickets) twice. Microsoft's guidance is to wait at least 10 hours between the two resets, because that is the default maximum lifetime of a user or service ticket (wait longer if your policy sets a longer lifetime), and to allow for replication. That step is disruptive, so it needs the incident lead's approval and a tested runbook (module 55). Do not improvise it.

### The worked case

Brightwater's analyst sees that Jordan Lee's account signed in from an address in another country at 03:12, then created an inbox rule forwarding mail with the word "invoice" to an outside address. She disables the account, revokes its sessions, exports the sign-in and audit logs, then lists and removes the inbox rule, an unfamiliar MFA method and an app consent called "Mail Sync Pro". Finally Jordan and the analyst talk by phone, a new password is set, MFA is registered again and the account is re-enabled with extra monitoring for 30 days. The sign-in logs also show which mailboxes and files the attacker opened, and that list defines who needs to be told.

### In practice

Cloud example with Microsoft Graph PowerShell (use your organisation's approved runbook and an authorised admin account). The first command signs in with the permissions needed, the second blocks new sign-ins and the third invalidates the refresh tokens:

```powershell
Connect-MgGraph -Scopes 'User.ReadWrite.All','Directory.AccessAsUser.All'
Update-MgUser -UserId jlee@corp.example -AccountEnabled:$false
Revoke-MgUserSignInSession -UserId jlee@corp.example
```

On-premises, disable the account in Active Directory and, if there is evidence the attacker holds Kerberos tickets or hashes, reset the password and force a sign-out of active sessions on the machines involved.

Then review and remove persistence, writing each finding in the timeline:

1. **Mail rules and forwarding:** `Get-InboxRule -Mailbox jlee@corp.example` and the mailbox forwarding settings.
2. **Authentication methods:** remove any MFA method the user did not register.
3. **App consents and registered devices:** remove unknown grants and devices.
4. **Sign-in and audit logs:** find the first suspicious sign-in, the source addresses, and what the account accessed.
5. Re-enable only with a fresh password and fresh MFA registration, confirmed with the user by phone, and watch the account closely for 30 days.

### Common mistakes

- Resetting the password but leaving the attacker's MFA method, inbox rule or app consent in place.
- Forgetting that stolen session tokens survive a password change until sessions are revoked.
- Disabling a shared or service account without checking what depends on it. Rotate its credentials on a plan instead.
- Acting before exporting the sign-in and audit logs, which may roll off after a short retention period.

### Key ideas

- An identity compromise lets someone else authenticate as the account, through passwords, MFA fatigue, stolen tokens or app consents.
- Disable the account and revoke sessions; expect a short gap for access tokens.
- Remove persistence: extra MFA methods, forwarding rules, app consents, devices and service credentials.
- Stop access, preserve evidence, remove persistence, then reset credentials.
- A privileged compromise widens the scope and may require a tested `krbtgt` reset plan.

### Key terms

- **Identity compromise**: an attacker able to authenticate as a legitimate account.
- **Session revocation**: invalidating issued tokens so every sign-in must be redone.
- **Persistence**: access the attacker sets up to keep their foothold after a password reset.
- **Continuous access evaluation**: a mechanism that lets a service end a session soon after a risk event, not only at token expiry.
