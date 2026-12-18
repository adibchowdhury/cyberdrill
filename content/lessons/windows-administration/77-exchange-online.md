# Module 77: Exchange Online

Exchange Online is the email, calendar and contacts service inside Microsoft 365. There is no mail server to patch or back up: Microsoft runs it, and you administer it through the Exchange admin center and PowerShell. Most of the day-to-day work is the same few jobs. Create and manage mailboxes, share them safely, build groups, control how mail flows, and work out where a missing message went. This module covers each of them.

## Lesson 1: Mailboxes

A **mailbox** stores a person's mail, calendar and contacts. In Microsoft 365, a user mailbox is created automatically when you assign the user a licence that includes Exchange Online.

### Key ideas
- The main types are **user mailboxes** (a person), **shared mailboxes** (a team), **room and equipment mailboxes** (bookable resources) and **mail users or contacts** (an address that points outside).
- Each mailbox has a **primary SMTP address** and can have extra **aliases**. Users sign in with their user principal name (UPN), which may differ from the email address.
- Most users have **50 GB** or **100 GB** mailbox space depending on the licence. The **Recoverable Items** folder keeps deleted items for 14 days by default (up to 30 days if set).
- An **archive mailbox** adds extra space. **Litigation hold** or a retention policy keeps items so they cannot be purged.
- In a hybrid setup, the user can live on-premises or in the cloud. The cloud mailbox then has a different recipient type, so check where a mailbox lives before changing it.
- Admin work is done with the Exchange Online PowerShell module (`ExchangeOnlineManagement`).

### In practice
- Connect and review a mailbox:

```powershell
Install-Module ExchangeOnlineManagement -Scope CurrentUser
Connect-ExchangeOnline -UserPrincipalName admin@contoso.com
Get-Mailbox -Identity "akhan@contoso.com" | Format-List DisplayName, PrimarySmtpAddress, RecipientTypeDetails
```

- Check mailbox size:

```powershell
Get-MailboxStatistics -Identity "akhan@contoso.com" | Format-List TotalItemSize, ItemCount
```

- Add an alias:

```powershell
Set-Mailbox -Identity "akhan@contoso.com" -EmailAddresses @{add="ali.khan@contoso.com"}
```

- Turn on the archive: `Enable-Mailbox -Identity "akhan@contoso.com" -Archive`.

### Common mistakes
- Deleting a user and expecting the mailbox to stay forever. A deleted user's mailbox is kept for 30 days, then it is gone.
- Removing the licence without converting the mailbox to a shared mailbox first, if the data is still needed.
- Mixing up the sign-in name and the email address when a user cannot sign in.
- Making changes to a hybrid mailbox in the cloud when the source of authority is on-premises.

### Key terms
- **Mailbox**: the store for one recipient's mail, calendar and contacts.
- **Alias**: an extra email address for the same mailbox.
- **Archive mailbox**: additional storage for older mail.
- **Recoverable Items**: the hidden folder holding deleted items for a limited time.

## Lesson 2: Shared mailboxes and permissions

A **shared mailbox** is a mailbox that many people use, such as `support@contoso.com`. It does not have its own password and does not need a licence unless it grows beyond 50 GB or needs features such as an online archive.

### Key ideas
- Nobody signs in to a shared mailbox. Instead, users with permission open it from their own Outlook.
- The three main permissions are **Full Access** (read and manage everything), **Send As** (mail appears to come from the shared address) and **Send on Behalf** (mail shows "from User on behalf of Shared").
- Full Access normally **auto-maps**, so the mailbox appears in Outlook by itself. Use `-AutoMapping $false` if it should not.
- **Calendar permissions** are separate and are set per folder, for example Reviewer or Editor.
- Always grant permission to a **security group** or a mail-enabled security group rather than individual users. Then access follows group membership.
- **Block sign-in** for the shared mailbox's account so no one can use it as a normal account. Entra ID does this automatically for shared mailboxes created in Exchange.

### In practice
- Create the mailbox and grant access:

```powershell
New-Mailbox -Shared -Name "Support" -DisplayName "Support" -PrimarySmtpAddress support@contoso.com
Add-MailboxPermission -Identity support@contoso.com -User "support-team@contoso.com" `
    -AccessRights FullAccess -AutoMapping $true
Add-RecipientPermission -Identity support@contoso.com -Trustee "support-team@contoso.com" `
    -AccessRights SendAs -Confirm:$false
```

- Audit who has access:

```powershell
Get-MailboxPermission -Identity support@contoso.com | Where-Object { $_.User -ne "NT AUTHORITY\SELF" }
Get-RecipientPermission -Identity support@contoso.com
```

- Allow a team to see another calendar: `Add-MailboxFolderPermission -Identity "boss@contoso.com:\Calendar" -User assistants@contoso.com -AccessRights Editor`.

### Common mistakes
- Giving Full Access but forgetting Send As, so users can read mail but cannot reply from the shared address.
- Granting access to people one at a time and never reviewing it.
- Leaving a shared mailbox signed-in-enabled with a known password.
- Expecting permission changes to appear instantly. Allow up to an hour for Outlook to catch up.

### Key terms
- **Shared mailbox**: a team mailbox without its own sign-in.
- **Full Access**: permission to open and manage a mailbox.
- **Send As / Send on Behalf**: permissions to send as, or for, another address.
- **Auto-mapping**: Outlook adding a mailbox automatically after Full Access is granted.

## Lesson 3: Distribution groups

When you need to email a whole team, you use a group. Exchange Online has several kinds, and choosing the right one saves a lot of trouble later.

### Key ideas
- **Distribution list**: a mail-only group that sends to its members. It cannot be used to grant permissions.
- **Mail-enabled security group**: delivers mail and can also grant access to resources.
- **Dynamic distribution group**: membership is calculated from a rule, such as "everyone in the Sales department", each time mail is sent.
- **Microsoft 365 group**: a group with a shared mailbox, calendar and Teams or SharePoint site. Members get a conversation space as well as email.
- Groups can be made **internal only** or can accept mail from outside. Restrict who may send to large groups.
- You can hide a group from the **global address list** and require **approval** to join.
- A group synced from on-premises Active Directory must be managed there, not in the cloud.

### In practice
- Create a distribution list and add members:

```powershell
New-DistributionGroup -Name "Sales Team" -PrimarySmtpAddress sales@contoso.com -Type Distribution
Add-DistributionGroupMember -Identity "Sales Team" -Member "akhan@contoso.com"
Get-DistributionGroupMember -Identity "Sales Team"
```

- Create a dynamic group of everyone in a department:

```powershell
New-DynamicDistributionGroup -Name "All Finance" `
    -RecipientFilter "(RecipientTypeDetails -eq 'UserMailbox') -and (Department -eq 'Finance')"
```

- Limit senders: `Set-DistributionGroup "Sales Team" -RequireSenderAuthenticationEnabled $true`.

### Common mistakes
- Using a distribution list for something that needs a security group, then wondering why permissions do not work.
- Letting anyone outside the company send to an internal all-staff group.
- Creating a Microsoft 365 group when a simple distribution list was needed.
- Editing a synced group in the cloud, where changes are overwritten.

### Key terms
- **Distribution list**: a group that only delivers email.
- **Mail-enabled security group**: a group that can both receive mail and control permissions.
- **Dynamic group**: a group whose members come from a filter.
- **Microsoft 365 group**: a group with shared mailbox, calendar and collaboration tools.

## Lesson 4: Mail flow rules

**Mail flow rules**, also called **transport rules**, inspect messages as they pass through Exchange Online and act on them. They can add a disclaimer, route mail for approval, mark a message, or reject it.

### Key ideas
- A rule has **conditions** (for example, the sender is outside the organisation, or the subject contains a word), **exceptions** and **actions** (such as prepend the subject, add a header, redirect, reject or apply encryption).
- Rules run in **priority order**, lowest number first. You can stop processing further rules once one matches.
- Test a rule in **Test with Policy Tips** mode or use **Audit** mode before enforcing it, so you can see what would match.
- A common example: add a warning banner to mail that arrives from outside the organisation.
- Mail flow rules apply to mail in transit. They do not change messages already in mailboxes.
- Use **connectors** to control mail to and from partner systems, and keep **SPF**, **DKIM** and **DMARC** records correct in DNS so legitimate mail is trusted and spoofing is blocked.

### In practice
- Create a rule that adds a warning to external mail, in audit mode first:

```powershell
New-TransportRule -Name "External sender warning" `
    -FromScope NotInOrganization `
    -ApplyHtmlDisclaimerText "<p><b>Caution:</b> this message came from outside the company.</p>" `
    -ApplyHtmlDisclaimerLocation Prepend `
    -ApplyHtmlDisclaimerFallbackAction Wrap `
    -Mode Audit
```

