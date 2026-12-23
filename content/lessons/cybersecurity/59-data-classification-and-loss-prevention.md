# Module 59: Data Classification and Loss Prevention

You cannot protect data you cannot name or find. **Data classification** gives each kind of information a label that says how sensitive it is and what rules apply. **Data loss prevention (DLP)** uses those labels to spot and stop sensitive data leaving where it should stay. This module covers why classification comes first, defining levels and owners, finding sensitive data, DLP controls, and retention, disposal and handling rules. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: Why data classification comes first

Picture a small company, Northwind Supplies, with 80 staff. Its file server holds the staff handbook, a price list that is already on the website, the payroll spreadsheets, a folder of customer contracts and a database of customer card payments. The security budget is limited. Should the payroll spreadsheet get the same protection as the price list? Obviously not, but the company can only treat them differently if someone has first decided which is which. That decision is classification. This lesson explains what it is, why every other data control depends on it, and how to start without drowning in work. You will be able to explain classification to a manager and choose a sensible first step.

### What classification is

**Data classification** means sorting information by how much harm it would cause if it were leaked, changed or lost, and then marking it with a label that says so. The label is not decoration. It drives decisions: who may see the data, where it may be stored, whether it must be encrypted, whether it may leave the company, and how long it is kept.

Without labels, protection is spread evenly or at random. Either the price list is locked down as tightly as payroll, which wastes effort and annoys staff, or payroll is as open as the price list, which is dangerous. Classification lets you put your effort where the damage would be greatest.

### Harm comes in three forms

In module 1 you met the CIA triad: confidentiality, integrity and availability. It helps to apply it to data. A loss of **confidentiality** is a leak, such as a customer list reaching a competitor. A loss of **integrity** is a silent change, such as someone altering the bank account number on a supplier invoice so payment goes to a fraudster. A loss of **availability** is data that cannot be reached, such as files encrypted by ransomware or a database deleted by mistake.

Most classification schemes concentrate on confidentiality, because leaks are what people fear. A good scheme also notes data that must stay accurate or available. Financial records and the stock database may not be secret at all, yet the business stops without them. Ask all three questions about each data set: what if it leaked, what if it were altered, what if it vanished? A supplier price file shows why: it may be harmless if leaked, yet costly if altered by a fraudster, so its integrity needs protection even though its confidentiality does not.

### Why laws and standards care

Classification is also how a company meets its legal duties, because the law treats some data specially. Privacy laws such as the EU and UK GDPR protect **personal data**, meaning information about an identifiable person, and give extra care to special categories such as health data. The Payment Card Industry Data Security Standard (PCI DSS) protects payment card data, and healthcare rules such as HIPAA in the United States protect health information. Data covered by a law or a standard like these is **regulated data**. You cannot protect it as the rules require until you know where it is, and finding out is the first step to compliance (module 79).

### Why it matters during an incident

Classification pays off most on the worst day. Suppose a laptop is stolen. The first question from management and from regulators is: what data was on it? If the company has a data map and labels, the answer is a short list. If it does not, the company must assume the worst, notify more people than necessary and spend weeks reconstructing what was stored (module 66). Knowing in advance is far cheaper than finding out under pressure. It also shapes the response itself: a stolen laptop that held only Internal files is a replacement order, while one that held Restricted payroll data starts a notification process with deadlines.

### Starting without trying to do everything

The most common failure is a project so large that it never produces a label. Begin with a question the business already understands: "If this file appeared on the internet tomorrow, what would happen?" For the Northwind press release, nothing. For the customer list, lost trust and perhaps a legal duty to tell customers. For payroll, harm to individuals and fines. Those answers are your first three levels.

Then start with the biggest data stores rather than every file: the main file shares, the HR system, the customer database and the cloud storage. Work outward from there. Keep the scheme small. Staff who face ten labels guess. Staff who face four usually choose correctly.

### In practice

You are asked to start classification at Northwind. Hold a one-hour session with the heads of finance, HR and sales. For each person, list the data sets they depend on and put the leak question to them. Write the answers in a simple list: data set, who uses it, what happens if it leaks, what happens if it is altered, what happens if it is lost. Use that list to propose levels (lesson 2), and take the proposal back to the same people for agreement. The result is a first, agreed, short list of the most important data, which is more useful than a perfect scheme that exists only on paper.

### Common mistakes

