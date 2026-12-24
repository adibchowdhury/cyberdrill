# Module 77: Exchange Online

Exchange Online is the email, calendar and contacts service inside Microsoft 365. There is no mail server to patch or back up: Microsoft runs it, and you administer it through the Exchange admin center and PowerShell. Most of the day-to-day work is the same few jobs. Create and manage mailboxes, share them safely, build groups, control how mail flows, and work out where a missing message went. This module covers each of them, using one made-up company, Contoso, and one running story: its Finance department has a mailbox problem that you will learn to diagnose lesson by lesson.

## Lesson 1: Mailboxes

Every person who uses email at work needs a place where their messages, meetings and contacts are kept. In Exchange Online that place is a **mailbox**. As an administrator you will create them, find out why one is full, recover things someone deleted, and decide what happens to a mailbox when its owner leaves. By the end of this lesson you should be able to tell the kinds of mailbox apart, read a mailbox's details in PowerShell, and explain where deleted mail goes and for how long.

### What a mailbox is and how one gets created

A mailbox is a storage area on Microsoft's servers that holds one recipient's email, calendar items, contacts and tasks. It is not a login. The login is the user's **account** in Microsoft Entra ID, the cloud directory that Microsoft 365 uses to know who people are. The two are joined by a licence: when you assign a user a Microsoft 365 licence that includes Exchange Online, Exchange notices the licence and creates the mailbox automatically, usually within a few minutes. Remove the licence and the mailbox starts down the path to deletion, which is covered below.

Suppose Ali Khan joins Contoso's Finance team. You create his account, assign a licence, and soon `akhan@contoso.com` exists as a mailbox. Ali opens Outlook and signs in with his **user principal name** (UPN), the sign-in name of his account. Often the UPN and the email address are the same text, but they are two separate properties. When a user cannot sign in even though their email address is correct, check the UPN first.

Exchange calls everything that can receive mail a **recipient**, and mailboxes are only one kind. Knowing the kinds saves you from using the wrong one.

| Recipient type | What it is | Typical use |
| --- | --- | --- |
| User mailbox | A mailbox owned by one person with an account | Ali's own mail |
| Shared mailbox | A mailbox several people open, with no sign-in of its own | `accounts@contoso.com` |
| Room or equipment mailbox | A mailbox that people book in a meeting invitation | Meeting Room 2, a projector |
| Mail contact | An address outside the company, listed in the shared address book | A supplier's contact |
| Mail user | An outside address with an account in your directory | A contractor with their own email |

In PowerShell these appear in a property called `RecipientTypeDetails`, with values such as `UserMailbox`, `SharedMailbox`, `RoomMailbox` and `EquipmentMailbox`. When something behaves strangely, reading that property is the quickest way to find out what you are really dealing with.

### Addresses, aliases and the sign-in name

Each mailbox has one **primary SMTP address**, the address that appears in the From line of messages the person sends. It can also have any number of **aliases**, extra addresses that deliver to the same mailbox. Ali might be `akhan@contoso.com` as his primary address, with `ali.khan@contoso.com` as an alias, so mail sent to either arrives in the same place. Replies from him show only the primary address. An alias must use a domain your organisation has added and verified in Microsoft 365; you cannot add an address at a domain you do not own.

### How much it can hold, and the archive

Storage depends on the licence. User mailboxes get 50 GB or 100 GB, depending on the plan. In Microsoft's table of limits, Microsoft 365 Business Basic, Standard and Premium, Microsoft 365 E3 and E5 and Office 365 E3 and E5 give 100 GB, Office 365 E1 gives 50 GB, and the frontline F3 plan gives only 2 GB. Standalone Exchange Online Plan 1 gives 50 GB and Plan 2 gives 100 GB. Always check your own licence against the current Exchange Online limits page. A mailbox that runs out of room first warns the user and later stops receiving mail, so a full mailbox is a common cause of "my email stopped working". Two things help: the user clears out old items, or you turn on the **archive mailbox**, a second mailbox attached to the first that holds older mail. Users see it in Outlook as an extra folder tree, and a retention policy can move old messages into it automatically. With the right licence the archive can grow well beyond the main mailbox through a feature called auto-expanding archiving.

### What happens when something is deleted

Deleting mail does not destroy it at once, and this matters because users ask for deleted items back all the time. When Ali deletes a message it goes to his Deleted Items folder. When he empties that folder, or deletes from it, the message moves into a hidden folder called **Recoverable Items**, where Outlook's "Recover deleted items" option can still bring it back. By default items stay there for 14 days, and an administrator can raise that to a maximum of 30 days. After that the item is purged.

