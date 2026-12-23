# Module 97: Asset Management

You cannot patch, secure, license or replace what you do not know you have. Asset management is the practice of keeping an accurate record of the hardware, software and licenses an organization owns, who is responsible for each, and when each should be retired. This module teaches how to build a hardware inventory, a software inventory, compare installs to licenses, record items in a configuration management database, and plan the full lifecycle of an asset.

The lessons follow one small company, Contoso Dental, which has about 120 staff, two offices, a few dozen servers and a mix of laptops and desktops. On your first week you are asked a question that sounds simple: how many computers do we have, what is on them and which ones are due for replacement? Nobody can answer it, and this module is about being able to.

## Lesson 1: Hardware inventory

A **hardware inventory** is a list of every physical and virtual device the organization owns, with enough detail to identify it, find it and support it. It matters because every other IT job depends on it. A security team cannot say which machines are missing a critical patch if it does not know which machines exist. Finance cannot budget for replacements without ages. A help desk cannot send a technician to a laptop whose location is unknown. By the end of this lesson you should be able to build an inventory from several sources, collect technical details with PowerShell and decide what to do with the differences you find.

### Where the list comes from

The tempting way to start is to ask people what they have, or to open the last spreadsheet. Both will be wrong, because people forget, spreadsheets age and devices are bought and moved without telling IT. A better starting point is what is actually on the network. Active Directory has a computer account for each domain-joined machine. The DHCP server holds a lease for each device that has asked for an address. Switches keep tables of the hardware (MAC) addresses they have seen on each port, and an endpoint management console such as Microsoft Intune lists the devices it manages.

No single source is complete. A laptop at an employee's home appears in Intune but not in the office switch tables. A server that has been switched off for the weekend has a computer account but no current lease. A printer has a lease but no account. So combine the sources and treat the differences as the interesting part. Compare discovery against purchase records: a device that was bought but never seen on the network may be sitting in a cupboard, lost or unused, and a device that is seen but was never bought may be a personal machine or an unauthorized one that deserves a question.

### What to record for each device

Decide the fields once and use them for everything, so that records can be compared. A good starting set is the **asset tag** (a unique label that the organization sticks on the device), the serial number, make and model, type, location, the **owner or assigned user**, the purchase date, the warranty end date and a status such as in use, in stock or retired.

The identifier deserves attention. It must be **unique and permanent**. A hostname is a poor choice because names are reused when a laptop is replaced, so "DENT-LT-042" might mean three different machines over five years. A serial number or an asset tag does not change. Use one of them as the key that ties every record to one physical or virtual device.

Decide what is in scope too. Virtual machines are assets and so are network devices, printers and mobile phones, even though they are collected in different ways. If you leave them out, say so in the document; otherwise the list gives a false impression of completeness.

Think about who will read the inventory, because that decides how much detail is worth collecting. The help desk wants the user, location and model. The security team wants the operating system version and whether the machine is managed. Finance wants the purchase date and cost. If the inventory is built for one reader, the others will keep their own lists, and you will end up with three inventories that disagree. It is better to agree the fields with all three before you start collecting, and to accept that a few fields, such as the location of a laptop that travels, will always be approximate.

### Collecting details with PowerShell

Windows can describe most of the technical fields itself. It does this through **CIM**, the Common Information Model, a standard way of exposing management data as classes, such as one that describes the computer system, one for the BIOS and one for the operating system. PowerShell reads these with `Get-CimInstance`. You name the class, and the result is an object whose properties you can select. The same command can be pointed at another computer, which is what makes it useful for inventories: one script, many machines.

An inventory is not a one-off project. Devices arrive and leave every week, so schedule the collection and compare each run with the previous one. New entries show what arrived, and missing entries show what left, failed or was stolen.

### In practice

On a single computer, three queries give you the basics:

```powershell
Get-CimInstance Win32_ComputerSystem | Select-Object Name, Manufacturer, Model, TotalPhysicalMemory
Get-CimInstance Win32_BIOS | Select-Object SerialNumber, SMBIOSBIOSVersion
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, InstallDate
```

