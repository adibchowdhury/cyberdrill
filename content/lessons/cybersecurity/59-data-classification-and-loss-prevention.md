# Module 59: Data Classification and Loss Prevention

You cannot protect data you cannot name or find. **Data classification** gives each kind of information a label that says how sensitive it is and what rules apply. **Data loss prevention (DLP)** uses those labels to spot and stop sensitive data leaving where it should stay. This module covers why classification comes first, defining levels and owners, finding sensitive data, DLP controls, and retention, disposal and handling rules. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: Why data classification comes first

Every control in this phase of the path, from access rules to encryption, depends on knowing which data matters most.

### Key ideas
- **Data classification** is sorting information by how much harm its loss, leak or change would cause, then labelling it. The label drives decisions: who may see it, where it may be stored, whether it must be encrypted, and how long it is kept.
- Without it, security money is spread evenly. Public marketing text gets the same protection as payroll files, or the payroll files get less than they need. Classification lets you spend effort where the risk is.
- It follows the **CIA triad** from module 1. Loss of confidentiality (a leak), integrity (silent changes) and availability (data lost or locked) can each hurt differently. Most schemes focus on confidentiality, but a good one also notes data that must stay accurate or available, such as financial records.
- Laws and standards expect it. Privacy laws such as the EU and UK GDPR protect **personal data**, and give extra care to special categories such as health data. PCI DSS protects payment card data. Healthcare rules such as HIPAA in the US protect health information. Knowing where regulated data lives is the first step to meeting them (module 79).
- Classification is also a breach-response tool. After an incident, the first question is "what data was on that system?". If nobody knows, the organisation must assume the worst (module 66).

### In practice
- Start from an example the business understands. Ask: "If this file appeared on the internet tomorrow, what would happen?" A press release: nothing. A customer list: lost trust and possibly a legal duty to notify. Payroll: harm to individuals and fines.
- Do not try to classify everything at once. Begin with the main data stores (file shares, the HR system, the customer database, cloud storage) and work outward.
- Keep it simple. Staff who face ten labels will guess; staff who face four will usually get it right.

### Common mistakes
- Treating classification as an IT-only project. The business owns the data and understands its value (see lesson 2).
- Building a perfect scheme and never labelling a single file.
- Confusing classification with encryption. Classification decides what protection is needed; encryption (module 60) is one way to provide it.

### Key terms
- **Data classification**: labelling information by sensitivity and the protection it needs.
- **Personal data**: information about an identifiable person.
- **CIA triad**: confidentiality, integrity and availability.
- **Regulated data**: data covered by a law or standard, such as card data or health records.

## Lesson 2: Defining classification levels and owners

A classification scheme is a short list of labels, each with a plain-language meaning and a rule.

### Key ideas
- A common four-level scheme: **Public** (safe to share with anyone), **Internal** (for staff; harm is minor if leaked), **Confidential** (harm to the business or individuals if leaked; need-to-know access) and **Restricted** (the most sensitive: card data, health data, credentials, merger plans). Names vary; three to four levels is typical. Government schemes use their own terms.
- Each label needs three things written down: a **definition** with real examples, **handling rules** (lesson 5) and a **default**. Choose the default carefully: unlabelled data is usually treated as Internal, or as Confidential in stricter organisations.
- Every data set needs a **data owner**: a business person accountable for its classification and who may access it (for example, the HR manager owns employee records). The **data custodian** (often IT) runs the systems and applies the controls the owner decides. Users follow the handling rules. Do not make the security team the owner of everyone's data.
- Rate data by impact. The US standard FIPS 199 grades the impact of losing confidentiality, integrity or availability as low, moderate or high, which is a useful way to decide between levels.
- Labels can be **automatic** or **manual**. Microsoft Purview sensitivity labels and similar tools in other platforms let a user or a rule attach a label that travels with a file or email and can trigger encryption or markings. Policy (module 7) should say who may change or lower a label.

### In practice
- A simple table the whole company can read:

```text
Label         Example                          Who may access
Public        Published price list             Anyone
Internal      Staff handbook, org chart        All staff
Confidential  Customer contracts, finance      Named teams, need-to-know
Restricted    Card numbers, health, passwords  Named people only, logged
```

- Add the owner to each data store in the inventory: "HR share, owner Dana Whitfield, Restricted".
- Tie access to the label using groups and the access control ideas from module 6, and review membership on a schedule.

### Common mistakes
- Too many levels, or definitions so vague that two people label the same file differently.
- Having no owner, so nobody can approve access or decide what the label should be.
- Letting everyone downgrade a label with no check.

### Key terms
- **Data owner**: the business person accountable for a data set and its classification.
- **Data custodian**: the person or team that runs the systems holding the data.
- **Sensitivity label**: a tag attached to a file or message that shows its level.
- **Need-to-know**: access only for people who require it for their work.

## Lesson 3: Finding sensitive data

Most organisations hold more sensitive data than they think, in more places than anyone planned.

### Key ideas
- **Data discovery** means finding where sensitive data lives: databases, file shares, laptops, email, cloud storage, SaaS apps, backups, and test copies of production data. Building a **data map** (what data, where, who owns it, how it flows) is the output.
- **Dark data** is data nobody knows is there, such as old exports, forgotten spreadsheets and shared folders. It carries risk with no business value.
- Discovery tools scan content for patterns. Examples: card numbers (checked with the **Luhn** algorithm to reduce false matches), national identity numbers, email addresses, and keywords. They can also use **fingerprints** of known documents and trained classifiers. Pattern matching creates **false positives**, so results need human review.
- Look at flows as well as stores. Data moves by email, file transfer, cloud sync, APIs, USB drives (module 17) and to suppliers (module 81). Each path is a place it could leak.
- Cloud services make sprawl easy. Cloud providers offer discovery and classification services for their storage and databases (module 61), and a misconfigured public storage bucket is a classic source of leaks.

### In practice
- Interview owners first, then scan. People know about the big systems; scans find the surprises.
- A small defensive scan of a share you administer, looking for card-like numbers in text files, shows the idea. Only run this on systems you are authorised to scan, and handle the results as sensitive:

```bash
# Count text files on an approved share that contain a 16-digit pattern (review hits by hand)
grep -rlE '\b[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}\b' /srv/shares/finance --include='*.txt' --include='*.csv' | wc -l
```

- Record each store in the data map and compare it with the asset inventory from module 47.

### Common mistakes
- Scanning production data without approval, or saving the matched sensitive values in an unprotected report.
- Believing one scan is enough. Data moves and grows, so discovery is regular, not one-off.
- Ignoring backups, test environments and employee laptops.

### Key terms
- **Data discovery**: finding where sensitive data is stored.
- **Data map**: a record of what data exists, where it lives and how it moves.
- **Dark data**: data an organisation holds but does not know about or use.
- **False positive**: a match that is not actually sensitive data.

## Lesson 4: Data loss prevention controls

DLP turns the labels into controls that notice and stop sensitive data leaving.