The same pattern applies to whole mailboxes. If you delete Ali's user account, his mailbox is kept in a soft-deleted state for 30 days. Restore the account in that window and the mailbox comes back with it. After 30 days it is permanently deleted. If the data must outlive that window, for example because of a legal matter, put the mailbox on **litigation hold** or apply a retention policy before the user leaves. A hold tells Exchange never to purge items, and it is what keeps a mailbox of a departed employee available as an **inactive mailbox**.

One more trap: if an employee leaves but their mail is still needed, do not just remove the licence. Convert the mailbox to a shared mailbox first, with `Set-Mailbox -Identity "akhan@contoso.com" -Type Shared`, and then remove the licence. Microsoft's guidance is that the user mailbox must still be licensed when you convert it, that you must not delete the user account afterwards because the shared mailbox is anchored to it, and that the old password keeps working on the shared mailbox unless you reset it, so block sign-in for a leaver. The next lesson explains what a shared mailbox is. A shared mailbox under 50 GB needs no licence, so the data stays and you stop paying for the seat.

### Working with mailboxes in PowerShell

The Exchange admin center is fine for one-off jobs, but PowerShell is faster for checking many mailboxes and is the way you will repeat work reliably. Exchange Online has its own PowerShell module, `ExchangeOnlineManagement`. You install it once, then connect with an administrator account each time you start a session; the connection prompts for the same sign-in and multifactor check as any admin portal. Cmdlets follow the usual PowerShell pattern of a verb and a noun: `Get-` reads, `Set-` changes, `New-` creates and `Remove-` deletes. Read with `Get-` first and change with `Set-` second, so you see the current state before you alter it. The same module is what scripts use to report on every mailbox in the company at once, which the admin center cannot do easily.

### In practice

- Connect, then review one mailbox. `Get-Mailbox` reads a mailbox's settings, and `Format-List` shows only the properties you name:

```powershell
Install-Module ExchangeOnlineManagement -Scope CurrentUser
Connect-ExchangeOnline -UserPrincipalName admin@contoso.com
Get-Mailbox -Identity "akhan@contoso.com" | Format-List DisplayName, PrimarySmtpAddress, RecipientTypeDetails
```

If `RecipientTypeDetails` says `UserMailbox`, you are looking at a normal personal mailbox.

- Check how full it is. `Get-MailboxStatistics` reports what is stored, so you can compare `TotalItemSize` with the 50 GB or 100 GB limit:

```powershell
Get-MailboxStatistics -Identity "akhan@contoso.com" | Format-List TotalItemSize, ItemCount
```

- Add an alias. `-EmailAddresses @{add=...}` adds one address without removing the existing ones; assigning a plain list instead would replace them all:

```powershell
Set-Mailbox -Identity "akhan@contoso.com" -EmailAddresses @{add="ali.khan@contoso.com"}
```

- Turn on the archive: `Enable-Mailbox -Identity "akhan@contoso.com" -Archive`.

### Common mistakes

- Deleting a user and expecting the mailbox to stay forever. A deleted user's mailbox is kept for 30 days, then it is gone.
- Removing the licence without converting the mailbox to a shared mailbox first, when the data is still needed.
- Mixing up the sign-in name and the email address when a user cannot sign in.
- Making changes to a hybrid mailbox in the cloud when the source of authority is on-premises. In a hybrid setup the user's account may be managed in the on-premises Active Directory, and a change made only in the cloud is overwritten at the next sync.

### Key ideas

- A mailbox holds mail, calendar and contacts; the account in Entra ID is separate, and a licence links the two.
- The kinds of recipient are user, shared, room, equipment, mail contact and mail user, shown by `RecipientTypeDetails`.
- A mailbox has one primary SMTP address and any number of aliases; sign-in uses the UPN.
- User mailboxes hold 50 GB or 100 GB depending on the licence, and an archive mailbox adds space for older mail.
- Deleted items stay in Recoverable Items for 14 days by default (up to 30), and a deleted user's mailbox is kept for 30 days.
- A hold or retention policy keeps items from being purged.
- The `ExchangeOnlineManagement` module is how you administer Exchange Online from PowerShell.

### Key terms

