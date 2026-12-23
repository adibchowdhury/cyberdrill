# Module 23: Server Roles & Features

## Lesson 1: Roles vs features

A freshly installed Windows Server does very little for anyone. It starts, it lets an administrator sign in, and it runs the operating system, but it does not share files, host websites or answer name lookups. It becomes a file server, a web server or a DNS server only when you add the right pieces of software to it. Windows organises those pieces into **roles**, **role services** and **features**. This lesson explains what each word means, how to tell them apart, and why adding only what a server needs is part of the job. You will meet a server called HQ-APP01 that has to host an intranet site and some internal file shares, and you will use it as the running example for the whole module.

### The problem: a server that does nothing yet

Imagine the IT director at a small company, Harborline, asks you for a server that hosts the company intranet and the department file shares. You have a clean Windows Server 2025 machine. If you simply tell staff "the server is ready", nothing works: there is no web server program listening for browsers, and no file sharing service listening for people opening `\\HQ-APP01\Finance`.

Windows ships with the code for all of these jobs, but the code is switched off until you install it. That design is deliberate. Every piece of software that is installed uses disk space and memory, has to be kept up to date, and may contain a flaw an attacker could use. A web server that nobody needs is a program listening on the network for no benefit. So Windows lets you build the server up from a small base, choosing only the parts the job needs. The unit you choose is the role, the role service or the feature.

### Roles: what the server offers to other computers

A **role** is the main job a server does for other computers on the network. When someone says "that is our file server" or "that is the web server", they are naming a role. Examples you will meet in this path are File and Storage Services, Web Server (IIS), DNS Server, DHCP Server, Print and Document Services and Active Directory Domain Services. The word IIS stands for Internet Information Services, which is Microsoft's web server software.

The test is to ask who benefits. If the answer is "other computers and their users, over the network", you are looking at a role. For HQ-APP01, the request "serve the intranet to browsers" and the request "share folders with staff" are both roles. A server can hold several roles at once, but each one adds to what you must secure and update, which is why a busy company often spreads roles across several servers.

### Role services: the optional parts inside a role

Most roles are not all-or-nothing. A role is made of smaller pieces called **role services**, and you choose which of them to install. The Web Server (IIS) role is a good example. On its own it can serve plain pages, but it also has role services for features such as Windows Authentication, which checks who the visitor is using their domain account, and for ASP.NET, which runs applications written for that framework. An intranet that only shows static pages needs neither. You install the role, then pick the role services you really need.

The File and Storage Services role works the same way. Part of it is always present because the server needs storage management to run at all, while the **File Server** role service, the part that lets other computers connect to shared folders, is one you add on purpose. In the tools, role services appear indented underneath their role, like files inside a folder.

### Features: what the server itself can do

A **feature** is a supporting capability that is not the server's main job. It makes the server more capable or easier to manage rather than offering a service to the network. Windows Server Backup lets the server back itself up. BitLocker Drive Encryption protects the server's disks. Failover Clustering lets several servers act together so that one can take over if another fails. The Remote Server Administration Tools, shortened to RSAT, are a collection of consoles and PowerShell modules for managing other servers, and they are features too. They can be installed on a server or on a Windows 11 administrator's PC.

A quick way to separate the two: a request that begins "the server should provide…" is usually a role, and one that begins "the server should be able to…" is usually a feature. "The server should serve web pages" is a role. "The server should be backed up" is a feature. The rule is a guide rather than a law, and the install tools show the real answer for any item.

Follow the diagram below. It lays out the three levels with examples, so you can see where a role ends and its role services begin, and how features sit alongside rather than inside them.

{{visual:role-vs-feature}}

### Display names and internal names

Every role, role service and feature has two names. The **display name** is what you read in a wizard, for example "Web Server (IIS)". The **internal name** is a short identifier used by PowerShell, for example `Web-Server`. Scripts need the internal name, and it often does not look like the display name: the File Server role service is `FS-FileServer`, and Windows Server Backup is `Windows-Server-Backup`. Guessing is a quick way to get an error or, worse, to install the wrong thing, so look the name up first.

