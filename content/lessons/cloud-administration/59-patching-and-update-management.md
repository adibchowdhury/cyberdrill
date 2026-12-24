# Module 59: Patching and Update Management

Most successful attacks use a flaw that already had a fix. Keeping virtual machines patched is one of the most valuable routine jobs in cloud administration, and one of the easiest to neglect. This module covers why patching matters, how Azure Update Manager and AWS Systems Manager Patch Manager patch Windows and Linux machines, how to schedule changes in maintenance windows, how patch baselines and compliance reporting work, and how to test updates and roll back safely.

## Lesson 1: Why patching matters

Most successful attacks do not use some secret trick. They use a flaw that the software maker already found and fixed, against a machine whose administrator has not yet installed the fix. Keeping virtual machines patched is therefore one of the most valuable routine jobs in cloud administration, and one of the easiest to neglect. By the end of this lesson you can explain what a patch is, why timing matters, which patches are your job in the cloud and which belong to the provider, how to decide what to patch first, and what a sensible patching policy looks like.

### What a patch is, and why the gap matters

A **patch** is an update that fixes a bug or a security flaw in software. **Patch management** is the whole cycle around it: finding out which updates exist, testing them, approving them, installing them on every machine, and checking that it worked.

The reason for urgency is the gap between a fix being published and a machine receiving it. When a vendor announces a flaw and releases an update, attackers read the same announcement. They compare the update with the old code to learn where the flaw was, and they scan the internet for machines that are still unpatched. For serious flaws this can start within hours or days. A server that was safe on Monday becomes a target on Tuesday not because anything on it changed, but because the world learned something about it.

Take a company web server running a web application framework. A flaw in that framework is published with a fix. If the administrator installs the fix within the week, the attacker's scan finds nothing. If nobody patches it for six months, the server is findable by anyone who knows which version to look for.

### How flaws are named and ranked

Public flaws are given an identifier called a **CVE** (Common Vulnerabilities and Exposures), such as CVE-2024-12345, so that everyone discusses the same flaw. A score called **CVSS** rates how severe a flaw is on a scale from 0 to 10. The score is a starting point and not the decision, because it does not know your environment.

Decide priority with three questions. How bad is the flaw: does it let an attacker run code on the machine? Is the machine exposed: a web server reachable from the internet matters more than an internal file server in a locked-down network? And is the flaw known to be exploited in the wild: a medium score with active attacks outranks a high score with none. A flaw that is serious, on an exposed machine and already being exploited is an emergency. The rest can wait for the next scheduled window.

### Which patches are yours

The shared responsibility model from module 1 decides who patches what. With infrastructure-as-a-service, such as a virtual machine, the provider looks after the hardware and the software that creates VMs, and you look after everything inside the VM: the **guest operating system**, the web server, the database software and the applications. Nobody else will install Windows updates or Linux package updates on your VM. With platform services, such as Azure SQL Database or Amazon RDS, the provider patches the underlying system for you, although you may still choose maintenance timing or the engine version. A common mistake is to assume the provider handles the VM, so an unpatched server sits in a data centre that is perfectly secure and still gets broken into.

### Kinds of updates and the cost of patching

Updates come in kinds. Security and critical updates fix flaws. Feature updates add or change behaviour. Driver and firmware updates affect hardware. On Linux, packages come from the distribution's repositories, including the kernel. Some updates need a **reboot** to take effect, which means a short outage, and that is why patching needs planning.

Patching also carries risk. An update can change behaviour and break an application that depended on the old version. The answer is not to skip patches. The answer is a process: test first, roll out in stages, keep a way to go back, and install within an agreed time. The next lessons build that process.

### A simple policy

A policy turns good intentions into a routine. For example: critical security updates within 7 days of release, other security updates within 30 days, and everything else monthly. Pair it with an **inventory**, a list of every machine with its operating system, owner and environment, usually taken from tags. You cannot patch a machine you do not know exists, and the forgotten test server is the one that gets attacked. Many compliance standards also expect timely patching and evidence that you did it, so the same records serve an auditor.