- Treating classification as an IT-only project. The business owns the data and understands its value (see lesson 2).
- Building a perfect scheme and never labelling a single file.
- Confusing classification with encryption. Classification decides what protection is needed; encryption (module 60) is one way to provide it.

### Key ideas

- Classification sorts information by the harm its loss, leak or change would cause, and labels it so rules can follow the label.
- It lets you spend protection where the risk is highest, instead of evenly or at random.
- Think through confidentiality, integrity and availability for each data set.
- Laws and standards protect personal, payment and health data, so you must know where they are.
- Start small, with the biggest data stores and a few labels, and agree it with the business.

### Key terms

- **Data classification**: labelling information by sensitivity and the protection it needs.
- **Personal data**: information about an identifiable person.
- **CIA triad**: confidentiality, integrity and availability.
- **Regulated data**: data covered by a law or standard, such as card data or health records.

## Lesson 2: Defining classification levels and owners

A scheme with the right idea but unclear words fails in daily use. If two people label the same spreadsheet differently, the labels mean nothing. This lesson shows how to choose levels, write each so that anyone can apply it, make someone accountable for each data set, and attach labels to files so the label travels with them. You will be able to design a four-level scheme, assign owners and explain the roles involved.

### Choosing the levels

A widely used scheme has four levels. **Public** data is safe to share with anyone, such as a published price list. **Internal** data is for staff and would cause only minor harm if it leaked, such as the staff handbook. **Confidential** data would harm the business or individuals if it leaked, such as customer contracts and finance reports, and access is limited to people who need it. **Restricted** data is the most sensitive: card numbers, health records, credentials and merger plans. Names vary between organisations, and government schemes use their own terms, but three or four levels are typical. More than that and people stop remembering the differences.

To decide which level a data set belongs in, rate the impact. The US standard FIPS 199 grades the impact of losing confidentiality, integrity or availability as low, moderate or high, which gives you a consistent way to compare. Payroll, for example, has a high confidentiality impact and a moderate availability impact, so it belongs at the top.

### What each label must contain

A level is only useful if three things are written down for it. The first is a **definition** with real examples from your own business, so staff can compare their file with the examples. The second is a set of **handling rules**: how the data may be stored, shared and destroyed (lesson 5). The third is a **default**, the label that applies when nobody has chosen one. The default matters because most data is never labelled by hand. Many organisations treat unlabelled data as Internal, and stricter ones treat it as Confidential. Choose deliberately. A related point is that a label is not permanent. A quarterly sales forecast is Restricted until the results are published and Public afterwards, so the owner should review labels when the data's circumstances change, and the scheme should say who is allowed to relabel it. Otherwise old data keeps expensive protection it no longer needs, and sensitive new data is wrongly treated like the old.

### Owners, custodians and users

Labels need people behind them. Each data set needs a **data owner**: a business person who is accountable for how it is classified and who may have access. The HR manager owns employee records. The sales director owns the customer list. The owner decides, for example, that the payroll folder is Restricted and that only three named people may open it.

The **data custodian** is usually IT. The custodian runs the systems that hold the data and applies the controls the owner decides on: setting the folder permissions, configuring backups, enabling encryption. Everyone else is a **user** who follows the handling rules. This split matters. If the security team becomes the owner of everyone's data, the people who understand the data's value are not the ones deciding about it, and the security team becomes a bottleneck for every access request.

### Labels that travel with the file

A label written only in a spreadsheet of policies is easy to ignore. Modern platforms let you attach the label to the file or email itself. In Microsoft 365, **sensitivity labels** from Microsoft Purview work this way. The label is stored in the file's metadata, so it stays with the content wherever it is saved, and it can trigger actions: encrypting the content, adding a header or watermark, or limiting who can open it. Microsoft's documentation says a user can apply a label by hand, a rule can apply one automatically, and a default label can cover unlabelled content. It also notes that, in practice, users cope poorly with more than about five main labels.

Policy (module 7) should say who may lower or remove a label, because an unrestricted right to downgrade defeats the scheme. Purview can require users to give a justification when they lower a label, and administrators can read these in the activity records. Reading those reasons also shows where the scheme confuses people, since many downgrades with the same excuse point to a definition that needs fixing.

### In practice

Put the scheme on one page. A short table is enough, and the same table can go in the staff handbook.