`Win32_ComputerSystem` returns the name, maker, model and installed memory in bytes. `Win32_BIOS` holds the serial number, which is usually the best permanent identifier for a laptop, along with the firmware version. `Win32_OperatingSystem` tells you which Windows edition and version is installed and when. Run the three on one machine first, so you know what the output looks like before you run them on a hundred.

To collect from every computer listed in Active Directory and save the result, use the ActiveDirectory module together with remote access to each machine:

```powershell
$names = (Get-ADComputer -Filter * ).Name
Get-CimInstance Win32_BIOS -ComputerName $names -ErrorAction SilentlyContinue |
  Select-Object PSComputerName, SerialNumber |
  Export-Csv .\hardware.csv -NoTypeInformation
```

The first line gets the name of every computer account. The second sends the BIOS query to each of them. `-ErrorAction SilentlyContinue` means computers that are switched off or unreachable are skipped without stopping the script, and `PSComputerName` shows which computer each row came from. The result goes into a CSV file that can be opened in a spreadsheet. The computers that are missing from the file are your first list to investigate, and you should look into them before concluding they are gone.

Now compare the file with the purchase list. At Contoso Dental, 118 laptops were bought over four years but the file shows 109. Nine machines are unaccounted for, and each one is a question: still in a drawer, with a leaver, or lost?

Also look for stale computer accounts, which are accounts that have not signed in for months. They are good candidates for retirement, but check with their owners before removing anything, because an account that is quiet may belong to a seasonal machine.

Data quality needs a routine as well. When the collection script runs and a machine reports a serial number that matches a different record, or reports nothing at all, someone has to look. Duplicated serial numbers often mean a motherboard was swapped, and blank ones often mean a virtual machine or a vendor that does not fill in the field. Write down what your team does with each kind of surprise, so that the answer does not depend on who happens to be on duty.

### Common mistakes

- Relying on one source, so powered-off or off-site devices are missed.
- Using the hostname as the only identifier.
- Collecting once and never updating.
- Leaving out virtual machines, switches and printers without saying so.
- Removing stale accounts before asking their owners.

### Key ideas

- A hardware inventory is the foundation for patching, security, budgeting and support.
- Start from the network and management systems, then compare with purchase records and investigate the differences.
- Record the same fields for every device, keyed on an identifier that never changes, such as an asset tag or serial number.
- CIM, read with `Get-CimInstance`, gives most technical fields and can query many computers at once.
- Repeat the collection on a schedule and compare it with the last run.

### Key terms

- **Asset tag**: a unique label assigned by the organization.
- **Inventory**: a structured list of assets and their attributes.
- **Discovery**: finding assets by scanning or querying systems.
- **CIM**: a standard model for management data that Windows exposes.
- **MAC address**: the hardware address of a network interface, seen by switches.

## Lesson 2: Software inventory

Knowing the machines is half the picture. A laptop is useful or risky depending on what is installed on it. A **software inventory** records which applications and versions are installed on which devices. It serves three purposes. For security, it tells you what needs patching: when a vulnerability in a PDF reader is announced, you need to know within the hour which machines have it. For licensing, it tells you what you owe. For cost, it shows what you are paying for and nobody uses. This lesson explains where Windows keeps this information, how to read it safely and how to turn a messy list into something you can act on.

### Where installed software is recorded

There is no single list of installed programs on Windows. Traditional desktop programs write an entry under the **Uninstall registry keys**, which is where "Apps and features" gets its list. A 32-bit program on a 64-bit Windows system writes to a separate branch of the registry, under `WOW6432Node`, so a script that reads only one location misses some software. Apps from the Microsoft Store are tracked separately, and packages installed with a manager such as winget have their own record. Portable programs that need no installation leave no trace at all.

So any inventory is a best effort, and the honest approach is to say which sources it covers. Central tools such as Microsoft Intune and Configuration Manager collect this for you from every managed device, and third-party discovery tools do the same. A script is a good fit for a small environment or for checking what a tool reports.

### A trap to avoid

Many older guides suggest `Get-CimInstance Win32_Product` to list installed software. Do not use it for inventory. It is slow, and reading it makes Windows Installer check every package it knows about for consistency, which can start repairs or reconfigure applications as a side effect. An inventory that changes the machines it examines is not acceptable. Read the registry instead.