### In practice
- Check what a Windows machine is missing, and what a Linux machine would upgrade:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5
```

```bash
apt list --upgradable 2>/dev/null | head
dnf check-update | head
```

- Know your machines first. An inventory with operating system, owner and environment (from tags) is the starting point for any patch plan.
- Keep a simple policy, for example: critical security updates within 7 days, others monthly.

### Common mistakes
- Assuming the cloud provider patches your virtual machines.
- Patching only Windows and forgetting Linux machines and appliances.
- Treating all updates as equally urgent, or equally safe.
- Patching production first with no testing.
- Having no inventory, so forgotten machines never get updates.

### Key ideas

- A patch fixes a bug or security flaw. Attackers use the published fix to find unpatched machines within hours or days.
- Flaws have CVE identifiers and CVSS severity scores. Set priority by severity, exposure to the internet and known exploitation.
- For virtual machines you patch the guest operating system and software. For platform services such as Azure SQL Database or Amazon RDS the provider patches the underlying system.
- Updates differ by kind, and some need a reboot, which means planned downtime.
- Patching can break applications, so the answer is test, stage, roll out and keep a way back, not skipping patches.
- A written policy with deadlines and an inventory of every machine turns patching into a routine and gives auditors evidence.

### Key terms
- **Patch**: an update that fixes a bug or vulnerability.
- **CVE**: a public identifier for a known vulnerability.
- **Patch management**: the cycle of finding, testing, approving and installing updates.
- **Guest operating system**: the OS running inside a virtual machine, which the customer maintains.

## Lesson 2: Update management for Windows and Linux

Lesson 1 explained why you must patch. Now the practical question: how do you patch fifty machines, some on Windows and some on Linux, without logging in to each one? Both major clouds provide a service that checks which updates a machine is missing and installs them on many machines at once. By the end of this lesson you can explain how Azure Update Manager and AWS Systems Manager Patch Manager work, what each needs on the machine, how machines are selected, and the difference between checking and installing.

### The idea: scan first, install second

Both services separate two actions. An **assessment** (AWS calls it a scan) looks at a machine and lists the updates it is missing, without changing anything. An **installation** applies the updates. The separation is useful because assessment is safe to run all the time: it tells you the size of the problem before you touch production.

Imagine a fleet of twenty web servers and ten database servers. You run an assessment on all of them, find that the web servers are missing twelve updates and the database servers are missing nine, and read which are marked critical. Only then do you decide when to install.

### Azure Update Manager

**Azure Update Manager** assesses and installs operating system updates on Azure virtual machines. It also covers servers outside Azure, in your own data centre or another cloud, when they are connected to Azure through Azure Arc. It supports Windows Server and common Linux distributions, and it reads updates from Microsoft Update, from a WSUS server if you run one, or from the Linux distribution's package repositories.

It can **assess periodically**, about once every 24 hours, so the data stays current without anyone starting a scan. It can install updates **once**, immediately, for an urgent fix, or **on a schedule** by attaching machines to a maintenance configuration, which lesson 3 covers. Machines are chosen by subscription, resource group, location or tag, so consistent tagging makes patching manageable: a tag such as `patch-ring=2` can decide which schedule a machine joins.

### AWS Systems Manager Patch Manager

**Patch Manager** is the Systems Manager capability that patches Amazon EC2 instances, and on-premises servers registered with Systems Manager. In Systems Manager language these machines are **managed nodes**. For a node to be manageable, it needs the **SSM Agent** running on it, and an IAM **instance profile** that gives it permission to talk to Systems Manager. Without either, the node does not appear in Patch Manager at all. The built-in document `AWS-RunPatchBaseline` does the work, and its `Operation` parameter chooses `Scan` or `Install`.

One honest warning from AWS's own documentation: AWS does not test patches before they become available in Patch Manager. The testing is your job, which lesson 5 covers.

### What both services depend on

Both rely on an agent or extension on the machine. On an Azure VM the extension is placed for you when you use the service. A machine that is switched off, or that has lost its agent, cannot be assessed, so it quietly drops out of reports. Both also need network access to the update source. If a firewall rule or a network security group blocks outbound traffic to Microsoft Update or the Linux repositories, the scan can run but nothing can be downloaded. These two problems cause most "why is this machine not patching?" tickets.

### Update classifications

Updates are grouped so you can choose which to install. On Windows the classifications include Critical, Security, Update Rollup and Definition updates. On Linux they are grouped as security, critical or other, depending on what the distribution reports. The usual first choice for scheduled patching is Critical and Security, with other updates handled monthly after testing.

The names differ between systems, so read the list a tool shows you before you choose. A Windows machine may offer Critical Updates, Security Updates, Update Rollups, Definition Updates and Feature Packs, while an Ubuntu or Red Hat machine reports what its own repositories mark as security. Selecting only the security and critical groups keeps a routine run small and limits how much can change at once.
### Many tools or one view

Large organizations drift into using a different tool per team, and then nobody can answer "what is our patch status?". Choose one service per platform, make sure every machine reports to it, and build a single compliance view on top (lesson 4). That is a governance decision as much as a technical one.

Start small. Pick one resource group, assess every machine in it, and list which ones fail to report. Those failures, a missing agent, a blocked route or a machine that is off, are the typical gaps, and fixing them in a small group teaches you how to fix them across the estate.

Hybrid estates need extra care, because a server in your own data centre is easy to forget. Connecting it through Azure Arc, or registering it with Systems Manager, brings it into the same assessment and the same reports as the cloud machines, which is better than keeping a separate spreadsheet.
### In practice
- Assess a VM and list pending updates with the Azure CLI (the `az vm assess-patches` command):

```bash
az vm assess-patches --resource-group rg-shop-dev --name vm-shop-dev-001
```

- Install critical and security updates on a VM:

```bash
az vm install-patches --resource-group rg-shop-dev --name vm-shop-dev-001 \
  --maximum-duration PT2H --reboot-setting IfRequired \
  --classifications-to-include-win Critical Security
