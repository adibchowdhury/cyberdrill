# Module 15: Secure Configuration Management

Most systems are not breached by clever new attacks. They are breached because something was left open, left on its default or changed and never put back. Secure configuration management is the discipline of deciding what "secure" looks like, building every system that way, and noticing when it stops being true. This module teaches why misconfiguration matters, how to use baselines and CIS Benchmarks, how golden images and automated builds keep systems consistent, how to detect drift and how change control handles exceptions. Apply what you learn only to systems you are authorised to manage.

## Lesson 1: Why misconfiguration is a leading cause of breaches

A vulnerability is a flaw in software. A misconfiguration is a setting that makes a system unsafe even though the software is working as designed. Both lead to compromise, but misconfiguration is entirely in the defender's hands.

### Key ideas
- Common misconfigurations: default or shared passwords, unnecessary services and ports left on, overly broad permissions, unencrypted storage or traffic, verbose error pages, and security features switched off.
- **Cloud storage and databases exposed to the internet** by mistake are a recurring cause of data leaks.
- The OWASP Top 10 includes "Security Misconfiguration" as its own category, and the CIS Critical Security Controls include secure configuration of enterprise assets and software.
- The default settings of a product are chosen for ease of setup, not for your risk. Out of the box is not the same as secure.
- Systems **drift** over time: administrators make quick fixes, software installs change settings and nobody records it. A system that was secure at build can be weak a year later.
- Attackers scan for easy configuration mistakes at scale, so an exposed service is often found within hours.
- Misconfiguration is usually a process problem, not a person problem. Without a defined standard, every admin builds a slightly different server.

### In practice
- Look for common mistakes on a lab Linux server you own:

```bash
ss -tulnp                       # which services listen on which ports
sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'
find /var/www -type f -perm -0002 2>/dev/null   # world-writable files
```

- On Windows, check what is listening and which shares exist:

```powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
Get-SmbShare
```

- Record each finding with what it is, why it matters and the fix.

### Common mistakes
- Assuming a vendor's default install is hardened.
- Fixing a problem on one server and not checking the others built the same way.
- Treating a scanner's "configuration" findings as low priority because there is no known CVE.
- Leaving temporary changes (a test account, an open port) in place after the work.

### Key terms
- **Misconfiguration**: a setting that leaves a system less secure than intended.
- **Default configuration**: the settings a product ships with.
- **Attack surface**: all the ways an attacker could reach or affect a system.
- **Configuration drift**: gradual, unplanned divergence from the intended settings.

## Lesson 2: Secure baselines and CIS Benchmarks

A **baseline** is the documented set of settings every system of a given type must have. Without one, nobody can say whether a system is correct.

### Key ideas
- A baseline answers "what must be true of every Windows Server (or Ubuntu server, or laptop)?". It covers accounts, services, network settings, logging, patching and encryption.
- Do not invent one from scratch. Start with a published standard:
  - **CIS Benchmarks**: consensus configuration guides from the Center for Internet Security for operating systems, cloud platforms, databases, browsers and more.
  - **DISA STIGs**: security guides published for US Department of Defense systems, often used as another reference.
  - **Microsoft Security Baselines** for Windows, and vendor hardening guides.
- CIS Benchmarks usually offer **Level 1** (practical settings with limited impact on function) and **Level 2** (stricter, for higher security needs, and may reduce functionality). Some also have a separate profile for domain controllers versus member servers.
- Each recommendation gives a description, the reason, the audit command and the remediation. Items are marked **Scored** or **Not Scored** in older versions, and automated or manual in current ones.
- **Tailor, do not blindly apply.** Test settings and record any you cannot use, with a reason. Applying an entire benchmark to production without testing can break applications.
- A baseline is a **document under version control**, with an owner and a review date. Benchmarks are updated as products change, so use the version that matches your operating system release.
- Assessment tools can measure compliance against a benchmark, for example CIS-CAT for CIS content, OpenSCAP on Linux and Microsoft's Security Compliance Toolkit.

### In practice
- Pick the benchmark for the system: for example the CIS Benchmark for Microsoft Windows Server or for Ubuntu Linux that matches the installed version.
- Write the baseline as a short table of decisions:

```text
Control                         Setting                    Source       Exception
Password minimum length         14                         CIS L1 1.1.1 none
SMBv1                           Disabled                   CIS L1       none
SSH root login                  No                         CIS L1       none
Print Spooler on file servers   Disabled                   Team choice  none
Legacy app port 8080            Open from 192.0.2.0/24     Business     EX-012
```

- Run an audit against a lab system and use the output to decide what to fix first.

### Common mistakes
- Applying a Level 2 profile to production without testing.
- Using a benchmark for the wrong operating system version.
- Copying a baseline and never reviewing it, so it falls out of date.
- Having a baseline on paper that the build process does not use.

### Key terms
- **Baseline**: the approved standard configuration for a type of system.
- **CIS Benchmark**: a consensus-based hardening guide published by the Center for Internet Security.
- **STIG**: a security technical implementation guide used for US defence systems.
- **Profile (Level 1 / Level 2)**: a benchmark's set of recommendations for a given security need.

## Lesson 3: Golden images and automated builds

A baseline only helps if every new system actually starts from it. Golden images and automation make the secure state the easy state.

### Key ideas
- A **golden image** (or template) is a prebuilt operating system installation with the baseline applied, patched and tested. New servers are created from it instead of from scratch.
- Keep images current: rebuild them regularly (for example monthly or after significant patches), version them and retire old ones. A stale image deploys known vulnerabilities.
- Do not leave secrets, keys or personal data inside an image, because every copy will carry them.
- **Infrastructure as code (IaC)** describes servers, networks and settings in files that a tool applies, which makes builds repeatable and reviewable. Examples are Terraform, Ansible, PowerShell Desired State Configuration, Microsoft Intune and Group Policy.
- **Configuration management** tools such as Ansible, Puppet and Chef apply the baseline and can reapply it on a schedule.
- Build files go in **version control**, so each change has an author, a reason and a history, and can be reviewed before it is used.
- **Immutable infrastructure** replaces a server with a fresh one built from the image rather than changing a running one, which limits drift.
- Sign or hash images and restrict who can modify the image library, since a tampered image would spread to every system built from it.

### In practice
- A small Ansible task that enforces two baseline settings on Linux servers:

```yaml
- name: Disable SSH root login
  ansible.builtin.lineinfile:
    path: /etc/ssh/sshd_config
    regexp: '^#?PermitRootLogin'
    line: 'PermitRootLogin no'
    validate: '/usr/sbin/sshd -t -f %s'
  notify: Restart sshd

- name: Ensure telnet package is absent
  ansible.builtin.package:
    name: telnet
    state: absent
```

- On Windows, check which Group Policy settings reach a machine with `gpresult /r`, and apply baseline GPOs by security group.
- Document the build: image name and version, who built it, the date, the baseline version applied and test results.

### Common mistakes
- Hand-building servers "just this once", which creates the differences you are trying to avoid.
- Baking passwords, API keys or SSH private keys into an image.
- Never patching the image, so each new server starts out of date.
- Letting many people edit the image library with no review.

### Key terms
- **Golden image**: a hardened, tested template used to build new systems.
- **Infrastructure as code**: defining systems in files applied by tools.
- **Configuration management**: using software to apply and maintain settings.
- **Immutable infrastructure**: replacing systems rather than changing them in place.

## Lesson 4: Detecting configuration drift

Even a perfect build changes. Drift detection compares what is running now with what should be running, and tells you where they differ.

### Key ideas
- **Drift** has many causes: manual changes, software installs, emergency fixes, failed updates and malicious modification. It is a reliability problem and a security signal.
- **Detective methods**:
  - **Compliance scans** with benchmark tools (CIS-CAT, OpenSCAP, vulnerability scanners with configuration checks) that produce a pass or fail list.
  - **Configuration management runs** in check mode that report what they would change.
  - **File integrity monitoring (FIM)** alerts when critical files such as `/etc/passwd` or the Windows registry run keys change. Tools include AIDE, Tripwire and Wazuh.
  - **Cloud posture management** services that watch cloud settings, such as AWS Config and Microsoft Defender for Cloud.