```text
Label         Example                          Who may access
Public        Published price list             Anyone
Internal      Staff handbook, org chart        All staff
Confidential  Customer contracts, finance      Named teams, need-to-know
Restricted    Card numbers, health, passwords  Named people only, logged
```

Then add an owner to every data store in your inventory, in the form "HR share, owner Dana Whitfield, Restricted". Link access to the label using the groups and access-control ideas from module 6, so that the Restricted folder is available only to a small group. Review membership of the group on a schedule, because people change roles and nobody remembers to remove them. Finally, test the scheme by giving five colleagues ten sample files each and checking whether they pick the same labels. Where they disagree, the definition is unclear, so rewrite it.

### Common mistakes

- Too many levels, or definitions so vague that two people label the same file differently.
- Having no owner, so nobody can approve access or decide what the label should be.
- Letting everyone downgrade a label with no check.

### Key ideas

- Three or four levels, each with a plain definition, real examples, handling rules and a default.
- Rate impact consistently, for example low, moderate or high as in FIPS 199.
- Business people own data and decide its classification. IT is the custodian and applies the controls.
- Sensitivity labels attach the level to the file so rules and protection travel with it.
- Control who may lower a label.

### Key terms

- **Data owner**: the business person accountable for a data set and its classification.
- **Data custodian**: the person or team that runs the systems holding the data.
- **Sensitivity label**: a tag attached to a file or message that shows its level.
- **Need-to-know**: access only for people who require it for their work.

## Lesson 3: Finding sensitive data

You cannot label what you cannot find, and most organisations hold more sensitive data, in more places, than anyone planned. An exported customer list ends up in a downloads folder, a manager keeps payroll in a personal cloud drive, and a developer copies the production database into a test system. This lesson explains how to discover where sensitive data lives, how scanning tools recognise it, and how to run discovery safely. You will be able to build a simple data map and explain the limits of scanning.

### Stores, flows and dark data

**Data discovery** is the work of finding where sensitive data is kept. The places to look include databases, file shares, laptops, email, cloud storage, software-as-a-service apps, backups, and test copies of production data. The output is a **data map**: a record of what data exists, where it lives, who owns it and how it moves.

Some of what you find is **dark data**, data that nobody knew was there and nobody uses, such as an old export, a forgotten spreadsheet or an abandoned shared folder. Dark data is the worst kind of risk, because it brings no business value and nobody is watching it. Typical sources are a departed employee's laptop backup, a project folder from a finished contract and a database copy made for a one-off test. When the company eventually finds such data, the owner is often unknown, so appoint one before deciding whether to keep or delete it. When it is stolen, the company finds out last.

Look at flows as well as stores, because data leaks while it moves. Information travels by email, file transfer, cloud sync, application programming interfaces (APIs), USB drives (module 17) and to suppliers (module 81). Each of these is a path through which it could leave. A data map that shows only where data sleeps, not where it travels, misses most of the ways it is lost.

### How tools recognise sensitive content

Discovery tools read content and compare it with patterns. For payment cards, a tool looks for sequences of 13 to 19 digits and then applies the **Luhn algorithm**, a simple checksum built into card numbers, to discard digit strings that cannot be real card numbers. This cuts false matches considerably. For national identity numbers, email addresses and other formats, the tool uses patterns that describe their shape. For anything else it uses keywords, such as "salary" or "diagnosis" near other signals.

Two more techniques exist. A **fingerprint** of a known document, such as a standard contract template, lets a tool find copies and close variants. A **trained classifier** is a model taught from examples to recognise a kind of document, such as a CV or a legal agreement, even when no fixed pattern exists.

No method is perfect. Pattern matching produces **false positives**, matches that are not sensitive. A 16-digit order number can look like a card number. A tool also produces false negatives, missing data it does not recognise, such as numbers split across table cells or stored inside an image. Because of this, scan results need human review, and a clean report does not prove the data is absent.

### Cloud makes sprawl easy

In the cloud, anyone with an account can create a storage container in a minute and copy data into it. Cloud providers offer their own discovery and classification services for the storage and databases they host (module 61), and these should be turned on. A misconfigured public storage bucket full of unlabelled data is one of the most common causes of reported leaks, so discovery in cloud accounts is a priority. Check each cloud account for storage that is open to the public internet and for data shared through links that anyone can use, and record who created each store so someone can answer for it.

### Running discovery safely

