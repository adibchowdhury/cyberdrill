# Module 45: Patching and Fleet Management at Scale

Patching one server is a task. Patching two hundred is a process. At fleet scale you cannot watch every machine, so you roll changes out in stages, serve updates from your own mirror, cover the gap until a reboot with live patching, plan the big version jumps, and prove with reports which machines are still behind. This module covers each of those, building on the single-server patching in module 44. One example runs through all five lessons: a company whose fleet is 60 web servers (`web01` to `web60`), a few database servers, an internal package mirror at `mirror.example.com`, and a two-person operations team.

## Lesson 1: Staged rollouts with canaries and maintenance windows

On one server, patching is simple: install the updates, restart what needs it, check that things work. Now imagine the same job across all 60 web servers. If one of the updates breaks the invoicing application, applying it everywhere at once turns a single bad package into an outage of the whole fleet, and every customer sees it. This lesson shows how to patch in stages so that a bad update harms a few machines and is caught before it reaches the rest. By the end you will be able to design a rollout, say when each stage may start, and explain what you would do if it goes wrong.

### Waves and canaries

The idea is the same one miners used with a canary in a cage: send something small in first and watch it. You divide the fleet into groups called **waves** and patch one wave at a time. The first wave is the **canary** group: a few machines that are low-risk but representative, meaning they run the same software, with the same configuration, as the machines that follow. For the example company, `web01` and `db01` could be canaries. They sit behind the load balancer and carry real traffic, but losing one is survivable. A canary on a lab machine that runs none of the real workload proves nothing, because the update will behave differently on a real one.

After the canaries come larger waves: perhaps `web02` to `web10`, then `web11` to `web60`. The machines the business can least afford to lose, such as the main database, go last, after the update has already run safely on many similar systems.

### The exit check

A wave is not finished when the command returns. It is finished when you have looked at the result and the result is good. Before the rollout starts, you write down an **exit check** for each wave: the services answer, error rates are normal, no new alerts have fired, and a set time has passed so that slow problems have time to show, such as a memory leak that takes an hour to matter. Only when the check passes does the next wave begin. The common failure here is moving on by the clock ("it has been two hours, carry on") instead of by the evidence. A timer approves a broken wave as happily as a working one.

### Maintenance windows and redundancy

Some patches need a restart of services or even a reboot, which interrupts users. A **maintenance window** is a period agreed in advance when that is acceptable, for example Tuesday between 22:00 and 23:00. Waves are scheduled inside windows, and the people affected are told beforehand. For redundant services, the rule is to patch **one node at a time**. If `db01` and `db02` form a pair so that one can take over from the other, patching both together removes the safety that the pair exists to provide.

### Rolling back

Before the first server is touched you must know how to go back. A rollback might be a virtual machine snapshot taken just before the update, an older package version still available in your mirror (Lesson 2 shows why that matters), or the ability to redeploy the machine from a known good image. Whichever you pick, try it on the canaries, because an untested rollback is only a hope. Without one, "roll back" turns into "rebuild by hand at 2 a.m."

### When the patch is urgent

A serious vulnerability being actively exploited changes the speed, not the method. The stages shrink: instead of days between waves you may wait an hour, and the canary group may be one machine. But the stages stay, because the cost of a bad patch applied everywhere at once is still higher than the cost of waiting an hour. A useful habit is to agree the shortened plan in advance, so that nobody has to invent it during an emergency: who may declare a patch urgent, which waves are merged, and which health checks can never be skipped.

One more point is communication. Tell the people who depend on the servers what will happen and when, and tell them again when the wave is finished. A short message such as "wave 2 starts at 22:00 and web02 to web10 restart one at a time" lets the support desk recognise a brief blip for what it is, and means that a real problem is reported quickly instead of being assumed to be part of the patching. Keep a simple log of which wave was patched when, with the result of its exit check. When something breaks a week later, that log is the first place you look.

### In practice

Keep the waves in an Ansible inventory, so that a wave is a name and not a list you retype under pressure. Ansible is a tool that runs the same commands on many machines over SSH.

