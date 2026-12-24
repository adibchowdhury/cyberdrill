# Module 44: Patch and Update Management

Most successful attacks use a flaw that already has a fix. Keeping servers patched is one of the highest-value jobs an administrator does, and also one of the easiest to do badly: patches can break services, and some need a reboot. This module covers why patching matters, how to tell security updates from other updates, how to automate them, how to handle kernel updates and reboots, and how to test and roll back.

## Lesson 1: Why patching matters

Imagine you run two servers for a small company called Harbor Print: `web01`, an Ubuntu web server that faces the internet, and `db01`, a Red Hat Enterprise Linux database server on the internal network. One morning a security researcher publishes details of a flaw in OpenSSL, the library both servers use for encrypted connections. By lunchtime the distributions have released fixed packages. Nothing on your servers has changed yet, but something important has: everyone now knows the flaw exists, including people who want to abuse it. This lesson explains why that gap matters, how you find out about flaws, and how to decide what to fix first.

### Why the days after a fix are the dangerous ones

A **patch** is a replacement for a piece of software that removes a known flaw. A flaw that has a security impact is called a **vulnerability**. It is tempting to think the risky time is before a fix exists, but for most organisations the opposite is true. Once a vendor publishes the fix, anyone can compare the old and new code, see exactly what changed, and work out how to attack machines that still run the old version. Attackers do this quickly because they know many servers will not be updated for weeks. The time between "a fix is released" and "the fix is installed on your server" is the window in which you are exposed.

This is why administrators say that most breaches involve flaws that already had a patch. The attacker did not need anything clever. They scanned for servers running the old version and used the published method. Patching narrows the window, and the rest of this module is about doing it quickly without causing outages.

### How flaws are named and scored

So that everyone can talk about the same flaw, public vulnerabilities receive an identifier called a **CVE** (Common Vulnerabilities and Exposures), written like CVE-2024-1234: the year it was assigned, then a number. When a vendor's advisory, a scanner report and a news article all quote the same CVE, you know they mean the same problem.

Many flaws also carry a **CVSS** score, the Common Vulnerability Scoring System, from 0 to 10. It estimates technical severity: how easy the flaw is to exploit, whether the attacker needs an account first, and how much damage follows. Scores such as 9.8 are called critical. A score is a starting point and not the whole decision. A "medium" flaw in the web server on `web01`, which anyone on the internet can reach, may deserve attention before a "critical" flaw in a tool installed only on a test machine that nobody can reach. Always ask two questions: how bad is it, and can an attacker get to it here?

### Where to learn what is fixed

Distributions publish **advisories** that say which flaws a package update fixes. Red Hat calls its notices RHSA (Red Hat Security Advisory) and files them as errata. Ubuntu publishes USNs (Ubuntu Security Notices), and Debian publishes DSAs (Debian Security Advisories). Each one names the CVEs and tells you the package version that contains the fix, so you can confirm whether a particular server is affected.

That last point needs care, because of **backporting**. Software authors release new versions with fixes, but a distribution promises stability and so often takes only the security fix and applies it to the older version it ships. The package keeps its old version number, such as `1.1.1`, while the flaw is gone. If a scanner reads the upstream number and warns that OpenSSL 1.1.1 is vulnerable, it may be wrong. The reliable checks are the vendor's advisory and the package's changelog, which lists the CVEs each build fixed.

### Patching is a process, and support has an end date

Running `apt upgrade` once is not a patching programme. A repeatable process has these steps: know what you run (an inventory), find out what updates are available, test them, schedule them, apply them, check the result, and keep a record. Auditors and regulators ask to see that record, and it also helps you when something breaks after a change, because you can see what changed and when.

You also need to know when a release stops receiving fixes. Every distribution release has a support period, and at the end, called **end of life** (EOL), the vendor stops publishing security updates for it. A server on an EOL release cannot be made safe by patching, because there is nothing left to install. The only cure is moving to a supported release. Keep the end-of-life dates of everything you run in your inventory and plan upgrades well before them.

### Deciding what comes first

