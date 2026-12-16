# Module 40: Patch and Update Management

Most successful attacks use a flaw that already has a fix. Keeping servers patched is one of the highest-value jobs an administrator does, and also one of the easiest to do badly: patches can break services, and some need a reboot. This module covers why patching matters, how to tell security updates from other updates, how to automate them, how to handle kernel updates and reboots, and how to test and roll back.

## Lesson 1: Why patching matters

A patch fixes a known flaw. Once it is published, attackers know about the flaw too, so the time between a fix being released and installed is the time your server is exposed.

### Key ideas
- Flaws are tracked with **CVE** identifiers (for example CVE-2024-1234) and often scored with **CVSS**, a 0 to 10 severity score. A score helps you prioritise, but a "medium" flaw in a service exposed to the internet can matter more than a "critical" one in a service nobody can reach.
- Vendors publish advisories: Red Hat has RHSA errata, Ubuntu has USNs (Ubuntu Security Notices) and Debian has DSAs (Debian Security Advisories). Each says what is fixed and which package version contains the fix.
- A server is only as safe as its **oldest unpatched exposed service**. Patch the things that face the network first: SSH, web servers, mail, VPN, and anything on a public address.
- Distributions **backport** fixes. A package can keep its old version number, such as `1.1.1`, while carrying the fix. Do not decide a server is vulnerable only because the upstream version number looks old; check the vendor's advisory or the package changelog.
- **End of life (EOL)** matters as much as updates. A release that no longer receives security fixes cannot be made safe by patching. Know the support dates of every release you run.
- Patching is a **process**, not a command: inventory what you have, learn what is available, test, schedule, apply, verify and record. Regulators and auditors ask for this record.
- Not patching has a cost, and so does patching. Weigh both, write down the decision, and never leave it to chance.

### In practice
- See what is installed and which release you run:

```bash
cat /etc/os-release
uname -r
```

- List pending updates:

```bash
apt list --upgradable        # Debian and Ubuntu
dnf check-update             # RHEL family
```

- Read what a package fix contains before deciding:

```bash
apt changelog openssl            # Debian and Ubuntu
rpm -q --changelog openssl | head -30    # RHEL family
```

- Keep an inventory (host, release, last patched, owner) even if it is a simple spreadsheet. You cannot patch servers you do not know about.

### Common mistakes
- Treating the version number alone as proof of a flaw, or of a fix.
- Patching only when something breaks.
- Running releases past their end of life and relying on firewalls alone.
- Not knowing which servers exist, so some are never patched.
- Patching production first, with no test.

### Key terms
- **CVE**: a public identifier for a specific security flaw.
- **CVSS**: a score from 0 to 10 for how serious a flaw is.
- **Backport**: a security fix applied to an older version of a package.
- **EOL**: end of life, the date a release stops receiving fixes.

## Lesson 2: Security vs feature updates

Not every update is the same. Security updates fix flaws, and other updates add features or change behaviour. Treating them differently reduces risk.

### Key ideas
- **Security updates** fix a vulnerability with the smallest change that works. **Bug-fix updates** correct non-security faults. **Enhancement updates** add features. Within one release, distributions try to keep updates compatible, but any update can change behaviour.
- A **release upgrade** (for example Ubuntu 22.04 to 24.04, or RHEL 8 to 9) is a different, larger job. It is a project with testing, not a routine patch.
- On Debian and Ubuntu, security fixes come from a dedicated repository, such as `noble-security`. `apt list --upgradable` shows what is pending, and `apt upgrade` installs new versions without removing packages. `apt full-upgrade` may also add or remove packages to resolve dependencies, and is used for kernel and dependency changes.
- On RHEL-family systems, the metadata includes advisory types, so you can list and install only security updates:

```bash
dnf updateinfo list security
dnf upgrade --security
```

- Third-party repositories and manually installed software are **not** covered by the distribution's security process. Keep a list of them, and watch them separately.
- **Holding** a package keeps it at its current version, for example because an application is not yet compatible with the new one. Holds are exceptions, so record the reason and a date to review, and watch for security fixes the hold is blocking.
- Prioritise: security updates for exposed services first, the rest in the regular window.

### In practice
- Debian and Ubuntu: refresh the package lists, list what is pending, then install:

```bash
sudo apt update
apt list --upgradable
sudo apt upgrade
```

- Install a single security-fixed package only:

```bash
sudo apt install --only-upgrade openssl
```

- RHEL family: show advisories and their details, then install security updates only:

```bash
dnf updateinfo list security
dnf updateinfo info RHSA-2024:1234
sudo dnf upgrade --security
```