- **Mailbox**: the store for one recipient's mail, calendar and contacts.
- **UPN**: the user principal name, the sign-in name of an account, which can differ from the email address.
- **Primary SMTP address**: the main email address of a mailbox, shown on messages it sends.
- **Alias**: an extra email address for the same mailbox.
- **Archive mailbox**: additional storage for older mail.
- **Recoverable Items**: the hidden folder holding deleted items for a limited time.
- **Litigation hold**: a setting that stops items in a mailbox from being permanently deleted.

## Lesson 2: Shared mailboxes and permissions

Some mail does not belong to one person. Invoices go to `accounts@contoso.com`, customers write to `support@contoso.com`, and whoever is on shift should be able to read and answer them. Giving everyone the password to one account is insecure and leaves no record of who did what. A **shared mailbox** solves this: one mailbox, opened by many people, each using their own sign-in. By the end of this lesson you should be able to create a shared mailbox, give the right people the right permissions, and audit and remove them.

### How a shared mailbox differs from a user mailbox

A shared mailbox has an address and storage like any mailbox, but nobody signs in to it directly. Instead, people who have been given permission open it from their own Outlook, next to their personal mailbox. Microsoft documents that a shared mailbox itself needs no licence while it stays under 50 GB, although each person who opens it needs an Exchange Online licence of their own; an Exchange Online Plan 2 licence raises the limit to 100 GB, and features such as litigation hold also need a licence. Creating a shared mailbox also creates a user account with a password nobody knows, so block sign-in for it.

Creating a shared mailbox also creates a user account behind it, with a password nobody knows. To make sure nobody can ever sign in with it, block sign-in for that account. The Microsoft 365 admin center walks you through this; if you create the mailbox only through PowerShell, check it yourself.

In our story, Contoso's Finance team shares `accounts@contoso.com`. Suppliers email invoices there, and four people deal with them. Jamie, who used to be on the team, left the company in October.

### The three permissions

Opening a shared mailbox and sending from it are separate rights, which surprises many beginners.

| Permission | What it allows | How it looks to the reader |
| --- | --- | --- |
| Full Access | Open the mailbox, read, create, change and delete items | Nothing is sent; this is only about reading and managing |
| Send As | Send a message that appears to come from the shared address | The recipient sees only `accounts@contoso.com` |
| Send on Behalf | Send a message in the shared address's name, with the sender shown | The recipient sees "Ali Khan on behalf of accounts" |

Full Access alone does not let a person send from the shared address. A user with only Full Access can read every invoice but cannot reply as Finance, which produces a classic help-desk ticket. In practice you grant Full Access and Send As together. Send on Behalf cannot be granted in the Exchange admin center; you use `Set-Mailbox -GrantSendOnBehalfTo`. It is the choice when you want recipients to know which person wrote the message. The Exchange admin center can set Full Access and Send As, but Send on Behalf is set only with `Set-Mailbox` and its `-GrantSendOnBehalfTo` parameter.

### Auto-mapping and how long changes take

When you grant Full Access, Outlook normally adds the shared mailbox to the user's folder list on its own. This is **auto-mapping**. It is handy, but if you give a manager access for occasional checks, you may not want the mailbox cluttering their Outlook, in which case you grant access with `-AutoMapping $false` and they open it manually. Permission changes are not instant: allow up to an hour before Outlook shows or hides the mailbox, and have the user restart Outlook if it does not.

### Grant to groups, not individuals

You can give permissions to named users, but it is better to use a **mail-enabled security group**, a group that is both an email address and something permissions can be given to (the next lesson covers it). Create `finance-team@contoso.com`, put the four people in it, and grant the group Full Access and Send As. When a new person joins Finance you add them to the group and everything works. When Jamie leaves, you remove him from the group in one place. If instead you granted access person by person, each departure needs a hunt through every shared mailbox, and someone will be forgotten. A forgotten permission is exactly how a former employee ends up still seeing a mailbox months later.

### Calendar and folder permissions

Mailbox permissions cover the whole mailbox. If you only need someone to see another person's calendar, use folder permissions, which are set per folder and use roles such as Reviewer (can read) and Editor (can read and change). An executive assistant gets Editor on the executive's calendar; colleagues who only check availability get a lower role. These permissions belong to the folder, not to the mailbox as a whole, so giving someone Editor on a calendar does not let them read the owner's email. Use the narrowest permission that does the job. If a manager only needs to see when a person is free, do not hand over Full Access to the entire mailbox.

