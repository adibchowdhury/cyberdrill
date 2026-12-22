# Module 23: Server Roles & Features

## Lesson 1: Roles vs features

A fresh Windows Server does very little. It becomes a file server, web server or domain controller when you add the right pieces. Windows groups those pieces into **roles**, **role services** and **features**, and knowing which is which makes every later task easier.

{{visual:role-vs-feature}}

### Key ideas
- A **role** is the main job a server does for other computers, such as File and Storage Services, Web Server (IIS), DNS Server, DHCP Server or Active Directory Domain Services.
- A **role service** is one optional part of a role. The Web Server (IIS) role has role services such as Static Content, Default Document and Windows Authentication. You install only the ones you need.
- A **feature** is a supporting capability that is not a server's main job. Examples are Windows Server Backup, BitLocker Drive Encryption, Failover Clustering and the Remote Server Administration Tools (RSAT).
- Roles tend to be **what the server offers to the network**. Features tend to be **what the server itself can do** or what helps you manage it.
- Everything you add uses disk space, uses memory, and is something to patch. Installing only what a server needs keeps it smaller and safer.
- Each role and feature has a short internal **name** used in PowerShell, such as `Web-Server` or `Windows-Server-Backup`. The name is not the same as the display name you see in the wizard.
- Roles and features are installed and removed with the same tools: Server Manager and the `ServerManager` PowerShell module.

### In practice
- List everything the server knows about, with its install state:
  ```powershell
  Get-WindowsFeature
  ```
  Each line shows a display name, the internal name and `[X]` if it is installed.
- Show only what is installed:
  ```powershell
  Get-WindowsFeature | Where-Object Installed
  ```
- Look up the internal name before you use it:
  ```powershell
  Get-WindowsFeature *print*
  ```
- A quick test when a request comes in: "the server should serve web pages" is a role. "The server should be backed up" is a feature.

### Common mistakes
- Installing a role "just in case" and leaving it running unused.
- Guessing an internal name instead of looking it up with `Get-WindowsFeature`.
- Confusing a role with a role service and installing the whole role when one part was enough.
- Treating the RSAT management tools as a role. They are features and install on any server or on Windows 11 for remote management.

### Key terms
- **Role**: the main function a server provides, such as web or file services.
- **Role service**: an optional component that belongs to a role.
- **Feature**: a supporting capability that is not a server role by itself.
- **Internal name**: the short identifier PowerShell uses for a role or feature.

## Lesson 2: The Add Roles and Features wizard

On a server with a desktop, the usual way to add a role or feature is a wizard inside **Server Manager**. It asks a few questions, shows what will be installed, and installs it. It is the easiest way to see what each choice includes.

### Key ideas
- Open it from **Server Manager > Manage > Add Roles and Features**.
- The pages run in order: Before You Begin, Installation Type, Server Selection, Server Roles, Features, then Confirmation and Results. Role-specific pages appear in between when a role needs choices from you.
- On **Installation Type**, choose **Role-based or feature-based installation** for normal work. The other choice, Remote Desktop Services installation, is a specialised deployment covered in module 35.
- On **Server Selection**, pick the server to change. It can be the local server or another server you have added to Server Manager, so one console can install roles across many servers.
- When you tick a role that needs other parts, a dialog offers to **add the features it requires**. Accept it; the role cannot work without them.
- The management tools for a role are optional in the dialog, and are usually worth installing on a server you administer.
- On **Confirmation** you can choose to restart the server automatically if needed, and **Export configuration settings** to save the choices as an XML file.
- The same wizard also removes things: **Manage > Remove Roles and Features**.

### In practice
- Install a role with the wizard:
  1. Open **Server Manager**, then **Manage > Add Roles and Features**.
  2. Choose **Role-based or feature-based installation**, then your server.
  3. Tick the role, for example **Web Server (IIS)**, and accept the required features.
  4. Pick the role services you need on the role's own page.
  5. Read the Confirmation page, then select **Install**.
