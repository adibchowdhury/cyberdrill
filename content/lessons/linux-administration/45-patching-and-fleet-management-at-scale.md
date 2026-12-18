# Module 45: Patching and Fleet Management at Scale

Patching one server is a task. Patching two hundred is a process. At fleet scale you cannot watch every machine, so you roll changes out in stages, serve updates from your own mirror, cover the gap until a reboot with live patching, plan the big version jumps, and prove with reports which machines are still behind. This module covers each of those, building on the single-server patching in module 44.

## Lesson 1: Staged rollouts with canaries and maintenance windows

A bad patch applied to every server at once is an outage of the whole fleet. A staged rollout limits the damage by patching a few machines first and watching what happens.

### Key ideas
- Group servers into **waves**. A common shape is a **canary** group (a handful of low-risk, representative machines), then a small wave, then larger waves, with production-critical systems last.
- Each wave has an **exit check**: services healthy, error rates normal, monitoring quiet for an agreed time. The next wave starts only when the check passes.
- A **maintenance window** is an agreed time when change is allowed and users expect disruption. Tie waves to windows, and tell stakeholders in advance.
- A **rollback plan** exists before the first server is touched: a snapshot, a previous package version available in your mirror, or the ability to redeploy from a known image. Test it on the canaries.
- Redundant services are patched **one node at a time**, so the service stays up. Never patch both members of a pair in the same step.
- Urgent patches shorten the stages but do not remove them. A zero-day patch can mean hours between waves instead of days.

### In practice
- Keep the groups in an Ansible inventory so a wave is one command:

```ini
[wave1_canary]
web01.example.com
db01.example.com

[wave2]
web[02:10].example.com

[wave3]
web[11:60].example.com
```

- Patch the canaries and check the result before going further:

```bash
ansible-playbook patch.yml --limit wave1_canary
ansible wave1_canary -m command -a "systemctl is-system-running"
```

- Use `--forks` or `serial: 5` in the playbook to limit how many machines change at the same time.

### Common mistakes
- Choosing canaries that are not representative, such as a lab machine that runs none of the real workload.
- Moving to the next wave on a timer, not on a passed health check.
- Patching both nodes of a cluster together.
- Having no tested rollback, so "roll back" means "rebuild by hand".

### Key terms
- **Canary**: a small first group that proves a change is safe.
- **Wave**: one stage of a rollout.
- **Maintenance window**: an agreed time when change may happen.
- **Rollback**: returning to the previous working state.

## Lesson 2: Local mirrors and content views

Hundreds of servers downloading the same updates from the internet waste bandwidth, make patch levels differ from host to host, and fail if a vendor repository is down. A local mirror fixes all three.

### Key ideas
- A **mirror** is a local copy of a vendor repository. Servers point at it instead of the internet, so downloads are fast and the servers need no direct internet access.
- Without control, "latest" changes every day, so two servers patched a day apart end up different. A **snapshot** freezes the repository at a point in time.
- Red Hat Satellite (built on Foreman and Katello) calls a frozen, filtered set of packages a **content view**. Content views are promoted through **lifecycle environments** such as Dev, Test and Production, which matches the staged rollout from lesson 1.
- Open-source choices include Pulp (the content engine used by Katello), Uyuni for SUSE-family systems, and simple tools such as `reposync` for DNF systems and `apt-mirror` or `aptly` for Debian and Ubuntu.
- Mirrors need disk space, regular synchronisation and monitoring. A mirror that quietly stops syncing leaves the fleet unpatched.
- Package signatures still matter. Clients keep verifying GPG signatures, so a compromised mirror cannot hand out unsigned packages.

### In practice
- Point a DNF client at an internal repository:

```ini
# /etc/yum.repos.d/internal-baseos.repo
[internal-baseos]
name=Internal BaseOS (snapshot 2026-12-01)
baseurl=https://mirror.example.com/rhel9/baseos/2026-12-01/
enabled=1
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-redhat-release
```

- Copy a repository to a local directory with `reposync` (from `dnf-plugins-core`):

```bash
sudo dnf install dnf-plugins-core createrepo_c
sudo dnf reposync --repoid=baseos --download-metadata -p /srv/mirror
```

- Check which repositories a client uses:

```bash
dnf repolist -v
```

### Common mistakes
- Using one moving "latest" repository for every environment, so Production gets packages Test never saw.
- Turning off `gpgcheck` to make a mirror work.
- Letting the mirror disk fill up and sync fail without an alert.
- Forgetting that a mirror also needs patching and backing up.

### Key terms
- **Mirror**: a local copy of a package repository.
- **Snapshot**: a frozen point-in-time copy of a repository.
- **Content view**: a Satellite term for a filtered, versioned set of content.
- **Lifecycle environment**: a stage that a content view is promoted through.

## Lesson 3: Live patching and its limits

Rebooting a busy server for every kernel update is slow and disruptive. Live patching applies some kernel security fixes to a running kernel.

### Key ideas
- Live patching replaces vulnerable functions in the running kernel without a reboot. Examples are `kpatch` on RHEL, Canonical Livepatch on Ubuntu, and SUSE Live Patching on SLES.
- It is a vendor service, usually tied to a subscription, and covers only selected, high-severity kernel fixes for supported kernel versions.
- It does not cover everything. User-space libraries such as `glibc` or `openssl` still need services restarted, and many kernel fixes cannot be patched live.
- Live patches buy time; they do not replace reboots. Eventually you still install the full kernel and reboot, which also clears accumulated live patches.
- Check that the machine is really running the fix: the installed kernel package and the running kernel are different things until reboot.
- A fleet policy should say how long a machine may run on live patches alone before it must be rebooted.