- Hold and release a package, and show current holds:

```bash
sudo apt-mark hold nginx
apt-mark showhold
sudo apt-mark unhold nginx
```

On RHEL-family systems, the `versionlock` plugin does the same job with `dnf versionlock add nginx`.

### Common mistakes
- Running `apt upgrade` and assuming it applied everything. It never removes packages, so an update that needs a removal is kept back until `full-upgrade`.
- Forgetting `apt update` first, so the list of updates is stale.
- Leaving holds in place for years.
- Forgetting packages installed from outside the distribution's repositories.
- Doing a release upgrade as if it were a routine update.

### Key terms
- **Security update**: an update that fixes a vulnerability.
- **Release upgrade**: a move to a new major version of the distribution.
- **Hold / version lock**: keeping a package at one version.
- **Advisory / erratum**: the vendor notice that describes an update.

## Lesson 3: Automating updates

Automatic updates apply security fixes quickly, without anyone remembering. They need limits so that a bad update does not take down a critical service unannounced.

### Key ideas
- On Debian and Ubuntu the tool is **unattended-upgrades**. By default it installs updates from the security origin only, which keeps the risk low. It is enabled by two settings in `/etc/apt/apt.conf.d/20auto-upgrades`:

```text
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
```

- Its main file is `/etc/apt/apt.conf.d/50unattended-upgrades`. It lists the allowed origins, packages to skip (`Unattended-Upgrade::Package-Blacklist`), mail reports, and whether to reboot automatically (`Unattended-Upgrade::Automatic-Reboot`) and when (`Unattended-Upgrade::Automatic-Reboot-Time "02:00"`).
- On RHEL-family systems the tool is **dnf-automatic**. Its configuration is `/etc/dnf/automatic.conf`. The key settings are `upgrade_type` (`default` for all updates or `security`), `download_updates`, `apply_updates` and the `[emitters]` section that says where reports go. It runs from a systemd timer.
- Automation is a trade-off. It is a good fit for security-only updates on many ordinary servers. It is a poor fit for a database primary or a clustered system, where you want a person to choose the moment.
- Automatic reboots are separate from automatic updates. Decide on both. A server that installs a kernel update but never reboots is not protected by it.
- Whatever you automate, you still need **reports**. Send mail or logs somewhere a person looks, and alert on failures.
- Production servers should not all update at the same minute. Stagger them, or update test systems a few days ahead.

### In practice
- Debian and Ubuntu: install and enable it, then test without changing anything:

```bash
sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
sudo unattended-upgrade --dry-run --debug
```

- Read what it did:

```bash
sudo less /var/log/unattended-upgrades/unattended-upgrades.log
```

- RHEL family: install it, set security-only updates, and enable the timer:

```bash
sudo dnf install dnf-automatic
sudo sed -i 's/^upgrade_type = .*/upgrade_type = security/; s/^apply_updates = .*/apply_updates = yes/' /etc/dnf/automatic.conf
sudo systemctl enable --now dnf-automatic.timer
systemctl list-timers dnf-automatic.timer
```

- Check whether any update still needs a reboot or service restart (see the next lesson).

### Common mistakes
- Turning on automatic updates with no report and no one reading logs.
- Letting every server update and reboot in the same window.
- Allowing automatic updates on a database or cluster node with no failover plan.
- Assuming automation covers third-party repositories or software you installed by hand.
- Not testing the setting with `--dry-run` first.

### Key terms
- **unattended-upgrades**: the automatic update service on Debian and Ubuntu.
- **dnf-automatic**: the automatic update service on RHEL-family systems.
- **Origin**: the repository an update comes from, which unattended-upgrades filters on.
- **Staggering**: updating servers at different times to limit the damage of a bad update.

## Lesson 4: Kernel updates and reboots

The kernel is loaded into memory at boot. Installing a new kernel package does not change the running one until you reboot.

### Key ideas
- Updating a library such as `glibc` or `openssl` has the same pattern: running programs keep the old copy in memory until they restart. The fix does not apply to them until then.
- Compare the running kernel with the installed ones. `uname -r` shows what is running. If a newer one is installed, you are not yet protected.
- Both families tell you when a reboot is needed:
  - Debian and Ubuntu create `/var/run/reboot-required` and `/var/run/reboot-required.pkgs`.
  - On RHEL-family systems, `needs-restarting -r` (from the `dnf-utils` package) reports whether a reboot is advised, and `needs-restarting -s` lists services that should be restarted.