```ini
[wave1_canary]
web01.example.com
db01.example.com

[wave2]
web[02:10].example.com

[wave3]
web[11:60].example.com
```

The notation `web[02:10]` expands to `web02` through `web10`. Patch the canaries first, and check the result before going further:

```bash
ansible-playbook patch.yml --limit wave1_canary
ansible wave1_canary -m command -a "systemctl is-system-running"
```

`--limit` restricts the playbook to one group. `systemctl is-system-running` prints `running` when the system started cleanly, and `degraded` when some unit failed, which is a reason to stop before wave 2. This command is a minimal check; a real exit check also tests the application itself, for example by requesting its health page.

Within a wave, limit how many machines change at the same moment. Setting `serial: 5` in the playbook patches five hosts at a time, and the `--forks` option of Ansible limits how many hosts it works on in parallel. The number protects capacity: if the load balancer needs at least half of the web servers to carry the traffic, never take more than half out at once.

### Common mistakes

- Choosing canaries that are not representative, such as a lab machine that runs none of the real workload.
- Moving to the next wave on a timer, not on a passed health check.
- Patching both nodes of a cluster together.
- Having no tested rollback, so "roll back" means "rebuild by hand".

### Key ideas

- Patch in waves: canaries first, then larger groups, critical systems last.
- Each wave has an exit check, and the next wave starts only when it passes.
- Schedule inside maintenance windows, and patch redundant nodes one at a time.
- Prepare and test the rollback before you begin.
- Urgency shortens the stages. It does not remove them.

### Key terms

- **Canary**: a small first group that proves a change is safe.
- **Wave**: one stage of a rollout.
- **Maintenance window**: an agreed time when change may happen.
- **Rollback**: returning to the previous working state.

## Lesson 2: Local mirrors and content views

When `web01` runs `apt upgrade` or `dnf update`, it downloads packages from a repository on the internet. That is fine for one server. With 60 web servers and the databases all doing it, the same packages are downloaded over and over, and each machine contacts the vendor on whichever day its wave happens to run. This lesson explains why that causes trouble, and how a local mirror with frozen snapshots solves it. You will learn the problem first, then the tools, then how to point a client at the mirror.

### Three problems with updating from the internet

First, bandwidth: dozens of machines fetching the same files is wasteful, and servers in a locked-down network may not be allowed to reach the internet at all. Second, consistency. The vendor repository changes every day, and "latest" is a moving target. If `web01` is patched on Tuesday and `web40` on Thursday, they may receive different package versions, and now a bug that appears on one machine cannot be compared with the other. Worse, the production servers may get a package that the test servers never saw. Third, availability: if the vendor's repository is down or slow on the night of your window, the patch run fails.

### What a mirror is

A **mirror** is a copy of the vendor's repository that you host yourself, for example at `mirror.example.com`. Your servers are configured to fetch from it and not from the internet, so downloads happen over the local network at full speed, and the servers need no internet access at all. A scheduled job synchronises the mirror with the vendor, so only one machine ever talks to the outside world.

A mirror alone still follows "latest". The important addition is the **snapshot**: a frozen, dated copy of the repository, such as the state of BaseOS on 1 December. Servers point at a snapshot and receive exactly the packages that were present on that day, however many times or whenever they update. Test servers use the new snapshot first, and Production switches to the same snapshot later. That gives you the repeatability that staged rollouts, from Lesson 1, rely on: what passed the canaries is exactly what the later waves install. A snapshot also solves the rollback question, because the older snapshot still holds the older package versions.

### Content views and lifecycle environments

Management products package this idea. Red Hat Satellite, built from the open-source projects Foreman and Katello, calls a filtered and versioned set of packages a **content view**. You publish a new version of the view when you accept the latest updates, then **promote** it through **lifecycle environments**, which are named stages such as Dev, Test and Production. A server belongs to an environment and receives only what has been promoted there. This is the staged rollout, built into the infrastructure. Open-source choices include Pulp, the content engine behind Katello, Uyuni for SUSE-family systems, and simple tools such as `reposync` for DNF-based systems and `apt-mirror` or `aptly` for Debian and Ubuntu.