The cost of the trap is easy to underestimate. On a server that hosts a database, a "harmless" read-only inventory run that triggers Windows Installer repairs can cause a brief outage or a changed configuration, and the person who ran it will not connect the two. Microsoft documents this behaviour of the class, which is why the registry approach is the standard one.

### Cleaning the data

Raw output is messy. What you want to count as one product often appears under several names: "Adobe Acrobat Reader DC", "Acrobat Reader" and "Adobe Reader" may all be the same thing. If you count them separately, you will think you have three small installations instead of one large one. **Normalization** means settling on one name and version format for each product and mapping the variants onto it, usually with a small lookup table that grows over time.

For each record, keep the **name, version, publisher and install date** and tie it to the device it came from. Without the device, you can say how many copies exist, but not where to go to fix them.

### What to look for

Once the data is clean, ask three questions. Is there **unapproved software**, installed without authorization? Is there software at **end of life**, where the vendor no longer provides security updates? Is there duplication, such as two different PDF readers on every machine? Unapproved software is a security and legal risk. End-of-life software is an unpatched hole. Duplicates are wasted money and extra work. Remember that servers have software too: roles, databases and services belong in the inventory, and a forgotten database engine on an old server is often more dangerous than a desktop application.

Keep in mind that inventory data ages quickly. A report that was right in March is wrong by June because people install things, updates change version numbers and machines are rebuilt. For that reason the best inventories are collected automatically on a schedule, stored with dates, and compared month to month. The comparison is where you find new software that appeared without a request, which is the earliest sign of someone working around a rule.

Servers deserve a separate pass, because their software is installed by roles and by administrators who rarely use the Apps list. On a server, also record which roles and features are installed, which database engines and web servers run and which services start automatically. A file server that quietly became a print server and a web host is a different risk from the one in your records.

### In practice

This script reads installed programs from both registry locations on the local machine:

```powershell
$paths = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
         'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
Get-ItemProperty $paths |
  Where-Object DisplayName |
  Select-Object DisplayName, DisplayVersion, Publisher, InstallDate |
  Sort-Object DisplayName
```

The first line lists both locations, the 64-bit one and the 32-bit one. `Get-ItemProperty` reads the values stored under each entry. `Where-Object DisplayName` keeps only entries that have a name, because the registry also holds helper entries that are not programs. The last two lines choose the useful columns and sort them.

To run this on many machines, wrap it in `Invoke-Command -ComputerName` and add the computer name to each row before exporting everything to one CSV. Then summarize the combined file to see how many copies of each product and version you have:

```powershell
Import-Csv .\software.csv | Group-Object DisplayName, DisplayVersion |
  Sort-Object Count -Descending | Select-Object Count, Name -First 20
```

`Group-Object` collects rows with the same name and version and counts them, so the output is a top-twenty list. At Contoso Dental, a report like this might show that 41 laptops still run an old 7-Zip version and 6 have a trial of a video editor nobody approved. These are concrete jobs: update the first, ask about the second.

Anything out of vendor support should go to its owner with a deadline for replacing or removing it.

### Common mistakes

- Using `Win32_Product` for inventory.
- Counting only 64-bit entries and missing the 32-bit registry path.
- Not normalizing names, so reports show the same product three times.
- Ignoring portable apps and browser extensions without noting the gap.
- Collecting lists with no device name attached.

### Key ideas

- A software inventory supports patching, licensing and cost control.
- Windows keeps installed software in several places, so state which ones your inventory covers.
- Read the Uninstall registry keys in both 64-bit and 32-bit locations, and never use `Win32_Product`.
- Normalize product names, and keep name, version, publisher, install date and device for each record.
- Look for unapproved, end-of-life and duplicate software, on servers as well as desktops.

### Key terms

- **Software inventory**: a list of installed applications and versions.
- **Normalization**: making equivalent names and versions consistent.
- **End of life**: the date after which a vendor stops providing updates.
- **Unapproved software**: software installed without authorization.
- **Registry**: the database where Windows and programs store settings.