```

- On AWS, scan a node with the built-in document and read the results:

```bash
aws ssm send-command --document-name AWS-RunPatchBaseline \
  --targets Key=tag:Environment,Values=dev \
  --parameters Operation=Scan
aws ssm describe-instance-patch-states --instance-ids <instance-id>
```

### Common mistakes
- Running the install operation across all machines at once, so everything reboots together.
- Forgetting the agent: a machine without it cannot be assessed or patched.
- Blocking outbound access to the update source with a firewall or network security group rule.
- Using different tools per team with no single view of what is patched.

### Key ideas

- Assessment (a scan in AWS) lists missing updates without changing anything. Installation applies them. Assess often, install on a plan.
- Azure Update Manager patches Azure VMs, and servers elsewhere through Azure Arc, for Windows and Linux. Periodic assessment runs about every 24 hours.
- It installs updates once or on a schedule, and selects machines by subscription, resource group, location or tag.
- AWS Patch Manager patches EC2 instances and registered servers. They need the SSM Agent and an instance profile with permission to use Systems Manager.
- Both services need the agent or extension on the machine and network access to the update source.
- AWS does not test patches for you, so testing remains your job.
- Use one service per platform and one view of status, and tag machines consistently.

### Key terms
- **Azure Update Manager**: Azure's service to assess and install operating system updates.
- **Patch Manager**: the AWS Systems Manager capability for patching nodes.
- **Assessment**: a scan for missing updates without installing them.
- **SSM Agent**: the software that lets Systems Manager manage an EC2 instance.

## Lesson 3: Maintenance windows

Installing updates often means restarting the machine, and a restart means the service is unavailable for a few minutes. If patching happens whenever someone remembers, the outage happens at the worst moment, such as the middle of a busy afternoon. A **maintenance window** is an agreed time when changes such as patching and reboots are allowed, so downtime is planned and not a surprise. By the end of this lesson you can choose a window with the people who depend on the system, patch so that the service stays up, and create the schedule in Azure and in AWS.

### Choosing the window

A window is a business decision before it is a technical one. Ask the application owner when the system is quietest. For a shop that might be early on a Saturday morning, and it would not be the week of a major sale or the days around month-end for an accounting system. State the **time zone** in the ticket and in the configuration, because "2 am" means different things in London and in New York, and daylight-saving changes can move a window by an hour twice a year.

Make the window long enough for the updates, the reboot and a check afterwards, and short enough that it cannot run into business hours. If a typical patch run takes 40 minutes including a reboot, a three-hour window leaves room for trouble.

Review the window after the first few runs. If a patch run regularly finishes in forty minutes and the window is five hours, shorten it, so users are not warned about downtime that does not occur. If runs are skipped because time ran out, lengthen it or split the machines into two groups.
### Keeping the service up while patching

If all your machines reboot at once, the service is down, whatever the schedule. **Staggering** means patching in groups. A service with two web servers behind a load balancer should patch one server, wait for it to come back healthy, and then patch the other, so there is always one running. This works together with the availability zones and load balancers you learned about earlier in the path. A common pattern is to put the machines of each tier in different schedules, or to use two windows for the two halves of a pair.

The order across environments helps too. Patch development machines on Tuesday and production on Saturday. Anything that goes wrong in development gives you a few days of warning, and you can delay production.

### Windows in Azure

In Azure, patching is scheduled with a **maintenance configuration** whose scope is *in-guest patch*. It holds a start time, a duration, a repeat pattern and a time zone, and you attach machines to it by name or by dynamic scope. When the window opens, Update Manager installs the chosen updates and stops when time is used up. It will not begin an update it cannot finish within the window, so a machine can be skipped when time runs out, and the history will show it. For the schedule to work, the machine's patch orchestration mode must allow Azure to act, which lesson 6 explains.

### Windows in AWS

AWS Systems Manager has a **Maintenance Windows** capability. You define a schedule as a cron or rate expression, a duration in hours, targets (machines chosen by tag or by ID) and tasks, such as running `AWS-RunPatchBaseline` with the `Install` operation. A **cutoff** is a number of hours before the end of the window after which no new tasks start, so that a task that begins late is not cut off halfway. For example, a three-hour window with a one-hour cutoff will not start new tasks in the last hour. AWS also offers patch policies in Quick Setup, which can define schedules for a whole organization from one place, and Microsoft's equivalents for Azure are the schedules in Update Manager.

### Communication and emergencies

A window works only if people know about it. Tell the service desk and the application owners in advance, say what will be unavailable and for how long, and have a way to extend or cancel the window if something goes wrong. Afterwards, check the result: a window that ended is not proof that patching succeeded.

Emergencies are different. When a flaw is being actively exploited, waiting for Saturday can be the wrong decision. Agree in advance a faster, approved change path for these cases, with a named approver, so urgent patches follow rules and are not improvised.

### In practice
- Create an Azure maintenance configuration for guest patching:

```bash
az maintenance configuration create --resource-group rg-shop-dev \
  --resource-name mc-weekly-sat --location uksouth \
  --maintenance-scope InGuestPatch \
  --maintenance-window-start-date-time "2027-01-09 02:00" \
  --maintenance-window-duration "03:00" \
  --maintenance-window-time-zone "GMT Standard Time" \
  --maintenance-window-recur-every "Week Saturday" \
  --extension-properties InGuestPatchMode="User"