### Keeping a mirror honest

A mirror is a service you now run, so it needs the care of one. It needs enough disk space (a full distribution repository is large), regular synchronisation, and monitoring of that synchronisation. A mirror that quietly stops syncing is a trap, because the fleet appears to patch successfully and simply receives nothing new. It must also be patched and backed up like any other server.

A mirror does not weaken security if clients keep checking signatures. Vendors sign their packages with a GPG key, and clients with `gpgcheck=1` refuse any package whose signature does not verify. A compromised mirror therefore cannot hand out altered packages unless the attacker also holds the vendor's key. Turning `gpgcheck` off to "make the mirror work" removes exactly this protection.

Consider how this plays out in practice. On the first Monday of the month, the team syncs the vendor repository to the mirror and publishes it as a snapshot labelled with that date. The canary servers are switched to the new snapshot and patched. If the canaries stay healthy, the later waves are switched to the same snapshot over the following days, and every one of them installs the same package versions. If a problem appears, the team can point a server back at the previous snapshot and downgrade the one package, instead of searching the internet for an old file that the vendor may already have removed.

### In practice

Point a DNF client at an internal snapshot:

```ini
# /etc/yum.repos.d/internal-baseos.repo
[internal-baseos]
name=Internal BaseOS (snapshot 2026-12-01)
baseurl=https://mirror.example.com/rhel9/baseos/2026-12-01/
enabled=1
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-redhat-release
```

The date in the URL is what makes it a snapshot. To change what a machine installs, you change the path, and that change can itself be rolled out by wave.

On the mirror host, copy a repository with `reposync`, a command from the `dnf-plugins-core` package, and build the index that clients read with `createrepo_c`:

```bash
sudo dnf install dnf-plugins-core createrepo_c
sudo dnf reposync --repoid=baseos --download-metadata -p /srv/mirror
```

`--repoid` names the repository, as defined on the mirror host, `-p` sets the directory the files are written under, and `--download-metadata` also fetches the repository's metadata. By default `reposync` downloads every version of every package it finds. Adding `--newest-only` keeps only the latest, which saves disk space but means older versions are no longer there to roll back to. Decide which you need.

On any client, confirm which repositories it will really use:

```bash
dnf repolist -v
```

The verbose output lists each repository's address. If a server still shows a vendor URL, it is bypassing the mirror, and it is the first place to look when two machines disagree about package versions.

### Common mistakes

- Using one moving "latest" repository for every environment, so Production gets packages Test never saw.
- Turning off `gpgcheck` to make a mirror work.
- Letting the mirror disk fill up and sync fail without an alert.
- Forgetting that a mirror also needs patching and backing up.

### Key ideas

- A mirror is a local copy of a repository. Servers use it, so downloads are fast and need no internet access.
- A snapshot freezes the repository so every machine in a stage receives identical packages and old versions remain for rollback.
- Content views and lifecycle environments (Satellite) build staged promotion into the repository.
- Monitor synchronisation and disk space, and keep `gpgcheck` on.

### Key terms

- **Mirror**: a local copy of a package repository.
- **Snapshot**: a frozen point-in-time copy of a repository.
- **Content view**: a Satellite term for a filtered, versioned set of content.
- **Lifecycle environment**: a stage that a content view is promoted through.

## Lesson 3: Live patching and its limits

Kernel updates are the awkward ones. Most packages can be updated and their service restarted in seconds, but a new kernel only takes effect after a reboot, and rebooting `db01` means a window, a failover and a lot of planning. Meanwhile a serious kernel vulnerability may be announced on a Monday. Live patching is the compromise: it fixes the running kernel without a reboot. This lesson explains how that is possible, what it covers, and why it is a way of buying time and not a way of never rebooting.

### What live patching does