## Lesson 3: Licensing

Suppose the software inventory shows 31 copies of a diagramming tool, and nobody can say whether you have the right to use 31. Software is not bought; the right to use it is. A **license** is the agreement that defines what you may do, on how many devices or for how many people and for how long. Using more than you own is a compliance risk and can lead to vendor audits, back payments and penalties. Using less than you own is waste. This lesson explains the main license models, how to compare what you own with what you use and what to do with the answer. It is not legal advice: license terms are contracts, and complex cases need the vendor or a licensing specialist.

### How software is licensed

A few models cover most of what you will meet. A **per-device** license covers one computer, whoever uses it. A **per-user** license follows a person across their devices. A **per-core** license is common for server software and is counted by the processor cores in the server. A **subscription**, such as Microsoft 365, is billed on a recurring schedule per user, and the right to use ends when the subscription does. **Volume licensing** is a purchasing agreement that covers many copies, usually with a vendor portal listing what you have. **Open source** software has no price, but each license has terms, such as a requirement to share changes, which still need to be followed.

Windows Server shows how detailed this gets. It is generally licensed by the physical cores of the server, and each user or device that connects needs a **client access license (CAL)** as well. The details, such as minimum core counts, differ by version and by agreement, and virtualization changes the counting. Confirm them with the vendor's current licensing documents instead of relying on memory or on this lesson.

### Entitlement against consumption

The central activity is the **license position**, which compares two numbers for every product. **Entitlement** is what you are allowed to use, backed by proof of purchase. **Consumption** is what is installed or assigned right now, taken from your software inventory or from the subscription portal. The difference is the position. If consumption is higher than entitlement, you have a shortfall and a compliance risk. If entitlement is higher, you have unused licenses, sometimes called **shelfware**, that you could stop paying for.

The proof matters as much as the number. Keep invoices, agreements and portal records with the asset record, because a vendor audit asks for evidence and a claim without paperwork carries little weight.

Subscriptions need particular attention because they leak silently. When a person leaves and their account is disabled, the license assigned to the account often stays assigned and keeps being billed. A monthly check of licenses held by disabled accounts is one of the easiest ways to save money.

### Report what you find

License positions are not an IT secret. If the position shows a shortfall of six copies, the person who owns the budget must know, because the choices are business decisions: buy more, remove installs, or switch to another product. Document the finding, say what is known and what is uncertain, and let the budget owner decide. Do not hide a gap in order to avoid an awkward conversation, and do not guess at complicated terms such as virtualization rights or downgrade rights; write down what you are unsure of and ask the vendor.

Vendors can audit you. Many license agreements give the vendor the right to ask for evidence that you are using the software within its terms, and the request usually arrives with a deadline. Organizations that can produce a clean license position, with invoices and an inventory behind it, answer in days. Organizations that cannot spend weeks reconstructing records under pressure, and often end up paying more than the true shortfall because they cannot prove otherwise. Doing the comparison regularly, before anyone asks, is the cheapest protection you have.

When the numbers do not match, resist the urge to settle quickly. A shortfall might be a genuine gap, or it might be a counting mistake: a test machine covered by a development agreement, a device that was reimaged and counted twice, or a license bought under a different product name. Investigate each gap before you report it, and say in the report how sure you are.

### In practice

A license position table for Contoso Dental might look like this:

```text
Product            Owned   Installed   Difference
Visio Plan 2        25       31         -6  (shortfall)
Adobe Acrobat       100      72         +28 (unused)
Windows Server      16 cores 24 cores   -8  (check)
```

Read it row by row. Visio is short by six, so six people may be using it without a license. Acrobat has 28 spare licenses that could be cancelled or reassigned. The Windows Server row is marked "check" because core counting has rules, so a person should verify it before anyone acts on it.

To find Microsoft 365 licenses sitting on disabled accounts, you can use the Microsoft Graph PowerShell SDK. You need to sign in with permission to read users:

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -Filter "accountEnabled eq false" -Property DisplayName,AssignedLicenses |
  Where-Object { $_.AssignedLicenses.Count -gt 0 } |
  Select-Object DisplayName
