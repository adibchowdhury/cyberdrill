# Module 28: Group Policy Management

## Lesson 1: GPMC and GPOs

Think about what it takes to make sure that two hundred computers lock their screens after ten minutes of inactivity. Visiting each one is slow, and some will always be missed. Even if you do it once, a new computer next month will not have the setting. **Group Policy** solves this. You write the setting once, in a container called a **Group Policy Object**, and every computer or user it is aimed at applies it automatically. This lesson explains what a GPO is, what it is made of, how it is stored, and how to find your way around the console you use to manage them.

### What a GPO is

A **Group Policy Object**, or **GPO**, is a named bundle of settings. "Workstation Baseline" might hold the screen-lock rule, a rule that turns on the firewall, and a few settings for Windows Update. A GPO does nothing by itself. It takes effect only when it is **linked** to a place in the directory, which is the subject of the next lesson. For now, think of it as a document of settings that the domain hands to the computers it is linked to.

Every GPO has two halves. **Computer Configuration** applies to the computer, whoever signs in to it. The firewall setting belongs here, because a firewall belongs to the machine. **User Configuration** applies to the user, on whichever computer they sign in. A setting that hides the Control Panel belongs here, because it follows a person. Choosing the right half is a common beginner decision, and a setting placed in the wrong one will not have any effect.

### Policies and preferences

Inside each half, settings come in two kinds. **Policies**, found under the Policies folder of the editor, are enforced. The computer applies them, and in most cases the user sees the option greyed out and cannot change it. **Preferences**, under the Preferences folder, set a starting value for something, such as a mapped network drive, a printer or a registry value. They are easier for a user to change afterwards, and Windows does not keep them locked. When you need the user to be unable to change a setting, use a policy. When you only want to set up a convenient default, use a preference.

Most policy settings are **Administrative Templates**, a very large catalog of settings that each change one registry value on the computer. The catalog is defined in `.admx` files, which describe the settings, and matching language files that give them readable names. Because every administrator who edits a GPO needs the same catalog, the files are best kept in one place on the domain controllers, called the **central store**, which is a `PolicyDefinitions` folder inside SYSVOL.

### Where a GPO is stored

A GPO is not a single file. It lives in two places, and both must be healthy for it to work. The **Group Policy Container** is an object in Active Directory. It holds the GPO's name, its unique identifier (a GUID) and its status, and it replicates between domain controllers with the rest of the directory. The **Group Policy Template** is a folder in the SYSVOL share on the domain controllers, at a path of the form `\\harborline.local\SYSVOL\harborline.local\Policies\{GUID}`, and it holds the actual settings files. It replicates by the separate SYSVOL mechanism.

When a computer applies a GPO, it reads the container from Active Directory to learn that it exists and then reads the template from SYSVOL to get the settings. If the two halves have fallen out of step, because replication of one of them is broken, GPOs behave strangely: they apply on one computer and not another, or they show up in the console but do nothing. When Group Policy misbehaves across the board, replication is the first thing to check.

### The two GPOs every domain has

A new domain starts with two GPOs. The **Default Domain Policy** is linked to the domain and holds the domain-wide account settings: the password policy, the account lockout policy and the Kerberos policy. The **Default Domain Controllers Policy** is linked to the Domain Controllers OU and holds the rights and auditing settings that suit domain controllers.

The advice that follows from this is to leave them mostly alone. Keep the Default Domain Policy for the settings that must live at the domain level, and create new, clearly named GPOs for everything else. If you pile settings into the default policy, it becomes hard to see what your domain does, and a mistake in it affects everyone.

### The console

You manage all of this in the **Group Policy Management Console**, or **GPMC**. In its tree you will see your forest, then your domain, then the OUs. The **Group Policy Objects** container holds every GPO in the domain. Select a GPO, and four tabs describe it: **Scope** shows where it is linked and to whom it applies, **Details** shows its status and identifiers, **Settings** shows only the settings that are configured, and **Delegation** shows who may edit it. Two other nodes are for checking your work: **Group Policy Modeling** predicts the result of a planned change, and **Group Policy Results** reads what actually happened on a real computer. Lesson 6 uses them.

Even without a domain, every Windows computer has a **local Group Policy**, edited with `gpedit.msc` on editions that include it. Domain GPOs are applied after it and win where the two disagree.

### In practice

On a management server, install the console, then open it:

```powershell
Install-WindowsFeature GPMC
gpmc.msc
```

On a Windows client the console comes with the Remote Server Administration Tools. To see every GPO from a prompt, with its state and when it last changed:

```powershell
Get-GPO -All | Select-Object DisplayName, GpoStatus, ModificationTime
```

`GpoStatus` tells you whether each half of the GPO is enabled. Before you change any GPO, take a backup, so that you can return to the old version:

```powershell
Backup-GPO -Name "Workstation Baseline" -Path C:\GPOBackups
```

### Common mistakes

- Putting every setting in the Default Domain Policy, so that nobody can tell what the domain enforces.
- Using vague names like "New GPO", when the name should say what the GPO is for, such as "Workstation Baseline".
- Expecting a preference to stop users changing a setting. Only policies lock.
- Forgetting that a GPO has a container and a template. If SYSVOL replication is broken, GPOs behave oddly.