The kernel is the program that runs everything else, and it normally stays in memory from boot to shutdown. A **live patch** is a small piece of code, supplied as a kernel module, that redirects calls to a vulnerable function to a corrected version. The old code remains in memory but is no longer used. Because the running kernel changes while the machine stays up, no processes are interrupted. The tooling is vendor-specific: `kpatch` on RHEL, Canonical Livepatch on Ubuntu, and SUSE Live Patching on SLES.

You can see why this has limits. The vendor must build a patch for each kernel version it supports, and only certain fixes can be applied this way. A change that alters how a data structure is laid out in memory, for example, cannot be switched on while the old layout is in use. So live patching is a service and not a feature: it is usually tied to a subscription, and covers the high-severity kernel fixes that the vendor judged safe to patch live, for kernels the vendor still supports.

### What it does not cover

The kernel is not the only thing that needs a restart after patching. A library such as `glibc` or `openssl` is loaded into memory by each program that uses it. When the package is updated on disk, a program already running keeps using the old copy until it is restarted, so a web server that uses `openssl` is still vulnerable after the update until you restart the web server. Live patching does nothing for this. The same applies to a kernel fix that the vendor did not ship as a live patch.

Live patches also accumulate, and they are meant to be temporary. Sooner or later you install the full new kernel and reboot, which loads the complete fix and clears the stack of patches. The point of live patching is to move that reboot from "tonight, in a hurry" to "the next planned window". A fleet policy should say how long a machine may run on live patches alone, for example until the next monthly window, and then enforce it.

### Installed is not running

The most common misunderstanding in all patching is that an installed package means a fixed system. For the kernel, there are two different things: the kernel package files on disk, which `rpm -q kernel` or `dpkg` report, and the kernel actually running in memory, which `uname -r` reports. After an update they differ until a reboot, unless a live patch has covered the gap. A scan of the installed packages will say that the fix is present while the machine is still exposed. When you report that a server is patched, you must have checked the running state.

Think of what this means for a Monday morning announcement of a serious kernel flaw. Without live patching, the team must reboot every affected server in waves, which can take days and may put the business at risk during that time. With it, the vendor releases a live patch within hours or days, the team applies it through the normal staged process with no reboot, and the exposure closes quickly. The reboots still happen, but at the scheduled monthly window and with proper failover, not under pressure. For this to work, you need to know which servers have live patching enabled and working, since a machine whose live patching subscription lapsed or whose agent stopped looks identical to a protected one until you check. Treat live patching as a capability to monitor, not a switch you flip once and forget.

The cost-benefit question is also worth asking. Live patching is most valuable for machines where reboots are expensive: busy databases, systems with long start-up times, or servers without a redundant partner. For a stateless web server behind a load balancer that can be restarted in a minute, an ordinary rolling reboot is often cheaper and simpler.

### In practice

Compare the running kernel with the installed ones:

```bash
uname -r
rpm -q kernel
```

`uname -r` prints the release of the running kernel, for example `5.14.0-427.13.1.el9_4.x86_64`, and `rpm -q kernel` lists every installed kernel package. If the newest installed version is later than the running one, a reboot is still pending.

On RHEL, list the loaded live patches:

```bash
sudo kpatch list
```

The output shows the patch modules that are loaded, and the ones installed for the next boot. On Ubuntu with Livepatch enabled through Ubuntu Pro, use:

```bash
sudo pro status
canonical-livepatch status
```

The first shows whether the Livepatch service is enabled for this machine. The second shows which fixes the running kernel has received and whether the machine is up to date.

Finally, find out what still needs restarting after an update. On the DNF family, the `needs-restarting` command compares running processes with the files on disk:

```bash
sudo dnf needs-restarting -r
sudo dnf needs-restarting -s
```

With `-r` it only answers whether a reboot is required: it exits with code 1 if so and 0 if not, which makes it easy to use in a script. With `-s` it lists the systemd services that are still running outdated files and should be restarted. Run both after every patch run and record the answers.

### Common mistakes