- **Corrective methods**: automatic remediation (reapply the baseline on a schedule) or manual remediation with a ticket. Choose automatic only for low-risk settings you have tested.
- Decide the **schedule** by risk: critical systems daily, others weekly or monthly, and always after significant changes.
- Not all drift is bad. Authorised changes should update the baseline or be recorded as an exception, otherwise the scan reports them forever.
- Unexplained change to a security setting (logging turned off, a new local administrator) is also a possible sign of compromise, so route it to the security team.

### In practice
- Run a dry-run check with Ansible to see what would change:

```bash
ansible-playbook baseline.yml --check --diff
```

- Set up simple file integrity monitoring with AIDE on a lab Linux host:

```bash
sudo aide --init
sudo cp /var/lib/aide/aide.db.new /var/lib/aide/aide.db
sudo aide --check
```

- Report results as a short table, then work down by risk:

```text
Server     Checks  Passed  Failed  Top finding
WEB-01     120     118     2       SMBv1 enabled
WEB-02     120     97      23      Audit logging off
DB-01      120     119     1       Guest account enabled
```

- Treat the server that differs the most (WEB-02) as an investigation first: find out who changed what and when.

### Common mistakes
- Running a scan once and never again.
- Auto-remediating on production without testing, which can break a service.
- Ignoring failures because "the scanner is always red", until real problems are lost in the noise.
- Not checking the scan's coverage: unmanaged or newly built systems may never be scanned.

### Key terms
- **Configuration drift**: divergence from the approved baseline.
- **File integrity monitoring (FIM)**: detecting changes to important files.
- **Remediation**: fixing a finding so the system meets the baseline.
- **Compliance scan**: an automated check of settings against a standard.

## Lesson 5: Change control and exceptions

Change control is how a team makes changes on purpose, safely and with a record. Exceptions are how it handles systems that cannot meet the baseline.

### Key ideas
- A **change** is any addition, removal or modification to a system or service. Change control reduces outages and stops security settings from being weakened unnoticed.
- A typical change record states: what will change, why, risk, a test result, who approves, when it will happen, and how to **roll back** if it fails.
- **Standard changes** are pre-approved, low-risk and repeatable (such as a routine patch). **Normal changes** need review. **Emergency changes** are urgent fixes that are approved fast and reviewed afterwards.
- A **change advisory board (CAB)** or equivalent reviews higher-risk changes. In ITIL language, this process is part of change enablement.
- Security should be part of review: does the change open a port, widen permissions or disable a control?
- An **exception** (also called a deviation or risk acceptance) records that a system will not meet a baseline item, and why. Each should state the business reason, the risk, any **compensating control** (for example a firewall rule restricting who can reach a legacy service), the approver, and an **expiry or review date**.
- Exceptions without an end date become permanent. Review them on a schedule and close them when the underlying problem is fixed.
- Keep a **register** of exceptions so the drift report can show which differences are approved and which are not.

### In practice
- A short exception record:

```text
ID: EX-012
System: LEGACY-APP-01
Baseline item: Block inbound TCP 8080 from all except admin network
Reason: Vendor application requires 8080 from sales subnet
Risk: Medium - old web service, no TLS
Compensating controls: Firewall allows only 192.0.2.0/24; monitored by WAF logs
Approved by: Security lead, 2026-12-10
Review date: 2027-03-10
```

- Write a standard change for monthly image rebuilds so the work is pre-approved and the evidence is automatic.
- During an incident, an emergency change might disable a service. Record it in the change system afterwards and decide whether it should become permanent.

### Common mistakes
- Making "quick fixes" on production with no record.
- Approving an exception with no expiry, no owner or no compensating control.
- Making change control so slow that people bypass it.
- Not testing the rollback.

### Key terms
- **Change control**: the process for requesting, approving and recording changes.
- **Rollback**: returning to the previous working state after a failed change.
- **Exception**: an approved departure from a baseline, with a stated risk.
- **Compensating control**: an alternative control that reduces the risk of an exception.