The `Get-WindowsFeature` cmdlet is the tool for this. A cmdlet is a PowerShell command, and this one belongs to the `ServerManager` module that is present on every Windows Server. It lists everything the server knows about, together with whether each item is installed. Part of the output looks like this:

```text
Display Name                                  Name                  Install State
------------                                  ----                  -------------
[ ] Web Server (IIS)                          Web-Server                Available
[X] File and Storage Services                 FileAndStorage-Services   Installed
    [X] Storage Services                      Storage-Services          Installed
```

`[X]` means installed and `[ ]` means not installed. The Install State column says Installed, Available (the files are ready on the server but not turned on) or Removed (the files have been deleted from the disk too, which lesson 5 explains). Role services and features nested under a role are indented beneath it. Because the output is long, you filter it, as the next section shows.

### Why keep the list short

It is tempting to tick a few extra boxes "just in case". Each extra role or role service costs you in three ways. It uses disk space and memory. It must be patched, so every monthly update cycle takes a little longer and carries a little more risk. And it adds attack surface, meaning one more thing an attacker might probe. A server with exactly the pieces its job needs is smaller, quicker to update and harder to attack. For HQ-APP01, the target is Web Server (IIS) plus the File Server role service, and nothing else.

### In practice

- Start every job by looking at what is already there. List the installed items only:

```powershell
Get-WindowsFeature | Where-Object Installed
```

- Find the internal name of something before you use it. Wildcards work, so this finds anything with "print" in its name:

```powershell
Get-WindowsFeature *print*
```

- Sort a request into the right bucket before you start. "HQ-APP01 should host our intranet and share folders" gives two roles (Web Server (IIS) and File Server). "It should be able to back itself up" gives a feature (Windows Server Backup).

### Common mistakes

- Installing a role "just in case" and leaving it running unused.
- Guessing an internal name instead of looking it up with `Get-WindowsFeature`.
- Confusing a role with a role service and installing more of a role than the request needs.
- Treating the RSAT management tools as a role. They are features, and they can go on a server or on a Windows 11 management PC.

### Key ideas

- A role is the main job a server does for the network. A role service is an optional part of a role. A feature is a supporting capability of the server itself.
- Everything installed uses resources, needs patching and adds attack surface, so install only what the job needs.
- Each item has a friendly display name and a short internal name. PowerShell needs the internal name, which `Get-WindowsFeature` shows.

### Key terms

- **Role**: the main function a server provides to other computers, such as web or file services.
- **Role service**: an optional component that belongs to a role.
- **Feature**: a supporting capability that is not a server role by itself.
- **Internal name**: the short identifier PowerShell uses for a role, role service or feature.
- **Attack surface**: everything on a system that an attacker could try to exploit.

## Lesson 2: The Add Roles and Features wizard

On a server that has a desktop, the usual way to add a role or feature is a wizard built into **Server Manager**, the console that opens when you sign in. A wizard is a guided set of pages that asks a few questions, shows what will happen, and then does it. It is slower than a script, but it is the best place to learn, because it shows you what each choice includes and warns you about problems before anything changes. By the end of this lesson you will be able to run the wizard to install the roles HQ-APP01 needs, read its confirmation page, and recognise when a role is installed but not yet ready to use.

### Opening the wizard and choosing an installation type

Open Server Manager and select **Manage** in the top-right corner, then **Add Roles and Features**. The wizard opens on a welcome page called **Before You Begin**. It reminds you of three things worth checking: that the administrator account has a strong password, that the server has a static IP address, and that the latest security updates are installed. The page is easy to click past, but the reminders are good practice for any new server.

The next page is **Installation Type**, which offers two choices. **Role-based or feature-based installation** is the one you use for almost everything, including every role in this module. The other, **Remote Desktop Services installation**, is a specialised deployment that spreads the pieces of a remote desktop service across several servers, and it has its own process, which module 35 covers. Choose the first option and continue.

