# Module 47: Compliance and Hardening Benchmarks

Earlier modules showed you how to harden a server one setting at a time. A benchmark gives you the whole list, written by experts, with a way to measure how close a server is. This module covers why benchmarks exist, scanning with Lynis, scanning against a profile with OpenSCAP, deciding which findings to fix first, and reporting the result so that the improvement is visible and stays in place.

## Lesson 1: Benchmarks and why they exist

A hardening benchmark is a checklist of secure settings for one operating system, each with a reason and a way to test it.

### Key ideas
- **CIS Benchmarks** are consensus guides from the Center for Internet Security, written for specific systems such as RHEL, Ubuntu or Debian. Each recommendation says what to set, why, how to audit it and how to fix it. They are usually grouped into **Level 1** (practical, low impact on operations) and **Level 2** (stricter, for higher-security environments, with more risk of breaking things). Many benchmarks also separate **Server** and **Workstation** profiles.
- **DISA STIGs** (Security Technical Implementation Guides) are the United States Department of Defense's hardening requirements. Findings are rated by category (CAT I is the most severe). Companies outside government use them as a strict reference or when a contract requires them.
- Other sources of requirements are laws and standards, such as PCI DSS for card data, HIPAA for health data and ISO 27001. They say what outcome is needed; a benchmark gives the concrete settings.
- A benchmark is a **baseline**, an agreed minimum configuration. Having one makes a team's work repeatable and lets an auditor check it.
- **Compliance** means meeting a stated requirement. It is not the same as being secure. A server can pass a benchmark and still run a vulnerable application, and a sensible server can fail a check that does not suit its job.
- Benchmarks are written for a version of an operating system. Use the benchmark that matches your distribution and release, and read the version of the benchmark you applied.
- Not every recommendation fits every server. You may apply it, apply a different control, or record an **exception** with a reason and an owner.

### In practice
- Find out exactly what you are hardening before choosing a benchmark:

```bash
cat /etc/os-release
uname -r
```

- Download the matching benchmark from the CIS website (a free account is needed for the PDF) or the matching DISA STIG, and read the introduction. It explains the profiles, the scoring rules and what the authors assume about the system.
- Decide the target profile in writing, for example "CIS Level 1 Server for Ubuntu 24.04", before any scan, so that every later report refers to the same baseline.

### Common mistakes
- Using the benchmark for the wrong distribution or an old release.
- Applying Level 2 settings everywhere without testing them, and breaking an application.
- Treating a passing scan as proof of security.
- Applying every recommendation blindly without reading what it changes.
- Not recording which benchmark version was used.

### Key terms
- **Benchmark**: a published list of recommended secure settings for a system.
- **CIS Level 1 / Level 2**: a practical profile, and a stricter one.
- **STIG**: a DISA hardening guide with findings rated CAT I to CAT III.
- **Baseline**: the agreed minimum configuration for a type of server.
- **Exception**: a recommendation deliberately not applied, with a recorded reason.

## Lesson 2: Scanning with Lynis

Lynis is an open-source auditing tool that runs on the server itself, looks at hundreds of settings and gives a hardening index plus a list of suggestions. It is quick to run and a good first look.

### Key ideas
- Lynis runs locally and is read-only: it inspects and reports, and does not change settings. Run it as root so it can read everything.
- Each test has an id such as `SSH-7440` or `AUTH-9286`. Findings appear as **warnings** (something that needs action) and **suggestions** (improvements).
- The **hardening index** is a score out of 100 summarising the tests that passed. It is useful to compare the same server before and after, not to compare different tools or different kinds of servers.
- The detailed results are in `/var/log/lynis.log` and the machine-readable results in `/var/log/lynis-report.dat`. These files show every test, including the ones that were skipped.
- Lynis uses the same checks across many Unix-like systems, and it is not tied to one benchmark. Do not describe its score as "CIS compliance".
- A suggestion is advice. Read the explanation first with `lynis show details <TEST-ID>` before changing anything.

### In practice
- Install Lynis. It is in the standard Debian and Ubuntu repositories and in EPEL on RHEL-family systems; the CISOfy repository has newer versions:

```bash
sudo apt install lynis            # Debian and Ubuntu
sudo dnf install epel-release && sudo dnf install lynis   # RHEL family
```

- Run the audit and keep the output:

```bash
sudo lynis audit system | tee ~/lynis-before.txt
```

- Find the score, warnings and suggestions:

```bash
sudo grep -E '^(hardening_index|warning\[\]|suggestion\[\])' /var/log/lynis-report.dat
```

- Explain one finding before fixing it:

```bash
sudo lynis show details SSH-7440
```

- Copy the report file under a dated name so that you can compare it after the changes:

```bash
sudo cp /var/log/lynis-report.dat ~/lynis-report-$(date +%F).dat
```

### Common mistakes
- Running Lynis without `sudo` and getting a partial result.
- Chasing a score of 100 instead of fixing the risks that matter.
- Applying a suggestion without reading it, for example disabling a service the application needs.
- Forgetting to save the first report, so there is no "before" to compare with.
- Comparing the score of two different servers as if it measured quality.

### Key terms
- **Lynis**: an open-source security auditing tool for Unix-like systems.
- **Hardening index**: Lynis's score out of 100 for the tests that passed.
- **Warning / suggestion**: a finding needing action, and a recommended improvement.
- **Test id**: the code such as `SSH-7440` that names one Lynis check.

## Lesson 3: OpenSCAP and profiles

OpenSCAP checks a system against machine-readable security content and produces a report that an auditor can read. It is the standard route to a real CIS or STIG profile on RHEL-family systems.

### Key ideas
- **SCAP** (Security Content Automation Protocol) is a set of standards for expressing security checks. **OpenSCAP** is the open-source implementation, with the command-line tool `oscap`.
- The content is a **data stream** file, a single XML file holding the rules. The **SCAP Security Guide** (`scap-security-guide`) project supplies content for RHEL, Rocky, Alma, Fedora and others, in `/usr/share/xml/scap/ssg/content/`.
- Inside the data stream are **profiles**: named selections of rules, such as a CIS Level 1 Server profile, a STIG profile or a general "standard" profile. `oscap info` lists the profiles in a file.
- Each rule gets a result: `pass`, `fail`, `notapplicable`, `notchecked` or `error`. Read the `fail` rules and the reason, and check the `error` and `notchecked` ones too, because they were not tested.
- `oscap` can write an **HTML report** for people and an **XML results file** for tools. The same results file can generate a **remediation script** (Bash or Ansible) for the failed rules.
- Automatic remediation changes the system. Review it, test it on a copy or a snapshot, and expect some rules to affect services, boot and remote access. Never run it on a production server as a first step.
- The available profile names depend on the content and its version; always list them rather than copying a name from a guide. Content for Ubuntu is provided differently (Canonical's Ubuntu Security Guide, part of Ubuntu Pro) and for other distributions may be limited.

### In practice
- Install the tool and content on a RHEL-family system, and list the profiles. The data stream file name includes the release, for example `ssg-rhel9-ds.xml`:

```bash
sudo dnf install openscap-scanner scap-security-guide
ls /usr/share/xml/scap/ssg/content/
oscap info /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml
```

- Scan against a profile, writing results and a report. Use a profile id taken from the `oscap info` output:

```bash
sudo oscap xccdf eval \
  --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
  --results ~/scan-before.xml \
  --report ~/scan-before.html \
  /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml
```

- Count results by status from the XML, and open the HTML report in a browser on your workstation:

```bash
grep -o '<result>[a-z]*</result>' ~/scan-before.xml | sort | uniq -c
```

- Generate a remediation script from the results, then read it before running anything:

```bash
sudo oscap xccdf generate fix \
  --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
  --fix-type bash --output ~/remediate.sh ~/scan-before.xml
less ~/remediate.sh
```

### Common mistakes
- Running a profile that does not match the server's role, and treating every failure as a defect.
- Running the generated remediation on production without review or a snapshot.
- Ignoring `error` and `notchecked` results.
- Scanning with content for a different release of the distribution.
- Keeping only the HTML report and not the XML results, which tools need for comparisons.

### Key terms
- **SCAP / OpenSCAP**: the standard for security checks, and its open-source implementation.
- **Data stream**: the XML file that holds the rules and profiles.
- **Profile**: a named set of rules to check, such as CIS Level 1 Server.
- **oscap**: the OpenSCAP command-line tool.
- **Remediation**: a change that makes a failed rule pass.

## Lesson 4: Prioritising findings

A first scan of a default install can list dozens or hundreds of findings. You cannot fix them all at once, and some should not be fixed. Prioritising turns a long list into an order of work.

### Key ideas
- Rank each finding on four things: **severity** (what an attacker gains), **exposure** (is the service reachable from the internet, or only from a management network), **effort** (how long the fix takes) and **risk of change** (what could break).
- Fix first what is both serious and easy: root login over SSH, empty or weak passwords, services that should not run, world-writable files, missing firewall rules, missing security updates. These tend to give the biggest reduction in risk for the least work.
- Group related findings. Many rules share one cause, such as a missing audit rule set or a missing mount option, and one change closes several.
- **False positives** happen. A check can fail because the server is built differently from what the check assumes. Verify by hand before deciding.
- If a setting cannot be applied, record a **risk acceptance**: the finding, the reason, the compensating control (for example a firewall rule instead of disabling the service), the owner and a review date.
- Make changes safely: take a snapshot or a backup, change one thing at a time, keep a second session open when editing SSH or the firewall, and test the application after each change. Use configuration management such as Ansible, so the fix is repeatable and applies to the next server too.
- Some changes need a reboot or a service restart, and some are hard to undo, such as re-partitioning to put `/tmp` on its own filesystem. Plan these for a maintenance window.

### In practice
- Put the findings in a table before touching the server (the ids and figures here are illustrative):

```text
ID          Finding                           Severity  Exposure   Effort  Decision
SSH-7412    Root login over SSH allowed       High      Internet   5 min   Fix now
AUTH-9328   Default umask too open            Medium    Local      5 min   Fix now
FIRE-4513   Unused port 8080 listening        Medium    LAN        10 min  Fix now
KRNL-6000   Sysctl hardening values           Low       Local      30 min  Plan
FILE-6310   /tmp not a separate partition     Low       Local      2 hrs   Window
```

- Check a finding by hand, then apply and verify it. For example for SSH root login:

```bash
sudo sshd -T | grep -i permitrootlogin
sudo sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sudo sshd -t && sudo systemctl reload sshd
```

- Re-run the single scan after fixes to confirm each one, and note any change that surprised you.

### Common mistakes
- Fixing the easiest findings first and leaving the serious ones.
- Disabling a service without checking what depends on it.
- Locking yourself out by changing SSH or the firewall in the only open session.
- Editing a file by hand on one server and not recording it, so the next rebuild loses the fix.
- Marking a finding "accepted" with no reason, owner or review date.

### Key terms
- **Severity**: how much damage the weakness could allow.
- **Exposure**: how reachable the weakness is by an attacker.
- **False positive**: a reported finding that is not a real problem.
- **Risk acceptance**: a recorded decision to live with a finding, with a reason and owner.
- **Compensating control**: another control that reduces the same risk.

## Lesson 5: Reporting and tracking

A scan is only useful if someone can see what was found, what was done and what is left. Reporting is also how the work reaches the people who approve it.

### Key ideas
- A good report shows a **before and after**: the date, the server, the benchmark and version, the score or the number of failed rules before, the changes made, and the same figures after.
- Compare like with like. Use the same tool, the same profile and the same content version for both scans, or the numbers do not compare.
- Keep the raw evidence: the XML or report file for each scan, with the date in its name. An auditor will ask for it.
- Track each open finding as a ticket with an owner and a target date, so it does not disappear. Keep the accepted exceptions in a register that is reviewed regularly.
- **Drift** is the slow return of a server to its old state through manual changes, updates and new software. Re-scan on a schedule, for example monthly, and after significant changes. Building servers from a hardened image or with configuration management reduces drift.
- Write for the reader. A manager wants the risk and the outcome in two or three sentences. A fellow administrator wants the exact commands and files changed.
- Be honest about what the scan does not cover: application code, network design and users' behaviour are outside a host benchmark.

### In practice
- Record the before and after numbers in a short summary:

```text
Server:     web02 (Ubuntu 24.04)
Baseline:   CIS Ubuntu 24.04 Level 1 Server
Tool:       Lynis, hardening index
Before:     61 / 100 (2026-12-14)    After: 74 / 100 (2026-12-16)
Fixed:      5 findings (ticket REQ-3042): SSH root login, umask, unused port,
            password ageing, file permissions on /etc/cron.*
Open:       KRNL-6000 (planned), FILE-6310 (maintenance window, Jan)
Accepted:   none
Evidence:   lynis-report-2026-12-14.dat, lynis-report-2026-12-16.dat
```

- Compare two Lynis report files from the command line:

```bash
diff <(sort lynis-report-2026-12-14.dat | grep -E '^(warning|suggestion)') \
     <(sort lynis-report-2026-12-16.dat | grep -E '^(warning|suggestion)')
```

- Schedule a recurring scan and keep the output. For example, a monthly systemd timer or cron entry that runs the scan and stores the dated report where the security team can read it.

### Common mistakes
- Reporting only the "after" figure, which hides how much was fixed.
- Comparing scans made with different profiles or tools.
- Not saving the raw results, so the report cannot be checked later.
- Claiming "compliant" when the scan covered only part of the benchmark.
- Treating the work as finished and never re-scanning.

### Key terms
- **Evidence**: the saved scan files that back up a report.
- **Drift**: the gradual change of a server away from its hardened baseline.
- **Exception register**: the list of accepted findings with reasons, owners and review dates.
- **Re-scan**: running the same check again to confirm fixes and catch drift.