The discovery process itself handles sensitive data, so it needs care. Only scan systems you are authorised to scan. Approve the scan with the system owner first, because a scan can be heavy and may read content the scanner's operator should not see. Store the results as sensitive material, since a report that quotes matched card numbers is itself a leak. Prefer tools that show a masked sample instead of the full value.

Begin by interviewing owners, because people know about the big systems and can tell you what each holds, and then scan to find what they did not mention. Repeat the exercise regularly, since data moves and grows and a map drawn once goes out of date within months.

### In practice

A small defensive check on a share you administer shows the idea. This command searches text and CSV files under the finance share for sequences that look like 16-digit card numbers, and counts how many files contain at least one. The `-r` option searches folders recursively, `-l` prints only the names of matching files, `-E` enables extended regular expressions, and `--include` limits the search to the listed file types. The pattern matches four groups of four digits, optionally separated by a space or a hyphen. Run it only on systems you are authorised to scan, review hits by hand and treat the output as sensitive.

```bash
# Count text files on an approved share that contain a 16-digit pattern (review hits by hand)
grep -rlE '\b[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}\b' /srv/shares/finance --include='*.txt' --include='*.csv' | wc -l
```

A result of 12 means twelve files need a human look, not that twelve files hold card data. Open a sample, decide, and record each real finding in the data map with its owner. Compare the map with the asset inventory from module 47 to see which systems have not been examined at all.

### Common mistakes

- Scanning production data without approval, or saving the matched sensitive values in an unprotected report.
- Believing one scan is enough. Data moves and grows, so discovery is regular, not one-off.
- Ignoring backups, test environments and employee laptops.

### Key ideas

- Discovery finds where sensitive data is stored and how it flows, and produces a data map.
- Dark data is unknown, unused and unwatched, so it carries risk with no benefit.
- Tools use patterns (with checks such as Luhn), fingerprints and classifiers, and all of them make mistakes, so results need review.
- Cloud storage needs its own discovery and checks for public exposure.
- Scan only with authorisation, protect the results and repeat regularly.

### Key terms

- **Data discovery**: finding where sensitive data is stored.
- **Data map**: a record of what data exists, where it lives and how it moves.
- **Dark data**: data an organisation holds but does not know about or use.
- **False positive**: a match that is not actually sensitive data.

## Lesson 4: Data loss prevention controls

Labels and a data map tell you what is sensitive and where it is. They do not stop an employee emailing a spreadsheet of customer cards to the wrong address, uploading it to a personal cloud drive or copying it to a USB stick. Data loss prevention (DLP) is the set of controls that notice those actions and respond. This lesson explains where DLP looks, how a policy is built, why rollout should be gradual and what DLP cannot do. You will be able to design a first DLP policy and read an alert.

### Three states of data

DLP thinks about data in three states. **Data at rest** is stored, in files and databases. **Data in motion** is crossing a network, in email, web uploads and file transfers. **Data in use** is open on someone's computer, where it can be copied and pasted, printed, photographed from the screen or saved to a USB drive. Each state needs a different place to put the control. A single rule such as no Restricted data on removable media affects only data in use, while a rule about outbound email affects only data in motion, so a complete design asks which state each risky action involves. For instance, printing a Restricted file is data in use, uploading it to a personal drive is data in motion, and leaving a copy on an old file server is data at rest, and each needs its own rule.

### Where DLP runs

**Endpoint DLP** is an agent on laptops and desktops. It can see data in use, so it controls USB storage, printing, copying to a cloud folder and uploads from the browser. **Network DLP** sits at a gateway, such as the email gateway or the web proxy (modules 18 and 28), and inspects data in motion as it leaves. **Cloud DLP** works inside software-as-a-service apps and cloud storage, often through a **cloud access security broker (CASB)**, a control point between users and cloud apps, or through the platform's own policy engine. A mature set-up uses more than one, because a user who is blocked by one route will often try another.

### Anatomy of a policy

A DLP policy answers three questions. What is the data? Conditions describe it by content pattern, by label (a Restricted label is a strong signal), by source and by the user or group involved. Where is it going? Conditions also describe the destination: an external email domain, a personal cloud service, removable media. What should happen? The **action** can be to log only, warn the user, require a business justification, block, quarantine or encrypt.

For example, one policy might say: if an email contains three or more card-like numbers, or carries the Restricted label, and the recipient is outside the company, then block it and notify the sender and the security team.

### Roll out in stages