You cannot patch everything in one afternoon, so you rank the work. Put servers and services that face the network first: SSH, web servers, mail, VPN gateways and anything on a public address. After those come services reachable from other internal servers, and last the machines nobody can reach. Within each group, take flaws that are already being exploited in the wild before those that are only theoretical. Patching also has its own cost: an update can change behaviour or restart a service. Weigh both risks, write down the decision, and never let a server go unpatched by accident simply because nobody owns the job.

### In practice

Start with an inventory of the release and kernel a server runs:

```bash
cat /etc/os-release
uname -r
```

The first command prints the distribution name and version, which you compare against its support dates. The second prints the running kernel version.

List the updates that are waiting:

```bash
apt list --upgradable        # Debian and Ubuntu
dnf check-update             # RHEL family
```

On `web01` the first command lists each package with its new and current version. On `db01`, `dnf check-update` prints available packages and exits with status 100 when there are updates, which is not an error.

Before deciding whether a package fix matters to you, read what it contains:

```bash
apt changelog openssl                    # Debian and Ubuntu
rpm -q --changelog openssl | head -30    # RHEL family
```

Look for the CVE numbers in the newest entries. If the CVE from the advisory appears, this build includes the fix, whatever the version number looks like.

Keep a simple inventory (host name, release, date last patched, owner), even if it is a spreadsheet. You cannot patch servers you do not know about.

### Common mistakes

- Treating the version number alone as proof that a flaw is present or that it is fixed.
- Patching only when something breaks.
- Running releases past their end of life and relying on a firewall alone.
- Not knowing which servers exist, so some are never patched.
- Patching production first, with no test.

### Key ideas

- A flaw becomes more dangerous once its fix is public, so the time between release and installation is your exposure.
- A CVE names a flaw and a CVSS score rates its severity, but exposure decides priority.
- Vendor advisories and package changelogs show whether a server has the fix, because distributions backport fixes.
- Patching is a process of inventory, testing, applying, verifying and recording.
- A release past end of life cannot be patched; it has to be replaced or upgraded.

### Key terms

- **CVE**: a public identifier for a specific security flaw.
- **CVSS**: a score from 0 to 10 for how serious a flaw is.
- **Backport**: a security fix applied to an older version of a package.
- **EOL**: end of life, the date a release stops receiving fixes.

## Lesson 2: Security vs feature updates

Not every update is the same kind of change. Some close security holes, some fix ordinary bugs, and some add new features or change how a program behaves. If you install all of them in one go every time, you take on the risk of behaviour changes that you did not need in order to be safe. If you separate them, you can apply security fixes fast and give the rest a slower, tested path. This lesson shows how the two main Linux families let you tell them apart and how to install only what you intend.

### The kinds of update

A distribution release such as Ubuntu 24.04 or RHEL 9 is a snapshot of software at a particular time. Within that release the vendor publishes three broad kinds of update. A **security update** fixes a vulnerability using the smallest change that works. A **bug-fix update** corrects a fault that is not a security problem, for example a crash. An **enhancement update** adds a feature or improves performance. Vendors try hard to keep updates inside a release compatible, so you should not expect your configuration files to stop working, but any change can alter behaviour. That is the reason to treat them differently.

A **release upgrade** is a separate and much larger job: moving from Ubuntu 22.04 to 24.04, or from RHEL 8 to RHEL 9. It replaces the kernel, libraries, system tools and most packages with new major versions. Plan it as a project with a test environment, a backup and a maintenance window, never as part of the routine patching.

### How Debian and Ubuntu organise updates

On Debian and Ubuntu, packages come from **repositories**, which are servers that hold packages and an index describing them. Ubuntu keeps security fixes in a dedicated pocket, for example `noble-security` on Ubuntu 24.04, which is separate from the general `noble-updates` pocket that carries bug-fix and enhancement updates. That is what lets a tool install only security fixes.

Two commands matter, and they do different jobs. `apt update` downloads the current package indexes from the repositories; it installs nothing. Without it, your system does not know what is new, so any list of upgrades is out of date. Then `apt upgrade` installs newer versions of packages you already have, with one important limit: it never removes an installed package and never installs a new one. If an update needs a new dependency or needs a conflicting package removed, `apt upgrade` leaves that package "kept back". `apt full-upgrade` is allowed to add and remove packages to resolve those situations, and it is the command used when a new kernel package or a changed dependency is involved. Read its summary before you answer yes, because it tells you what it will remove.

