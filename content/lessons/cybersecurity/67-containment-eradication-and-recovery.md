# Module 67: Containment, Eradication and Recovery

Once an incident is confirmed (module 66), the clock is running. **Containment** stops the damage from spreading, **eradication** removes the cause, and **recovery** returns systems to normal safely. NIST SP 800-61 treats these as one stage of the response lifecycle, and they overlap in practice. This module covers choosing a containment strategy, isolating hosts and accounts, preserving evidence while you act, removing the attacker's foothold, and returning to normal without letting them back in. Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Only run these steps on systems you are authorised to manage.

## Lesson 1: Containment strategies and their trade-offs

Containment is a decision, not a reflex. Every option stops something and costs something.

### Key ideas
- **Containment** limits how far an incident can spread and how much harm it does, while you work out the full picture. It buys time; it does not fix anything.
- Typical options, from light to heavy: **monitor only** (watch the attacker to learn their goals), **restrict** (block one IP address, disable one account), **isolate** (cut a host or network segment off), and **shut down** (power off or disconnect a whole service). Short-term containment is the quick stop; long-term containment holds the situation steady, for example by moving a clean replacement into service, until eradication is ready.
- The trade-offs to weigh: business impact (will stopping this server stop sales?), the risk of the damage spreading, whether you will lose **volatile evidence** such as memory contents, whether the attacker will notice and react (deleting logs, switching tools or triggering ransomware early), and how long the option can be kept in place.
- Some incidents have a clock that overrides the others. Active ransomware encrypting a file server is contained at once, even at the cost of evidence and uptime. A quiet account with odd sign-ins can be watched for an hour while you scope it.
- The decision belongs to the incident lead and the business owner of the system, not to the first analyst on the scene, unless the plan pre-authorises certain actions (module 66). Write those pre-approved actions into playbooks so that nobody argues at 3 a.m.

### In practice
- Ask four questions before acting: What is affected? What can the attacker do next? What will this action break? Can I undo it?
- Record the time and the exact action as you take it. The incident timeline is also your evidence trail.
- Prefer reversible actions first: disable rather than delete, block rather than wipe, isolate rather than power off.

### Common mistakes
- Powering a machine off "to be safe". This destroys memory evidence and can lose running malware details. Isolate from the network instead, unless the plan says otherwise.
- Containing too narrowly. Blocking one malicious address while the attacker has three other routes in only tips them off.
- Acting without telling the business, then discovering the "compromised" server runs payroll on Friday.

### Key terms
- **Containment**: limiting the spread and impact of an incident.
- **Volatile evidence**: data lost when a system loses power, such as memory and active connections.
- **Short-term and long-term containment**: the immediate stop, and the stable holding position until eradication.
- **Playbook**: a written, pre-approved set of response steps for a type of incident.

## Lesson 2: Isolating hosts and accounts

Most containment comes down to two things: cutting a machine off, and cutting an identity off.

### Key ideas
- **Host isolation** removes a machine's ability to talk to others while keeping it powered on. Options: disconnect it from the switch port or Wi-Fi, move it to a quarantine VLAN, apply a firewall rule, or use the **endpoint detection and response (EDR)** tool's isolate button, which blocks the network but keeps a channel to the security console so you can still investigate.
- **Account containment** has three layers, and all three matter: disable the account, end its active sessions, and reset its credentials. Disabling alone may leave existing sessions and tokens working.
- A **token** (a stored proof of sign-in) can keep working after the password changes, until it expires or is revoked. For Microsoft Entra ID, revoke sessions as well as resetting the password. Cloud identity is covered in module 62.
- Do not forget **non-human identities**: service accounts, API keys and application secrets the user or host could reach. If an attacker had a foothold on a server, assume every secret on it is exposed and plan to rotate them (module 54).
- Privileged accounts need extra care. If an administrator account is involved, the scope grows, so check what else it touched (module 57).

### In practice
- Disable and sign out an Active Directory account (needs the ActiveDirectory module and permission):