### Choosing the server

The **Server Selection** page asks which server the changes apply to. The list is called the server pool: the servers you have added to this Server Manager console. It always includes the server you are sitting at, and you can add others so that one console installs roles across many machines. You can also point the wizard at an offline virtual hard disk, which lets you prepare a server image before it ever runs.

Read this page rather than clicking through it. If your pool contains both HQ-APP01 and a live production server, installing onto the wrong one is a real mistake, and the wizard does not ask "are you sure?" later. For this job the destination is HQ-APP01.

### Picking roles and accepting required features

On the **Server Roles** page you tick the roles you want. Tick **Web Server (IIS)**. As soon as you do, a dialog appears titled something like "Add features that are required for Web Server (IIS)". Some roles cannot work without other components, such as management tools or supporting Windows features, and the dialog lists them. Accept it by choosing **Add Features**. Declining would leave the role unable to install.

In that dialog there is a checkbox for including management tools. The management tools are the console and PowerShell modules you use to administer a role, for example the **IIS Manager** console. They are optional. If you will administer the server from another machine using RSAT, you can leave them out, which keeps the server lighter. On a server you will manage locally, keep them ticked. The wizard installs management tools by default, which is the opposite of how the PowerShell cmdlet behaves, as lesson 3 shows.

Next, tick **File and Storage Services** and expand it. Under it, tick the **File Server** role service. Then continue through the **Features** page. You only need to tick something here if you want a feature too, and for this job you do not.

### Role-specific pages and role services

Some roles add their own page in the middle of the wizard. Web Server (IIS) adds a short introduction and then a **Role Services** page listing the optional parts of the web server. A default set is already ticked: enough to serve static pages and to log requests. Look through the list and think about what the intranet actually needs. If the site runs only plain HTML pages, the defaults are enough. If it uses Windows sign-in, you also tick **Windows Authentication**. Every extra role service you leave unticked is code that is not installed and cannot be attacked.

### Reading the Confirmation page

The **Confirmation** page lists everything that will be installed, including the required features the wizard added for you. Treat it as the proof-read before you send. Check the destination server, check that only the roles you intended appear, and look at the list underneath for anything surprising.

Two options sit at the bottom. **Restart the destination server automatically if required** is useful on a new server nobody is using yet, and risky on a live one, because the server will restart the moment the install finishes. **Specify an alternate source path** is for the case where the install files are not on the server. Some features, such as .NET Framework 3.5, are not stored on the disk and must come from the installation media, so you give the wizard the path to it.

A third option, **Export configuration settings**, saves your selections as an XML file. That file can be used later with PowerShell to repeat the same install on another server, which is the bridge between this lesson and the next. When you are ready, select **Install**. The Results page shows progress, and you can close it and keep working, because the flag icon in Server Manager reports when the job finishes and whether a restart is needed.

### When the role is installed but not ready

Installing a role puts its files on the server. For some roles that is not the end. Active Directory Domain Services and DHCP, for example, need configuration afterwards: promoting the server to a domain controller, or authorising a DHCP server in Active Directory. Server Manager reminds you with a yellow warning flag labelled with the task that remains, called a **post-installation task**. Until you complete it, the role is installed but does not do its job. Web Server (IIS) and the File Server role service do not need this step, which is why they work as soon as the install ends.

The mirror image is **Manage > Remove Roles and Features**. It walks through the same pages, in the same order, and asks you to untick what you want to remove. Lesson 5 covers when this is safe and what to check first.

### In practice

- For HQ-APP01 the full path through the wizard is below. Take it slowly and read each page:
  1. Open **Server Manager**, then **Manage > Add Roles and Features**.
  2. Choose **Role-based or feature-based installation**, then select HQ-APP01.
  3. Tick **Web Server (IIS)** and accept the required features.
  4. Expand **File and Storage Services** and tick **File Server**.
  5. Check the role services page, then read the Confirmation page, then select **Install**.