### How RHEL-family systems organise updates

Red Hat repositories attach **advisory** metadata to each update, and every advisory has a type: security, bug fix or enhancement. DNF reads that metadata, so you can ask it for exactly the kind you want. `dnf updateinfo list security` shows the security advisories that apply to this server, and `dnf upgrade --security` installs only the updates that fix security advisories. `dnf updateinfo info` followed by an advisory identifier prints the full description, including the CVEs it covers. This is what you read when someone asks "did we patch RHSA-2024:1234?".

### Software outside the distribution

Security tooling covers only what it knows about. Packages installed from third-party repositories, software you compiled yourself, language packages installed by `pip` or `npm`, and containers are not part of the distribution's security process. Nothing patches them unless you arrange it. Keep a list of what each server has that came from elsewhere, record where each item is updated, and watch their release announcements separately. For Ubuntu in particular, a newly added repository is not automatically trusted by the automatic updater, which Lesson 3 explains.

### Holding a package back

Sometimes an application will not work with a newer version of a package, and you need to stop that package changing for now. This is called a **hold** (Debian and Ubuntu) or a **version lock** (RHEL family). A held package is skipped by upgrades. Holds are exceptions, so each one needs a recorded reason and a date to review. The danger is that a held package can no longer receive security fixes. If you hold `nginx` for three years because of one old plug-in, you have chosen to run three years of unpatched web server.

### Choosing what to install first

A practical rule is: security updates for exposed services first, in a short window; everything else in your regular maintenance window, after testing. On `web01` you might apply security fixes the same day they appear and take bug-fix and enhancement updates monthly. On `db01` you might apply security fixes weekly because it is not exposed, and schedule the database package updates with the application owner. The point is not the exact schedule but having one, written down. When an exception comes up, such as a flaw being exploited today, the schedule tells everyone what normally happens and therefore what you are overriding, which makes the decision quick and easy to explain afterwards.

### In practice

On Debian and Ubuntu, refresh the lists, review what is pending, then install:

```bash
sudo apt update
apt list --upgradable
sudo apt upgrade
```

The list shows each package with the version you have and the version on offer. If a package you expected is missing from what `apt upgrade` installed, look for a "kept back" line in its output.

To install a fix for one package only, without upgrading everything else:

```bash
sudo apt install --only-upgrade openssl
```

On RHEL-family systems, show advisories, read one, then install only security fixes:

```bash
dnf updateinfo list security
dnf updateinfo info RHSA-2024:1234
sudo dnf upgrade --security
```

Hold a package, check what is held, and release it later:

```bash
sudo apt-mark hold nginx
apt-mark showhold
sudo apt-mark unhold nginx
```

On RHEL-family systems, the `versionlock` plugin does the same job with `sudo dnf versionlock add nginx` after you install `python3-dnf-plugin-versionlock`.

### Common mistakes

- Running `apt upgrade` and assuming it applied everything. It never removes packages, so an update that needs a removal is kept back until `full-upgrade`.
- Forgetting `apt update` first, so the list of updates is stale.
- Leaving holds in place for years.
- Forgetting packages installed from outside the distribution's repositories.
- Doing a release upgrade as if it were a routine update.

### Key ideas

- Updates within a release are security, bug-fix or enhancement; a release upgrade is a larger project.
- `apt update` refreshes the index and `apt upgrade` installs without removing; `apt full-upgrade` can also add and remove packages.
- RHEL-family metadata lets you list and install only security updates with `dnf updateinfo` and `dnf upgrade --security`.
- Software from outside the distribution's repositories is not covered and needs its own tracking.
- A hold blocks security fixes too, so give every hold a reason and a review date.

### Key terms

- **Security update**: an update that fixes a vulnerability.
- **Release upgrade**: a move to a new major version of the distribution.
- **Hold / version lock**: keeping a package at one version.
- **Advisory / erratum**: the vendor notice that describes an update.

## Lesson 3: Automating updates

On a handful of servers, someone can log in each week and run the updates. On fifty servers, or on a Friday when that person is on holiday, it does not happen. Automatic updates apply security fixes quickly without anyone remembering, and they are enabled by default on current Ubuntu. They are also a way to take a server down at three in the morning without anyone watching, so they need limits and reports. This lesson shows how the tools on each family work and how to decide where to use them.