- Ubuntu's `needrestart` can offer to restart affected services after an update, and is installed by default on current server releases.
- Several kernels are kept installed, so you can boot an older one if the new one fails. `installonly_limit` in `/etc/dnf/dnf.conf` (default 3) sets how many on RHEL-family systems. On Debian and Ubuntu, `apt autoremove` removes old ones.
- **Live patching** applies some critical kernel fixes to the running kernel without a reboot: Canonical Livepatch (on Ubuntu with Ubuntu Pro) and `kpatch` on RHEL with a subscription. It reduces how often you must reboot but does not replace regular reboots.
- Reboots belong in a **change window**: a time agreed in advance, announced to the users, with a plan to check the services afterwards.

### In practice
- Is a reboot needed?

```bash
ls /var/run/reboot-required 2>/dev/null && cat /var/run/reboot-required.pkgs     # Debian and Ubuntu
sudo needs-restarting -r                                                           # RHEL family
```

- List services that should be restarted without a full reboot:

```bash
sudo needrestart -r l          # Debian and Ubuntu
sudo needs-restarting -s       # RHEL family
```

- Compare running and installed kernels:

```bash
uname -r
dpkg -l 'linux-image-*' | grep ^ii       # Debian and Ubuntu
rpm -q kernel                            # RHEL family
```

- Reboot, then check the new kernel and that services are up:

```bash
sudo systemctl reboot
uname -r
systemctl --failed
```

- If the new kernel does not boot, choose an older one from the boot menu. On RHEL-family systems, `grubby --default-kernel` shows and `grubby --set-default` changes the default.

### Common mistakes
- Installing a kernel update and never rebooting.
- Rebooting with no maintenance notice or no check afterwards.
- Removing all older kernels, so there is no fallback.
- Believing live patching removes the need to ever reboot.
- Forgetting services that run for months and still use old libraries.

### Key terms
- **Reboot required**: the state in which a new kernel or core library is installed but not in use.
- **Live patching**: applying a kernel fix to a running kernel.
- **Change window**: an agreed time for planned disruptive work.
- **needrestart / needs-restarting**: tools that find services running on old code.

## Lesson 5: Testing and rollback

Before you patch production, you test. Before you test, you plan how to undo it.

### Key ideas
- Keep a **test or staging** system that matches production as closely as practical. Apply updates there first, run the same checks you will run later, then move to production in stages: a small group first, then the rest.
- Have a **backup or snapshot** before patching. A virtual machine snapshot or an LVM snapshot is fast. A snapshot is not a backup, and should be removed after you are happy with the result.
- Write the **rollback plan** before the change: how you would return to the previous state, and how long you will wait before deciding to do so.
- Package managers keep a history. On RHEL-family systems, `dnf history` lists each transaction and `dnf history undo <id>` reverses one when possible. On Debian and Ubuntu, `/var/log/apt/history.log` and `/var/log/dpkg.log` show what changed, and you reinstall a previous version with `apt install package=version` when that version is still available in a repository or cache.
- **Verify** after the change. Check that services are active, that the application answers, that logs are clean and that monitoring is green. Write down a short checklist of these checks.
- Record the change: what was patched, when, by whom, the result and any problems. Link it to the change ticket.
- A **monthly patch cycle** with an emergency path for critical flaws gives both predictability and speed.

### In practice
- Take an LVM snapshot of the root volume before patching (adjust the volume group and size to your layout):

```bash
sudo lvcreate --size 5G --snapshot --name pre_patch /dev/vg0/root
```

- Review what a patch run changed:

```bash
sudo dnf history
sudo dnf history info last                # RHEL family
less /var/log/apt/history.log             # Debian and Ubuntu
```

- Undo the last RHEL-family transaction, or install an older package version:

```bash
sudo dnf history undo last
sudo apt install nginx=1.24.0-2ubuntu7    # example version, Debian and Ubuntu
```

- After patching, run the verification checks:

```bash
systemctl --failed
systemctl is-active nginx sshd
sudo journalctl -p err -b --no-pager | tail
curl -fsS http://localhost/ >/dev/null && echo "web ok"
```

- Remove the snapshot once the change is accepted:

```bash
sudo lvremove /dev/vg0/pre_patch
```

### Common mistakes
- Patching production with no test system and no backup.
- Having a rollback plan that no one has tried, or a snapshot that no one removes.
- Reinstalling an older version that is not available in any repository.
- Not writing down what was done, then being unable to explain an outage.
- Changing too much in one window, so a failure cannot be traced to one cause.

### Key terms
- **Staged rollout**: patching a small group before the rest.
- **Snapshot**: a point-in-time copy of a volume or virtual machine, used for quick rollback.
- **Rollback plan**: the written steps to return to the previous state.
- **Verification**: the checks that prove the system works after a change.