### In practice
- Compare the running kernel with the installed ones:

```bash
uname -r
rpm -q kernel
```

- On RHEL, list loaded live patches:

```bash
sudo kpatch list
```

- On Ubuntu, with Livepatch enabled:

```bash
sudo pro status
canonical-livepatch status
```

- See whether a reboot or service restarts are still needed:

```bash
sudo dnf needs-restarting -r
sudo dnf needs-restarting -s
```

### Common mistakes
- Believing live patching removes the need to ever reboot.
- Assuming a patched package on disk means the running kernel is fixed.
- Ignoring services that still use an old library until they are restarted.
- Enabling live patching on some servers and having no record of which ones.

### Key terms
- **Live patching**: applying fixes to a running kernel.
- **`kpatch`**: Red Hat's live patching tooling.
- **Livepatch**: Canonical's live kernel patching service.
- **Running kernel**: the kernel in memory, shown by `uname -r`.

## Lesson 4: Major version upgrades with Leapp and do-release-upgrade

Every operating system release reaches end of support. Moving from one major version to the next is bigger than patching: packages, configuration and sometimes the kernel and bootloader change.

### Key ideas
- Find the **support end date** of each release from the vendor's own lifecycle page, and plan the upgrade well before it. Dates change, so always check the vendor page rather than relying on notes.
- On RHEL and its relatives, the **Leapp** framework performs in-place upgrades between supported major versions. Only specific paths are supported, so check the vendor's documentation for yours.
- On Ubuntu, `do-release-upgrade` moves from one LTS release to the next, generally one release at a time.
- Always run a **pre-upgrade check** first. Leapp's `preupgrade` writes a report of inhibitors (problems that block the upgrade) and risks.
- Take a **backup or snapshot** before starting, and test the whole upgrade on a clone of a real server before touching production.
- Check third-party repositories, kernel modules and custom software against the new version. These are where most surprises appear.
- Where in-place upgrades are risky, **rebuild** instead: provision a new server on the new release from automation and migrate the data.

### In practice
- RHEL-family pre-upgrade analysis, then the upgrade (exact commands vary by version, so follow the vendor's guide for your path):

```bash
sudo dnf install leapp-upgrade
sudo leapp preupgrade
less /var/log/leapp/leapp-report.txt
sudo leapp upgrade
sudo reboot
```

- Ubuntu LTS upgrade:

```bash
sudo apt update && sudo apt full-upgrade
sudo do-release-upgrade
```

- After the upgrade, confirm the release and the failed services:

```bash
cat /etc/os-release
systemctl --failed
```

### Common mistakes
- Skipping the pre-upgrade report, or ignoring inhibitors.
- Upgrading production before testing the same path on a clone.
- Forgetting third-party repositories, which are disabled or left on the old version.
- Starting an upgrade over a remote session with no console access if it goes wrong.

### Key terms
- **In-place upgrade**: upgrading the existing installation to the next major release.
- **Leapp**: the RHEL-family in-place upgrade framework.
- **`do-release-upgrade`**: Ubuntu's release upgrade tool.
- **Inhibitor**: a problem the pre-upgrade check says blocks the upgrade.
- **End of support**: the date a release stops receiving fixes.

## Lesson 5: Reporting patch compliance across a fleet

A patch you cannot prove was installed did not happen, as far as an auditor is concerned. Compliance reporting answers: which machines are behind, by how much, and who is responsible.

### Key ideas
- Decide the **target** first: for example, critical security updates within seven days and others within thirty. Compliance is the share of machines meeting the target.
- Collect the same facts from every machine: OS release, running kernel, number of pending security updates, last patch date, and whether a reboot is needed.
- Central tools produce this for you: Satellite and Uyuni report errata per host, and configuration management such as Ansible can gather facts and write them to a report.
- **Stragglers** need a reason: offline, in a frozen change window, failed update, or no longer managed. Each gets an owner and a date.
- Exceptions are written down, approved and given an expiry. An exception with no end date is a permanent gap.
- Reports feed vulnerability scanning and audits, but a scanner finding does not replace checking the host.

### In practice
- Count pending security updates on a DNF host:

```bash
sudo dnf updateinfo list security
sudo dnf updateinfo summary
```

- On Debian or Ubuntu:

```bash
apt list --upgradable 2>/dev/null
```

- Gather facts from the whole fleet with Ansible and save the result:

```bash
ansible all -m setup -a "filter=ansible_kernel" --tree /tmp/kernels
ansible all -m command -a "uname -r" -o
```

- Find hosts still running an old kernel from the saved output, and list them for follow-up.

### Common mistakes
- Reporting only "patch job succeeded" without checking the machine's actual state.
- Leaving offline or forgotten machines out of the numbers.
- Treating every exception as permanent.
- Measuring percentages without saying which servers are in or out of scope.

### Key terms
- **Compliance**: how closely machines meet the patch target.
- **Straggler**: a machine that has not been patched on time.
- **Errata**: vendor notices describing fixes, such as RHSA advisories.
- **Exception**: an approved, time-limited reason a machine is not compliant.