- Keep the Results page open or check the notification flag in Server Manager: it shows when the install ends and whether a restart or extra setup is still needed.
- Roles such as DHCP and Active Directory finish with a post-installation task, shown as a yellow warning flag in Server Manager. The role is installed, but not configured, until you complete it.

### Common mistakes
- Clicking Next through every page without reading the Confirmation page.
- Installing onto the wrong server because the Server Selection page was not checked.
- Skipping the optional role services, then finding a needed component missing later.
- Assuming the role is ready for use when only the files are installed and the post-installation task is still waiting.

### Key terms
- **Server Manager**: the console for installing roles and features and managing servers.
- **Role-based or feature-based installation**: the wizard option for adding roles and features to a server.
- **Post-installation task**: configuration a role still needs after its files are installed.
- **Server pool**: the group of servers added to one Server Manager console.

## Lesson 3: Install features with PowerShell

The wizard is good for learning, but real administrators script this. PowerShell installs the same roles and features the same way every time, works on Server Core, and can run on many servers at once.

### Key ideas
- **`Install-WindowsFeature`** adds a role, role service or feature. **`Uninstall-WindowsFeature`** removes one. **`Get-WindowsFeature`** lists them. All three come from the `ServerManager` module.
- Give the internal name with `-Name`. You can pass several names separated by commas.
- **`-IncludeManagementTools`** also installs the console and PowerShell tools for the role. Add it when you will manage the role on that same server.
- **`-IncludeAllSubFeature`** installs every role service under the name you give, not only the defaults. Use it carefully: it can install far more than you need.
- **`-ComputerName`** runs the command against another server, so you can install without signing in to it.
- **`-WhatIf`** shows what would happen and changes nothing. Use it first on a server you do not know well.
- The command returns a result object. Check **Success**, **Restart Needed** and **Exit Code** rather than assuming it worked.

### In practice
- Install the IIS web server role with its management tools:
  ```powershell
  Install-WindowsFeature -Name Web-Server -IncludeManagementTools
  ```
- Install a role and a feature in one command:
  ```powershell
  Install-WindowsFeature -Name FS-FileServer, Windows-Server-Backup
  ```
- Preview an install without making changes:
  ```powershell
  Install-WindowsFeature -Name Web-Server -WhatIf
  ```
- Install on a remote server:
  ```powershell
  Install-WindowsFeature -Name Web-Server -IncludeManagementTools -ComputerName HQ-APP01
  ```
- Confirm the result afterwards:
  ```powershell
  Get-WindowsFeature -Name Web-Server, FS-FileServer
  ```
- If the result says `Restart Needed` is `Yes`, plan the restart for a quiet time. Adding `-Restart` reboots the server as soon as the install finishes.

### Common mistakes
- Using `-IncludeAllSubFeature` on a large role and installing dozens of parts nobody asked for.
- Leaving out `-IncludeManagementTools` and then wondering why the IIS console is missing.
- Ignoring `Restart Needed` and leaving a half-finished install.
- Using `-Restart` on a server that people are using in the middle of the day.

### Key terms
- **`Install-WindowsFeature`**: the cmdlet that installs roles, role services and features.
- **`-IncludeManagementTools`**: the switch that adds a role's administration tools.
- **`-WhatIf`**: a switch that previews a change without doing it.
- **Restart Needed**: a result field saying the server must reboot to finish.

## Lesson 4: Role dependencies

Most roles are not standalone. They need other features and role services underneath them. When you install a role, Windows works out those requirements; when you remove something, they decide what else is affected. Understanding dependencies helps you predict what an install or a removal will really do.

### Key ideas
- A **dependency** is something a role or feature needs in order to work. For example, a role may need the .NET Framework or a Windows process activation component.
- The wizard shows required features in a dialog. `Install-WindowsFeature` adds required components automatically, and the result lists everything it installed.
- Role services have a **parent**. Installing a role service installs its parent role. Removing the parent role removes the role services under it.
- Two features can **share** a dependency. Removing a role removes what depends on it, but the prerequisite features installed to support it stay, so a shared part is never pulled out from under another role.
- Installing a role can **pull in** more than you expected. Review the list before you confirm, so you know what is on the server.
- Some roles need work **outside** the feature list before they install. A domain controller, for example, also needs a static IP address and a plan for the domain.
- Dependencies sit between roles on the same server as well: a server that runs IIS for an application may also depend on a feature the application's installer expects.