```

- Create an AWS maintenance window that runs every Saturday at 02:00 UTC for three hours:

```bash
aws ssm create-maintenance-window --name weekly-patching \
  --schedule "cron(0 2 ? * SAT *)" --duration 3 --cutoff 1 \
  --allow-unassociated-targets
```

- Put dev machines in an earlier window than production, for example Tuesday for dev and Saturday for prod.

### Common mistakes
- One window for every machine, so every service is down at the same moment.
- Windows too short to finish updates and a reboot.
- Forgetting daylight-saving changes or using the wrong time zone.
- Not telling the people who will see the outage.
- Treating the window as permission to skip checking the result afterwards.

### Key ideas

- A maintenance window is an agreed time when changes and reboots are allowed, chosen with the application owner and stated with a time zone.
- The window must fit the updates, the reboot and a check afterwards, and stay inside quiet hours.
- Stagger machines so a pair or a tier is never down at the same time, and patch development before production.
- Azure uses maintenance configurations with the in-guest patch scope: schedule, duration, time zone and the machines they apply to.
- AWS Maintenance Windows have a schedule, duration, targets, tasks and a cutoff after which no new tasks start.
- Tell users and the service desk, and have a way to extend or cancel a window.
- Emergency patches for actively exploited flaws follow a pre-agreed, faster approval path.

### Key terms
- **Maintenance window**: a scheduled period when changes are allowed.
- **Maintenance configuration**: the Azure object that defines a patching schedule and scope.
- **Cutoff**: the point in an AWS window after which no new tasks start.
- **Staggering**: patching machines in groups so the service stays available.

## Lesson 4: Patch baselines and compliance

A scheduled patch run answers "when". Two further questions remain: which updates are approved for which machines, and how do we know whether the machines have them? A **patch baseline** is the set of rules that decides which updates are approved for a group of machines. **Patch compliance** is the report that tells you whether the machines have those updates. This lesson explains both, and why neither is the same thing as being secure.

### Deciding what is approved

Not every available update should be installed the moment it appears. A baseline records your decisions. Suppose the rule is "approve Critical and Security updates for Windows seven days after release". The seven-day delay is deliberate: if an update turns out to cause problems, the early reports appear in the first days, and your machines have not yet installed it.

In AWS, a patch baseline is an object in Systems Manager with **approval rules**. A rule picks updates by classification (such as security), by severity (such as Critical or Important), and by how many days to wait after release. A baseline can also list specific patches to always approve or always reject, by identifier such as a Windows KB number. AWS provides predefined baselines for each operating system and also makes clear that they are examples, not recommended best practice, so create custom baselines to control compliance for your own fleet. Each operating system has a default baseline, and you can set your own.

You link machines to a baseline with a **patch group**, which is a tag on the instance with the key `Patch Group`, or through patch policies in Quick Setup. For example, machines tagged `Patch Group: prod` use the production baseline, and machines tagged `dev` use a more relaxed one. Keep production and development on separate baselines.

In Azure Update Manager there is no separate baseline object. The same decisions come from what you choose in the schedule: the classifications to include, any specific KB articles or packages to include or exclude, and the machines it covers. The practical result is the same, an approved set per group of machines.

### What compliance means

A machine is **compliant** when it has all the available updates that its baseline approves. Notice what this does not say. AWS's documentation points out that being compliant with a baseline does not mean a machine is secure, because security depends on much more: configuration, access, network exposure. Compliance only says that the approved patches that exist have been installed. A machine can be fully compliant with a baseline that approves nothing.

In Azure Update Manager each machine shows a status, such as no pending updates, pending updates or no assessment data. In AWS Patch Manager each node shows Compliant or Non-compliant with counts of missing updates by severity, and the data reflects the latest successful scan, with a capture time so you can tell how fresh it is. Reports can be exported, for example to a bucket in CSV format.

### Reporting that is useful

An overall percentage hides the one machine that matters. If 95% of servers are compliant, the other 5% might include the only internet-facing server, months behind. Report per environment and per owner, sort by severity of what is missing, and look at exposed machines first.

Also look for the machines that are missing from the report. A machine that is switched off, has no agent or cannot reach the update source does not report, and so it never appears as non-compliant. Compare your inventory with the machines that reported, and chase the difference.

### Connecting patching to governance

Compliance should be enforced, not just observed. Azure Policy can audit or require that periodic assessment is enabled on machines, so a new VM without assessment shows up as non-compliant in the governance report from module 57. This closes the gap where a machine is simply never looked at.

The same approach works in AWS: Patch Manager reports into Security Hub and Config, so a missing-patch finding can sit next to your other compliance findings. Whatever the cloud, the aim is for patch status to appear in the reports people already read, instead of in a console that only the patching administrator visits.
### Reviewing exceptions

Sometimes an update must be rejected because it breaks an application. Record who decided, why and the date to revisit. A rejection with no review date becomes a permanent exemption, and that machine becomes the weak link in your fleet.

Some machines, such as a vendor appliance or an old application server, cannot be patched on the normal schedule. Give each one a recorded reason, a compensating control such as tighter network rules, and a date when the exception will be reviewed. This keeps the report honest.
### In practice
- Create a custom AWS baseline that approves Windows Critical and Security updates after a 7-day delay:

```bash
aws ssm create-patch-baseline --name win-prod-baseline \
  --operating-system WINDOWS \
  --approval-rules "PatchRules=[{PatchFilterGroup={PatchFilters=[{Key=CLASSIFICATION,Values=[CriticalUpdates,SecurityUpdates]}]},ApproveAfterDays=7}]"