### Key ideas

- A GPO is a named bundle of settings with a Computer Configuration half and a User Configuration half.
- Policies are enforced. Preferences set defaults that users can change.
- A GPO is stored as a container in Active Directory and a template in SYSVOL, and both must replicate.
- Every domain has a Default Domain Policy and a Default Domain Controllers Policy. Keep new settings in your own GPOs.
- GPMC is the console for creating, checking and backing up GPOs.

### Key terms

- **GPO**: a named collection of Group Policy settings.
- **GPMC**: the console for managing GPOs across the domain.
- **Group Policy Container and Template**: the Active Directory half and the SYSVOL half of a GPO.
- **Administrative Templates**: registry-based settings defined by `.admx` files.
- **Central store**: the shared `PolicyDefinitions` folder in SYSVOL.

## Lesson 2: Create and link GPOs

Creating a GPO is like writing a notice and leaving it on your desk: nothing happens until you pin it where people will see it. In Group Policy that act is **linking**. The link decides who receives the GPO, so most of the skill of using Group Policy is putting a link in the right place. This lesson shows what you can link to, how a new GPO is created and linked, and how long the computers take to notice.

### Where a GPO can be linked

A GPO can be linked to three kinds of container: a **site**, a **domain**, or an **organizational unit**, the OU. Sites are groups of well-connected networks, and are rarely used for policy. The domain link affects everything in the domain, so it is reserved for settings that really are universal. The OU is the everyday choice, because OUs are how you group the users and computers of a company.

You cannot link a GPO to a security group, and you cannot link one to the built-in Users and Computers containers. Both facts have consequences. A group is a way to say who has access, while an OU is a way to say where an object sits for management. And because new computer accounts normally land in the default Computers container, which cannot take a link, a computer that has not been moved into an OU will miss the policy you wrote for its department. That is why an organized directory has an OU for workstations, an OU for servers, and so on.

### How the link works

A single GPO can be linked in several places, and one container can have several GPOs linked to it. A link is an object of its own, with a few settings. **Link Enabled** switches the link on or off: turning it off stops the GPO applying there and keeps the GPO and its other links untouched, which is a safer way to pause a policy than deleting it. **Enforced** makes the GPO win over others, covered in the next lesson. When several GPOs are linked to one container, **link order** decides which one is processed last.

A GPO also has a **GPO Status**, with options to disable the Computer Configuration half, the User Configuration half, or both. If a GPO uses only one half, disable the other. Windows then does not waste time reading an empty section, and the next administrator can see at a glance what the GPO is meant to do.

### Choosing the right OU

Remember the two halves of a GPO. Computer settings reach a computer through GPOs linked to the OU where the **computer account** is. User settings reach a person through GPOs linked to the OU where the **user account** is. Link the Workstation Baseline to the OU that holds the workstations. Link a GPO that maps a drive for accountants to the OU that holds the accountants' user accounts. A user-only GPO linked to an OU that contains only computers does nothing, because no user object lives there. Loopback processing, in Lesson 5, is the deliberate exception.

### How and when computers pick it up

Policy is not pushed instantly. Computers **refresh** it themselves. A computer reads its computer policy when it starts and then again in the background about every 90 minutes, with a random delay of up to 30 minutes so that all computers do not call the domain controller at once. A user's policy is read at sign-in and then on the same background cycle. Domain controllers refresh more often, about every 5 minutes. So after you link a GPO, expect that it may take up to two hours to reach every computer, and that a computer which is switched off will get it when it next starts.

Some settings need more than a background refresh. Software installation and some folder settings are only applied at startup or sign-in, because they cannot change while the user is working. A background refresh will tell you when a restart or a sign-out is needed.

### Naming and ownership

With dozens of GPOs, names are the only documentation many administrators ever read. A convention that says what the GPO configures and whom it targets, such as "Workstation Baseline" or "Accounting Drive Maps", lets the next person understand the design from the list alone. Put the reason for the GPO and the ticket that asked for it in its comment field, and record who may edit it on the Delegation tab. A GPO nobody owns tends to collect unrelated settings until nobody dares to touch it.

### In practice

In GPMC, right-click the OU, choose Create a GPO in this domain, and Link it here, and give the GPO its name. Then right-click it and choose Edit to open the Group Policy Management Editor. The same in PowerShell, on one line of work:

```powershell
New-GPO -Name "Workstation Baseline" |
    New-GPLink -Target "OU=Workstations,DC=harborline,DC=local"
```

The first command creates the GPO, and the pipe hands it to `New-GPLink`, which links it to the OU named by its distinguished name. To put a registry-based setting into the GPO from PowerShell:

```powershell
Set-GPRegistryValue -Name "Workstation Baseline" `
    -Key "HKLM\Software\Policies\Contoso" -ValueName "Example" -Type DWord -Value 1