One more point about shared mailboxes concerns sent mail. When someone replies from a shared mailbox, the copy of the sent message is saved, by default, in the sender's own Sent Items and not in the shared mailbox. That means other team members cannot see the reply. If your team needs to see what was answered, the shared mailbox can be set to also keep a copy of messages sent as or on behalf of it, which is worth switching on for a support or accounts address.

### In practice

- Create the shared mailbox and grant a group access. `New-Mailbox -Shared` creates it, `Add-MailboxPermission` gives Full Access, and `Add-RecipientPermission` gives Send As (the backtick at the end of a line continues the command):

```powershell
New-Mailbox -Shared -Name "Accounts" -DisplayName "Accounts" -PrimarySmtpAddress accounts@contoso.com
Add-MailboxPermission -Identity accounts@contoso.com -User "finance-team@contoso.com" `
    -AccessRights FullAccess -AutoMapping $true
Add-RecipientPermission -Identity accounts@contoso.com -Trustee "finance-team@contoso.com" `
    -AccessRights SendAs -Confirm:$false
```

- Audit who has access. The first command lists Full Access holders and filters out the built-in `NT AUTHORITY\SELF` entry; the second lists Send As holders. Read both when someone says "I should not see this":

```powershell
Get-MailboxPermission -Identity accounts@contoso.com | Where-Object { $_.User -ne "NT AUTHORITY\SELF" }
Get-RecipientPermission -Identity accounts@contoso.com
```

- Remove a person who has left, if they were granted access directly:

```powershell
Remove-MailboxPermission -Identity accounts@contoso.com -User jamie@contoso.com -AccessRights FullAccess -Confirm:$false
Remove-RecipientPermission -Identity accounts@contoso.com -Trustee jamie@contoso.com -AccessRights SendAs -Confirm:$false
```

- Let an assistant edit a calendar: `Add-MailboxFolderPermission -Identity "boss@contoso.com:\Calendar" -User assistants@contoso.com -AccessRights Editor`.

### Common mistakes

- Giving Full Access but forgetting Send As, so users can read mail but cannot reply from the shared address.
- Granting access to people one at a time and never reviewing it, so leavers keep access.
- Leaving the account behind a shared mailbox able to sign in.
- Expecting permission changes to appear instantly. Allow up to an hour for Outlook to catch up.

### Key ideas

- A shared mailbox is one mailbox that many people open with their own sign-in; nobody uses its own password.
- It needs no licence up to 50 GB; more space or extra features need one.
- Full Access reads and manages; Send As and Send on Behalf send. They are separate and usually granted together.
- Auto-mapping adds the mailbox to Outlook automatically; turn it off with `-AutoMapping $false`.
- Grant permissions to a mail-enabled security group so access follows membership.
- Audit with `Get-MailboxPermission` and `Get-RecipientPermission`.

### Key terms

- **Shared mailbox**: a team mailbox that people open with permission instead of signing in.
- **Full Access**: permission to open and manage a mailbox.
- **Send As**: permission to send mail that appears to come from another address.
- **Send on Behalf**: permission to send mail that shows "on behalf of" the shared address.
- **Auto-mapping**: Outlook adding a mailbox automatically after Full Access is granted.

## Lesson 3: Distribution groups

Emailing eight people one by one is tedious, and it goes wrong: someone gets left off, and when the team changes nobody updates everyone's address book. A group gives the team one address, and Exchange delivers a copy to every member. The catch is that Exchange Online has several kinds of group that look alike and behave differently. By the end of this lesson you should be able to pick the right kind for a request, create it, restrict who may send to it, and know why a synced group must be changed in the right place.

### The four kinds of group

Start with what you need the group to do. The answer usually points to one kind.

| Kind | What it does | Membership | Use it when |
| --- | --- | --- | --- |
| Distribution group (list) | Delivers mail to members | You add and remove people | The team only needs an email address |
| Mail-enabled security group | Delivers mail and can also be given permissions | You add and remove people | You want one group for both mail and access |
| Dynamic distribution group | Delivers mail to members worked out from a rule | Calculated when mail is sent | "Everyone in Finance" should stay correct without you |
| Microsoft 365 group | Mail, plus a shared calendar, files and optionally a Teams team | You add and remove people | The team wants to collaborate, not only receive mail |

The key difference is the second row. A plain **distribution group** is not a **security principal**, which means Windows and Microsoft 365 cannot give it permissions. You cannot grant `finance-dl@contoso.com` Full Access to a shared mailbox if it is a distribution list. A **mail-enabled security group** can be given permissions, and it also receives email, which makes it the right choice for the shared mailbox in the last lesson.