The most common DLP failure is switching straight to blocking. The first draft of any rule matches things that are perfectly legitimate, such as the finance team sending remittance data to the bank, and blocking them stops real work. People then find ways around DLP, which makes things worse.

Roll out in three stages. In **monitor mode** the policy logs matches and does nothing else, and you review the results with data owners to learn what normal looks like. In the second stage you **warn**: the user sees a message and may continue with a justification. Only when false positives are low do you move to **block**. Add exceptions with an expiry date and a named approver, such as an approved partner domain.

### What DLP cannot do

DLP is helpful, not complete. It cannot read data an attacker has encrypted before sending. It misses a photograph of a screen. It struggles with insiders who know how the rules work and split data into small pieces. Treat it as one layer next to access control, logging (module 30), staff awareness (module 80) and the insider threat measures from module 9.

DLP alerts are security events. Send them to the SIEM (module 34) and agree who triages them (module 42). When an alert concerns a member of staff, involve HR and the data owner before anyone acts. Also be careful about scope. Reading staff messages more widely than your policy and privacy law allow creates legal problems of its own, so define what is inspected and tell staff (module 79).

### In practice

Pick two or three high-value cases to begin with: card numbers or personal data in outbound email, uploads of Restricted files to personal cloud storage, and copying Restricted files to USB. Run each in monitor mode for a few weeks. Review the matches with the data owners, tune the patterns and add the approved exceptions.

When an alert fires, read it field by field. This simplified example shows what a good one contains:

```text
2026-03-04T10:12:45Z  DLP  policy=Outbound-Card-Data  user=a.khan
action=BLOCK  channel=email  recipient=someone@example.net
match=3 card-like numbers  source_ip=192.0.2.44  label=Restricted
```

It tells you when it happened, which policy fired, who sent it, what the system did, how the data left, where it was going and what it matched. The action is BLOCK, so the data did not leave, but you still need to find out why a user tried to send three card numbers outside the company. It could be a mistake, a process nobody has documented, or something worse. Contact the user's manager, and tell the user plainly when and why something was blocked and how to obtain an approved exception. Record the outcome of every alert, even a false positive, because the pattern across many alerts shows which rule needs tuning and which team needs a clearer process. If a rule produces mostly false alarms, analysts stop reading it, which is how a real leak gets missed.

### Common mistakes

- Turning on blocking before tuning, creating a flood of complaints and exceptions.
- Watching only email and forgetting cloud uploads and removable media.
- Collecting DLP alerts that nobody reads.
- Reading staff content more widely than policy and privacy law allow. Define scope and tell staff (module 79).

### Key ideas

- DLP inspects data at rest, in motion and in use, using endpoint, network and cloud controls together.
- A policy joins conditions (content, label, destination, user) to an action (log, warn, justify, block, quarantine, encrypt).
- Start in monitor mode, tune with data owners, then warn, then block.
- DLP misses encrypted data, screen photos and informed insiders, so it supports other controls.
- Route alerts to someone who reads them, and respect privacy limits.

### Key terms

- **DLP**: data loss prevention, controls that detect and stop sensitive data leaving.
- **Data at rest / in motion / in use**: stored, travelling, or open for use.
- **CASB**: cloud access security broker, a control point for cloud app use.
- **Monitor mode**: a policy that logs matches without blocking.

## Lesson 5: Retention, disposal and handling rules

Protecting data while you use it is only part of the job. Data that is kept forever can be stolen forever, and data that is thrown away carelessly can be recovered from a skip or a resold laptop. This lesson explains the rules that cover the whole life of data: how each label is handled, how long records are kept, how deletion can be paused and how storage is destroyed so the contents cannot come back. You will be able to write a one-page handling guide and choose a disposal method for common media.

### Handling rules: what each label requires

A **handling rule** states, for one label, what is allowed at every stage. It covers how the data may be stored, shared, sent, printed, copied and marked. For example, Restricted data is encrypted at rest and in transit (module 60), shared only with named people, never sent to a personal email address, and every access is logged. Confidential data may be shared inside the company on a need-to-know basis. Internal data stays on company systems. Public data needs approval before publication.

The test of a good handling guide is speed: a member of staff should be able to answer "can I email this to my own address to work on at home?" in seconds. If the answer needs a meeting, the rules are too complicated and people will improvise.

### Retention: how long to keep it