- When the install ends, open the notification flag in Server Manager. It tells you whether a restart is pending or a post-installation task is waiting.

### Common mistakes

- Clicking Next through every page without reading the Confirmation page.
- Installing onto the wrong server because the Server Selection page was not checked.
- Ticking the automatic restart option on a server that people are using.
- Assuming the role is ready for use when only its files are installed and a post-installation task is still waiting.

### Key ideas

- The wizard lives at Manage > Add Roles and Features in Server Manager, and you use Role-based or feature-based installation for normal work.
- You choose the destination server, then roles, then features, and the wizard offers the features each role requires.
- The Confirmation page is your last chance to check what will be installed, and it can export your choices as an XML file.
- A role can finish installing and still need a post-installation task before it works.

### Key terms

- **Server Manager**: the console for installing roles and features and managing servers.
- **Role-based or feature-based installation**: the wizard option for adding roles and features to a server.
- **Management tools**: the consoles and PowerShell modules used to administer a role.
- **Post-installation task**: configuration a role still needs after its files are installed.
- **Server pool**: the group of servers added to one Server Manager console.

## Lesson 3: Install features with PowerShell

The wizard is a good teacher, but administrators rarely use it for real work. A PowerShell command installs exactly the same roles and features the same way every time, works on Server Core (the installation option with no desktop), can target another server without signing in to it, and can sit in a script or a ticket as a record of what was done. This lesson teaches the three cmdlets from the `ServerManager` module that cover the job, and how to read what they report. By the end you will be able to install the HQ-APP01 roles with one command and prove that it worked.

### Why script the install

Suppose the company needs five web servers that are all set up identically. Clicking through the wizard five times invites a different mistake each time: a role service ticked on one server and missed on another. A command is typed once, can be reviewed by a colleague before it runs, and gives the same result on every machine. The same command also works over a remote connection, so you can build a server without ever opening its desktop. It also leaves a trail: the command you ran can be pasted into the ticket, so the next administrator can see exactly how the server was built and repeat it.

### Finding the name, then installing

The command that installs is `Install-WindowsFeature`. It needs the internal name of what to install, which you look up first with `Get-WindowsFeature`, as lesson 1 showed. For HQ-APP01 the names are `Web-Server` for Web Server (IIS) and `FS-FileServer` for the File Server role service. You pass them to the `-Name` parameter. A parameter is an option that you add to a command, written with a leading dash. Several names can be given in one command, separated by commas.

```powershell
Install-WindowsFeature -Name Web-Server, FS-FileServer
```

There is one difference from the wizard that catches many people out. The wizard installs management tools by default, but the cmdlet does **not**. If you want the IIS Manager console and its PowerShell tools on the same server, you must add the `-IncludeManagementTools` switch. A switch is a parameter that needs no value; naming it turns it on. Without it, the web server runs, but there is no console on the server for managing it, and people are surprised.

```powershell
Install-WindowsFeature -Name Web-Server, FS-FileServer -IncludeManagementTools
```

The command needs an elevated session, meaning PowerShell started with **Run as administrator**. Without elevation it stops with an error.

### Reading the result

When the command ends it prints a short result table. This is the part to read rather than skip:

```text
Success Restart Needed Exit Code      Feature Result
------- -------------- ---------      --------------
True    No             Success        {File Server, Web Server, Common HTTP Features...}
```

**Success** says whether the install worked. **Restart Needed** says whether the server must restart to finish: if it says Yes, the install is not complete until it does. **Exit Code** gives the detail, with values such as Success, NoChangeNeeded when everything was already installed, and SuccessRestartRequired. **Feature Result** lists every component that was added, which includes the required features you did not name. That list is the honest answer to "what did I just install?", so keep it with your notes.

The automatic restart works like the wizard checkbox: adding `-Restart` makes the server reboot as soon as the install finishes if a restart is needed. Use it on a server nobody is using.