A **dynamic distribution group** has no member list at all. Instead you write a filter, for example every user mailbox whose Department is Finance, and Exchange calculates the members at the moment a message is sent. When HR changes someone's department, the group updates itself the next time anyone writes to it. The price is that the filter depends on directory data being correct and you cannot see a fixed member list. If someone's Department field is blank or misspelt, they silently drop out of the group, and nobody notices until they miss a message. Before relying on a dynamic group, check that the attribute it filters on is filled in for everyone.

A **Microsoft 365 group** is the heavier option. It gets its own mailbox, a shared calendar, a SharePoint site for files and, if wanted, a Teams team. Members see the conversation history, even people who join later. Use it when the people want a place to work together; do not create one when all they needed was a mailing list, since each one adds a site and a mailbox to manage.

### Who can send to a group, and who sees it

By default a new group accepts mail only from people inside the organisation, which is usually what you want for an all-staff list. If the group is meant to receive mail from suppliers or customers, you have to allow outside senders explicitly. When an outside sender is not allowed, they receive a bounce with the code `5.7.133`, which Microsoft documents as "sender not authenticated for group" (the group is set to reject messages from outside the organisation). You can also restrict a large group so only named senders or members can write to it, which stops an all-company address being used for spam or accidents. Other settings control whether the group appears in the **global address list** (GAL), the shared company address book, and whether people must be approved to join.

Each group has one or more **owners**, the people allowed to change its membership. Naming an owner who is a real person in the department, rather than leaving it to IT, means membership stays correct without a ticket each time someone joins. A group should also have a clear name and address. A group called `finance@contoso.com` that sends to ten people is easy to understand; one called `grp-fin-2` is not. Finally, remember that the group address is only a pointer. When mail is sent to it, Exchange **expands** it, looks up the members and delivers a copy to each. In a message trace the group appears with the status Expanded, followed by one line per member.

### Where the group is managed

If your company runs on-premises Active Directory and syncs to Microsoft 365, many groups are created there and copied to the cloud. The on-premises copy is the master. If you edit such a group in Exchange Online, the change may be refused or overwritten at the next sync, so change the group where it lives. In the Exchange admin center such groups show as synced from on-premises. The rule of thumb is simple: before you edit any group, check where it came from. A group you created in Exchange Online you manage in Exchange Online; a group that arrived from Active Directory you change in Active Directory and wait for the next sync cycle to carry the change across, which can take some time.

### In practice

- Create a distribution list for Finance and look at its members. `New-DistributionGroup` creates it; `-Type Distribution` chooses a plain list (use `Security` for a mail-enabled security group):

```powershell
New-DistributionGroup -Name "Finance Team" -PrimarySmtpAddress finance@contoso.com -Type Distribution
Add-DistributionGroupMember -Identity "Finance Team" -Member "akhan@contoso.com"
Get-DistributionGroupMember -Identity "Finance Team"
```

- Create a dynamic group. The filter selects user mailboxes in the Finance department, and Exchange re-evaluates it at every send:

```powershell
New-DynamicDistributionGroup -Name "All Finance" `
    -RecipientFilter "(RecipientTypeDetails -eq 'UserMailbox') -and (Department -eq 'Finance')"