A **retention schedule** says how long each kind of record is kept, based on legal, regulatory and business needs. Some records must be kept for set periods, such as payroll and tax records and certain security logs. At the same time, many privacy laws, including the GDPR's storage limitation principle, say personal data must not be kept longer than needed for its purpose. So the schedule has a minimum and a maximum: keep what you must, and delete what you no longer have a reason to hold.

Keeping everything "just in case" feels safe and is not. Every extra year of old customer records is more data that a breach exposes, more to search when a request arrives, and more to produce in a legal dispute. Agree the periods with the data owner and with legal or compliance staff, write them down and publish them.

### Legal holds

Sometimes deletion must stop. A **legal hold** pauses deletion of data that may be relevant to an investigation or a lawsuit, however old it is. Retention schedules must allow for it, because automatically deleting records after they have been put on hold can be treated as destroying evidence. The hold is lifted only when legal staff say so. In practice the legal team sends a notice naming the people, systems and date range involved, and IT then suspends automatic deletion for those mailboxes and folders, including in backups where relevant. Keep a record of when each hold started and ended, because you may have to show that nothing relevant was deleted in between.

### Disposal: making data really gone

Deleting a file normally removes the pointer to it, not the contents, which stay on the disk until overwritten. So disposal has its own methods, chosen by the label.

For paper, use cross-cut shredding or a secure collection service. For electronic media, NIST Special Publication 800-88, the US guide on media sanitisation (its current revision is Revision 2, published in 2025), describes **sanitisation** in terms of how hard recovery is made. The established categories are clear, which overwrites data using normal commands, purge, which uses stronger methods so that even laboratory recovery is infeasible, and destroy, which physically ruins the media. The right level depends on how sensitive the data is and what happens to the device afterwards: a laptop returning to a lessor needs more than one headed for secure destruction anyway.

For encrypted drives, **cryptographic erase** destroys the encryption keys, which makes the stored data unreadable instantly, and it is a recognised sanitisation method where the product supports it properly. This is one reason to enable full-disk encryption (module 60) from the start. It also suits cloud storage and solid-state drives, where overwriting individual files is unreliable, because you only have to destroy the key rather than reach every physical block.

### Copies and backups

Disposal covers every copy. If a customer's record is deleted from the live system but remains in a year of backups (module 65), a copy of it lives on. Plan for this by giving backups their own retention period and by being able to explain what happens to deleted data in them. Other places data is forgotten include leavers, supplier contracts and decommissioned systems, so put data return and deletion steps in the checklists for each of these (module 81).

### In practice

Write one page with one short section per label covering store, share, send, print, keep and destroy. Give it to a new member of staff and ask them to use it to answer three questions. Where they hesitate, improve the page.

On a Linux system, `shred` overwrites a file so its old contents are harder to recover. The `-u` option removes the file afterwards and `-n 3` sets three overwrite passes. It is unreliable on solid-state drives and on journalled or copy-on-write filesystems, which may keep old data blocks elsewhere, so for those use full-disk encryption together with the device's secure erase or cryptographic erase.

```bash
# Overwrite one file then remove it (works best on traditional hard disks, not SSDs)
shred -u -n 3 old-export.csv
```

For Restricted media keep a **destruction record**: what was destroyed, when, by which method and by whom. If a laptop comes back from a leaver, wipe it with an approved method before it is reissued or sold.

### Common mistakes

- Keeping everything "just in case", which enlarges the damage of any breach.
- Deleting data on a legal hold, or deleting records you are legally required to keep.
- Handing back leased laptops or disks, or recycling them, without sanitising them first.
- Writing rules nobody can follow in daily work, so they are ignored.

### Key ideas

- Handling rules say what each label requires for storing, sharing, printing and keeping data, and must be quick to apply.
- A retention schedule sets minimum and maximum periods, and a legal hold pauses deletion.
- Deleting a file does not erase it, so disposal uses sanitisation matched to the sensitivity of the data and the fate of the device.
- Cryptographic erase destroys keys on encrypted storage.
- Backups and copies must follow the same rules, and a destruction record proves what was done.

### Key terms

- **Handling rule**: what a label requires for storing, sharing, printing and disposing of data.
- **Retention schedule**: how long each kind of record must or may be kept.
- **Legal hold**: a pause on deletion for legal reasons.
- **Sanitisation**: making data on media unrecoverable (clear, purge or destroy).
- **Cryptographic erase**: destroying the encryption keys so the data is unreadable.