```

`Connect-MgGraph` signs in and requests read access to user data. `Get-MgUser` with a filter returns only disabled accounts, and the property list asks for their assigned licenses. The `Where-Object` line keeps those that still have at least one. The names it prints are people who have gone but whose licenses are still being paid for, and each one can be reclaimed.

When a shortfall appears, write it down, tell the budget owner and agree an action with a date.

### Common mistakes

- Assuming a license covers whatever it was convenient to install.
- Losing purchase proof.
- Treating shortfalls as IT's secret instead of reporting them.
- Forgetting to reclaim subscription licenses when staff leave.
- Guessing at complex terms instead of asking the vendor.

### Key ideas

- A license is a right to use, defined by a contract; the main models are per device, per user, per core, subscription, volume and open source.
- Server licensing often combines core counts with CALs, and the exact rules need checking against current vendor documents.
- The license position compares entitlement with consumption, and gaps in either direction cost something.
- Keep proof of entitlement with the asset record, and reclaim subscription licenses from leavers.
- Report shortfalls to the budget owner, and record anything you are unsure of.

### Key terms

- **Entitlement**: the right to use software that you own.
- **CAL**: client access license, permission for a user or device to access a server.
- **Compliance**: using software within license terms.
- **Shelfware**: licenses paid for but not used.
- **License position**: the comparison of entitlements with consumption.

## Lesson 4: The CMDB

Lists of hardware and software tell you what you have, but they do not tell you what depends on what. The payroll application runs on a database server, which runs as a virtual machine on a host, which sits on a particular storage array. When someone proposes taking that host down on a Saturday, a list of machines will not tell them that payroll runs on Saturday night. A **configuration management database (CMDB)** stores **configuration items (CIs)**, the things that deliver IT services, and the **relationships** between them. In this lesson you will learn what belongs in one, how it differs from an inventory and how to keep it accurate enough to be trusted.

### Items and relationships

A configuration item can be nearly anything that has to be managed in order to deliver a service: a server, a laptop, an application, a database, a network device or a business service such as "payroll". An inventory is a list of items. A CMDB is a list of items **and how they connect**. Typical relationships are "runs on", "depends on", "connects to" and "supports".

The relationships are where the value lies, because they answer the question that every outage and every change raises: what is affected? With the record "Payroll runs on SQL01, which runs on host HV02", an administrator planning maintenance on HV02 can find the payroll application in seconds and warn its owner. Without it, someone finds out by Monday morning.

### What each record needs

Every CI needs an **owner**, a person or team who is responsible for it and can answer questions. It needs a **status**, such as in use, in stock or retired, a **location**, and a **criticality**, a rating of how serious it would be if the item failed. Criticality lets you decide what to protect first and what can wait.

Accuracy is the hard part. A CMDB that is wrong is worse than none, because people trust it. Splitting the work helps. Automatic discovery keeps the technical fields, such as operating system and addresses, current, and humans maintain what machines cannot know: who owns the item, what business service it supports and how critical it is. Decide a **source of truth** for each field, meaning one place that wins if two sources disagree. Otherwise a nightly import may overwrite a manual correction.

### Starting and growing

The usual failure is to try to record everything at once, which never finishes. Start with the few services that matter most, such as email, payroll and the patient scheduling system, and record their direct dependencies. Add outward as time allows. A small, correct CMDB is far more useful than a large, doubtful one.

Tools such as ServiceNow include a CMDB, and a spreadsheet or a small database is enough for a small environment, provided it records relationships.

Link CIs to your tickets and changes. When an incident or a change names the CI, the CI gains a history: how often it fails, what was changed on it and who changed it. That history helps with root-cause analysis and with the decision to replace rather than repair.

Consider what happens when relationships are missing. At Contoso Dental, someone decides to retire HV02 because it is old, and the inventory says it holds only a few virtual machines that look unimportant. Nothing says that one of them holds the database for the patient scheduling system. The machine is switched off on Friday and the front desks of both offices cannot book appointments on Monday. A single recorded relationship, "scheduling database runs on HV02", would have turned a surprise into a planned migration. This is the practical argument for a CMDB: it is cheaper to record a dependency once than to discover it during an outage.

Different people read a CMDB for different reasons, and the record should serve each of them. A support technician looks for the owner and the contact. A change manager looks for dependencies and criticality. A security analyst looks for the operating system and the status. If a field is needed by one of these readers and nobody maintains it, the reader learns not to trust that field, and soon not to trust the database at all. Keep only the fields that someone is committed to maintaining.

A final point is language. Agree what the words mean before filling the database: whether a "service" is something the business buys, such as payroll, or a technical process. People who use one word for two things produce records that nobody can search.

### In practice

Here is one CI record at Contoso Dental in plain form:

```text
CI:           SQL01
Type:         Server (virtual machine)
Owner:        Database team       Criticality: High
Runs on:      HV02
Supports:     Payroll application
OS:           Windows Server 2022   Status: In use
Warranty:     n/a (virtual)         Last verified: 2026-12-01
```

Reading it, you learn who to ask, what it matters for and what it depends on. The "Last verified" date tells a reader how recently someone checked it.

Now use it. Before maintenance on HV02, look up HV02, list the CIs that run on it, then list the services those CIs support. You find SQL01 and the payroll application, and you warn the payroll owner and agree a time when it is safe. This lookup is the reason the CMDB exists.

To keep it trustworthy, run a regular **reconciliation**: compare the CMDB with what discovery finds and investigate every difference. A server that exists but is not in the CMDB needs an owner. A CMDB record with no matching server needs to be retired or found.

### Common mistakes

- Trying to record everything at once and never finishing.
- Storing items with no owner.
- Updating the CMDB only at project launch, so it drifts out of date.
- Recording items but no relationships.
- Letting two sources overwrite each other because no source of truth was chosen.

### Key ideas

- A CMDB stores configuration items and the relationships between them, which an inventory alone does not.
- Relationships let you see what is affected before you change or when something fails.
- Each CI needs an owner, status, location and criticality.
- Automatic discovery keeps technical data fresh; people keep ownership and business context.
- Start with critical services, name one source of truth per field, and reconcile regularly.

### Key terms

- **CMDB**: a database of configuration items and their relationships.
- **Configuration item (CI)**: a component that needs to be managed to deliver a service.
- **Relationship**: a recorded link such as "runs on" or "depends on".
- **Criticality**: a rating of how serious it is if an item fails.
- **Reconciliation**: comparing records to reality and fixing differences.

## Lesson 5: The asset lifecycle

A laptop bought in 2021 is still on a desk in 2026. Its battery is poor, its warranty ended two years ago, it cannot run the next version of Windows and nobody has made a decision about it. This is what happens when equipment is kept until it fails. Every asset passes through stages from request to disposal, and managing the **lifecycle** means making a deliberate decision at each stage. This lesson walks through the stages, explains how to plan replacements, shows why disposal is a security matter and ends with a forecast that finance can use.

### The stages of an asset's life

An asset typically moves through seven stages. It is first **requested and planned**: someone states a need. It is **procured**, then **received and tagged**, which is when it gets its asset tag and enters the inventory. It is **deployed** to a person or place, then **operated and maintained** for most of its life. Eventually it is **refreshed or retired**, and finally **disposed of**.

Record each change in status in your inventory or CMDB, so you can always say how many are in stock, in use, in repair or retired. A laptop that is "in stock" is not a risk, but one that is "retired" and still joined to the domain is.

### Planning replacement

Do not replace on a hunch, and do not wait for failure. A **refresh cycle** is the planned interval for replacing equipment, set from three facts: when the warranty ends, when the vendor's support ends, and what the business needs. Many organizations refresh PCs and servers every few years, but the right interval depends on workload and budget, so state your assumption instead of treating a number as a rule.

The software side has dates too. Every Windows version has a date after which Microsoft stops providing security updates, so know which versions you run, record their end dates and plan upgrades before the date arrives. Microsoft publishes these dates on its lifecycle pages, and they should be checked at the time you plan, because dates for newer versions can change.

### Leavers and returns

Assets move when people do. When a member of staff leaves, collect the device, remove their access, and decide whether the device goes back into stock or is retired. Do this as part of the leaver process, not afterwards, because a laptop that has not been collected is an unmanaged device holding company data.

It also helps to remember that returned devices are not all equal. A laptop that is two years old with a healthy battery can be wiped, reimaged and issued to the next starter, which saves money and keeps the stock of spare machines healthy. A laptop that is six years old and slow is better retired. Decide this by age and condition against your refresh rules, and write the decision into the record, so that the same laptop is not reconsidered every time someone finds it in a cupboard.

### Disposal is a security task

The last stage causes the most damage when done badly. A drive can hold customer records, passwords and cached credentials, and a discarded laptop still carries all of them. **Data sanitization** means making stored data unrecoverable, either by wiping the storage to a recognized standard or by physically destroying it. Keep a record of the method and date, and a certificate from your disposal vendor. Electronic waste also has environmental and legal rules, so use an approved vendor.

Do not delete the record of a retired asset. Keep it, marked retired, because auditors and insurers may ask later what happened to a device. Remove the machine from live systems, though: Active Directory, monitoring, backup and patching tools. Retired machines left in monitoring create noise, and those left in the directory are accounts an attacker can use.

### Forecasting for finance

The inventory pays for itself when it produces a **replacement forecast**: which assets fall due in the next twelve months and what they will cost. Finance needs this to budget, and it turns "the IT team needs money" into a list with ages and numbers. Review the lifecycle report every quarter with finance and the person who leads IT.

A forecast does not need to be precise to be useful. Count the devices that will pass your refresh age in each of the next four quarters, multiply by a typical unit price from your last purchase, and add a margin for price changes. Finance can plan a smooth spend over the year instead of a surprise, and you can argue for replacing machines in steady batches so that the help desk is not installing sixty laptops in one fortnight.

### In practice

If your hardware inventory has a purchase date for each device, a short script lists everything over five years old:

```powershell
Import-Csv .\hardware.csv |
  Where-Object { [datetime]$_.PurchaseDate -lt (Get-Date).AddYears(-5) } |
  Select-Object AssetTag, Model, PurchaseDate, Owner |
  Sort-Object PurchaseDate