### In practice
- See how a feature fits into the tree:
  ```powershell
  Get-WindowsFeature -Name Web-Server | Format-List Name, FeatureType, Parent, DependsOn, SubFeatures
  ```
  `FeatureType` shows whether it is a Role, Role Service or Feature, and `SubFeatures` lists the parts underneath.
- Preview an install, and read the whole result before you run it for real:
  ```powershell
  Install-WindowsFeature -Name Web-Server -IncludeManagementTools -WhatIf
  ```
- After an install, list what was added, not only the role you asked for:
  ```powershell
  Get-WindowsFeature | Where-Object Installed | Select-Object DisplayName, Name
  ```
- When an install fails, read the error and check whether a required feature is blocked, for example by a missing source or a pending restart.

### Common mistakes
- Assuming you installed one thing when the wizard added several required features.
- Removing a feature without checking whether a role still depends on it.
- Installing a role on a server that does not meet its other requirements, such as a static address.
- Treating the result as success without reading the list of what was installed.

### Key terms
- **Dependency**: a component another role or feature needs in order to work.
- **Parent**: the role a role service belongs to.
- **Required feature**: a feature a role cannot work without, offered by the wizard automatically.
- **Feature tree**: the structure of roles, role services and features and how they nest.

## Lesson 5: Remove roles safely

Removing a role is as important as installing one. A role you no longer use is attack surface, a patching burden and a source of confusion. Removing it carelessly can break a service people still depend on, so it needs a little planning.

### Key ideas
- **Check first.** Find out whether anyone still uses the role before you remove it: shares in use, printers used, sites with traffic, other servers pointing at it.
- Some roles must be **retired in a specific order**. A domain controller must be demoted first, so Active Directory Domain Services is removed by the demotion process, not by deleting the role. Never remove it with the plain uninstall command.
- Take a **backup or a snapshot** before you remove a role, and export any settings you may want back. A print server's queues can be exported with the Print Management tool.
- **`Uninstall-WindowsFeature`** removes a role or feature. Add **`-WhatIf`** first to see exactly what it will remove.
- Removing a role also removes its role services and the features that depend on it. The prerequisite features installed to support it (for example .NET or Windows Process Activation Service for IIS) stay on the server, so review them afterwards and remove any you no longer need yourself.
- Some removals need a **restart** to finish, so plan a maintenance window.
- A feature that is removed but not deleted from disk can be added again quickly. A feature **removed completely** with `-Remove` frees disk space but needs installation files to come back, so use it deliberately.
- Afterwards, **verify**: confirm it is gone, check that other services still work, and record the change.

### In practice
- Preview the removal of the Print and Document Services role:
  ```powershell
  Uninstall-WindowsFeature -Name Print-Services -WhatIf
  ```
- Remove it:
  ```powershell
  Uninstall-WindowsFeature -Name Print-Services
  ```
- Confirm its state:
  ```powershell
  Get-WindowsFeature -Name Print-Services
  ```
- Review the full installed list against the ticket, and keep the output as evidence:
  ```powershell
  Get-WindowsFeature | Where-Object Installed | Select-Object DisplayName, Name
  ```
- In Server Manager, use **Manage > Remove Roles and Features**; it shows the same required-features prompt as the install wizard.

### Common mistakes
- Removing a role while a share, site or printer in it is still in use.
- Trying to remove Active Directory Domain Services with a plain uninstall instead of demoting the domain controller.
- Removing a role without a backup or a note of what changed.
- Using `-Remove` to save disk space, then not having the files to reinstall the role later.
- Forgetting to verify the result and update the ticket.

### Key terms
- **`Uninstall-WindowsFeature`**: the cmdlet that removes roles, role services and features.
- **Demotion**: the process that retires a domain controller before its role is removed.
- **Maintenance window**: an agreed time for changes that may need a restart.
- **Attack surface**: everything on a system an attacker could try to exploit.