```

On a client, do not wait for the cycle. Refresh now and watch what happens:

```powershell
gpupdate /force
Invoke-GPUpdate -Computer ACC-PC07 -RandomDelayInMinutes 0
```

The first runs on the computer itself, and `/force` makes it reapply every setting instead of only the ones that changed. The second runs from an administrator's PC and asks a remote computer to refresh by scheduling the `gpupdate` command there. Because it works through a scheduled task, the cmdlet can add a random delay to spare the network, so a refresh you expect at once may not start straight away. `-RandomDelayInMinutes 0` makes the refresh run as soon as the task is scheduled. For this to work, the remote computer's firewall must allow Remote Scheduled Tasks Management (RPC and RPC-ERMAP) and Windows Management Instrumentation (WMI-IN). In GPMC you can also right-click an OU and choose Group Policy Update to do the same for its computers. If `gpupdate` reports that a restart or sign-out is needed, do it.

Before you link a new GPO to a large OU, link it first to a small test OU that holds one or two computers, check the result, and only then widen it.

### Common mistakes

- Creating a GPO and never linking it, then wondering why nothing changes.
- Linking a user-only GPO to an OU that holds only computers, which has no effect without loopback.
- Leaving computers in the default Computers container, which no GPO can be linked to.
- Testing on the whole domain instead of a small test OU.
- Leaving an unused half of a GPO enabled.

### Key ideas

- A GPO takes effect only when linked to a site, a domain or an OU. Groups and the default containers cannot be linked.
- Link a GPO to the OU that holds the objects it is meant for: computers for computer settings, users for user settings.
- A link can be disabled or enforced, and multiple GPOs on one container are ordered by link order.
- Computers refresh policy at start-up and about every 90 minutes, with a random offset. Domain controllers refresh every 5 minutes.
- Use `gpupdate /force` to refresh now, and test on a small OU first.

### Key terms

- **Link**: the connection between a GPO and a site, domain or OU.
- **Link order**: the position of a GPO in the list on one container.
- **Enforced**: a link setting that stops the GPO being overridden.
- **Background refresh**: the periodic policy update that needs no restart or sign-in.
- **GPO status**: the setting that enables or disables each half of a GPO.

## Lesson 3: Inheritance and precedence

On a single workstation at Harborline, several GPOs may apply at the same moment: one linked to the domain, one to the Workstations OU, one to a sub-OU for the accounts department. Some of them will set the same option differently. The domain GPO says the screen locks after 15 minutes and the OU GPO says 10. The computer needs a rule for deciding, and you need the same rule, or you cannot predict what a user will get. This lesson gives you the rule and the few ways of changing it.

{{visual:gpo-precedence}}

### The order GPOs are processed in

Group Policy is processed in a fixed order, remembered by the letters **LSDOU**: **local** first, then **site**, then **domain**, then **OU**. Each stage can change what the earlier stages decided, and where two settings conflict, the one processed **last wins**. So the OU beats the domain, the domain beats the site, and the site beats the local policy on the machine. In the diagram, follow the layers from the bottom up and watch which value is left standing at the end.

Settings that do not conflict are **combined**. If the domain GPO sets a screen lock and the OU GPO sets a wallpaper, the computer gets both. Only a clash on the same setting means that one has to lose.

### Inheritance down the OUs

OUs can be nested, with child OUs inside parent OUs. Policy flows downward: a GPO linked to the Workstations OU also applies to every computer in a sub-OU beneath it. This is **inheritance**. The OU closest to the object is processed last, so the deepest GPO has the final word. The accounts sub-OU can therefore tighten or relax what the Workstations OU sets, for just its own computers.

When several GPOs are linked to the same container, **link order** decides between them. The one with link order **1** is processed last and so has the highest precedence. The numbering confuses people because it works the opposite way from a queue: the first place in the list is the last to be applied, and so the winner.

### The three ways to change the outcome

Normally LSDOU gives the result you expect. There are three tools for the cases where it does not, and each should be used sparingly.

**Block Inheritance** is set on a domain or an OU. It stops GPOs from containers above from applying below it. It suits an OU that must follow its own rules, such as a special lab. The cost is that anyone reading the design has to remember that the OU is cut off.

**Enforced** is set on a GPO link, and does the opposite: the GPO's settings win even over GPOs processed later, and the GPO still applies below a Block Inheritance. If the domain GPO is enforced, the workstation gets 15 minutes, not the 10 from the OU. It is meant for rules that a central team requires everywhere, such as a security baseline.

The third is a point about values rather than links. A setting can be **Enabled**, **Disabled** or **Not Configured**. Not Configured means "no opinion" and overrides nothing. Disabled is a real value that does override. If you meant "leave it alone" but set Disabled, you will switch off whatever a GPO above had enabled.

### The exception: domain account policy

A few settings do not follow LSDOU. The password policy, the account lockout policy and the Kerberos policy for **domain accounts** take effect only from a GPO linked at the **domain** level. The reason is that domain accounts are checked by domain controllers against one rule for the whole domain. A GPO linked to an OU that sets a different password length will change the local accounts of the computers in that OU, but will not change the rules for domain users. To give a group a different password policy, the domain offers fine-grained password policies, a separate feature.

### A worked example

Work through the screen lock. The domain GPO sets 15 minutes. The Workstations OU GPO sets 10 minutes. No other GPO touches the setting. Order of processing: the domain GPO first, then the OU GPO. The last value is 10, so the workstation locks after 10 minutes. Now mark the domain link as Enforced. The domain GPO now wins, and the workstation gets 15. Nothing about the OU GPO changed, only the link above it. Finally, put the workstation in an OU with Block Inheritance on, and without enforcement: the domain GPO no longer reaches it at all, and the OU GPO is the only source.

### In practice

In GPMC, click an OU and open the Group Policy Inheritance tab. It lists every GPO that reaches the OU, in the order of precedence, and shows which are blocked or enforced. The PowerShell version:

```powershell
Get-GPInheritance -Target "OU=Workstations,DC=harborline,DC=local"
```

To change precedence, move the link up or down in the list, or set it from a prompt:

```powershell
Set-GPLink -Name "Workstation Baseline" `
    -Target "OU=Workstations,DC=harborline,DC=local" -Order 1
Set-GPLink -Name "Workstation Baseline" `
    -Target "OU=Workstations,DC=harborline,DC=local" -Enforced Yes