```

- Limit senders to people inside the organisation. `-RequireSenderAuthenticationEnabled $true` rejects anonymous outside mail:

```powershell
Set-DistributionGroup "Finance Team" -RequireSenderAuthenticationEnabled $true
```

- To test who a dynamic group would reach, you can read its filter back with `Get-DynamicDistributionGroup "All Finance" | Format-List RecipientFilter`.

### Common mistakes

- Using a distribution list where a security group is needed, then wondering why permissions do not work.
- Letting anyone outside the company send to an internal all-staff group.
- Creating a Microsoft 365 group when a simple distribution list was enough.
- Editing a synced group in the cloud, where changes are overwritten.

### Key ideas

- A distribution group only delivers mail; a mail-enabled security group delivers mail and can be given permissions.
- A dynamic group works out its members from a filter each time mail is sent.
- A Microsoft 365 group adds a shared mailbox, calendar and files for collaboration.
- Control who may send to a group and whether it appears in the address list.
- A group synced from on-premises Active Directory is managed on-premises.

### Key terms

- **Distribution list**: a group that only delivers email.
- **Mail-enabled security group**: a group that can both receive mail and be given permissions.
- **Security principal**: an object, such as a user or security group, that can be given permissions.
- **Dynamic distribution group**: a group whose members come from a filter.
- **Microsoft 365 group**: a group with a shared mailbox, calendar and collaboration tools.
- **Global address list**: the company-wide address book in Outlook.

## Lesson 4: Mail flow rules

Sometimes the company needs a message handled by policy, not by the person who sent it: warn staff when mail arrives from outside, copy messages containing a contract number to the legal team, or stop certain mail leaving. Asking every user to remember is unreliable. **Mail flow rules**, also called **transport rules**, do it centrally. By the end of this lesson you should understand how a rule is built, why order matters, how to test a rule safely before it affects real mail, and how a rule can silently cause the kind of missing mail Finance is reporting.

### What a mail flow rule is

A mail flow rule inspects messages while they are in transit through Exchange Online and acts on those that match. That is different from an Outlook inbox rule, which a user sets on their own mailbox and which runs after delivery. Because a mail flow rule runs during transit, it affects mail for everyone, and it does not change messages already sitting in mailboxes. This is also why a rule cannot be undone after the fact: Microsoft notes that changes to rules are not kept in a history, so write down what a rule looked like before you edit it.

Each rule has four parts.

- **Conditions** say which messages match: the sender is outside the organisation, the subject contains a word, the message has an attachment, the recipient is a particular address.
- **Exceptions** exclude messages that would otherwise match. An exception beats a condition.
- **Actions** say what to do with a matching message: add a disclaimer, prepend text to the subject, add a header, add a recipient, redirect it, quarantine it, reject it with a bounce, or delete it.
- **Properties** control how the rule runs, such as its priority, its mode, and whether to stop processing further rules.

The logic matters. A rule with several conditions needs all of them to be true (AND). A single condition that lists several values matches if any one is true (OR). Several actions in one rule are all applied. So "from outside AND has an attachment" is one rule, while "from outside OR has an attachment" needs two. A rule with no conditions at all applies to every message, which is how one careless rule that deletes mail can delete everything. Microsoft allows up to 300 transport rules in an organisation, so a long-lived company can have accumulated rules nobody remembers writing. Treat the rule list as something to review regularly, and add a comment to each rule saying who asked for it and why, using the rule's comments property.

### Priority and stopping

Exchange evaluates enabled rules in order of **priority**, where 0 is the highest. Older rules start with a higher priority than newer ones, and you can move a rule up or down. Order matters whenever two rules could match the same message. If rule 1 redirects a message to a quarantine mailbox and rule 2 adds a disclaimer, the message is acted on by both unless rule 1 stops processing. A rule can have the action **stop processing more rules**, which ends the chain for that message. Some actions also end processing on their own, such as deleting a message.

Now apply it to Contoso. Imagine an old rule at priority 3 named "Forward supplier invoices" redirects any message sent to `accounts@contoso.com` to a former colleague's mailbox. Every invoice is delivered, just not where Finance looks. The mail is not lost; a rule sent it elsewhere. That is why a missing-mail investigation always reads the rule list.

### Testing before enforcing

A broad rule that is wrong affects the whole company at once, so test first. A rule has a mode, set with the `-Mode` parameter in PowerShell:

| Mode | What happens |
| --- | --- |
| `Audit` | The rule is evaluated and logged, but no action is taken. Also called test without Policy Tips |
| `AuditAndNotify` | The same, but the sender sees a Policy Tip in Outlook. Also called test with Policy Tips |
| `Enforce` | The rule runs and actions take effect |

Microsoft advises waiting at least 30 minutes after creating or changing a rule before testing it, because rules take time to apply. Test with messages you expect to match, messages you expect not to match, and replies, then look at the message trace (the next lesson), which records an entry for every rule that matched. When you are satisfied, change the mode to `Enforce`.

### DNS records and connectors

Rules work on mail Exchange has already accepted, so they cannot decide whether other organisations trust what you send. That trust depends on records in your domain's DNS, the public directory that maps names to settings, which anyone can query. Without correct records, a perfectly good message from Contoso can land in a customer's junk folder. **SPF** lists the servers allowed to send for your domain, **DKIM** signs messages so the receiver can check they were not altered, and **DMARC** tells receivers what to do when SPF or DKIM checks fail. A **connector** is a configured route for mail to and from a partner system or an on-premises server. You will rarely write these during rule work, but when legitimate mail is being rejected or marked as spam, they are the first place to look after the rule list.

### In practice

- Create a rule that adds a warning to mail from outside, in audit mode first. `-FromScope NotInOrganization` is the condition, and the rule prepends text to the body:

```powershell
New-TransportRule -Name "External sender warning" `
    -FromScope NotInOrganization `
    -ApplyHtmlDisclaimerText "<p><b>Caution:</b> this message came from outside the company.</p>" `
    -ApplyHtmlDisclaimerLocation Prepend `
    -ApplyHtmlDisclaimerFallbackAction Wrap `
    -Mode Audit
```