- Believing live patching removes the need to ever reboot.
- Assuming a patched package on disk means the running kernel is fixed.
- Ignoring services that still use an old library until they are restarted.
- Enabling live patching on some servers and having no record of which ones.

### Key ideas

- A live patch redirects a vulnerable kernel function in the running kernel, so no reboot is needed for that fix.
- It is a vendor service, usually paid, covering selected high-severity kernel fixes on supported kernels.
- Libraries and many kernel fixes still need service restarts or a reboot.
- Live patches buy time. The planned reboot remains, with a policy for how long it may wait.
- Installed and running are different: compare `uname -r` with the installed kernel and use `needs-restarting`.

### Key terms

- **Live patching**: applying fixes to a running kernel.
- **`kpatch`**: Red Hat's live patching tooling.
- **Livepatch**: Canonical's live kernel patching service.
- **Running kernel**: the kernel in memory, shown by `uname -r`.

## Lesson 4: Major version upgrades with Leapp and do-release-upgrade

Everything so far was about updates within a release: the same operating system, with fixes. But every release has a lifetime. Eventually the vendor stops providing security fixes, and the servers on it become a liability no matter how diligently you patch. Then you must move to the next **major version**, for example from RHEL 8 to RHEL 9, or from one Ubuntu LTS to the next. This lesson explains why that is a different kind of job from patching, the two approaches, and how to do it without gambling the business.

### Why a major upgrade is not a patch

A normal update changes a few packages and keeps the system's behaviour stable on purpose. A major upgrade changes the foundation: most packages jump versions, the default settings of services change, the kernel and the C library are replaced, and sometimes the bootloader or the way the network is configured changes too. Software that worked yesterday can break because a library it needs is gone, or a configuration option was renamed. The risk is real, and the effort scales with how much custom software runs on the machine.

So you plan from the end of support date. Every vendor publishes a lifecycle page that gives the date each release stops receiving fixes. Dates are revised, so read the vendor's page, not a note someone wrote last year, and start well before the deadline: a fleet of two hundred servers cannot be moved in the last week.

### Two approaches: in-place or rebuild

An **in-place upgrade** converts the existing installation to the new release. On RHEL and its relatives this is done by **Leapp**, a framework from Red Hat that analyses the system, downloads the new packages and performs the upgrade on the next boot. Only specific paths are supported, such as one major version to the next, so check the vendor documentation for your version. On Ubuntu, `do-release-upgrade` moves a system from one release to the next, and for servers you normally move from one LTS (long-term support) release to the following LTS, one step at a time.

The alternative is a **rebuild**. You provision a new server on the new release from your automation, install and configure the application, migrate the data, and switch over. It takes more work for machines that were configured by hand, but the result is clean, and the old server stays untouched as a fallback. Where in-place upgrades are risky, such as a machine with years of undocumented changes, a rebuild is often the safer choice.

### Checking before you commit

Both approaches have a check mode that tells you what will go wrong before anything is changed. With Leapp, the `preupgrade` command runs the analysis and writes a report listing **inhibitors**, which are problems serious enough that Leapp will refuse to upgrade until you fix them, and other risks that you should read. Typical entries are an unsupported kernel module, a third-party repository that has no version for the new release, or a configuration that changes meaning. You fix, you run the check again, and you repeat until it is clean.

Two further steps separate a controlled upgrade from a gamble. Take a backup or snapshot immediately before you start, so that a failed upgrade can be undone. And rehearse: upgrade a clone of a real server first, and test the applications on it. The upgrade of the clone will show you the problems, in a place where they cost nothing. Pay particular attention to third-party repositories, custom kernel modules and software that you built yourself, because these are outside the vendor's testing and are where most surprises appear.

Finally, consider how you will reach the machine if something goes wrong. An upgrade that fails during the reboot may leave the server without a network, and an SSH session cannot help. Make sure you have console access, such as a hypervisor console or a management controller, before you start.