- List rules in order: `Get-TransportRule | Format-Table Name, Priority, State, Mode`.
- Move the rule to enforce: `Set-TransportRule "External sender warning" -Mode Enforce`.
- Review DNS records for the domain with `Resolve-DnsName contoso.com -Type TXT`.

### Common mistakes
- Enforcing a broad rule without testing, which blocks legitimate mail.
- Rules in the wrong order, so a later rule undoes an earlier one.
- Forgetting exceptions for senders such as the CEO or an alert system.
- Using rules to fix a spam problem that anti-spam settings should handle.

### Key terms
- **Mail flow (transport) rule**: a condition and action applied to messages in transit.
- **Priority**: the order in which rules are evaluated.
- **Connector**: a defined route for mail to or from another system.
- **SPF, DKIM, DMARC**: DNS-based methods for proving a message really came from the domain.

## Lesson 5: Message trace

A user says, "I sent it an hour ago and they never got it." **Message trace** answers that question by showing what Exchange Online did with a message: delivered, delayed, quarantined, filtered as spam or failed.

### Key ideas
- Trace starts with the **sender**, **recipient**, **date range** and, if known, the **message ID**.
- Common statuses: **Delivered**, **Pending**, **Failed**, **Quarantined**, **FilteredAsSpam**, **Expanded** (sent to a group) and **GettingStatus**.
- Open the trace detail to read the **events**: receive, spam filter, transport rule, send to the recipient's server. The failing step shows where it stopped.
- **Non-delivery reports (NDRs)** carry a code, such as `5.1.10` (recipient not found) or `5.7.1` (not authorised). The code tells you the cause.
- Recent messages (up to about 10 days) can be traced in the Exchange admin center. Older messages need a downloadable report, with a search window up to 90 days.
- A message can be **quarantined** by anti-phishing or anti-malware. An admin can review and release it from the Microsoft Defender portal.

### In practice
- In the Exchange admin center, open Mail flow > Message trace > Start a trace. Enter the sender and recipient and pick a date range.
- From PowerShell:

```powershell
Get-MessageTrace -SenderAddress akhan@contoso.com -RecipientAddress partner@fabrikam.com `
    -StartDate (Get-Date).AddDays(-2) -EndDate (Get-Date) |
    Format-Table Received, Status, Subject
```

- For the steps of one message:

```powershell
Get-MessageTrace -MessageId "<abc123@contoso.com>" | Get-MessageTraceDetail
```

- If it is quarantined, search the Defender portal under Email & collaboration > Review > Quarantine.

### Common mistakes
- Searching a date range that is too narrow or in the wrong time zone.
- Stopping at "Delivered" when the recipient's own system filed it as junk. Delivered means Exchange handed it over.
- Ignoring the NDR code, which usually names the cause.
- Troubleshooting a rule without checking the trace to see whether the rule matched.

### Key terms
- **Message trace**: a search that shows the path and outcome of an email.
- **NDR**: a non-delivery report sent when a message fails.
- **Quarantine**: a holding area for messages blocked as suspicious.
- **Message ID**: the unique identifier in a message's header.