```

`Import-Csv` reads the inventory file. `Get-Date` gives today's date and `.AddYears(-5)` moves it back five years. `Where-Object` keeps devices bought before that date, after converting the text in the file to a date with `[datetime]`. The sorted output is a ready-made replacement list with the oldest first. The number five is only an example; use the interval your organization has chosen.

When a machine is replaced, work through a retirement checklist:

```text
1. Confirm replacement is deployed and the user's data is migrated.
2. Remove from AD, monitoring, backup and patching tools.
3. Wipe or destroy storage; record the method and date.
4. Update CMDB status to Retired; keep the record for audit.
5. Dispose through an approved vendor and file the certificate.
```

The order matters. Confirm the replacement and the migrated data first, so the user does not lose work. Remove the machine from management tools before it leaves, so alerts do not fire. Wipe before the device leaves the building. Update the record last, so it shows the finished state.

### Common mistakes

- Disposing of devices without wiping data.
- Leaving retired machines in monitoring and AD for months.
- Deleting records of retired assets, which removes the audit trail.
- Waiting for failure instead of planning replacement.
- Letting leavers keep devices because nobody asked for them back.

### Key ideas

- An asset moves through plan, procure, receive and tag, deploy, operate, refresh or retire, and dispose, and each step is recorded.
- Refresh cycles come from warranty end, vendor support end and business need.
- Know the support end dates of your Windows versions and plan upgrades ahead.
- Reclaim assets when staff leave, and sanitize data before disposal, keeping proof.
- Keep records of retired assets, remove the machines from live systems, and give finance a yearly replacement forecast.

### Key terms

- **Lifecycle**: the stages an asset goes through from purchase to disposal.
- **Refresh cycle**: the planned interval for replacing equipment.
- **Decommissioning**: removing an asset from service and from management systems.
- **Data sanitization**: making stored data unrecoverable before disposal.
- **Replacement forecast**: a list of assets due for replacement, with estimated cost.