A sensible upgrade plan for a fleet starts with an inventory: which servers run which release, what custom software each one carries, and which ones are due first. Group them by similarity, upgrade one representative of each group as a rehearsal, record every problem and its fix, and then apply the written fixes to the rest. The first machine of a group takes the longest, and the later ones go quickly because the problems are known. Keep the old servers or their snapshots until the new ones have run through a full business cycle, such as a month-end close, since some problems only show up on rarely used paths.

### In practice

On a RHEL-family server, install the upgrade tool, run the analysis, read the report, and only then upgrade. The exact packages and options vary by release and path, so follow the vendor's guide for yours.

```bash
sudo dnf install leapp-upgrade
sudo leapp preupgrade
less /var/log/leapp/leapp-report.txt
sudo leapp upgrade
sudo reboot
```

`leapp preupgrade` changes nothing; it only analyses. The report in `/var/log/leapp/leapp-report.txt` lists inhibitors first and then lower risks. `leapp upgrade` prepares the upgrade, and the actual conversion happens during the reboot that follows, which can take a long time and is why console access matters.

On Ubuntu, bring the current release fully up to date, then run the release upgrade:

```bash
sudo apt update && sudo apt full-upgrade
sudo do-release-upgrade
```

The tool checks that the next release is offered for your system, disables third-party repositories, and asks for confirmation at several points. Use it from a console or inside a terminal multiplexer such as `tmux`, so a dropped SSH connection does not interrupt it halfway.

After either upgrade, confirm the result:

```bash
cat /etc/os-release
systemctl --failed
```

`/etc/os-release` shows the new release name and version. `systemctl --failed` lists services that did not start, which usually points to configuration the new version no longer accepts.

### Common mistakes

- Skipping the pre-upgrade report, or ignoring inhibitors.
- Upgrading production before testing the same path on a clone.
- Forgetting third-party repositories, which are disabled or left on the old version.
- Starting an upgrade over a remote session with no console access if it goes wrong.

### Key ideas

- A major upgrade changes the foundation and carries real risk. Plan from the vendor's end-of-support date.
- Choose in-place (Leapp, `do-release-upgrade`) or rebuild. Rebuild is often safer for messy machines.
- Run the pre-upgrade check, fix inhibitors, take a snapshot and rehearse on a clone.
- Third-party repositories and custom software cause most surprises.
- Keep console access and verify the result afterwards.

### Key terms

- **In-place upgrade**: upgrading the existing installation to the next major release.
- **Leapp**: the RHEL-family in-place upgrade framework.
- **`do-release-upgrade`**: Ubuntu's release upgrade tool.
- **Inhibitor**: a problem the pre-upgrade check says blocks the upgrade.
- **End of support**: the date a release stops receiving fixes.

## Lesson 5: Reporting patch compliance across a fleet

The patch run finished and the tool said "success". Then the auditor asks: are all 60 web servers up to date, and how do you know? A patch you cannot prove was installed did not happen, as far as an auditor or a security team is concerned. Compliance reporting is how you answer. This lesson shows how to define what "patched" means, collect the facts from every machine, and turn the result into a list of what to do next.

### Start with a target

You cannot measure compliance until you decide what you are measuring against. A **patch target** is a written rule, such as "critical security updates installed within seven days of release, all other security updates within thirty". Compliance is then simply the share of machines that meet the target. The target also fixes the scope: which machines are covered, and which are excluded and why. A percentage without a scope is meaningless, because "98 per cent patched" could mean 98 per cent of the machines the team remembers.

### Collect the same facts everywhere

To compare machines, collect the same few facts from each one: the operating system release, the running kernel, the number of pending security updates, when it was last patched, and whether a reboot or service restart is still needed. Notice that these are facts about the state of the machine itself, not about the patch job. A job log saying "completed" tells you a command ran. It does not tell you that the machine is now safe, since the job may have skipped a host that was offline, or hit an error on one package.

Central tools collect these facts for you. Red Hat Satellite and Uyuni track which **errata** apply to each registered host. An erratum is a vendor notice that describes a fix and the packages that contain it; Red Hat's security ones are the RHSA advisories. Configuration management tools such as Ansible can gather facts from every host and write them to a report you can sort. Either way, the report must include machines that failed to answer, or the offline and forgotten ones simply vanish from the figures.