```

To block inheritance on an OU:

```powershell
Set-GPInheritance -Target "OU=Kiosks,DC=harborline,DC=local" -IsBlocked Yes
```

When a user says "my screen locks after the wrong time", do not guess which GPO set it. Run `gpresult` on their computer (Lesson 6), which shows the winning GPO for every setting.

### Common mistakes

- Assuming the first GPO in the list is applied first and loses. Link order 1 is applied last and wins.
- Overusing Block Inheritance and Enforced until nobody can predict the outcome.
- Setting a value to Disabled when you meant Not Configured.
- Expecting an OU GPO to change the domain password policy.
- Forgetting that settings which do not conflict are combined, not replaced.

### Key ideas

- GPOs are processed local, site, domain, then OU. The last one processed wins a conflict.
- Child OUs inherit from their parents, and the deepest OU has the final word.
- On one container, link order 1 is applied last and has the highest precedence.
- Block Inheritance stops higher GPOs. Enforced makes a GPO win and survive blocking. Use both rarely.
- Not Configured overrides nothing. Domain account password, lockout and Kerberos rules come only from the domain-level GPO.

### Key terms

- **LSDOU**: the processing order: local, site, domain, OU.
- **Precedence**: which GPO wins when they conflict. The last applied wins.
- **Inheritance**: the flow of policy from parent containers to child containers.
- **Block Inheritance**: stops higher-level GPOs applying to an OU.
- **Enforced**: makes a GPO's settings win and survive Block Inheritance.

## Lesson 4: Security filtering

A GPO linked to an OU applies to every user and computer in it. That is usually right, but not always. Perhaps only the accounting staff should get a particular drive mapping, though all accountants and non-accountants share one OU. You could rearrange the directory, moving people into new OUs, or you could narrow the GPO itself. **Security filtering** is the second option: it uses permissions on the GPO to say who it applies to, without moving anyone.

### How a GPO decides if it applies

Every GPO is an object with a list of permissions, like a file or a folder. For a GPO to apply to a user or computer, that object needs two permissions on it: **Read**, so that it can see the GPO, and **Apply group policy**, which is the specific right to have it applied. Linking a GPO to an OU defines the pool of objects that could receive it, and the permissions decide which of them actually do.

By default, a new GPO gives both permissions to the **Authenticated Users** group. That group contains every signed-in user and also every computer account, because computers authenticate to the domain too. So by default, a GPO applies to everyone in the scope of its links.

### How to filter to a group

To restrict a GPO, you take the Apply permission away from Authenticated Users and give Read and Apply to the group you want, for example `Accounting-Staff`. Now only members of that group receive the GPO, even though the GPO is linked to an OU with many more people in it. Filter to a **security group**, not to individual people. When someone joins or leaves accounting, you change the group and the GPO follows with no editing.

If the GPO has Computer Configuration settings, the group has to contain **computer accounts**, because those settings are applied to the machine. A group of users does nothing for a computer-side GPO. Put the target computers into a security group and filter on that.

### The 2016 change that catches people

There is a well-known trap. A security update released in 2016, MS16-072, changed how user policy is retrieved: it is now fetched using the **computer's** identity, not the user's. A consequence is that the computer account must be able to **Read** the GPO. If you remove Authenticated Users completely and add only a user group, the computers can no longer read the GPO, and it silently stops applying to anyone.

The safe practice is to remove only the **Apply group policy** permission from Authenticated Users and leave **Read** in place, then add your group with both Read and Apply. Everyone can then see the GPO, and only your group applies it.

### Seeing the filtering at work

A quick way to feel how this works is to follow one computer through the Harborline example. The Workstation Baseline is linked to the Workstations OU, which holds the computer `ACC-PC07`. The baseline is filtered to the group `Accounting-Computers`, and `ACC-PC07` is not in it yet. At the next refresh, the computer finds the GPO through the OU link, reads its permission list, and sees that its account has Read through Authenticated Users but no Apply right. It skips the GPO. You add `ACC-PC07` to the group, and the computer must restart or renew its ticket for the new membership to count, because a computer learns its groups when it starts. After that, the GPO applies. Many "the policy does not work" calls come down to exactly this: the membership was changed, and nobody restarted the machine.

### Deny and WMI filters

You can also set **Deny** on the Apply permission for a group. Deny overrides any grant, so it works as an exception: "everyone except contractors". It also overrides in surprising ways, for example if a person is in both an allowed and a denied group, Deny wins. Use it only when you must, and write down why.

A **WMI filter** is a different tool. It attaches a query to the GPO, and the GPO applies only if the query is true on that computer, for example "only when the operating system is Windows 11". WMI filters answer questions about the computer's own state, which security groups cannot. They cost more to evaluate on every refresh, so use them only when a group would not do.

Remember what filtering is for. It decides **whether** a GPO applies to an object. It does not change **which** GPO wins when two apply and disagree. That remains the job of precedence from Lesson 3.

### In practice

In GPMC, select the GPO and open the Scope tab. Under Security Filtering, add `Accounting-Staff`. Then open the Delegation tab, choose Advanced, find Authenticated Users and untick Apply group policy, while leaving Read ticked. The same in PowerShell:

```powershell
Set-GPPermission -Name "Workstation Baseline" -TargetName "Accounting-Staff" `
    -TargetType Group -PermissionLevel GpoApply
Set-GPPermission -Name "Workstation Baseline" -TargetName "Authenticated Users" `
    -TargetType Group -PermissionLevel GpoRead -Replace