```

- Review compliance for AWS:

```bash
aws ssm describe-patch-group-state --patch-group prod
aws ssm list-compliance-summaries
```

- In Azure, query the assessment results from Azure Resource Graph:

```bash
az graph query -q "patchassessmentresources | where type =~ 'microsoft.compute/virtualmachines/patchassessmentresults' | project id, properties.status"
```

### Common mistakes
- Approving every update instantly, with no delay and no testing.
- Rejecting a patch to avoid a problem and never revisiting it.
- Looking only at overall compliance and missing the one internet-facing server that is far behind.
- Not tracking machines that are off or unreachable, so they quietly fall out of the reports.
- Leaving a single baseline for development and production.

### Key ideas

- A patch baseline defines which updates are approved for a group of machines, by classification, severity, delay and explicit approve or reject lists.
- An approval delay, for example 7 days, lets early problems with an update appear before it reaches your machines.
- In AWS, machines use a baseline through patch groups (the `Patch Group` tag) or patch policies. In Azure, the schedule's classifications and inclusions play that role.
- Compliance means having the approved updates that exist. It does not prove that a machine is secure.
- Report per environment and owner, by severity, and look at exposed machines first.
- Machines that are off, have no agent or cannot reach the update source can be missing from reports, so compare against the inventory.
- Azure Policy can require periodic assessment, and rejected patches need an owner and a review date.

### Key terms
- **Patch baseline**: the approved set of updates and rules for a group of machines.
- **Patch group**: a label that links machines to a baseline.
- **Approval delay**: the days to wait before an update is approved.
- **Patch compliance**: whether a machine has the updates its baseline approves.

## Lesson 5: Testing and rollback

Patching reduces risk, but installing an update is itself a change, and changes can go wrong. An update can stop a service from starting, break an application that depended on the old behaviour, or leave a machine that does not boot. The remedy is to treat patching the way you treat any production change: test first, roll out in stages, and know exactly how to go back before you begin. By the end of this lesson you can set up a staged rollout, check that an application works after patching, and choose a rollback method that really works.

### Rings: a little at a time

A **ring** is a stage in a rollout. A typical set is: ring 0, a test group of machines that are not important; ring 1, a small pilot of production machines, for example one of each pair; ring 2, the rest. You patch ring 0, check, wait a day or two, patch ring 1, check, and only then patch ring 2. If ring 0 shows a problem, you stop and nobody in production has been hurt.

Rings fit neatly with the tags and dynamic scopes from earlier lessons. A tag such as `patch-ring=1` decides which schedule a machine joins, and a new machine is patched in the right ring from the start. The pressure to skip rings is strongest when a schedule is tight. Resist it: a ring that is skipped is a test that never happened.

### Testing the application, not just the boot

Checking that the machine starts again is the lowest bar. After a patch, check what users depend on. Do the services that should start automatically, start? Does the health probe on the load balancer pass? Can a test user complete a key transaction, such as signing in and placing an order? On Windows you can list automatic services that are not running. On Linux, `systemctl --failed` lists units that failed. Write a short checklist for each application with its owner, and run it after every patch cycle.

### Taking a recovery point first

Before patching, take a **recovery point**: something you can restore from if the update breaks the machine. In Azure that can be a snapshot of the OS disk or a backup in a Recovery Services vault. In AWS it can be an EBS snapshot or an Amazon Machine Image (AMI) of the instance. Backups are covered in module 45.

Taking one is fast compared with the cost of a rebuild. It is also the answer to the question "what if it does not work?" that every change ticket should contain. Write the rollback step into the ticket before the window opens, with who will do it and how long it takes.

### Why uninstalling is not always rollback

Windows updates can often be uninstalled, but not always cleanly. Hotpatch updates in particular do not support automatic rollback: Microsoft's guidance is to uninstall the latest update and install the last working baseline, which needs a reboot. On Linux, a package update frequently replaces files and runs scripts that cannot simply be reversed, and downgrading a package can leave dependencies inconsistent. For this reason the reliable rollback is to restore the snapshot or backup you took first, or to redeploy a known-good machine. Treat "uninstall the update" as something that sometimes works, not a plan.

### Immutable patching for stateless fleets

For a group of identical stateless machines, such as a scale set of web servers, there is a cleaner method called **immutable patching**. Instead of patching each machine in place, you build a new image with the updates, test it, and replace the old instances with new ones. If the new image is bad, you point the scale set back at the old image. Rollback is a configuration change, not a repair job.

The method needs the machines to hold no data that matters, because instances are replaced and not repaired. Keep state in managed databases or storage, and keep the image build in a pipeline so the process is repeatable.
### Recording and following up

Keep a record of what was installed and when, so that when a new fault appears you can see whether it follows a patch. Update Manager keeps history of each run, and Patch Manager keeps command history. Finally, plan for the machines that fail to patch. A machine that cannot patch needs a ticket with an owner and a date, and not a quiet entry in a log that nobody reads.

When a machine fails to patch, look at the cause before retrying. Typical reasons are not enough disk space, a service that blocks the installer, a lost agent or a pending reboot from an earlier update. Fix the cause, run an assessment again and confirm the result, because rerunning the same install on a broken machine only repeats the failure.
### In practice
- Take a snapshot of an OS disk before patching in Azure:

```bash
az snapshot create --resource-group rg-shop-dev --name snap-vm001-prepatch \
  --source <os-disk-id>