- List all rules in the order they run. A redirect rule you did not expect will show up here:

```powershell
Get-TransportRule | Format-Table Name, Priority, State, Mode
```

- Inspect one rule in full: `Get-TransportRule "Forward supplier invoices" | Format-List Name, SentTo, RedirectMessageTo, Priority, State`.
- Turn off a faulty rule without deleting it: `Disable-TransportRule "Forward supplier invoices"`. Later, `Enable-TransportRule` brings it back.
- Move a tested rule to enforcement: `Set-TransportRule "External sender warning" -Mode Enforce`.
- Review a domain's DNS text records, where SPF and DMARC live: `Resolve-DnsName contoso.com -Type TXT`.

### Common mistakes

- Enforcing a broad rule without testing, which blocks or changes legitimate mail.
- Rules in the wrong order, so a later rule undoes an earlier one.
- Forgetting exceptions for senders such as the CEO or an alert system.
- Testing a rule minutes after creating it and concluding it does not work.
- Using rules to fix a spam problem that anti-spam settings should handle.

### Key ideas

- A mail flow rule inspects mail in transit with conditions and exceptions, then applies actions.
- Several conditions mean AND; several values in one condition mean OR.
- Rules run in priority order, 0 first; stopping processing ends the chain.
- Test in `Audit` or `AuditAndNotify` before `Enforce`, and allow 30 minutes for changes to apply.
- Rules affect mail in transit, not mail already in mailboxes.
- SPF, DKIM, DMARC and connectors decide whether other systems trust your mail.

### Key terms

- **Mail flow (transport) rule**: a condition and action applied to messages in transit.
- **Priority**: the order in which rules are evaluated, with 0 first.
- **Mode**: whether a rule is enforced or only tested.
- **Connector**: a defined route for mail to or from another system.
- **SPF, DKIM, DMARC**: DNS-based methods for proving a message really came from the domain.

## Lesson 5: Message trace

"I sent it an hour ago and they never got it" is one of the most common messages an email administrator receives. You cannot answer it by guessing, and you should not start by changing settings. **Message trace** is the tool that shows what Exchange Online actually did with a message, so you can say where it went and why. By the end of this lesson you should be able to run a trace, read its statuses and events, interpret a non-delivery report, and decide what to fix.

### What message trace records

Every message that enters Exchange Online gets a **message trace ID**, and each step it goes through is logged: it was received, it was checked for spam and malware, rules were applied, and it was delivered, deferred, or failed. A trace is a search of that log. You start from facts the user can give you: who sent it, who it was for, and roughly when. The more you narrow the search, the faster and clearer the result.

The search window is limited. Microsoft documents that Get-MessageTraceV2, the current PowerShell cmdlet, can look back 90 days, but returns only 10 days of data per query, so a long search is done in 10-day pieces. By default it returns the last 48 hours if you give no dates, and up to 1,000 results; `-ResultSize` raises that to at most 5,000, and the service accepts at most 100 queries in any five minutes. Timestamps in the output are in UTC, so if a user says "around 9 a.m." in another time zone, convert before you search or you will look at the wrong hour. The older `Get-MessageTrace` cmdlet is being replaced by the V2 versions, so use `Get-MessageTraceV2` and `Get-MessageTraceDetailV2` in new scripts. In the Exchange admin center the same tool is under Mail flow > Message trace.

### Reading the status

Each message in the results has a status.

| Status | Meaning |
| --- | --- |
| Delivered | Exchange handed the message to its destination |
| Pending | Delivery is in progress or is being retried |
| Failed | Delivery was attempted and failed |
| FilteredAsSpam | The message was marked as spam |
| Quarantined | The message was held by a security policy |
| Expanded | The message went to a group and was split to its members |
| GettingStatus | The status is not available yet |

"Delivered" needs care, because it is the status people trust most and the one that misleads most. It means Exchange delivered the message to the recipient's mailbox, or to the next system. If the recipient says they never saw it, it may be in their Junk Email folder, in a rule-created folder, or in a shared mailbox they have not opened. If the recipient is at another company, "Delivered" means it reached their mail server; what happened after that is in their system.