### Stragglers and exceptions

Every fleet has **stragglers**: machines that are behind the target. Each one has a cause, and the report should say which: the machine was offline during the window, it is in a change freeze, the update failed, or it is no longer managed by anyone. A straggler without a cause is a mystery, and a straggler with a cause but no owner and no date does not get fixed. So each one gets a person and a deadline.

Sometimes a machine legitimately cannot be patched, for example because the vendor of an application has not yet certified it for the new kernel. This is an **exception**. It is written down, approved by someone with the authority to accept the risk, and given an expiry date. An exception with no end date is a permanent hole in your defences that everyone has forgotten about.

### What the report feeds

Compliance figures feed vulnerability management and audits, but they do not replace checking. A vulnerability scanner may report a flaw that you have already patched, because it reads a version number, or miss one that is present. When the two disagree, go to the host and look. And when the figures go to management, show the trend over time and the age of the oldest straggler as well as the percentage, since a fleet at 97 per cent whose three missing servers have been unpatched for six months tells a worse story than one at 92 per cent with every gap less than a week old.

Automate the collection, because a report produced by hand is produced late and only once. A scheduled job that gathers the facts every night, stores each night's result, and flags machines that have moved the wrong way gives you history for free: you can show that the figure was 85 per cent on Monday and 99 per cent on Friday, and which patch wave made the difference. Keep the reports for as long as your policy or regulation requires, since an auditor may ask about last quarter, not only today.

Finally, agree who reads the report. A compliance figure that nobody owns changes nothing. In a small team it is usually the person who runs the patch process, reviewed weekly with whoever is responsible for risk, with the stragglers list as the agenda.

### In practice

On a DNF-based host, list and count the pending security updates:

```bash
sudo dnf updateinfo list security
sudo dnf updateinfo summary
```

`updateinfo list security` prints each outstanding security erratum with its identifier and the package. `updateinfo summary` counts them by type. A host with zero outstanding security errata meets a "security patches installed" target as far as its repositories go. Remember that the repositories are only as current as your mirror's snapshot from Lesson 2.

On Debian and Ubuntu, list the packages that have updates available:

```bash
apt list --upgradable 2>/dev/null
```

The `2>/dev/null` hides a harmless warning about `apt` not having a stable interface for scripts. For a script, prefer a tool that is designed for machines, such as Ansible's package facts.

To collect one fact from the whole fleet, ask each machine and save the answers:

```bash
ansible all -m setup -a "filter=ansible_kernel" --tree /tmp/kernels
ansible all -m command -a "uname -r" -o
```

The first command gathers the `ansible_kernel` fact from every host and saves one file per host in `/tmp/kernels`. The second prints `uname -r` for each host on a single line, which is easy to read at a glance. Machines that do not answer show up as `UNREACHABLE`: those are your first stragglers, and they belong in the report. From the saved output, list the hosts running anything other than the latest kernel and give each one an owner and a date.

### Common mistakes

- Reporting only "patch job succeeded" without checking the machine's actual state.
- Leaving offline or forgotten machines out of the numbers.
- Treating every exception as permanent.
- Measuring percentages without saying which servers are in or out of scope.

### Key ideas

- Decide the target and the scope first, then measure the share of machines that meet it.
- Collect the same facts from every machine: release, running kernel, pending security updates, last patch date and reboot need.
- Report on the state of the machine, not on whether the job ran, and include machines that do not answer.
- Each straggler gets a cause, an owner and a date. Each exception is approved and expires.
- Scanner findings and compliance figures complement each other. Check the host when they disagree.

### Key terms

- **Compliance**: how closely machines meet the patch target.
- **Straggler**: a machine that has not been patched on time.
- **Errata**: vendor notices describing fixes, such as RHSA advisories.
- **Exception**: an approved, time-limited reason a machine is not compliant.
