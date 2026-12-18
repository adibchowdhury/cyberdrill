# Module 97: Asset Management

You cannot patch, secure, license or replace what you do not know you have. Asset management is the practice of keeping an accurate record of the hardware, software and licenses an organization owns, who is responsible for each, and when each should be retired. This module teaches how to build a hardware inventory, a software inventory, compare installs to licenses, record items in a configuration management database, and plan the full lifecycle of an asset.

## Lesson 1: Hardware inventory

A **hardware inventory** is a list of every physical and virtual device the organization owns, with enough detail to identify it, find it and support it.

### Key ideas
- Start from what is on the network, not from what people remember. Active Directory computer accounts, DHCP leases, switch MAC tables and endpoint management consoles all reveal devices.
- Combine sources. Purchase records show what was bought; discovery shows what is connected. Differences between them are the interesting part.
- Record a consistent set of fields: **asset tag**, serial number, make and model, type, location, **owner or assigned user**, purchase date, warranty end date and status.
- Windows can report most of the technical fields itself through **CIM** (the Common Information Model), which PowerShell queries with `Get-CimInstance`.
- Virtual machines are assets too, and so are network devices, printers and mobile devices. Decide up front what is in scope.
- Give each device a **unique identifier** that does not change. A hostname can be reused; a serial number or asset tag should not be.
- Inventory is a process, not a one-off project. Schedule collection and compare to the previous run.

### In practice
- Collect the basics from a single computer:

```powershell
Get-CimInstance Win32_ComputerSystem | Select-Object Name, Manufacturer, Model, TotalPhysicalMemory
Get-CimInstance Win32_BIOS | Select-Object SerialNumber, SMBIOSBIOSVersion
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, InstallDate
```

- Collect from many computers listed in Active Directory, then save to a file (requires the ActiveDirectory module and remote access to each machine):

```powershell
$names = (Get-ADComputer -Filter * ).Name
Get-CimInstance Win32_BIOS -ComputerName $names -ErrorAction SilentlyContinue |
  Select-Object PSComputerName, SerialNumber |
  Export-Csv .\hardware.csv -NoTypeInformation
```

- Compare to the purchasing list. Devices bought but not seen on the network may be lost or unused; devices seen but not purchased may be personal or unauthorized.
- Note stale entries, such as computer accounts that have not signed in for months. Check with their owners before removing anything.

### Common mistakes
- Relying on one source, so powered-off or off-site devices are missed.
- Using the hostname as the only identifier.
- Collecting once and never updating.
- Leaving out virtual machines, switches and printers.

### Key terms
- **Asset tag**: a unique label assigned by the organization.
- **Inventory**: a structured list of assets and their attributes.
- **Discovery**: finding assets by scanning or querying systems.
- **CIM**: a standard model for management data that Windows exposes.

## Lesson 2: Software inventory

A **software inventory** records which applications and versions are installed on which devices. It supports security (what needs patching), licensing (what we owe) and cost (what we can stop paying for).

### Key ideas
- Installed software is recorded in several places: the **Uninstall registry keys**, Microsoft Store apps, and packages from managers such as winget. No single list is complete.
- Avoid `Win32_Product`. It is slow, and querying it can trigger a consistency check on Windows Installer packages that may repair or reconfigure applications.
- Collect the **name, version, publisher and install date**, and tie each record to the device it came from.
- **Normalize** names. "Adobe Acrobat Reader DC", "Acrobat Reader" and "Adobe Reader" may be the same product; a clean inventory needs one name.
- Tools such as Microsoft Intune, Configuration Manager and third-party discovery products gather this centrally. A script is fine for small environments and for checking tools.
- Find **unapproved** software, **end-of-life** versions and duplicate products. These are security and licensing risks.
- Also inventory server roles, databases and services, not only desktop apps.

### In practice
- Read installed programs from the registry on the local machine:

```powershell
$paths = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
         'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
Get-ItemProperty $paths |
  Where-Object DisplayName |
  Select-Object DisplayName, DisplayVersion, Publisher, InstallDate |
  Sort-Object DisplayName
```

- Run the same script on remote machines using `Invoke-Command` and collect the results into one CSV with the computer name added.
- Group the combined data by product and version to see how many copies of each exist:

```powershell
Import-Csv .\software.csv | Group-Object DisplayName, DisplayVersion |
  Sort-Object Count -Descending | Select-Object Count, Name -First 20
```

- Flag anything out of support, such as products the vendor no longer patches, and raise it to the owner.

### Common mistakes
- Using `Win32_Product` for inventory.
- Counting only 64-bit entries and missing the 32-bit registry path.
- Not normalizing names, so reports show the same product three times.
- Ignoring portable apps and browser extensions entirely, without noting the gap.

### Key terms
- **Software inventory**: a list of installed applications and versions.
- **Normalization**: making equivalent names and versions consistent.
- **End of life**: the date after which a vendor stops providing updates.
- **Unapproved software**: software installed without authorization.

## Lesson 3: Licensing

Software is not bought; the right to use it is. A **license** defines what you may do, on how many devices or for how many people. Using more than you own is a compliance risk and can lead to vendor audits and penalties.

### Key ideas
- Common models: **per device**, **per user**, **per core** (often used for server software), **subscription** (Microsoft 365, billed per user per month), **volume licensing** and **open source** licenses with their own terms.
- Windows Server is generally licensed by physical cores, with client access licenses (**CALs**) for users or devices that connect. Exact rules change by version and agreement, so confirm them with the vendor or a licensing specialist.
- A **license position** compares **entitlements** (what you own, with proof of purchase) to **consumption** (what is installed or assigned). Gaps in either direction matter: too few risks compliance, too many wastes money.
- Keep **proof of entitlement**: invoices, agreements and portal records, stored with the asset record.
- For subscriptions, reconcile assigned licenses against active staff. Leavers whose licenses remain assigned are a common waste.
- Licensing terms can be complex, such as virtualization rights and downgrade rights. Do not guess; record what you are unsure of and ask.
- Report findings to the owner of the budget, not just to IT.