### Preview first with -WhatIf

On a server you do not know well, add `-WhatIf` to see what would happen without changing anything. `-WhatIf` is a standard PowerShell switch for commands that change a system. For this cmdlet, it prints the same kind of result as a real install, showing which components would be added, and then stops. Run it, read the list, and only then run the command again without `-WhatIf`. It is the command-line version of reading the wizard's Confirmation page. The habit is worth building early, because the one time you skip the preview is the time the command installs more than you expected, and a mistaken install is slower to undo than a preview is to read.

### Options, remote installs and repeating an install

By default, installing a role adds the role services Windows marks as defaults, plus the features that role requires. The `-IncludeAllSubFeature` switch changes that: it installs every role service and feature underneath what you named, defaults or not. For a large role that can mean dozens of components that nobody asked for. Reach for it only when you know you need all of them. For the intranet, the defaults are enough, and installing the whole of Web Server (IIS) would add parts the site never uses.

The `-ComputerName` parameter runs the install on another server. You need administrator rights on that server. This is how you build servers from your own desk:

```powershell
Install-WindowsFeature -Name Web-Server -IncludeManagementTools -ComputerName HQ-APP01
```

Some features are not stored on the server's disk and must come from installation media. For those, `-Source` gives the path, which can be a network path or a Windows image file written with a `wim:` prefix and the image index as a suffix, as in `wim:D:\sources\install.wim:2`, where `2` is the index of the edition inside the file. Windows looks in the server's own component store first and only then at the path you give. When you install on another server with `-ComputerName`, the path must be reachable from that server, and for a network share the target server's computer account needs Read permission on it. The wizard's "Specify an alternate source path" option does the same thing.

The wizard's **Export configuration settings** option from lesson 2 pays off here. The XML file it saves can be handed to the cmdlet with `-ConfigurationFilePath`, so a choice made once in the wizard can be repeated on any number of servers without clicking. This is useful when someone builds the first server by hand to learn what is needed and then wants the rest to match it.

A command that returns no error is not proof. Confirm the state with `Get-WindowsFeature`, naming the items you installed. The `[X]` markers and the Installed state are your evidence, and you can paste them into the ticket. Do this check even when the result table said Success, because it also catches the case where you installed onto a different server than you meant to.

### In practice

- Install the two roles HQ-APP01 needs, with the IIS console, in one command:

```powershell
Install-WindowsFeature -Name Web-Server, FS-FileServer -IncludeManagementTools
```

- Preview an install on a server you have not seen before, then run it for real:

```powershell
Install-WindowsFeature -Name Web-Server -WhatIf
```

- Install on a remote server without signing in to it:

```powershell
Install-WindowsFeature -Name Web-Server -IncludeManagementTools -ComputerName HQ-APP01
```

- Confirm the result afterwards:

```powershell
Get-WindowsFeature -Name Web-Server, FS-FileServer
```

- If **Restart Needed** says Yes, schedule the restart for a quiet time rather than rebooting a server in use.

### Common mistakes

- Using `-IncludeAllSubFeature` on a large role and installing dozens of parts nobody asked for.
- Leaving out `-IncludeManagementTools` and then wondering why the IIS console is missing.
- Ignoring **Restart Needed** and leaving a half-finished install.
- Using `-Restart` on a server that people are using in the middle of the day.

### Key ideas

- `Install-WindowsFeature` installs roles, role services and features by internal name, and `Get-WindowsFeature` finds those names.
- The cmdlet does not install management tools unless you add `-IncludeManagementTools`.
- Read the result: Success, Restart Needed, Exit Code and the list of components that were added.
- `-WhatIf` previews a change, `-ComputerName` targets another server, and `-IncludeAllSubFeature` installs everything underneath a role.

### Key terms