```

The first command grants the group Read and Apply (the `GpoApply` level includes reading). The second replaces Authenticated Users' permission with Read only. To see who a GPO applies to:

```powershell
Get-GPPermission -Name "Workstation Baseline" -All
```

When a GPO does not apply to a computer that should receive it, look at this list first, then at `gpresult`, which names "Denied (Security)" when permissions are the reason.

### Common mistakes

- Removing Authenticated Users completely, so the GPO silently stops applying to anyone.
- Filtering a computer-side GPO to a group of users instead of computers.
- Reaching for Deny when granting to a group would be clearer.
- Filtering to individual users, so every staff change becomes a GPO edit.
- Using security filtering to fix a problem that a better OU design would solve.

### Key ideas

- A GPO applies to an object only if the object has Read and Apply group policy on it.
- New GPOs give both to Authenticated Users, so they apply to everyone in scope.
- To filter, remove Apply from Authenticated Users, keep Read, and grant Read and Apply to a group.
- Computer settings need the computer accounts in the group, not users.
- Filtering decides whether a GPO applies, not which wins. WMI filters test conditions on the computer.

### Key terms

- **Security filtering**: limiting a GPO to chosen groups by using permissions.
- **Apply group policy**: the permission an object needs, with Read, for a GPO to apply to it.
- **Authenticated Users**: the default group that receives a new GPO.
- **Deny**: a permission that overrides every grant.
- **WMI filter**: a query that must be true on a computer for a GPO to apply.

## Lesson 5: Loopback processing

Usually the settings follow the object they belong to. User settings follow the person from computer to computer, and computer settings stay with the machine. That is what you want for a staff laptop. It is not what you want for a lobby kiosk, a classroom PC or a Remote Desktop server, where the right desktop depends on **which machine** it is, not who happens to sit down. A manager signing in to a lobby kiosk should not get the manager's full desktop. **Loopback processing** is the setting that makes user settings follow the computer.

### The problem loopback solves

Without loopback, Windows builds a user's settings from GPOs linked along the path of the **user account**: the domain, and the OU that contains the user. Where the user signs in makes no difference. A receptionist's account in the Reception OU receives the reception GPOs, wherever they are. If you create a GPO with locked-down User Configuration and link it to the OU of the kiosk computers, it does nothing, because the kiosk computers are not where the user accounts are.

You could try to solve it by moving users around, but people use many computers. You could try to give kiosk users a separate account, but the managers still sign in too. What you want is the rule "whoever signs in on this machine gets this desktop", and loopback is that rule.

### How loopback works

With loopback turned on, the computer tells Windows at sign-in: "do not take user settings only from the user's own OU; also take them from the GPOs that apply to **me**". Windows then reads the User Configuration half of the GPOs that reach the computer's OU. The mode decides how those settings combine with the user's own.

In **Replace** mode, the user's own GPO user settings are ignored entirely, and only the computer's GPOs supply user settings. A manager who signs in to the kiosk gets exactly the kiosk desktop. In **Merge** mode, Windows applies the user's GPOs first and then the computer's on top, so computer-based settings win any conflict, but the user keeps everything that does not clash, such as their drive mappings.

### Turning it on

Loopback is itself a setting, found in the computer half of a GPO, under Computer Configuration, Administrative Templates, System, Group Policy: **Configure user Group Policy loopback processing mode**. You enable it, choose Replace or Merge, and link that GPO to the OU that holds the computers. The GPO that carries the user settings must also reach those computers: it can be the same GPO, with both halves used, or a second GPO linked to the same OU. In either case, security filtering must still allow the signing-in user to receive it, which includes Read on the GPO, as in Lesson 4.

### Following one sign-in

It helps to trace what happens when a manager, `mchen`, signs in at the kiosk `LOBBY-KS01` with Replace mode on. The computer starts and applies its own Computer Configuration, which includes the loopback setting. When `mchen` signs in, Windows first finds the GPOs that would normally apply to `mchen` from the manager's own OU. Because loopback is on in Replace mode, it throws that list away. It then builds a new list from the GPOs that apply to the kiosk's OU and applies their User Configuration. The manager sees the locked-down desktop. When the manager signs in at their own laptop later, which has no loopback, everything is back to normal. Nothing about the manager's account changed at any point.

### Where loopback belongs

Loopback suits shared or locked-down machines: kiosks, classroom and lab PCs, reception displays, conference-room systems and Remote Desktop session hosts, where every user should get the same restricted setup. It does not belong on ordinary staff machines, where people expect their own environment to follow them. It is also an easy setting to forget about. Someone reading the OU later sees user settings that match nobody's user OU and cannot tell why a user gets them. Keep loopback GPOs few and named for their purpose, such as "Kiosk Lockdown (loopback)", and note in the description why it is on.

Choose the mode with care. Replace gives the most predictable result and is the usual choice for a true kiosk. Merge fits a shared machine, such as a Remote Desktop server, where users should keep their own mapped drives and printers but also receive a few extra rules.

### In practice

You are asked to lock down the reception kiosks. Plan it in four steps:

1. Move the kiosk computer accounts into their own OU, `Kiosks`.
2. Create a GPO named "Kiosk Lockdown", enable loopback in Replace mode in its Computer Configuration, and put the User Configuration settings in the same GPO: hide the drives, set the wallpaper, remove access to the Control Panel.
3. Link the GPO to the `Kiosks` OU.
4. Sign in at a kiosk with a normal user account and a manager account and check that both see the locked desktop.

To see what applied, produce the HTML report of the Resultant Set of Policy on that kiosk:

```cmd
gpresult /h C:\Temp\gp.html /f
```

The user section lists the GPOs that supplied the user settings and where they came from. You can also try the combination before deploying, with the Group Policy Modeling wizard in GPMC, which lets you choose a user and a computer and turn loopback on to preview the result.

### Common mistakes

- Enabling loopback in a GPO linked to a user OU instead of the computers' OU.
- Putting the user settings in a GPO that reaches only the user OU, then expecting kiosk behavior.
- Using Replace and being surprised that the user's usual drive maps disappear.
- Leaving loopback on after a computer changes role, so a staff machine keeps a kiosk desktop.
- Not documenting why loopback is enabled.

### Key ideas

- Normally user settings come from the user's OU path, wherever the user signs in.
- Loopback makes user settings also come from GPOs that apply to the computer.
- Replace ignores the user's own user settings. Merge applies the computer's on top of them.
- It is enabled in Computer Configuration under System, Group Policy, and linked to the computers' OU.
- Use it for kiosks, labs and session hosts, and document it.

### Key terms

- **Loopback processing**: applying user settings based on the computer's GPOs.
- **Replace mode**: only the computer's GPOs supply user settings.
- **Merge mode**: user GPOs first, then the computer's GPOs on top.
- **Kiosk**: a shared machine locked to a fixed experience.

## Lesson 6: Verify with gpresult

A GPO that looks right in the console may not be doing anything on the machine it was meant for. You have linked it, filtered it, and checked the order, and still a user complains that the drive is missing. The console shows what you **intended**. To see what actually **happened**, you ask the computer. This lesson teaches the tools for that and a short routine for finding out why a setting did not arrive.

### The result that counts

After every GPO has been processed, with inheritance, filtering, precedence and loopback all applied, the computer and user are left with one combined set of settings. That final outcome is the **Resultant Set of Policy**, or **RSoP**. It is what the person actually experiences, so it is the only thing worth verifying. Two GPOs can each look correct and still combine into something you did not expect. The same goes for a change that looks harmless in the editor. A setting you add to an OU GPO may be overridden by an enforced domain GPO you had forgotten about, and the console will not warn you. Only the result on the computer tells you which GPO won, and that is why a change is not finished until you have looked at it there.

### Reading a gpresult report

The command that reports the RSoP is `gpresult`. You run it on the computer that has the problem, not on your own PC, or you point it at that computer with the `/s` option and name the user with `/user`. Its summary has several parts that are worth reading in order.

Near the top it shows the **site** the computer is in, the domain controller it used and the **last time policy was applied**. If that time is old, the computer has not been refreshing, which points to a connectivity problem. Next comes **Applied Group Policy Objects**: the list of GPOs that did reach this computer or user. The list that follows is as useful: **The following GPOs were not applied because they were filtered out**. Each is given with a reason, such as Denied (Security), which means filtering by permission; Empty, which means the GPO has no settings in that half; Disabled, which means the GPO or its link is switched off; or a WMI filter reason, which means the query came back false. The reason usually names the fix.

Finally the report lists the **security groups** the user and computer belong to. Group membership is read when the user signs in, so if you have just added someone to a group, they must sign out and in again before it counts.

### Where the report comes from

It is worth knowing how the report is made, because that explains its limits. When Windows processes policy, the Group Policy client records what it did: which GPOs it found, which it applied and the values it set. `gpresult` and the GPMC tool both read that record. They do not recalculate anything from the directory. So the report describes the last refresh on that computer, and if you changed a GPO a minute ago and the computer has not refreshed, the report will not show the change. Run `gpupdate /force` first when you want to test something you have just done.

### Two details that mislead

Computer settings need an **elevated** prompt. If you run `gpresult` without administrator rights, it reports only the user half and the computer half is missing, which looks like a policy failure but is not one. Also, "applied" is not the same as "in effect". A GPO can apply successfully and still lose a conflict to one with higher precedence, so look at the value itself as well as the list. The full HTML report helps here, because for each setting it names the GPO that won, which the short summary does not.

### A routine for missing settings

When a setting did not arrive, check in this order:

1. Can the computer reach a domain controller, and is it using the domain's DNS (Module 25)?
2. Does `gpupdate /force` complete without errors?
3. Is the GPO linked, and are both the GPO and the link enabled?
4. Is the object in the OU the GPO is linked to?
5. Does security filtering or a WMI filter include this object?
6. Is another GPO with higher precedence overriding the value?
7. Is SYSVOL replicating, so the settings files exist on the domain controller it used?

Working top to bottom rules out the most common and cheapest causes first. Step one catches the largest group of problems: a laptop that is at home without a VPN cannot reach a domain controller, so it keeps the settings of its last refresh and cannot receive new ones. Steps three and four catch most of the rest, and they are the ones people skip because they feel sure they linked it correctly. Open the Scope tab and check the link again before anything more complicated. When every step passes and the value is still wrong, you have a precedence problem, and the Winning GPO column in the HTML report names the GPO that set it, so you know which one to change.

### In practice

For a quick summary of what applied, run:

```cmd
gpresult /r
gpresult /r /scope computer
gpresult /r /scope user
```

`/scope` limits the report to the computer or user half. For a full report as a web page that you can search, save or send to a colleague, use:

```cmd
gpresult /h C:\Temp\gp.html /f
```

`/h` names the output file and `/f` overwrites it if it exists. You can also collect the same data without visiting the PC. In GPMC, right-click Group Policy Results and run the wizard for a computer and a user, which works when the remote computer is reachable. From PowerShell:

```powershell
Get-GPResultantSetOfPolicy -Computer ACC-PC07 -User HARBORLINE\jdoe `
    -ReportType Html -Path C:\Temp\rsop.html
```

