# Module 59: Patching and Update Management

Most successful attacks use a flaw that already had a fix. Keeping virtual machines patched is one of the most valuable routine jobs in cloud administration, and one of the easiest to neglect. This module covers why patching matters, how Azure Update Manager and AWS Systems Manager Patch Manager patch Windows and Linux machines, how to schedule changes in maintenance windows, how patch baselines and compliance reporting work, and how to test updates and roll back safely.

## Lesson 1: Why patching matters

A **patch** is a software update that fixes a bug or a security flaw. **Patch management** is the process of finding, testing, approving and installing them across every machine you run.

### Key ideas
- Attackers scan the internet for known flaws within hours or days of a public disclosure. An unpatched machine is an easy target.
- Flaws are tracked as CVEs and scored with CVSS. Priority comes from the score, whether the machine is exposed to the internet, and whether the flaw is known to be exploited.
- The **shared responsibility model** matters here. For infrastructure-as-a-service virtual machines, you patch the guest operating system and the software on it. For platform services such as Azure SQL Database or Amazon RDS, the provider patches the underlying system, though you may still choose maintenance timing or engine versions.
- Updates come in kinds: security, critical, feature and driver updates, and for Linux the kernel and packages from the distribution's repositories. Some need a reboot, which means downtime.
- Patching has a cost: updates can break applications. The answer is a process (test, stage, roll out), not skipping patches.
- Many compliance standards expect timely patching with evidence.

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

### Key terms
- **Patch**: an update that fixes a bug or vulnerability.
- **CVE**: a public identifier for a known vulnerability.
- **Patch management**: the cycle of finding, testing, approving and installing updates.
- **Guest operating system**: the OS running inside a virtual machine, which the customer maintains.

## Lesson 2: Update management for Windows and Linux

Both major clouds offer a service that assesses missing updates and installs them across many machines.

### Key ideas
- **Azure Update Manager** assesses and installs operating system updates on Azure virtual machines, and on servers outside Azure when they are connected through Azure Arc. It supports Windows Server and common Linux distributions.
- Assessment checks which updates are missing; installation applies them. Periodic assessment can run automatically.
- Update Manager can install updates once ("one-time update") or on a schedule using a maintenance configuration.
- **AWS Systems Manager Patch Manager** does the same on EC2 instances and on-premises servers registered with Systems Manager. It needs the SSM Agent on the instance and an instance profile with permission to talk to Systems Manager.
- Both rely on an agent or extension on the machine, and on network access to the update source (Microsoft Update, WSUS, or the distribution repositories).
- Windows Update classifications include Critical, Security, Update Rollup and Definition updates. Linux updates are classified as security, critical or other, depending on the distribution.
- Machines are targeted by subscription, resource group, tag or location, so consistent tagging makes patching manageable.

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

### Key terms
- **Azure Update Manager**: Azure's service to assess and install operating system updates.
- **Patch Manager**: the AWS Systems Manager capability for patching nodes.
- **Assessment**: a scan for missing updates without installing them.
- **SSM Agent**: the software that lets Systems Manager manage an EC2 instance.

## Lesson 3: Maintenance windows

A **maintenance window** is an agreed time when changes such as patching and reboots are allowed, so that downtime is planned and not a surprise.

### Key ideas
- Choose windows with the application owner: low-traffic hours, away from month-end or a sale. Time zones matter, so state them.
- Stagger machines. Patch one tier or one half of a pair at a time, so a service with two web servers always has one running. This works together with availability zones and load balancers.
- Azure uses **maintenance configurations** for guest patching: a schedule, a duration and the machines or tags it applies to. Update Manager patches inside the window and stops when time runs out.
- AWS Systems Manager has **Maintenance Windows**: a schedule, a duration, targets and tasks such as running the patch baseline. A cutoff stops new tasks starting near the end.
- Set the window long enough for the update and a reboot, and short enough not to overrun.
- Notify users and the service desk, and have a way to extend or cancel the window if something goes wrong.
- Emergency patches for actively exploited flaws can follow a faster, approved change path.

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

### Key terms
- **Maintenance window**: a scheduled period when changes are allowed.
- **Maintenance configuration**: the Azure object that defines a patching schedule and scope.
- **Cutoff**: the point in an AWS window after which no new tasks start.
- **Staggering**: patching machines in groups so the service stays available.

## Lesson 4: Patch baselines and compliance

A **patch baseline** is the rule set that decides which updates are approved for a group of machines. **Patch compliance** reports whether the machines have those updates.