```

- On AWS, create an image of an instance without rebooting, then patch:

```bash
aws ec2 create-image --instance-id <instance-id> \
  --name "vm001-prepatch-2027-01" --no-reboot
```

- Check the health after patching:

```powershell
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }
```

```bash
systemctl --failed
```

- Write the rollback step into the change ticket before the window starts.

### Common mistakes
- Patching production with no recovery point.
- Testing only that the VM boots.
- Pushing all rings at once because the schedule is tight.
- Assuming every update can be uninstalled.
- Not checking for failed services after the reboot, and finding out from users.

### Key ideas

- Patching is a change. Test first, roll out in stages and know how to go back.
- Rings run from a test group to a small production pilot to everything else, and each moves forward only when the previous one is healthy.
- Test what users depend on: services, health probes and key transactions, not just that the machine boots.
- Take a recovery point before patching (a disk snapshot, a backup, an EBS snapshot or an AMI) and write the rollback step into the ticket.
- Uninstalling an update does not always work, especially for Linux packages and hotpatches, so restoring the recovery point is the reliable rollback.
- For stateless fleets, build and test a new image and replace instances instead of patching in place.
- Record what was installed, and give every failed machine an owner and a fix date.

### Key terms
- **Ring**: a stage in a staged rollout, from test to production.
- **Rollback**: returning a system to its state before a change.
- **Recovery point**: a snapshot or backup taken before a change.
- **Immutable patching**: replacing machines with freshly built, updated images instead of patching in place.

## Lesson 6: Azure Update Manager and hotpatching

Lessons 2 to 4 introduced Update Manager, schedules and compliance. This lesson looks at the settings that decide how Azure treats a machine, and at hotpatching, a way to install some Windows security updates without a restart. Before you can schedule patches reliably you need to know who controls patching on each VM, and before you enable hotpatching you need to know exactly what it does and does not remove.

### Who controls patching: orchestration modes

Every VM has a **patch orchestration mode** that decides who applies updates. Azure Update Manager describes the options like this. **Azure Managed, safe deployment**, shown in templates as `AutomaticByPlatform`, lets Azure install Critical and Security patches itself, in an order that keeps availability in mind. **Customer Managed Schedules** also use the Azure-orchestrated mode but let you control the schedule, which is the usual choice for administrators. **Windows Automatic Updates**, `AutomaticByOS`, leaves it to Windows Update on the machine, with reboots whenever the operating system decides. **Manual updates** (`Manual` on Windows) disables automatic updates, so patches go on only when you or another tool apply them. `ImageDefault` is Linux only and keeps the setting the image came with. The Azure-orchestrated mode works only on VMs created from supported Azure platform images, so a VM built from a custom image cannot use it.

The mode matters because a schedule can only work when Azure is allowed to act. If a machine is on a setting that stops Update Manager installing, the scheduled run skips it and you discover this only in the history. The portal can set the right mode for you when you attach machines to a schedule, which is the easiest route.

### Assessment, schedules and scope

**Periodic assessment** makes Update Manager check each machine for missing updates about every 24 hours, so your compliance data stays current without anyone starting scans. You can turn it on by Azure Policy for the whole estate, so new machines are included automatically.

A **schedule** is a maintenance configuration with the *in-guest patch* scope. It holds the window, the repeat pattern, the classifications to install, the reboot setting and the machines it applies to. A **dynamic scope** selects machines by subscription, resource group, location or tag at the time the schedule runs, so a new machine tagged `patch-ring=2` joins the right schedule without anyone editing it. Selecting machines by name works only until the next server is built.

### Before and after events

Sometimes patching needs your own actions around it: stop a service, take a snapshot, run a health check. Update Manager can raise **pre and post events** through Azure Event Grid, so that an automation, such as an Azure Function or a runbook, runs before and after the patch run. This turns the manual steps from lesson 5 into part of the schedule.

A common use is a pre-event that takes a snapshot of each machine, and a post-event that checks the service's health endpoint and sends an alert to the team if it fails. Both are ordinary automation, so they should be in your repository and tested like the rest of your infrastructure code, as module 55 described.
### Hotpatching

**Hotpatching** installs certain Windows security updates by changing the code of running processes in memory, so the machine does not need a restart for them. It reduces the number of reboots and the time a machine is exposed.

It has conditions. On Azure it is available on Windows Server Azure Edition images, such as Windows Server 2022 and 2025 Datacenter Azure Edition. For Windows Server 2025 Standard or Datacenter machines outside Azure, it is available when they are connected through Azure Arc and the feature is enabled. Always check Microsoft's current documentation for supported versions, because the list changes.

Hotpatch works on a yearly cycle. A **baseline** month installs the latest cumulative update and does require a reboot. These are planned four times a year, once every three months. In the other eight months you receive hotpatch updates that need no restart. Microsoft can also release an *unplanned baseline*, for example for an urgent fix that cannot be hotpatched, and that replaces a hotpatch month and needs a reboot.

Hotpatching does not remove everything. Non-security updates, .NET updates and drivers or firmware are not part of it, and those still need updates and restarts. Hotpatch updates also do not support automatic rollback, so your rollback plan from lesson 5 still matters. Linux machines do not use this feature, and Windows client (Windows 11 Enterprise) has a separate hotpatch service managed through Windows Autopatch, which this lesson does not cover. On Linux, a kernel update needs a reboot unless the distribution offers a live-patching service.

### Proving what happened

Update Manager keeps **history** of each run: which machine got which update, when, and with what result. Use it after every window to find machines that failed or were skipped, and keep it as evidence for auditors. Do the same checking whether the update was a hotpatch or a full baseline.

Scheduled runs can fail quietly. A machine may be skipped because the window ran out, because the orchestration mode was wrong, or because the machine was off. Make reading the history part of the routine after each window, and write the machines that need attention into tickets with owners.
### In practice
- Set a Windows VM to Azure-orchestrated patching with periodic assessment:

```bash
az vm update \
  --resource-group rg-prod \
  --name vm-web-01 \
  --set osProfile.windowsConfiguration.patchSettings.patchMode=AutomaticByPlatform \
        osProfile.windowsConfiguration.patchSettings.assessmentMode=AutomaticByPlatform