### What an automatic updater does

An automatic updater is a small program that runs on a schedule. Each time it runs it does what you would do by hand: it refreshes the package list, works out which updates are allowed, installs them, and reports what happened. The decisions that matter are which updates it may install, whether it may reboot the server, and where its report goes. Everything you configure is an answer to one of those three questions. Keeping them in mind helps when you read an unfamiliar configuration file: for every setting, ask which of the three it controls, and you will rarely be lost. A server with the wrong answer to any one of them, such as an updater that may reboot at midday, is not safely automated yet.

### unattended-upgrades on Debian and Ubuntu

The tool is called **unattended-upgrades**. On Ubuntu it is installed by default and installs security updates once a day. It is switched on by two lines in `/etc/apt/apt.conf.d/20auto-upgrades`:

```text
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
```

The first line means "refresh the package lists every 1 day", and the second means "run unattended-upgrades every 1 day". Setting either to `"0"` turns it off.

What it is allowed to install is set in `/etc/apt/apt.conf.d/50unattended-upgrades`. The `Allowed-Origins` block lists the repositories it may take updates from. By default that is the main Ubuntu release and its security pocket, plus Ubuntu's extended security repositories if you have them. Uncommenting the `-updates` line lets it install ordinary bug-fix updates too. The **origin** is a field in the repository's own description, which is why simply adding a new repository does not make the tool use it: you must also add that repository's origin to the block.

The same file contains a block called `Unattended-Upgrade::Package-Blacklist`. Each line is a Python regular expression matched against package names; matching packages are never upgraded automatically. Be careful, because blocking a package can prevent other updates that depend on it. It also controls mail reports (`Unattended-Upgrade::Mail` and `MailReport`) and reboots, which Lesson 4 covers. Every run writes a log under `/var/log/unattended-upgrades/`.

### dnf-automatic on RHEL-family systems

The RHEL-family equivalent is **dnf-automatic**, installed from the `dnf-automatic` package and driven by systemd timers. Its configuration is `/etc/dnf/automatic.conf`. The settings that matter are in the `[commands]` section: `upgrade_type` is `default` for all updates or `security` for security advisories only; `download_updates` says whether to download them; and `apply_updates` says whether to install them. Both of the last two default to off, so a freshly installed dnf-automatic only tells you about updates until you change them. The `[emitters]` section chooses how it reports: to standard output, to email, or to the login message.

Instead of editing the file, you can choose one of three timers that fix the behaviour. `dnf-automatic-notifyonly.timer` only reports what is available, `dnf-automatic-download.timer` also downloads, and `dnf-automatic-install.timer` downloads and installs. The plain `dnf-automatic.timer` follows whatever the configuration file says.

### Where automation fits and where it does not

Automatic security-only updates suit a large number of ordinary servers: web servers, application servers and internal tools that can restart quickly. They suit a machine you will not log in to for weeks even better, because the fix arrives on its own.

They suit a database primary, a cluster node or any system where a restart at a random time is costly much less. There you want a person to choose the moment, or a plan where one node updates at a time while another carries the load. Systems that are rebuilt from a fresh image instead of patched in place need their image rebuilt regularly, because the exposure exists until the new image is deployed. Whichever way you work, decide deliberately: write down for each class of server whether it patches itself, is patched by a person on a schedule, or is replaced from a new image, so that no server falls into a gap between the three.

### Reports and staggering

Automation without reports is a risk you cannot see. Send mail or logs somewhere a person looks, and alert on failures, since a silently failing updater is worse than none at all: you believe you are patched. Also avoid updating every server in the same minute. If an update is faulty, you want to find out on one server, not all of them. Stagger the timing, or let a test group update a few days before production. A simple pattern is two groups: a small "canary" group that updates on Monday night and the remaining servers on Thursday night, so anything the early group reveals can stop the second wave.

### In practice

On Debian and Ubuntu, install and enable the tool, then test without changing anything:

```bash
sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
sudo unattended-upgrade --dry-run --debug
```

The `--dry-run` option shows which packages would be upgraded and which origins are allowed, and installs nothing. Read the log of what the tool did:

```bash
sudo less /var/log/unattended-upgrades/unattended-upgrades.log
```