### In practice
- A simple license position table:

```text
Product            Owned   Installed   Difference
Visio Plan 2        25       31         -6  (shortfall)
Adobe Acrobat       100      72         +28 (unused)
Windows Server      16 cores 24 cores   -8  (check)
```

- Check Microsoft 365 licenses assigned to disabled accounts (using the Microsoft Graph PowerShell SDK; sign-in permission is needed):

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -Filter "accountEnabled eq false" -Property DisplayName,AssignedLicenses |
  Where-Object { $_.AssignedLicenses.Count -gt 0 } |
  Select-Object DisplayName
```

- When a shortfall is found, document it, tell the budget owner and decide: buy more, remove installs or switch products.

### Common mistakes
- Assuming a license covers whatever it was convenient to install.
- Losing purchase proof.
- Treating shortfalls as IT's secret rather than reporting them.
- Forgetting to reclaim subscription licenses when staff leave.

### Key terms
- **Entitlement**: the right to use software that you own.
- **CAL**: client access license, permission for a user or device to access a server.
- **Compliance**: using software within license terms.
- **Shelfware**: licenses paid for but not used.

## Lesson 4: The CMDB

A **configuration management database (CMDB)** stores **configuration items (CIs)**, the things that deliver IT services, and the **relationships** between them.

### Key ideas
- A CI can be a server, a laptop, an application, a database, a network device or a service. A hardware or software inventory lists items; a CMDB also records how they depend on each other.
- Relationships answer the question every outage asks: what depends on this? "Payroll app runs on SQL01, which runs on host HV02" lets you see the impact of taking HV02 down.
- Each CI needs an **owner**, a **status** (in use, in stock, retired), a **location** and a **criticality**.
- A CMDB is only as good as its accuracy. Automatic discovery keeps technical fields current; humans maintain ownership and business context.
- Tools such as ServiceNow offer a CMDB; a spreadsheet or a simple database can do for small environments.
- Link CIs to tickets and changes. When an incident or change names the CI, you build history per item.
- Start small: capture the services that matter most, with their direct dependencies, then widen.
- Define one **source of truth** for each field so conflicting updates do not overwrite each other.

### In practice
- A CI record in plain form:

```text
CI:           SQL01
Type:         Server (virtual machine)
Owner:        Database team       Criticality: High
Runs on:      HV02
Supports:     Payroll application
OS:           Windows Server 2022   Status: In use
Warranty:     n/a (virtual)         Last verified: 2026-12-01
```

- Impact check before maintenance: look up HV02, list the CIs that run on it, then list the services they support, and warn those owners.
- Run a regular **reconciliation**: compare CMDB records to discovery results and investigate differences.

### Common mistakes
- Trying to record everything at once and never finishing.
- Storing items with no owner.
- Updating the CMDB only at project launch, so it drifts out of date.
- Recording items but no relationships.

### Key terms
- **CMDB**: a database of configuration items and their relationships.
- **Configuration item (CI)**: a component that needs to be managed to deliver a service.
- **Relationship**: a recorded link such as "runs on" or "depends on".
- **Reconciliation**: comparing records to reality and fixing differences.

## Lesson 5: The asset lifecycle

Every asset passes through stages from request to disposal. Managing the **lifecycle** means making deliberate decisions at each stage rather than keeping equipment until it fails.

### Key ideas
- Typical stages: **plan and request**, **procure**, **receive and tag**, **deploy**, **operate and maintain**, **refresh or retire**, and **dispose**.
- Record each status change in the inventory or CMDB so you know what is in stock, in use, in repair or retired.
- Plan **refresh cycles** from warranty end, vendor support end and business need. Servers and PCs are often refreshed every few years, but the right interval depends on workload and budget.
- Windows lifecycle matters too. Know the support end dates of the operating systems in use and plan upgrades before they arrive; check Microsoft's lifecycle pages for current dates.
- **Disposal** needs care. Drives may hold sensitive data, so they must be wiped to a recognized standard or physically destroyed, with a certificate or record kept. Follow environmental and legal rules for e-waste.
- Reclaim assets when staff leave: collect the device, remove the user's access and return the device to stock or retirement.
- Produce a **replacement forecast** for finance: what falls due in the next 12 months and the estimated cost.

### In practice
- A replacement list from the inventory, using warranty or age:

```powershell
Import-Csv .\hardware.csv |
  Where-Object { [datetime]$_.PurchaseDate -lt (Get-Date).AddYears(-5) } |
  Select-Object AssetTag, Model, PurchaseDate, Owner |
  Sort-Object PurchaseDate
```

- A retirement checklist:

```text
1. Confirm replacement is deployed and the user's data is migrated.
2. Remove from AD, monitoring, backup and patching tools.
3. Wipe or destroy storage; record the method and date.
4. Update CMDB status to Retired; keep the record for audit.
5. Dispose through an approved vendor and file the certificate.
```

- Review the lifecycle report quarterly with finance and the IT Director.

### Common mistakes
- Disposing of devices without wiping data.
- Leaving retired machines in monitoring and AD for months.
- Deleting records of retired assets, which removes the audit trail.
- Waiting for failure instead of planning replacement.

### Key terms
- **Lifecycle**: the stages an asset goes through from purchase to disposal.
- **Refresh cycle**: the planned interval for replacing equipment.
- **Decommissioning**: removing an asset from service and from management systems.
- **Data sanitization**: making stored data unrecoverable before disposal.