```powershell
Disable-ADAccount -Identity jsmith
Get-ADUser jsmith -Properties Enabled, LastLogonDate
```

- Revoke a Microsoft Entra user's sessions with Microsoft Graph PowerShell, after disabling or resetting the account:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
Update-MgUser -UserId jsmith@example.com -AccountEnabled:$false
Revoke-MgUserSignInSession -UserId jsmith@example.com
```

- Lock a Linux account and end its sessions:

```bash
sudo usermod -L jsmith          # lock the password
sudo chage -E 0 jsmith          # expire the account
sudo loginctl terminate-user jsmith
```

- Block a malicious address at a Linux host firewall (192.0.2.50 is a documentation address standing in for the attacker):

```bash
sudo nft add rule inet filter input ip saddr 192.0.2.50 drop
```

### Common mistakes
- Resetting the password but leaving sessions, refresh tokens and app passwords alive.
- Isolating the host but leaving its user account active, so the attacker simply signs in elsewhere.
- Isolating every machine in a panic and cutting off the tools the team needs to investigate. Keep a working path to the security console and logs.

### Key terms
- **Host isolation**: cutting a machine off from the network while keeping it running.
- **EDR**: endpoint detection and response, software that monitors endpoints and can isolate them remotely.
- **Session token**: proof of an earlier sign-in that can outlive a password change.
- **Quarantine VLAN**: a network segment with no access to production systems.

## Lesson 3: Preserving evidence while acting

You need to stop the attack and keep the proof of what happened. Both are possible if you plan the order.

### Key ideas
- **Evidence** may be needed to find the root cause, report to a regulator, claim on insurance, or support a legal or disciplinary case. Handle it as if it will be.
- The **order of volatility** (RFC 3227) says to collect the most short-lived data first: CPU and memory contents, network connections and running processes, then temporary files, then disk, then logs held elsewhere and backups. Rebooting loses the first group.
- **Chain of custody** is a record of who collected each item, when, from where, and who has handled it since. Without it, evidence is easy to challenge.
- **Integrity** is shown with a **hash**: a fingerprint of a file or disk image. If the hash is the same later, the data has not changed. Work on copies, never the original.
- Logs on the compromised machine can be altered by an attacker. Copy logs and rely on those already shipped to a central SIEM or log store (module 34 onward).
- Keep the **timeline** current: time of detection, each action, who did it. Record the clock source and time zone, and use UTC.

### In practice
- Before isolating a host, if the plan allows, capture what only exists now, then isolate:

```bash
# Linux: save volatile state to a removable or remote location, not the suspect disk
date -u > case-0417-volatile.txt
ps auxww >> case-0417-volatile.txt
ss -tunap >> case-0417-volatile.txt
who -a >> case-0417-volatile.txt
sha256sum case-0417-volatile.txt > case-0417-volatile.sha256
```

```powershell
# Windows: record running processes and connections, then hash the output
Get-Process | Out-File E:\case-0417\processes.txt
Get-NetTCPConnection | Out-File E:\case-0417\connections.txt
Get-FileHash E:\case-0417\*.txt -Algorithm SHA256
```

- For serious cases, use a trained responder or a forensic tool to take a full memory and disk image rather than improvising.
- Export the relevant sign-in and audit logs for the account before they roll off. Cloud logs often keep only 30 to 90 days on basic plans.
- Label every item: case number, host, collector, UTC time, hash.

### Common mistakes
- Running tools from the suspect machine's own disk, which changes it. Use trusted tools from removable media or your EDR.
- Wiping and rebuilding first and asking what happened afterwards.
- Saving evidence on the compromised machine itself.

### Key terms
- **Order of volatility**: collecting the most short-lived evidence first.
- **Chain of custody**: the record of who handled evidence and when.
- **Hash**: a fixed-size fingerprint that shows data has not changed.
- **Forensic image**: an exact copy of a disk or memory.

## Lesson 4: Eradication: removing the cause

Containment stops the bleeding. Eradication removes what let the attacker in and what they left behind.

### Key ideas
- Eradication removes malware, malicious accounts and changes, and fixes the **root cause**: the missing patch, weak or stolen credential, exposed service or phishing success that started it. If you remove the malware but not the way in, the attacker returns.
- Look for **persistence**: ways an attacker keeps access after a reboot or a password reset. MITRE ATT&CK lists them under the Persistence tactic (module 40). Common places: scheduled tasks and cron jobs, services, startup entries, new local or cloud accounts, added SSH keys, mailbox forwarding rules, extra multi-factor methods, and OAuth app consents in cloud tenants.
- **Scope** before you clean. Search other hosts and accounts for the same indicators of compromise (IOCs), such as file hashes, domains, addresses and account names (module 38). One infected machine is often not the only one.
- For a deeply compromised machine, **rebuild from a known-good image** is safer than cleaning. You cannot be sure what an attacker changed. Restore data from a backup taken before the compromise, and scan it first (module 65).
- Reset every credential that could have been exposed, in the right order: close the entry point, then change secrets, so the attacker cannot simply read the new ones.

### In practice
- Check a Windows host for persistence, and a Linux host:

```powershell
Get-ScheduledTask | Where-Object State -ne 'Disabled' | Select TaskName, TaskPath
Get-CimInstance Win32_Service | Where-Object StartMode -eq 'Auto' | Select Name, PathName
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
```

```bash
crontab -l; sudo ls /etc/cron.* /var/spool/cron
cat ~/.ssh/authorized_keys
systemctl list-unit-files --state=enabled
```

- For a compromised mailbox, review inbox rules and forwarding, then registered sign-in methods and consented apps:

```powershell
Get-InboxRule -Mailbox jsmith@example.com | Select Name, ForwardTo, DeleteMessage
```

- Fix the root cause and write it down: patch the vulnerability, enforce multi-factor authentication, close the port, or retrain on phishing.

### Common mistakes
- Declaring victory after removing the one file the antivirus found.
- Cleaning a machine that should be rebuilt, because it is faster.
- Forgetting cloud persistence: a malicious mail rule or app consent survives every password reset.

### Key terms
- **Eradication**: removing the attacker's access and tools and fixing the root cause.
- **Persistence**: a method that keeps access across reboots and resets.
- **Root cause**: the underlying weakness that allowed the incident.
- **IOC**: an indicator of compromise, such as a hash or domain, used to search for the same activity elsewhere.

## Lesson 5: Recovery and returning to normal

Recovery brings systems back into service, but only when you are confident they are clean, and watches closely afterwards.

### Key ideas
- **Recovery** restores systems and data, re-enables accounts and removes temporary controls. It is done in an agreed order, based on business priority (the recovery priorities from module 65).
- Before a system goes back, **validate** it: patched, rebuilt or cleaned, secrets rotated, monitoring in place, and the root cause fixed. Test that it works for the business, not only that it boots.
- **Return in stages.** Bring back one system or a small group of users first, watch it, then widen. Increase logging and add alerts for the specific IOCs and behaviours seen in the incident for a set period, often 30 days or more.
- Re-enable a contained account only with a **fresh credential and fresh multi-factor registration**, and tell the user through a channel you trust, such as a phone call, not by email from the account that was taken over.
- Recovery is not the end. The **lessons learned** meeting (module 66) turns the timeline into improvements: detection gaps, slow steps, missing playbooks. Write down what changed and who owns each action.

### In practice
- A recovery checklist for the compromised account in this module's project:

```text
[ ] Account disabled, sessions revoked, evidence exported (UTC times logged)
[ ] Mail rules, MFA methods, app consents and devices reviewed and cleaned
[ ] Root cause identified (for example reused password, no MFA)
[ ] New password set; MFA re-registered with the user, verified by phone
[ ] Account re-enabled; sign-in alert watching it for 30 days
[ ] Timeline, actions and follow-ups written up and sent to the incident lead
```

- Close the incident only when the manager or incident lead signs off and the timeline is complete.

### Common mistakes
- Restoring from a backup that already contains the attacker's persistence. Know when the compromise began.
- Returning everything at once and finding the attacker is still inside.
- Skipping the write-up because the system is working again.

### Key terms
- **Recovery**: restoring systems and data to normal operation after eradication.
- **Validation**: confirming a system is clean and working before it returns to service.
- **Heightened monitoring**: extra alerts kept in place for a period after recovery.
- **Lessons learned**: the review that turns an incident into improvements.

## Lesson 6: Containing an identity compromise

When an attacker has a working username and credentials or a stolen session, the account itself is the thing to contain. Disabling a laptop does nothing if the attacker is signed in from somewhere else.

### Key ideas
- An **identity compromise** means someone other than the owner can authenticate as that account: a phished password, an MFA prompt approved by mistake, a stolen session token, or an abused app consent. Containment must stop all of these, not only the password.
- **Disabling an account** blocks new sign-ins, but tokens already issued may keep working until they expire. **Revoking sessions** (refresh tokens) forces every client to sign in again. Short-lived access tokens, often around an hour, can still work briefly unless the service supports continuous access evaluation, so plan for that gap.
- A password reset alone is not enough. Attackers often add **persistence** that survives it: extra MFA methods, mail forwarding or inbox rules, OAuth app consents, registered devices, and new credentials on service principals (module 56).
- **Order matters.** First stop access (disable or block sign-in, revoke sessions), then preserve evidence (module 67, lesson 3), then remove persistence, then reset credentials and restore access. Resetting the password first can warn the attacker and destroy useful logs.
- A compromised **privileged** account widens the scope. Contain it, then treat the systems it could reach as suspect. If a domain admin or the directory itself is compromised, a plan to reset the `krbtgt` account password twice (with time between for replication and ticket lifetime) is part of eradication, and needs the incident lead's approval and a tested runbook (module 55).

### In practice
Cloud example with Microsoft Graph PowerShell (use your organisation's approved runbook and an authorised admin account):

```powershell
Connect-MgGraph -Scopes 'User.ReadWrite.All','Directory.AccessAsUser.All'
Update-MgUser -UserId jlee@corp.example -AccountEnabled:$false   # block new sign-ins
Revoke-MgUserSignInSession -UserId jlee@corp.example            # invalidate refresh tokens
```

On-premises, disable the account in Active Directory and, if there is evidence the attacker holds Kerberos tickets or hashes, reset the password and force a sign-out of active sessions on the machines involved.

Then review and remove persistence and write each finding in the timeline:
1. **Mail rules and forwarding:** `Get-InboxRule -Mailbox jlee@corp.example` and the mailbox forwarding settings.
2. **Authentication methods:** remove any MFA method the user did not register.
3. **App consents and registered devices:** remove unknown grants and devices.
4. **Sign-in and audit logs:** find the first suspicious sign-in, the source addresses, and what the account accessed.
5. Re-enable only with a fresh password and fresh MFA registration, confirmed with the user by phone, and watch the account closely for 30 days.

### Common mistakes
- Resetting the password but leaving the attacker's MFA method, inbox rule or app consent in place.
- Forgetting that stolen session tokens survive a password change until sessions are revoked.
- Disabling a shared or service account without checking what depends on it, causing an outage. Rotate its credentials on a plan instead.
- Acting before exporting the sign-in and audit logs, which may roll off after a short retention period.

### Key terms
- **Identity compromise**: an attacker able to authenticate as a legitimate account.
- **Session revocation**: invalidating issued tokens so every sign-in must be redone.
- **Persistence**: access the attacker sets up to keep their foothold after a password reset.
- **Continuous access evaluation**: a mechanism that lets a service end a session soon after a risk event, not only at token expiry.