For the Harborline project, sign in to a workstation as a normal user, run `gpresult /r`, and confirm that Workstation Baseline is listed as applied. Then check the outcome itself: the `S:` drive is mapped, the printer `OFFICE-PRN01` is present, and the screen lock is in effect. If a step fails, errors from Group Policy are written to the event log under Applications and Services Logs, Microsoft, Windows, GroupPolicy, Operational, which says what the client was doing when it failed.

### Common mistakes

- Running `gpresult` on the admin PC instead of the affected computer.
- Reading the user section after changing group membership, without signing in again.
- Forgetting an elevated prompt, then concluding that computer policy is missing.
- Assuming "applied" means the setting is visible, when a higher-precedence GPO may override it.
- Changing several things at once, so you cannot tell which one worked.

### Key ideas

- The Resultant Set of Policy is the final combined result, and it is what you verify.
- `gpresult` runs on the affected computer and lists applied and filtered GPOs, with reasons.
- Group membership is read at sign-in, and computer settings need an elevated prompt.
- Work through connectivity, refresh, link, OU, filtering, precedence and SYSVOL in order.
- Group Policy Results in GPMC and `Get-GPResultantSetOfPolicy` collect the same report remotely.

### Key terms

- **Resultant Set of Policy (RSoP)**: the final combined policy after everything is processed.
- **gpresult**: the command that reports the policy actually applied to a computer and user.
- **gpupdate**: the command that refreshes policy now.
- **Group Policy Results**: the GPMC tool that gathers RSoP from a remote computer.