### Following one message in detail

The summary line is only the start. Open the details to see the events in order. A typical delivery shows the message received, a spam filter check, any transport rules that matched, and a final delivery event. Do not read every line equally. Read for the event where the story changes. A "Transport rule" event followed by a redirect tells you a rule moved the message; a "Fail" event includes an error code; a spam event with a verdict means the filter acted. The step that does not look like the others is your cause.

For failures, the sender also gets a **non-delivery report** (NDR), a bounce message with an enhanced status code. The first digit tells you the class: 4 means a temporary problem the system will retry, 5 means a permanent failure. Common codes in Exchange Online include:

| Code | Meaning | Usual cause |
| --- | --- | --- |
| 5.1.1 | Bad destination mailbox address | Typo, or the address does not exist |
| 5.1.10 | Recipient not found | The address is not in the directory |
| 5.7.1 | Delivery not authorised | The sender is not allowed to send to that recipient |
| 5.7.133 | Sender not authenticated for group | The group rejects mail from outside |
| 4.4.7 | Message expired | The message could not be delivered before it timed out |

Read the code before anything else. It usually names the cause, and each of these has a documented fix.

### Quarantine

Security features sit in front of every mailbox. Anti-phishing, anti-malware and spam policies can hold a message in **quarantine** instead of delivering it, which protects users but sometimes catches a message that was perfectly legitimate, such as an invoice with an unusual attachment. A trace shows the status Quarantined, but the message itself is in the Microsoft Defender portal, where an administrator can review it and release it to the recipient if it was a false positive. Users can sometimes do this themselves depending on the policy. Release only after you have looked at why it was held; releasing a real phishing message defeats the protection.

### Putting it together for Finance

Return to Contoso. Omar says suppliers sent invoices to `accounts@contoso.com` on Tuesday and nobody saw them. You trace by recipient address over those three days. Suppose the results show every message with status Delivered. Delivered to where? The detail shows a transport rule event with a redirect, so a rule sent each invoice to a mailbox that has nobody reading it. You now know the fix is in the rule list, not in the supplier's mail server. That is the value of tracing first: it separates "never arrived" from "arrived somewhere else".

### In practice

- In the Exchange admin center, open Mail flow > Message trace, choose Start a trace, and enter the sender, the recipient and a date range.
- From PowerShell, search by recipient and dates. `Get-MessageTraceV2` reads the log, and the results show each message's time, sender and status (remember times are in UTC):

```powershell
Get-MessageTraceV2 -RecipientAddress accounts@contoso.com `
    -StartDate (Get-Date).AddDays(-3) -EndDate (Get-Date) |
    Format-Table Received, SenderAddress, Status, Subject
```

- Read the events of one message. Use the trace ID and recipient from the first command:

```powershell
$m = Get-MessageTraceV2 -RecipientAddress accounts@contoso.com -SenderAddress supplier@fabrikam.com `
    -StartDate (Get-Date).AddDays(-3) -EndDate (Get-Date) | Select-Object -First 1
Get-MessageTraceDetailV2 -MessageTraceId $m.MessageTraceId -RecipientAddress $m.RecipientAddress
```

- To find failures only, add `-Status Failed`. If a message was quarantined, look in the Defender portal under Email & collaboration > Review > Quarantine.

### Common mistakes

- Searching a date range that is too narrow, longer than 10 days in one query, or in the wrong time zone.
- Stopping at "Delivered" when the recipient's own system filed it as junk. Delivered means Exchange handed it over.
- Ignoring the NDR code, which usually names the cause.
- Troubleshooting a rule without checking the trace to see whether the rule actually matched.

### Key ideas

- Message trace shows what Exchange did with a message: received, filtered, ruled, delivered or failed.
- Start with sender, recipient and a narrow date range; remember the output is in UTC.
- Get-MessageTraceV2 searches up to 90 days, 10 days per query.
- Status tells you the outcome; the events tell you the step where it changed.
- An NDR code names the cause; the first digit says temporary (4) or permanent (5).
- Quarantined messages are reviewed and released in the Defender portal.
- Always trace before changing rules or permissions.

### Key terms

- **Message trace**: a search that shows the path and outcome of an email.
- **Message trace ID**: the identifier Exchange gives each message it processes.
- **NDR**: a non-delivery report sent when a message fails.
- **Quarantine**: a holding area for messages blocked as suspicious.
- **Message ID**: the identifier in a message's header, set by the sender's system.