On a RHEL-family server, install it, set it to security-only, and apply updates:

```bash
sudo dnf install dnf-automatic
sudo sed -i 's/^upgrade_type = .*/upgrade_type = security/; s/^apply_updates = .*/apply_updates = yes/' /etc/dnf/automatic.conf
sudo systemctl enable --now dnf-automatic.timer
systemctl list-timers dnf-automatic.timer
```

The `sed` line edits two settings in place; the last command shows when the timer will next fire. Whatever you enable, check afterwards whether an update still needs a reboot or a service restart, as the next lesson explains.

### Common mistakes

- Turning on automatic updates with no report and no one reading logs.
- Letting every server update and reboot in the same window.
- Allowing automatic updates on a database or cluster node with no failover plan.
- Assuming automation covers third-party repositories or software you installed by hand.
- Not testing the setting with `--dry-run` first.

### Key ideas

- An automatic updater answers three questions: what may it install, may it reboot, and where does it report.
- unattended-upgrades is configured in `20auto-upgrades` (on or off) and `50unattended-upgrades` (origins, blocks, mail, reboot).
- dnf-automatic is configured in `/etc/dnf/automatic.conf` and run from systemd timers; it applies nothing until you enable that.
- Automation suits many ordinary servers and suits critical single systems poorly.
- Reports and staggering keep automation from failing silently or all at once.

### Key terms

- **unattended-upgrades**: the automatic update service on Debian and Ubuntu.
- **dnf-automatic**: the automatic update service on RHEL-family systems.
- **Origin**: the repository an update comes from, which unattended-upgrades filters on.
- **Staggering**: updating servers at different times to limit the damage of a bad update.

## Lesson 4: Kernel updates and reboots

You can install a security fix for the kernel, see "Setting up linux-image..." scroll past with no errors, and still be running the vulnerable kernel an hour later. Installing a package puts new files on disk; it does not change what is already running in memory. This lesson explains why that is true for the kernel and for libraries, how to tell when something is still running old code, and how to handle reboots without surprising your users.

### Why installing is not the same as running

When a Linux server boots, the bootloader loads one kernel image from disk into memory, and that kernel runs until the next boot. A new kernel package adds a new image and a boot menu entry beside the old one, but the running kernel is untouched. Until you reboot, the machine still runs the old code, flaw included. `uname -r` prints the version of the kernel that is running now, and comparing it with the installed kernel packages tells you whether you have caught up.

The same pattern applies to programs. When a program starts, it loads the libraries it uses, such as `glibc` or `openssl`, into its own memory. If you update the library on disk, services that are already running keep using the old copy until they are restarted. So after patching OpenSSL on `web01`, the web server may keep serving traffic with the old, vulnerable library for weeks, because nobody restarted it.

### How the system tells you a reboot is needed

Both families provide a signal. On Debian and Ubuntu, an update that wants a reboot creates the file `/var/run/reboot-required`, and lists the packages responsible in `/var/run/reboot-required.pkgs`. On RHEL-family systems, `dnf needs-restarting -r` (provided by the `dnf-plugins-core` package) reports whether a reboot is advised, and exits with status 1 when it is. For services, `dnf needs-restarting -s` lists those that should be restarted, as the plug-in compares running processes with the files on disk.

For the same purpose on Debian and Ubuntu, there is a package called **needrestart**. After updates it checks which running services use outdated libraries and can restart them. On Ubuntu 24.04 and later, its default is to restart the affected services automatically, except for a built-in list such as the display manager. If you have a critical service that must only restart in a maintenance window, you can exclude it in a file under `/etc/needrestart/conf.d/` (for example, `$nrconf{restart} = 'l';` makes it only list services, leaving the restart to you).

### Keeping a way back

You do not replace the old kernel with the new one. Several are kept installed so you can choose an older one from the boot menu if the new one fails to start or breaks a driver. On RHEL-family systems the number kept is set by `installonly_limit` in `/etc/dnf/dnf.conf`, which defaults to three. On Debian and Ubuntu, old kernels pile up until `apt autoremove` clears them. Do not remove all but the newest: if that one will not boot, you have no fallback.

### Live patching