## Lesson 7: Managing GPOs as code

Clicking through GPMC is fine for one small change. It gives you no record of what changed, no safe way to test it and no quick way back when a change breaks something at 9 a.m. on a Monday. In a real environment, GPOs are as important as any production system, since one wrong setting can reach every computer in the company within two hours. **Managing GPOs as code** means using PowerShell to create, back up, copy, compare and restore them, so that changes are repeatable, reviewable and reversible.

### The tools

The **GroupPolicy** PowerShell module comes with the Group Policy Management feature, the same one that installs GPMC. It contains cmdlets for nearly every console task: `New-GPO`, `New-GPLink`, `Backup-GPO`, `Restore-GPO`, `Copy-GPO`, `Import-GPO`, `Get-GPOReport` and `Set-GPRegistryValue`, among others. Once you know the console, the cmdlets are the same actions in a form that can be saved in a script, run twice with the same result, and attached to a change ticket. You get the module on a management PC by installing the Remote Server Administration Tools, and on a server by installing the GPMC feature. Run `Get-Command -Module GroupPolicy` to see everything it offers, and `Get-Help Backup-GPO -Examples` to see how a cmdlet is used. Reading the examples is the quickest way to learn a cmdlet you have not met.

### Back up before every change

A **GPO backup** is a folder of files holding a GPO's settings and its security filtering. Take one before every change, so that the last known good version can be restored in a minute. What a backup does not contain is also worth knowing: it does not store the **links** to OUs, and WMI filters are separate objects that the backup only refers to. If a GPO has been deleted and you bring it back, for example with `Import-GPO -CreateIfNeeded` (`Restore-GPO` fails when the GPO no longer exists), you must link it again. So record the links in your change notes or export them with a script as well. Keep backups somewhere that survives the loss of the domain controller, not on the same server.