### Key ideas
- **DLP** inspects data in three states. **Data at rest** is stored (files, databases). **Data in motion** crosses a network (email, web uploads, file transfer). **Data in use** is open on an endpoint (copy and paste, print, screenshot, save to USB).
- Where DLP runs: **endpoint DLP** (an agent on laptops, controlling USB, printing and uploads), **network DLP** (at the web gateway or email gateway, module 18 and 28), and **cloud DLP** (inside SaaS and cloud storage, often through a CASB or the platform's own policies).
- A DLP policy has **conditions** (content patterns, labels, destinations, user groups) and **actions**: log only, warn the user, require a business justification, block, quarantine or encrypt.
- Roll out in stages: first **monitor** only, then **warn**, then **block** once false positives are under control. Starting in block mode stops legitimate work and teaches staff to find ways around it.
- DLP is not a complete defence. It struggles with data an attacker has encrypted, with photographs of a screen, and with insiders who know the rules. Pair it with access control, logging (module 30), awareness (module 80) and the insider threat ideas from module 9.
- DLP alerts are security events. Route them to the SIEM (module 34) and agree who triages them (module 42), with HR and the data owner involved for staff cases.

### In practice
- Pick two or three high-value cases first: card numbers or personal data in outbound email, uploads of Restricted files to personal cloud storage, and copying Restricted files to USB.
- Review the first weeks of monitor-mode results with data owners. Tune the rules: exclude approved partners, add exceptions with an expiry and a named approver.
- A sample alert, reduced to its essentials:

```text
2026-03-04T10:12:45Z  DLP  policy=Outbound-Card-Data  user=a.khan
action=BLOCK  channel=email  recipient=someone@example.net
match=3 card-like numbers  source_ip=192.0.2.44  label=Restricted
```

- Tell users clearly when and why something was blocked, and how to get an approved exception.

### Common mistakes
- Turning on blocking before tuning, creating a flood of complaints and exceptions.
- Watching only email and forgetting cloud uploads and removable media.
- Collecting DLP alerts that nobody reads.
- Reading staff content more widely than policy and privacy law allow. Define scope and tell staff (module 79).

### Key terms
- **DLP**: data loss prevention, controls that detect and stop sensitive data leaving.
- **Data at rest / in motion / in use**: stored, travelling, or open for use.
- **CASB**: cloud access security broker, a control point for cloud app use.
- **Monitor mode**: a policy that logs matches without blocking.

## Lesson 5: Retention, disposal and handling rules

Data kept forever is data that can be stolen forever. Rules decide how long to keep it, how to treat it, and how to destroy it.

### Key ideas
- **Handling rules** say what each label requires through its life: how it may be stored, shared, transmitted, printed and labelled. Typical examples: Restricted data is encrypted at rest and in transit (module 60), shared only with named people, never sent to personal email, and every access logged. Internal data stays inside company systems. Public data needs approval before publication.
- A **retention schedule** says how long each kind of record is kept, based on legal, regulatory and business needs. Payroll, tax and some security logs must be kept for set periods. Many privacy laws, including the GDPR's storage limitation principle, say personal data must not be kept longer than needed.
- A **legal hold** pauses deletion for data relevant to an investigation or lawsuit. Retention schedules must allow for it.
- **Disposal** must match the label. Paper: cross-cut shredding or secure collection. Media: NIST SP 800-88 describes **sanitisation** as clear, purge or destroy, depending on the sensitivity and what happens to the device next. Encrypted drives can be sanitised by destroying the keys (**cryptographic erase**) where the product supports it. Deleting a file normally does not remove its contents from the disk.
- Backups (module 65) and copies must follow the same rules, or deleted data lives on in them. Plan for it.
- Leavers, supplier contracts and decommissioned systems are the usual points where data is forgotten. Include them in checklists (module 81).

### In practice
- Write one page, one section per label: store, share, send, print, keep, destroy. A reader should answer "can I email this to my own address?" in seconds.
- On Linux, `shred` can overwrite a file, but it is unreliable on SSDs and journalled or copy-on-write filesystems, so use full-disk encryption and the device's secure erase or cryptographic erase for those:

```bash
# Overwrite one file then remove it (works best on traditional hard disks, not SSDs)
shred -u -n 3 old-export.csv
```

- Keep a **destruction record** for Restricted media: what, when, method and who.
- Agree retention periods with the data owner and legal or compliance staff, and put the schedule where staff can find it.

### Common mistakes
- Keeping everything "just in case", which enlarges the damage of any breach.
- Deleting data on a legal hold, or deleting records you are legally required to keep.
- Handing back leased laptops or disks, or recycling them, without sanitising them first.
- Writing rules nobody can follow in daily work, so they are ignored.

### Key terms
- **Handling rule**: what a label requires for storing, sharing, printing and disposing of data.
- **Retention schedule**: how long each kind of record must or may be kept.
- **Legal hold**: a pause on deletion for legal reasons.
- **Sanitisation**: making data on media unrecoverable (clear, purge or destroy).
- **Cryptographic erase**: destroying the encryption keys so the data is unreadable.