Rebooting can be expensive, and critical kernel flaws appear often. **Live patching** applies some critical kernel fixes to the running kernel without a reboot. Canonical offers Livepatch with Ubuntu Pro, and Red Hat offers kernel live patching (built on `kpatch`) with a RHEL subscription. It reduces how urgent a reboot is, but it covers only selected high and critical fixes, so you still reboot on a regular schedule to load full kernel updates and to clear services running old libraries.

### Planning the reboot

A reboot interrupts service, so it belongs in a **change window**: a time agreed in advance, announced to the people affected, with a plan for checking the services afterwards. For a single server there will be a short outage. For several servers behind a load balancer, you reboot one at a time so the others keep serving. Note the order, and confirm after each server that it is back before you start the next. If the first server fails to return, you have lost only one of the group, and you stop to investigate instead of taking the whole service down. Also tell users what to expect, for example that sessions on that server will end, so a short interruption is not mistaken for a fault.

After the reboot, do not assume success. Check the kernel version, check that the services you care about are active, and check for failed units. If the new kernel does not boot, choose the older entry from the boot menu, and then investigate before trying again.

### In practice

Find out whether a reboot is needed:

```bash
ls /var/run/reboot-required 2>/dev/null && cat /var/run/reboot-required.pkgs     # Debian and Ubuntu
sudo dnf needs-restarting -r                                                       # RHEL family
```

On Debian and Ubuntu the first command prints the file name and the responsible packages only when a reboot is pending; on RHEL it says whether a reboot is required and why.

List services that need restarting without a full reboot:

```bash
sudo needrestart -r l          # Debian and Ubuntu
sudo dnf needs-restarting -s   # RHEL family
```

Compare the running kernel with the installed ones:

```bash
uname -r
dpkg -l 'linux-image-*' | grep ^ii       # Debian and Ubuntu
rpm -q kernel                            # RHEL family
```

Reboot, then check the new kernel and that nothing failed:

```bash
sudo systemctl reboot
uname -r
systemctl --failed
```

If the new kernel does not boot, choose an older one from the boot menu. On RHEL-family systems, `grubby --default-kernel` shows the default and `grubby --set-default <path>` changes it.

### Common mistakes

- Installing a kernel update and never rebooting.
- Rebooting with no maintenance notice or no check afterwards.
- Removing all older kernels, so there is no fallback.
- Believing live patching removes the need to ever reboot.
- Forgetting services that run for months and still use old libraries.

### Key ideas

- The kernel and running programs keep their old code in memory until a reboot or restart.
- `uname -r` shows the running kernel; the reboot-required file and `dnf needs-restarting` show when you are behind.
- needrestart and `dnf needs-restarting -s` find services that need a restart rather than a full reboot.
- Keep an older kernel installed as a fallback.
- Live patching delays reboots; it does not replace them.
- Reboot inside a change window and verify afterwards.

### Key terms

- **Reboot required**: the state in which a new kernel or core library is installed but not in use.
- **Live patching**: applying a kernel fix to a running kernel.
- **Change window**: an agreed time for planned disruptive work.
- **needrestart / needs-restarting**: tools that find services running on old code.

## Lesson 5: Testing and rollback

Updates are changes, and changes sometimes break things. A web server update can alter a default setting, a library update can drop a function an old application used, and a kernel can lack a driver your hardware needs. A patch process you can trust has two halves: you test before production, and you know how to undo the change. This lesson builds both around one maintenance on `web01`.

### Testing on a copy first

The safest way to learn what an update will do is to apply it somewhere that does not matter. Keep a **test or staging** system that matches production as closely as practical: the same release, the same packages and a similar configuration. Apply the updates there first and run the same checks you will run in production. If your servers are virtual machines, a clone of `web01` made from a recent backup is a good test target.

Then roll out in stages instead of everywhere at once. Update one or two production servers first, watch them for a day, and only then update the rest. A faulty update then affects a small group, and you stop before it spreads. If you have only a single server, you still test: take a clone, a snapshot or a temporary virtual machine and apply the update to that first.

### Making a recovery point before you change anything

Before patching production, create something you can return to. A virtual machine **snapshot** captures the disk (and optionally the memory) at one moment and can be restored in minutes. On a physical server or inside a guest, an LVM snapshot of the root volume does a similar job for the files. Remember what a snapshot is: a quick way back during a change window. It is not a backup, because it lives next to the original data and will not survive the loss of the disk. Keep real backups too, and delete snapshots once you have accepted the change, since they slow disk writes and consume space as the volume changes.