`Restore-GPO` returns a GPO to a backed-up state. `Import-GPO` is a different, more flexible tool: it copies the settings from a backup into another GPO, which may have a different name or live in a different domain. That is how a GPO tested in a lab is promoted into production.

### Test on a copy

Never try a change for the first time on the GPO that everyone receives. `Copy-GPO` makes a duplicate inside the domain (add `-CopyAcl` if the copy should keep the original's permissions), which you link to a **test OU** that holds one or two computers. You change the copy, check the result with `gpresult`, and only when it behaves do you apply the same change to the real GPO. This costs a few minutes and removes the worst failures. The test OU should contain machines that match the real ones: the same Windows version and the same kind of user, otherwise the test proves little. A test copy also lets you break things deliberately, for example to learn what a setting really does before you recommend it to anyone.

### Prove what changed

`Get-GPOReport` writes a GPO's settings to HTML or XML. Save a report before a change and another after, and you have a precise record of what differs, which a reviewer or an auditor can read without opening the console. Keep the reports, the backup and the script together, in version control or in the change folder next to the ticket, so that months later you can answer "what did we change, when, and why". The report is also the easiest way to review someone else's work: ask for the before and after reports in the ticket, and compare the two settings lists yourself before you approve the change.

### What the cmdlets cannot do

`Set-GPRegistryValue` writes registry-based policy values, which covers many Administrative Templates settings. It does not cover everything. Most security settings, such as user rights assignments, and the Group Policy Preferences are stored in other formats and still have to be edited in the console, or imported from a GPO that already has them. So code and the console work side by side: use code for the repeatable parts, backups, copies, links and reports, and the console for the settings that have no cmdlet.

### A safe routine

Change a GPO the way you would change any production system: back up, copy to a test GPO, change and verify the copy, record a report, apply to the real GPO, verify again with `gpresult`, and keep the means to go back. The routine is slow only the first time. After that, a script can do the backup, copy and report steps in a few seconds, and what is left for you is the part that needs a human: deciding whether the change is a good idea and checking that it works on a real machine. Teams that skip the routine spend their time on the opposite: recovering from changes nobody can undo.

### In practice

Back up every GPO in the domain before a change, with a comment saying why. The backup folder must already exist, so create it first:

```powershell
Backup-GPO -All -Path D:\GpoBackups\2026-12-18 -Comment "Before screen lock change"
```

Copy the production GPO and link the copy to a test OU:

```powershell
Copy-GPO -SourceName "Workstation Baseline" -TargetName "Workstation Baseline TEST"
New-GPLink -Name "Workstation Baseline TEST" -Target "OU=Test,OU=Workstations,DC=harborline,DC=local"
```

Set a registry-based value in the test GPO (the key and value name here are only an example):

```powershell
Set-GPRegistryValue -Name "Workstation Baseline TEST" `
    -Key "HKLM\Software\Policies\Contoso" -ValueName "Example" -Type DWord -Value 1
```

Save a report to attach to the ticket:

```powershell
Get-GPOReport -Name "Workstation Baseline TEST" -ReportType Html -Path D:\Reports\baseline-test.html
```

Once the test copy behaves, back it up and import its settings into production. If something breaks later, restore the production GPO from the backup taken before the change:

```powershell
Backup-GPO -Name "Workstation Baseline TEST" -Path D:\GpoBackups\2026-12-18-test
Import-GPO -BackupGpoName "Workstation Baseline TEST" -TargetName "Workstation Baseline" -Path D:\GpoBackups\2026-12-18-test
Restore-GPO -Name "Workstation Baseline" -Path D:\GpoBackups\2026-12-18
```

`Import-GPO` replaces the settings of the target GPO with those in the backup. `Restore-GPO` needs the original domain and the GPO to still exist; if the GPO was deleted, the cmdlet fails and `Import-GPO -CreateIfNeeded` is the way back. Each command reads a backup folder, so check which folder holds the version you mean before you run it. To start a clean-up, list GPOs that are not linked anywhere. Review each one before you remove it:

```powershell
Get-GPO -All | Where-Object { ([xml](Get-GPOReport -Guid $_.Id -ReportType Xml)).GPO.LinksTo -eq $null } |
    Select-Object DisplayName
```

### Common mistakes

- Changing a production GPO with no backup, so there is nothing to restore.
- Assuming a backup restores the links.
- Testing on real users instead of on a copy linked to a test OU.
- Importing over the production GPO before checking what the backup folder holds.
- Deleting "unused" GPOs without checking links, filtering and backups first.
- Keeping backups on the same server that could be lost with the domain.

### Key ideas

- The GroupPolicy module lets you do console tasks in repeatable, recordable scripts.
- Back up before every change. A backup holds settings and filtering, not the links.
- Test on a copy linked to a test OU before touching the production GPO.
- Reports before and after prove exactly what changed.
- Some settings still need the console, so use code and console together.

### Key terms

- **GPO backup**: a saved copy of a GPO's settings that `Restore-GPO` or `Import-GPO` can use.
- **Restore-GPO**: the cmdlet that returns a GPO to a backed-up state.
- **Import-GPO**: the cmdlet that copies settings from a backup into a chosen GPO.
- **Test GPO**: a copy of a production GPO used to try a change safely.
- **GPO report**: an HTML or XML description of a GPO's settings, made with `Get-GPOReport`.