- **`Install-WindowsFeature`**: the cmdlet that installs roles, role services and features.
- **`-IncludeManagementTools`**: the switch that adds a role's administration tools.
- **`-WhatIf`**: a switch that previews a change without doing it.
- **Restart Needed**: a result field saying the server must reboot to finish.
- **Server Core**: the Windows Server installation option that has no desktop.

## Lesson 4: Role dependencies

Most roles cannot stand alone. Web Server (IIS) needs supporting Windows components under it before it can start, and a role service is no use without the role that contains it. Windows tracks these relationships so that you do not have to, but you do need to understand them to predict what an install will bring along and what a removal will leave behind. This lesson explains dependencies using the HQ-APP01 install, and shows how to read them in PowerShell.

### What a dependency is

A **dependency** is a component that something else needs in order to work. Think of building a house: a roof needs walls, and walls need a foundation. You cannot ask for only the roof. Windows roles are built the same way. When you ask for Web Server (IIS), you are also asking for the pieces it stands on, such as the Windows Process Activation Service and the configuration APIs that web applications use.

Windows could make you tick all of these yourself, but a missing one would give you a role that installs and then fails. So the install tools work out the list for you. The wizard shows it in the **Add features that are required** dialog from lesson 2. `Install-WindowsFeature` adds the required components automatically and lists them in its result. Either way, you end up with more components than you named, and that is correct.

### The feature tree

The pieces are arranged as a tree. A role sits at the top, its role services hang beneath it, and features can sit at either level. Every item records its **parent**, the item above it, and the items it depends on. The `Get-WindowsFeature` cmdlet exposes these facts as properties you can display. `FeatureType` says whether an item is a Role, a Role Service or a Feature. `Parent` names the item above. `SubFeatures` lists the items beneath. `DependsOn` lists items that must be present.

Walk through one case. Suppose you install only the **Windows Authentication** role service, because the intranet needs domain sign-in. You did not name the Web Server (IIS) role, but Windows Authentication belongs to it, so the parent is installed too. A role service cannot exist without its role. The reverse does not hold: you can install the role with none of its optional role services beyond the defaults.

### Shared dependencies

Two roles can lean on the same supporting component. IIS and other roles that run applications may both need the same .NET or process activation pieces. Windows keeps a shared part in place as long as something still needs it, which prevents the removal of one role from pulling out a part another role is using. The practical result is that after you remove a role, some supporting features may remain on the server. They are not a fault. Whether they are still needed is for you to decide afterwards, as lesson 5 explains.

### Reading what an install will bring

Before an install you can see the plan. Adding `-WhatIf` to `Install-WindowsFeature` prints the components that would be added, including the dependencies, without changing anything. After the install, the same list appears in the result, and `Get-WindowsFeature | Where-Object Installed` shows everything now present. Compare the two lists with the ticket: if the request was "only what is needed", every item should be there for a reason you can explain, either because someone asked for it or because something you asked for requires it.

### Dependencies that Windows cannot see

Not every requirement lives in the feature list. A domain controller needs a static IP address and a plan for the domain name before the role is useful. A DHCP server needs a range of addresses to give out and permission in Active Directory before it will answer clients. The feature tree cannot check these, so the install can succeed while the role is still not ready. This is what the post-installation tasks from lesson 2 are for. It also explains why a ticket that says "install the role" often means "install the role and prepare the server it needs".

A server may also have dependencies on the application it hosts. An intranet application may require a feature its installer expects, such as ASP.NET support. The application's documentation names those needs, and finding them out before you build saves a second visit to the server.

### When an install fails

When `Install-WindowsFeature` fails, read the result rather than retrying. A common cause is that the files for a required feature are not on the disk, so you need `-Source` to point to the installation media. Another is a pending restart from an earlier install, which blocks new ones until the server has rebooted. The result's Exit Code and the error text name the problem, and the log path can be set with `-LogPath` if you need a file to read.

### In practice

- Show how an item fits into the tree, including what it depends on:

```powershell
Get-WindowsFeature -Name Web-Server | Format-List Name, FeatureType, Parent, DependsOn, SubFeatures
```

  `FeatureType` shows whether it is a Role, Role Service or Feature, and `SubFeatures` lists the parts beneath it.

- Preview an install and read the whole list, dependencies included:

```powershell
Install-WindowsFeature -Name Web-Server -IncludeManagementTools -WhatIf
```

- After an install, list everything now present, not only the role you asked for:

```powershell
Get-WindowsFeature | Where-Object Installed | Select-Object DisplayName, Name
```

### Common mistakes

- Assuming you installed one thing when the tools added several required features.
- Removing a feature without checking whether a role still depends on it.
- Installing a role on a server that does not meet its other requirements, such as a static address.
- Treating the result as success without reading the list of what was installed.

### Key ideas

- A dependency is a component another role or feature needs, and the install tools add the required ones for you.
- Items form a tree: roles, role services beneath them, and each item has a parent. A role service always brings its parent role.
- Supporting features can be shared by several roles and so may stay when one role is removed.
- Some requirements, such as a static IP address, lie outside the feature list and need your attention.

### Key terms

- **Dependency**: a component another role or feature needs in order to work.
- **Parent**: the role a role service belongs to.
- **Required feature**: a feature a role cannot work without, which the tools add automatically.
- **Feature tree**: the structure of roles, role services and features and how they nest.

## Lesson 5: Remove roles safely

Installing a role is only half of keeping a server tidy. A role nobody uses still takes memory, still needs patching and still gives an attacker something to probe. But removing a role is not as harmless as it sounds: if a share, a website or a printer in it is still in use, people lose access the moment you remove it. This lesson teaches how to check before you remove, how to remove with the wizard and with PowerShell, what the difference between uninstalling and removing really is, and how to confirm that the job is finished. The example is the last task for HQ-APP01: a Print and Document Services role was left over from testing and has to go.

### Check before you remove

Start with a question: does anyone still depend on this? For a file server role, look at which shares exist and whether they have open connections. For a web server, look at its sites and their traffic. For a print server, look at which printers are shared and which users and computers are connected to them. Other servers can also depend on a role in ways you cannot see on the server itself, such as a client with a printer or a share mapped to it, so ask the people who run those systems. A role that has been idle for months is a good candidate for removal. A role whose users you cannot identify needs more asking before you act.

Then prepare a way back. Take a backup or checkpoint of the server, and export anything you may want again. A print server's queues, drivers and ports can be exported with the Print Management tool, so a removal does not destroy a configuration that took an afternoon to build. Also tell the people affected and choose a **maintenance window**, an agreed time for changes that might need a restart, because some removals only finish after one.

### A special case: domain controllers

One role cannot be removed like the others. A server running Active Directory Domain Services is a domain controller, and it holds a copy of the company's user accounts and other directory data. If you simply deleted the role, the directory's other servers would still think this one existed. Windows therefore does not let you do it with a plain uninstall. In Server Manager, unticking the role on a domain controller opens a validation dialog that lets you demote the server, and in PowerShell the removal is blocked with an error. The server must first be **demoted**, a process that hands its responsibilities to other domain controllers and removes it cleanly from the directory. After demotion the server must restart, and only then can the role's files be removed. If you are ever told to "remove the AD role", this is what is meant, and it is covered in the Active Directory modules.

### Removing with the wizard

The wizard is at **Manage > Remove Roles and Features** in Server Manager. It runs through the same pages as the install wizard. You pick the server, then untick the roles to remove. When you do, a dialog lists any other features that depend on the role and offers to remove them too. Read it. When you reach the **Confirmation** page, you can choose to restart the server automatically if a restart is required, then select **Remove**. The Results page works as it does for an install: when it finishes, check the flag in Server Manager for a pending restart before you tell anyone the job is done.

### Removing with PowerShell

`Uninstall-WindowsFeature` is the counterpart of the install cmdlet and takes the same internal names. Use `-WhatIf` first, because removal is the direction where a surprise costs the most:

```powershell
Uninstall-WindowsFeature -Name Print-Services -WhatIf
```

The preview lists what would be removed. If it matches your expectation, run the command again without `-WhatIf`. The result table has the same fields as the install result: Success, Restart Needed, Exit Code and a list of what was removed.

A detail worth knowing: just as the install cmdlet does not add management tools unless asked, the removal cmdlet does not remove them unless you add `-IncludeManagementTools`. So after removing a role, its consoles may still be there. Add the switch if you want them gone, and leave it out if you manage other servers' copies of the role from this one.

### Uninstalled and removed are different

An uninstalled role is turned off, but its files stay in the Windows component store, a folder called `WinSxS` on the system drive. It is a quick job to put it back with `Install-WindowsFeature`, which needs nothing extra. The Install State of an uninstalled item shows as **Available**.

The `-Remove` switch goes further: it deletes the feature's files from the component store as well, which frees disk space. The state becomes **Removed**. That is useful on a server short of space, but it has a cost. To install the role again, Windows must find its files somewhere else. It looks at the path you give with `-Source`, then at a repository set by Group Policy, and then at Windows Update, so in practice you should have installation media or a share ready. Using `-Remove` is not wrong, but do it on purpose and make sure you could find the files later. For a role removed because the server will never need it, it is a sound choice. For one that might return, plain uninstall is kinder to your future self.

### Leftover supporting features

Removing a role removes it and the role services beneath it, and the tools offer to remove features that only that role needed. Shared supporting components may stay, because another role could be using them, as lesson 4 explained. After the removal, list what is installed and ask of each remaining item: is there a reason for this to be here? If a supporting feature has no purpose left, remove it in a second step, in the same way, and check first that nothing depends on it.

### Verify and record

When the command finishes, do three things. Check the state with `Get-WindowsFeature` and confirm that the item is no longer marked installed. Check that the services people rely on still work: for HQ-APP01 that means opening the intranet site and a file share. Then write down what you removed, when and why in the ticket, and attach the list of installed roles as evidence. The ticket should end with a server that has exactly the roles it was meant to have.

### In practice

- Preview the removal of the Print and Document Services role and read the list:

```powershell
Uninstall-WindowsFeature -Name Print-Services -WhatIf
```

- Remove it, then confirm its state is no longer Installed:

```powershell
Uninstall-WindowsFeature -Name Print-Services
Get-WindowsFeature -Name Print-Services
```

- Review everything still installed against the ticket, and keep the output as evidence:

```powershell
Get-WindowsFeature | Where-Object Installed | Select-Object DisplayName, Name
```

- If the server is short on disk and the role will not return, add `-Remove` to delete its files. Know where the installation media or another source is first.

### Common mistakes

- Removing a role while a share, site or printer in it is still in use.
- Trying to remove Active Directory Domain Services with a plain uninstall instead of demoting the domain controller.
- Removing a role without a backup or a note of what changed.
- Using `-Remove` to save disk space, then having no source for the files when you reinstall the role later.
- Forgetting to verify the result and update the ticket.

### Key ideas

- Check who uses a role, back up or checkpoint the server, and choose a maintenance window before you remove anything.
- A domain controller must be demoted before its role is removed.
- `Uninstall-WindowsFeature` removes a role, and `-WhatIf` previews it. Management tools stay unless you add `-IncludeManagementTools`.
- Uninstalled leaves the files available for a quick reinstall. `-Remove` deletes them to free space, and then you need a source for the files, such as installation media, to come back.
- Finish by verifying the state, checking that dependent services still work, and recording the change.

### Key terms

- **`Uninstall-WindowsFeature`**: the cmdlet that removes roles, role services and features.
- **Demotion**: the process that retires a domain controller before its role is removed.
- **Maintenance window**: an agreed time for changes that may need a restart.
- **Component store (`WinSxS`)**: the folder where Windows keeps feature files so they can be installed without media.