### Key ideas
- An AWS **patch baseline** defines approval rules (for example, approve Security updates classified Critical or Important after 7 days), and lists of approved or rejected patches. AWS provides predefined baselines per operating system, and you can create custom ones and set a default per OS.
- Machines are linked to a baseline through **patch groups** or tags.
- In Azure Update Manager the same decisions come from the classifications and KB or package inclusions and exclusions you choose in the schedule, with assessment results showing what is missing.
- An approval delay (for example 7 days) gives time for early problems with an update to appear before it reaches your machines.
- **Compliance** is the share of machines with no missing approved updates. Report it per environment and owner.
- Azure Update Manager shows the status of each machine (no pending updates, pending updates, no assessment data). Patch Manager shows Compliant or Non-compliant per instance, with missing counts by severity.
- Azure Policy can audit or enforce periodic assessment on machines, which ties patching into governance (see Module 57).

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

### Key terms
- **Patch baseline**: the approved set of updates and rules for a group of machines.
- **Patch group**: a label that links machines to a baseline.
- **Approval delay**: the days to wait before an update is approved.
- **Patch compliance**: whether a machine has the updates its baseline approves.

## Lesson 5: Testing and rollback

Patching reduces risk but is itself a change. Test first, roll out in stages and know how to go back.

### Key ideas
- Use **rings**: a test group, then a small pilot of production, then the rest. Move forward only when the earlier ring is healthy.
- Test the application and not just the boot. After patching, check that services start, health probes pass and key transactions work.
- Take a recovery point before patching. A VM snapshot, a Recovery Services vault backup or an AWS snapshot or AMI lets you restore if an update breaks something. Backups are covered in Module 45.
- Windows updates can often be uninstalled, but many Linux package updates cannot be cleanly reversed, so restoring a snapshot or redeploying is the reliable rollback.
- For stateless fleets such as scale sets, prefer **immutable patching**: build a new image with the updates, test it and replace the instances, instead of patching in place.
- Keep a record of what was installed and when, so you can link a new fault to a change.
- Plan for failed updates. Machines that cannot patch need a ticket, an owner and a fix date, not silence.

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

### Key terms
- **Ring**: a stage in a staged rollout, from test to production.
- **Rollback**: returning a system to its state before a change.
- **Recovery point**: a snapshot or backup taken before a change.
- **Immutable patching**: replacing machines with freshly built, updated images instead of patching in place.

## Lesson 6: Azure Update Manager and hotpatching

Lessons 2 to 4 introduced Update Manager and maintenance windows. This lesson goes further into how Azure decides when and how a machine is patched, and how hotpatching installs some Windows updates without a reboot.

### Key ideas
- A VM has a **patch orchestration mode** that decides who controls patching. Three matter here. **Manual updates** (`Manual` on Windows, `ImageDefault` on Linux) leave it to you or to the guest's own settings. **Azure-orchestrated** (`AutomaticByPlatform`) lets Azure apply updates. **Windows automatic updates** (`AutomaticByOS`) leaves it to Windows Update on the machine.
- For scheduled patching with Update Manager, the mode must allow Azure to act. The portal can set this for you when you attach a machine to a schedule.
- **Periodic assessment** makes Update Manager check each machine for missing updates about every 24 hours, so compliance data is current without a manual scan. Turn it on by policy for the whole estate.
- A **schedule** is a maintenance configuration with the scope **In-guest patch**. It holds the window, the repeat pattern, the classifications to install, the reboot setting and the machines it applies to.
- **Dynamic scopes** select machines by subscription, resource group, location or tag when the schedule runs, so new machines tagged `patch-ring=2` join the right schedule automatically.
- **Pre and post events** use Azure Event Grid to start your own actions before and after a patch run, for example stopping a service, taking a snapshot or running a health check.
- **Hotpatching** installs certain Windows security updates into running processes in memory, so the machine does not need a restart for them. It is available on Windows Server Azure Edition images, and on supported Windows Server versions that are connected through Azure Arc with the right subscription. Check the current Microsoft documentation for the supported versions and prerequisites.
- Hotpatch follows a yearly cycle. In **baseline** months (four a year) the machine installs a cumulative update and must reboot. In the **hotpatch** months between them (the other eight) it installs security updates without a reboot.
- Hotpatching is not a way to skip planning. You still need an assessment, a window, a rollback plan and a test ring, and a baseline month still needs a reboot.
- Hotpatch applies to Windows Server only. Linux machines continue to use ordinary package updates, and a kernel update still needs a reboot to take effect, unless you use a vendor live-patching service.
- Update Manager keeps **history** of every run, so you can show which machine got which update and when.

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

### Key terms
- **Patch orchestration mode**: the setting that decides whether Azure, Windows or the administrator applies updates.
- **Periodic assessment**: an automatic check for missing updates about once a day.
- **Dynamic scope**: a schedule's rule that selects machines by tag or location when it runs.
- **Hotpatching**: installing some Windows security updates without restarting the machine.
- **Baseline month**: a month in the hotpatch cycle when a cumulative update and a reboot are required.