```

- Assess a machine and read the result:

```bash
az vm assess-patches --resource-group rg-prod --name vm-web-01
```

- Install updates now, with a time limit and a reboot only if one is needed:

```bash
az vm install-patches \
  --resource-group rg-prod \
  --name vm-web-01 \
  --maximum-duration PT120M \
  --reboot-setting IfRequired \
  --classifications-to-include-win Critical Security
```

- Create a schedule and a dynamic scope in the portal:
  1. Open Azure Update Manager and choose Schedule updates.
  2. Name the schedule, pick the region, and set the window, the repeat pattern and the reboot option.
  3. Add a dynamic scope that selects machines with the tag `patch-ring` set to `2`.
  4. Choose the classifications, then review and create.
- After the first run, open History, find each machine and read the result. Check any machine that failed or was skipped because the window ran out.
- For a hotpatch-enabled server, read the update history in a hotpatch month and a baseline month and compare which one rebooted the machine.

### Common mistakes
- Believing hotpatching removes every reboot. Baseline months still restart the machine.
- Turning on hotpatching for a server that does not meet the prerequisites and wondering why updates still need a reboot.
- Leaving the patch orchestration mode on a setting that stops Update Manager from installing, so scheduled runs skip the machine.
- Selecting machines by name instead of by tag, so new servers are never patched.
- Skipping the test ring because the update "does not need a reboot".

### Key ideas

- A VM's patch orchestration mode decides who applies updates. Azure-orchestrated (`AutomaticByPlatform`) lets Azure and Update Manager act, `AutomaticByOS` leaves it to Windows Update, `Manual` disables automatic updates, and `ImageDefault` is Linux only.
- Scheduled patching works only when the mode allows Azure to act, so check it when a machine is skipped.
- Periodic assessment checks about every 24 hours and can be turned on by policy.
- A schedule is an in-guest-patch maintenance configuration. Dynamic scopes select machines by tag, location or group when it runs.
- Pre and post events through Event Grid run your own actions before and after patching.
- Hotpatching installs some Windows security updates without a restart on supported Azure Edition VMs and Arc-enabled Windows Server 2025.
- Four baseline months a year still reboot, and non-security, .NET and driver updates are outside hotpatch. Hotpatch has no automatic rollback.
- Update Manager history shows what was installed and when, and who was skipped.

### Key terms
- **Patch orchestration mode**: the setting that decides whether Azure, Windows or the administrator applies updates.
- **Periodic assessment**: an automatic check for missing updates about once a day.
- **Dynamic scope**: a schedule's rule that selects machines by tag or location when it runs.
- **Hotpatching**: installing some Windows security updates without restarting the machine.
- **Baseline month**: a month in the hotpatch cycle when a cumulative update and a reboot are required.