### Writing the rollback plan

A **rollback plan** is a short set of written steps that returns the system to its previous state, plus a decision rule: how long you will watch before deciding to undo the change. Write it before you start, when you are calm, and not at two in the morning when something is wrong. The plan is only useful if it has been tried at least once on a test system, so that you know the commands work and how long they take. A useful plan names the snapshot, the commands to reinstall the old package versions, who may decide to roll back, and who must be told.

The package manager helps. On RHEL-family systems, DNF keeps a history of every transaction. `dnf history` lists them, `dnf history info` shows what one changed, and `dnf history undo <id>` performs the opposite operations when the old versions are still available. On Debian and Ubuntu, `/var/log/apt/history.log` records what each apt command installed and upgraded, and `/var/log/dpkg.log` records every package state change. To go back you install a specific older version with `apt install package=version`, which only works if that version is still available from a repository or from the local package cache. Do not assume it is: check before the change.

### Verifying that it worked

A change is finished only when you have proof it works. Prepare a short checklist before you start, and run it after: are the services active and is anything failed, does the application answer a real request, are the logs free of new errors, and is monitoring green? A "no errors on screen" feeling is not verification. The checks should reflect what users actually do: for a web server, request a page and look at the status code, and for a database, run a simple query as the application's account. Writing the checklist before the change also stops you from choosing easy checks afterwards, once you are tired and hoping everything is fine. If `systemctl` says the service is active but the home page returns an error, the update is not good.

### Recording and scheduling

Write down what was patched, when, by whom, the result and any problems, and link it to the change ticket. This record answers audits and tells the next person why `web01` behaves differently now. Many teams settle into a **monthly patch cycle**, with a fast emergency path for critical flaws. The monthly cycle gives users predictability, and the emergency path gives you speed when a flaw is being exploited. Avoid changing too much at once, because the aim is that each failure points to one cause. If you install forty packages, a kernel and a configuration change in one window and something fails, you cannot tell which change caused it.

### In practice

Take an LVM snapshot of the root volume before patching (adjust the volume group and size to your layout):

```bash
sudo lvcreate --size 5G --snapshot --name pre_patch /dev/vg0/root
```

The `--size` is the space reserved for changes made after the snapshot, not the size of the volume.

Review what a patch run changed:

```bash
sudo dnf history
sudo dnf history info last                # RHEL family
less /var/log/apt/history.log             # Debian and Ubuntu
```

Undo the last RHEL-family transaction, or install a specific older version on Debian and Ubuntu:

```bash
sudo dnf history undo last
sudo apt install nginx=1.24.0-2ubuntu7    # example version, Debian and Ubuntu
```

After patching, run the verification checks:

```bash
systemctl --failed
systemctl is-active nginx sshd
sudo journalctl -p err -b --no-pager | tail
curl -fsS http://localhost/ >/dev/null && echo "web ok"
```

The first two show failed and inactive services, the third shows error-level messages since boot, and the last proves the web server answers a request. Once the change is accepted, remove the snapshot:

```bash
sudo lvremove /dev/vg0/pre_patch
```

### Common mistakes

- Patching production with no test system and no backup.
- Having a rollback plan that no one has tried, or a snapshot that no one removes.
- Reinstalling an older version that is not available in any repository.
- Not writing down what was done, then being unable to explain an outage.
- Changing too much in one window, so a failure cannot be traced to one cause.

### Key ideas

- Apply updates to a test copy first, then to a small group, then to the rest.
- Create a snapshot or backup before the change, and remove the snapshot after acceptance.
- Write the rollback plan and its decision rule in advance; check that the old package versions are still obtainable.
- DNF history and the apt and dpkg logs show what changed and help you undo it.
- Verify with a checklist of services, application, logs and monitoring, then record the change.

### Key terms

- **Staged rollout**: patching a small group before the rest.
- **Snapshot**: a point-in-time copy of a volume or virtual machine, used for quick rollback.
- **Rollback plan**: the written steps to return to the previous state.
- **Verification**: the checks that prove the system works after a change.
