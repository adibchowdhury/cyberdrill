# Module 16: Secure Configuration Management

Most systems are not breached by clever new attacks. They are breached because something was left open, left on its default or changed and never put back. Secure configuration management is the discipline of deciding what "secure" looks like, building every system that way, and noticing when it stops being true. This module teaches why misconfiguration matters, how to use baselines and CIS Benchmarks, how golden images and automated builds keep systems consistent, how to detect drift and how change control handles exceptions. Apply what you learn only to systems you are authorised to manage.

## Lesson 1: Why misconfiguration is a leading cause of breaches

Picture a small company with three servers: two web servers, WEB-01 and WEB-02, and a database server, DB-01. Nobody has found a new flaw in any of the software. Yet six months from now an attacker may still get in, because one administrator left a test account enabled, another opened a port to debug a problem, and a third never turned logging back on. This lesson explains why that kind of failure is so common, so costly and so fixable. By the end you should be able to name the usual misconfigurations, explain why they happen, and check a system you own for them.

### Vulnerability or misconfiguration?

A **vulnerability** is a flaw in the software itself, such as a coding error that lets an attacker run commands. The fix comes from the vendor as a patch, and your job is to apply it. A **misconfiguration** is different: the software works exactly as designed, but a setting makes it unsafe. A database that is told to accept connections from the whole internet is doing what it was told.

The difference matters because of who can fix it. You cannot rewrite the vendor's code, but every setting on your own systems is yours to control. That is why standards bodies treat configuration as its own subject. The OWASP Top 10, the best-known list of web application risks, has a category called Security Misconfiguration, and the CIS Critical Security Controls, a widely used list of defensive priorities from the Center for Internet Security, include a control named Secure Configuration of Enterprise Assets and Software.

### The usual mistakes

Misconfigurations repeat from one organisation to the next, so a short list covers most of what you will find. Default or shared passwords stay in place because nobody changed them after setup. Services and open network ports remain switched on although nothing uses them, and each one is another way in; the total of everything an attacker could reach on a system is called its **attack surface**. Permissions are set too wide, for example a folder that every user can write to. Data travels or sits unencrypted. Error pages reveal software versions and file paths that help an attacker plan. Security features such as the host firewall or audit logging are switched off because they were in the way during troubleshooting.

Cloud services add a famous version of the same problem. A storage bucket or database set to public by mistake can expose large amounts of data without anyone breaking in at all. The attacker simply asks for the data and the service hands it over.

### Why defaults are not secure

When you install a product, it arrives with default settings. Vendors choose those defaults so that the product is easy to set up and works for as many customers as possible, not so that it matches your risk. A default install of a file server may enable older protocols for compatibility with equipment you do not own. "Out of the box" therefore means "convenient", not "hardened". Hardening is the work of reducing a system's attack surface by removing or tightening everything you do not need.

### How secure systems become insecure

Even a system built correctly does not stay that way. An administrator makes a quick fix at midnight and forgets to undo it. A software installer changes a setting. A copy of a server is built from memory and differs in small ways from the original. This gradual, unplanned departure from the intended settings is called **configuration drift**. The server that was solid at build can be weak a year later, and nobody decided that on purpose.

Attackers take advantage of how common this is. Automated scanners sweep the internet looking for exposed services and weak settings at huge scale, so a newly exposed service can be found quickly.

### It is a process problem

When WEB-01 and WEB-02 differ, the instinct is to blame the person who built the second one. But without a written standard, each administrator builds a slightly different server from their own memory and habits, and all of them are acting reasonably. The cure is not a stricter lecture; it is a defined standard, an automated way to build to it and a regular check that it still holds. The rest of this module follows that order: baselines, then automated builds, then drift detection, then change control.

### In practice

You can look for common mistakes on a lab Linux server you own with three short commands:

```bash
ss -tulnp                       # which services listen on which ports
sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'
find /var/www -type f -perm -0002 2>/dev/null   # world-writable files
```

`ss -tulnp` lists network sockets: `-t` and `-u` select TCP and UDP, `-l` shows only listening ones, `-n` keeps numbers instead of names and `-p` names the owning process. Every line is a service someone can reach, so ask of each one whether you need it. `sshd -T` prints the SSH server's effective settings, which includes values it takes from defaults, and the `grep` keeps the two that matter most here: whether root can log in directly and whether passwords (rather than keys) are accepted. The `find` command lists files under the web folder that any user can write to, which is rarely intended.

On Windows, check what is listening and which shares exist:

```powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
Get-SmbShare
```

The first command lists listening TCP ports with the process id that owns each; look the id up with `Get-Process -Id <id>`. The second lists the folders this machine shares over the network. Shares such as `ADMIN$` and `C$` are normal administrative shares; anything else deserves a reason.

Write down each finding as what it is, why it matters and the fix. That short record becomes the start of a baseline, the subject of the next lesson.

### Common mistakes

- Assuming a vendor's default install is hardened.
- Fixing a problem on one server and not checking the others built the same way.
- Treating a scanner's "configuration" findings as low priority because there is no known CVE.
- Leaving temporary changes (a test account, an open port) in place after the work.

### Key ideas

- A vulnerability is a flaw in software; a misconfiguration is a setting that makes working software unsafe, and only the second is entirely in your control.
- Typical misconfigurations are default passwords, unneeded services, broad permissions, missing encryption, verbose errors, disabled security features and publicly exposed cloud storage.
- Defaults favour ease of setup, so a fresh install must be hardened.
- Systems drift over time through quick fixes and installs, and attackers scan for the results.
- Misconfiguration is fixed by a defined standard and a repeatable process, not by blaming individuals.

### Key terms

- **Misconfiguration**: a setting that leaves a system less secure than intended.
- **Default configuration**: the settings a product ships with.
- **Attack surface**: all the ways an attacker could reach or affect a system.
- **Hardening**: removing or tightening what a system does not need to reduce its attack surface.
- **Configuration drift**: gradual, unplanned divergence from the intended settings.

## Lesson 2: Secure baselines and CIS Benchmarks

Ask the owner of the three-server company whether WEB-01 is configured correctly, and the honest answer is "correct compared with what?". Nobody has written down what correct means. This lesson teaches you to answer that question with a baseline, to start it from a published standard instead of a blank page, and to adapt the standard to your own systems without breaking them. By the end you should be able to explain what a baseline is, describe CIS Benchmarks and their levels, and write a short baseline as a table of decisions.

### What a baseline is

A **baseline** is the documented set of settings that every system of a given type must have. It answers a question such as "what must be true of every Windows file server, or every Ubuntu web server, or every laptop?". It typically covers accounts and password rules, which services run, network settings, logging, patching and encryption. A baseline turns an opinion ("that server feels fine") into something you can test ("it does not meet item 14").

Writing a good baseline from nothing is slow and error-prone, because you would have to discover every setting that matters. Fortunately, several organisations publish tested starting points.

### Published standards to start from

The best known are the **CIS Benchmarks**: configuration guides written by volunteers and experts through consensus and published by the Center for Internet Security. There are benchmarks for operating systems such as Windows Server and Ubuntu, for cloud platforms, databases, browsers and network devices. **DISA STIGs** (Security Technical Implementation Guides) are the equivalent published by the US Defense Information Systems Agency for defence systems; many organisations use them as a second reference. Vendors publish their own too, such as the Microsoft security baselines for Windows and hardening guides for many products.

Benchmarks are tied to a product version. A benchmark written for one release of an operating system may reference settings that do not exist in another, so always pick the one that matches what is installed.

### How a CIS Benchmark is organised

A benchmark is a long document of numbered recommendations. Each one contains a description, a rationale explaining why the setting matters, an **audit** section saying how to check the current value, and a **remediation** section saying how to change it. Older versions marked each item Scored or Not Scored depending on whether it counted toward a compliance result; current versions describe each item as automated or manual depending on whether a tool can check it.

Recommendations are grouped into **profiles**. A **Level 1** profile holds practical settings that improve security with little risk of breaking things. A **Level 2** profile adds stricter settings for environments needing more protection, and may reduce functionality, so it needs careful testing. Some benchmarks add separate profiles by role; the Windows Server benchmark, for instance, distinguishes domain controllers from member servers because the right settings differ.

### Tailor, do not blindly apply

A benchmark is written for a generic system. Yours is not generic. Suppose item 5.3 disables a network service, and your finance team's legacy application depends on it. Applying the item untested would cause an outage; ignoring it silently would leave a gap nobody remembers. The professional answer is to test each item, apply what works, and for anything you cannot apply write down the item, the reason and who accepted the risk. That written departure is an exception, covered in lesson 5.

Treat the finished baseline as a controlled document. Keep it in version control, give it an owner and a review date, and update it when the benchmark or your systems change. A baseline nobody reviews slowly stops describing reality.

### Following one recommendation from page to server

Take a recommendation you will meet in almost every Linux benchmark: do not allow the root account to log in over SSH. The description says that the server's SSH setting `PermitRootLogin` controls whether someone can sign in directly as root. The rationale explains why it matters: root is a name every attacker already knows, so allowing it removes half of what a password-guessing attack would otherwise have to find, and it makes the logs less useful because you cannot tell which administrator used the account. The audit section tells you how to read the current value, which is the `sshd -T` command from lesson 1. The remediation section tells you to set the option to `no` and restart the service.

Notice what you still have to decide yourself: does anything on your network log in as root, for example an old backup job? If it does, you either fix that job first or record an exception. The benchmark gives you the evidence and the method; the judgement stays with you.

### Measuring compliance

Once you have a baseline, tools can compare a system against it. CIS-CAT Pro is the assessment tool for CIS content. OpenSCAP does similar work on Linux using SCAP content, a machine-readable format for security checks. Microsoft's Security Compliance Toolkit provides baselines and tools to compare Windows machines against them. All of them produce a pass or fail list per item, which feeds the drift work in lesson 4. A compliance percentage from such a tool is a useful trend line, but it is not the goal. A server that scores 100 percent because half the items were switched off in the tool proves nothing, so read the failing items, not only the score.

### In practice

Choose the benchmark that matches the system, for example the one for the Windows Server or Ubuntu release you run. Then record your decisions as a short table. Here is part of a baseline for WEB-01 and WEB-02; the control numbers are illustrative:

```text
Control                         Setting                    Source       Exception
Password minimum length         14                         CIS L1 1.1.1 none
SMBv1                           Disabled                   CIS L1       none
SSH root login                  No                         CIS L1       none
Print Spooler on file servers   Disabled                   Team choice  none
Legacy app port 8080            Open from 192.0.2.0/24     Business     EX-012
```

Each row says what the setting is, where the decision came from and whether an exception exists. The last row shows an honest departure: the benchmark would close port 8080, but a vendor application needs it, so the baseline records a narrow rule and points to exception EX-012.

On a lab Linux host with OpenSCAP installed, you can list the profiles that a SCAP content file offers before choosing one:

```bash
oscap info /usr/share/xml/scap/ssg/content/ssg-ubuntu2204-ds.xml
```

The file name depends on your distribution and release, so list the folder first. Run an audit, then use the failing items to decide what to fix first.

### Common mistakes

- Applying a Level 2 profile to production without testing.
- Using a benchmark for the wrong operating system version.
- Copying a baseline and never reviewing it, so it falls out of date.
- Having a baseline on paper that the build process does not use.

### Key ideas

- A baseline is the approved standard configuration for a type of system, and it makes "is this correct?" a testable question.
- Start from CIS Benchmarks, DISA STIGs or vendor baselines rather than inventing your own.
- Level 1 is practical with low risk; Level 2 is stricter and needs testing.
- Test every item, apply what works, and record exceptions with a reason.
- Keep the baseline under version control with an owner and review date, and measure systems against it with assessment tools.

### Key terms

- **Baseline**: the approved standard configuration for a type of system.
- **CIS Benchmark**: a consensus-based hardening guide published by the Center for Internet Security.
- **STIG**: a security technical implementation guide used for US defence systems.
- **Profile (Level 1 / Level 2)**: a benchmark's set of recommendations for a given security need.
- **SCAP**: a machine-readable format for security configuration checks, used by tools such as OpenSCAP.

## Lesson 3: Golden images and automated builds

The company now has a written baseline, but there is a trap: the baseline exists on paper while the next server is still built by hand by whoever is on shift. A baseline helps only if every new system actually starts from it. This lesson teaches how a golden image, infrastructure as code and configuration management make the secure state the easy state. By the end you should be able to explain each, read a short Ansible example, and name the risks that come with them.

### Golden images

A **golden image**, also called a template, is a prebuilt operating system installation that already has the baseline applied, is fully patched and has been tested. When the company needs WEB-03, the administrator creates it from the image instead of installing an operating system from scratch and clicking through settings. The new server therefore starts identical to WEB-01 and WEB-02 and needs only its own name, address and application.

Images age. Every month the operating system gets new patches, and a server built from a year-old image starts life with a year of known vulnerabilities. Rebuild images on a schedule, for example monthly or after major patches, give each one a version number and retire old ones so nobody uses them by accident.

Two safeguards matter. First, never leave secrets inside an image: passwords, API keys and private keys are copied into every system built from it. Second, protect the image library itself, because a tampered image would spread to every system built from it. Limit who can change it, review changes, and record a hash or signature of each image so you can tell whether it was altered.

### Infrastructure as code

Images capture a finished server, but they do not explain how it was made. **Infrastructure as code** (IaC) describes servers, networks and settings in text files that a tool reads and applies. Because the description is a file, the build becomes repeatable: running it twice gives the same result. Terraform describes infrastructure such as virtual machines and networks. Ansible, PowerShell Desired State Configuration, Microsoft Intune and Group Policy describe how machines should be configured.

Files can be stored in **version control**, such as Git. That gives every change an author, a date and a reason, lets a second person review it before it is used, and lets you go back to an earlier version when something breaks. A change to the baseline then looks like any other reviewed change.

### Configuration management

**Configuration management** tools such as Ansible, Puppet and Chef go further: they apply the intended settings to machines and can reapply them on a schedule, so a setting someone changed by hand is put back. Most are **idempotent**, which means that running them again changes only what is out of line and leaves the rest alone. That property is what makes it safe to run them repeatedly. In practice the tool is pointed at a group of machines on a schedule, for example every few hours, so that WEB-01, WEB-02 and WEB-03 are quietly pulled back to the baseline if anyone changes them by hand. The tool also produces a report of what it had to change, which tells you which settings people keep altering and therefore where your standard or your training needs attention.

### Replace instead of repair

A related idea is **immutable infrastructure**. Instead of logging in to a running server to change it, you build a new server from an updated image and delete the old one. Since nobody edits live machines, they cannot drift. This suits cloud and virtual environments, where creating a server takes minutes. It suits less well a system with data on its own disk, which needs a plan for keeping that data, usually by storing the data on a separate disk or database that outlives any single server. The security benefit is real: if an attacker has planted something on a web server, the next replacement removes it.

### When automation spreads a mistake

Automation multiplies whatever you give it, including errors. A wrong line in a playbook, or a bad setting in a golden image, reaches every machine in minutes, where a hand-built mistake would have hit one. Two habits limit the damage. Test every change to an image or playbook on a lab or test machine first, and when you roll it out, start with a small group, such as one of the three web servers, check that it still works and then continue. Because the files are in version control, you can also revert the change and run the tool again to repair the machines you touched.

### Reading an Ansible example

Ansible reads a **playbook**, a file listing tasks. Each task names a module and the state you want, not the steps to reach it. The playbook below enforces two baseline items on Debian or Ubuntu servers, where the SSH service is named `ssh` (on Red Hat-family systems it is `sshd`):

```yaml
- name: Enforce baseline on web servers
  hosts: webservers
  become: true
  tasks:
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

  handlers:
    - name: Restart sshd
      ansible.builtin.service:
        name: ssh
        state: restarted
```

`hosts: webservers` chooses which machines, and `become: true` runs the tasks with administrator rights. The `lineinfile` task makes sure the file contains exactly one `PermitRootLogin no` line, replacing a commented or different line that matches the pattern. The `validate` option runs `sshd -t` on the edited copy first, so a typing mistake cannot lock everyone out. `notify` queues the handler, which restarts the service only if the file actually changed. The second task removes the Telnet package, an old unencrypted remote-access tool. The SSH service is named `ssh` on Ubuntu and `sshd` on Red Hat-family systems, so adjust it.

### In practice

On Windows, Group Policy plays the same role: you link baseline policies to groups of computers. To see which policies actually reached a machine, run `gpresult /r`; `gpresult /h report.html` writes a fuller report you can open in a browser.

Whatever the tool, document each build: the image name and version, who built it, the date, the baseline version applied and the test results. When an auditor or an incident responder asks how WEB-03 was built, the answer is a record, not a memory.

### Common mistakes

- Hand-building servers "just this once", which creates the differences you are trying to avoid.
- Baking passwords, API keys or SSH private keys into an image.
- Never patching the image, so each new server starts out of date.
- Letting many people edit the image library with no review.

### Key ideas

- A golden image is a hardened, patched, tested template that new systems are built from.
- Images must be rebuilt and versioned regularly, must contain no secrets and must be protected from tampering.
- Infrastructure as code describes systems in files, and version control gives those files history and review.
- Configuration management tools apply and reapply settings; idempotent runs change only what is out of line.
- Immutable infrastructure replaces servers instead of changing them, which prevents drift.

### Key terms

- **Golden image**: a hardened, tested template used to build new systems.
- **Infrastructure as code**: defining systems in files applied by tools.
- **Configuration management**: using software to apply and maintain settings.
- **Idempotent**: safe to run repeatedly, because it changes only what is out of line.
- **Immutable infrastructure**: replacing systems rather than changing them in place.

## Lesson 4: Detecting configuration drift

The company builds WEB-03 from a clean image, and for a while all is well. Then someone disables logging on WEB-02 during a troubleshooting session and never turns it back on. Nobody notices, because nothing visibly breaks. Even a perfect build changes, so you need a way to compare what is running now with what should be running. This lesson teaches the methods for finding drift, how to choose between detecting and correcting it, and how to treat what you find. By the end you should be able to describe the main detection tools, run a simple integrity check and read a compliance summary.

### Why drift happens and why it matters

Drift has many causes: manual changes, software installs, emergency fixes, failed updates and, occasionally, malicious modification. Most of it is innocent, but it is both a reliability problem (the server no longer behaves like the others) and a security signal. If a security setting changes, such as logging turned off or a new local administrator appearing, and nobody can explain it, that may be an intruder covering their tracks. For that reason unexplained changes to security settings should go to the security team, not just the server owner.

### Four ways to detect drift

**Compliance scans.** A tool compares each system with the baseline and produces a pass or fail list per setting. CIS-CAT, OpenSCAP and vulnerability scanners with configuration checks all work this way. This is the most direct answer to "does WEB-02 still match the standard?".

**Configuration management in check mode.** If the baseline is already written as Ansible or similar, you can run it without applying anything, and it reports what it would change. Each reported change is a place where the machine has drifted.

**File integrity monitoring.** **File integrity monitoring** (FIM) records a fingerprint, a cryptographic hash, of important files and alerts when one changes. It watches files such as `/etc/passwd`, SSH configuration and Windows registry run keys. AIDE, Tripwire and Wazuh are common tools. FIM catches changes made by anyone, including an attacker, but it only knows a file changed, not whether the change was legitimate.

**Cloud posture management.** In cloud environments the settings are not files on a server but properties of services. Tools such as AWS Config and Microsoft Defender for Cloud watch those properties and flag, for example, a storage bucket that has become public.

### Detect, then correct

Finding drift is half the job. **Remediation** means fixing it so the system meets the baseline again. There are two styles. Automatic remediation reapplies the baseline on a schedule, which keeps systems tight with no effort but can break a service if a setting was changed for a good reason. Manual remediation raises a ticket, and a person decides. A sensible rule: automate only low-risk settings you have tested, and use tickets for everything else.

How often should you check? Decide by risk. Critical systems might be checked daily and others weekly or monthly, and any system should be checked after a significant change.

### Not all drift is bad

Suppose WEB-02 now runs a newer web server version because the business needed it, and the change was approved. The scan will flag the difference every day, and every day someone has to remember that this particular finding is fine, which is how real findings end up ignored too. If it stays flagged, people learn to ignore the report. Authorised changes must either update the baseline or be recorded as an exception, so that what remains in the report is genuinely unexplained. Lesson 5 covers that process.

### Turning a scan into action

A scan of a hundred servers can produce thousands of failed checks, and treating them all equally means nothing gets fixed. Sort the findings in three passes. First, group them by setting, because one weak value in the image can account for hundreds of failures, and fixing the image fixes them all. Second, rank by risk: a firewall disabled on an internet-facing server matters far more than a missing login banner. Third, look for outliers, systems that fail far more checks than their peers, because they usually have a story. In the table below, WEB-02 is the outlier, and its story is worth reading before its individual findings.

### What file integrity monitoring can and cannot tell you

File integrity monitoring answers one narrow question, which is whether a file is the same as it was. It cannot say whether a change was good. If you watch a folder that holds log files or caches, the tool reports changes all day and people stop reading it. Point it at files that should rarely change, such as system programs, authentication files and configuration, and update its database after your own patching, so that expected changes do not become alarms. When a watched file changes and no change record explains it, that is exactly the kind of event to pass to the security team.

### In practice

With Ansible, a dry run shows what would change without changing anything:

```bash
ansible-playbook baseline.yml --check --diff
```

`--check` stops Ansible from making changes and `--diff` shows the before and after of files it would edit.

For file integrity monitoring, AIDE builds a database of fingerprints and later compares the system against it. On a lab Debian or Ubuntu host the steps are:

```bash
sudo aideinit
sudo aide --check
```

`aideinit` builds the first database and then asks whether to replace the existing reference database with it; `aide --check` compares the current files with it and lists what was added, removed or changed. On Red Hat-family systems the equivalent is `sudo aide --init`, after which you copy the new database file over the reference one; the database file names differ by distribution, so follow your distribution's AIDE documentation. Run the first database build when you trust the system, since it records whatever is there.

Report scan results as a short table, then work down by risk:

```text
Server     Checks  Passed  Failed  Top finding
WEB-01     120     118     2       SMBv1 enabled
WEB-02     120     97      23      Audit logging off
DB-01      120     119     1       Guest account enabled
```

WEB-02 stands out with 23 failures, including audit logging off. Treat it as an investigation first, not a to-do list: find out who changed what and when, because a sudden drop in security settings on one server is the pattern both of careless work and of an intruder.

### Common mistakes

- Running a scan once and never again.
- Auto-remediating on production without testing, which can break a service.
- Ignoring failures because "the scanner is always red", until real problems are lost in the noise.
- Not checking the scan's coverage: unmanaged or newly built systems may never be scanned.

### Key ideas

- Drift is divergence from the baseline; it is a reliability problem and sometimes a sign of compromise.
- Detect it with compliance scans, configuration management check runs, file integrity monitoring and cloud posture tools.
- Remediate automatically only for tested, low-risk settings; use tickets for the rest.
- Choose scan frequency by risk, and scan after significant changes.
- Authorised changes must update the baseline or become exceptions, or the report fills with noise.

### Key terms

- **Configuration drift**: divergence from the approved baseline.
- **File integrity monitoring (FIM)**: detecting changes to important files.
- **Remediation**: fixing a finding so the system meets the baseline.
- **Compliance scan**: an automated check of settings against a standard.

## Lesson 5: Change control and exceptions

WEB-02 is now investigated. The cause was an administrator who turned logging off to make a slow application faster, with good intentions and no record. This is the last piece of the module: how a team changes systems on purpose, safely and with a record, and how it handles systems that genuinely cannot meet the baseline. By the end you should be able to describe a change record, the three kinds of change, and what a proper exception contains.

### What change control does

A **change** is any addition, removal or modification to a system or service. **Change control** is the process for requesting, reviewing, approving and recording changes. It has two aims. It reduces outages, because someone has asked "what could this break?" before it happens. And it stops security settings from being weakened unnoticed, because the weakening has to be written down and agreed.

A useful change record states what will change, why, the risk, the test result, who approves, when it will happen and how to **roll back**. Rolling back means returning to the previous working state if the change fails. A plan for it must exist before the change, and it must have been tried, because a rollback that has never been tested often does not work.

### Three kinds of change

**Standard changes** are low-risk, repeatable and pre-approved, such as installing a routine patch or rebuilding the monthly image. Because they follow a known procedure, they do not need fresh approval each time, which keeps the process fast. **Normal changes** are anything else and need review before they happen. **Emergency changes** are urgent fixes, such as stopping an attack that is in progress; they are approved quickly and reviewed afterwards, and the paperwork must still be written once the emergency is over.

Higher-risk normal changes are often judged by a **change advisory board** (CAB), a group that meets to approve them. In ITIL, a widely used IT service management framework, this activity is now called change enablement. Security should have a voice in that review. The questions are simple: does this change open a port, widen permissions or switch off a control?

### A change walked through

Return to the logging problem on WEB-02. A properly controlled version goes like this. The administrator sees that the application is slow and suspects audit logging. They open a change request that says what they want to do (turn off audit logging on WEB-02), why (performance) and the risk (no record of who signs in). The security reviewer notices that this weakens a control the baseline requires and asks for evidence that logging is really the cause. The administrator measures with logging on and off in a test environment and finds that only one noisy audit category is responsible. The approved change is narrower: turn off that one category on that one server, with a review date, and keep everything else. The rollback is a single command that restores the previous policy, and it was tried on the test machine first. Nobody was slowed down by much, and the company did not lose the logs that would have shown what happened next.

### Exceptions

Sometimes a system cannot meet a baseline item. A vendor's old application may need a port the baseline closes. An **exception**, also called a deviation or risk acceptance, records that this system will not meet that item, and why. A good exception states:

- the business reason,
- the risk,
- any **compensating control**, which is a different measure that reduces the risk, such as a firewall rule that lets only one subnet reach the legacy service,
- the person who approved it,
- an expiry or review date.

The expiry date is the part people skip and the one that matters most. An exception with no end date becomes permanent, and in two years nobody remembers why it exists. Review exceptions on a schedule and close them when the underlying problem is fixed. When the review date arrives, the owner has three honest choices: the vendor has fixed the problem and the exception closes, the risk is still accepted and the date is extended with a fresh signature, or the system is retired.

### Linking exceptions to drift

Keep exceptions in a **register**, a single list. Then the drift report from lesson 4 can separate differences that are approved from differences that are not. This is what keeps the report useful: every item on it should be either fixed or covered by an exception with an owner. It also lets you answer an auditor's question quickly, because the register shows how many departures from the baseline exist, who accepted each risk and which are about to expire, without anyone searching through old emails.

### Keeping control usable

Change control can fail in the opposite direction. If every small change needs a week of approval, people stop using the process and make quick fixes on production anyway. The remedy is to make the common path fast: pre-approve routine work as standard changes, and automate the evidence. Slow, ignored control is as dangerous as none. Watch for the signs: if the change record is usually written after the work, the process is not being followed and needs to be made easier, not enforced harder.

### In practice

Here is a short exception record for the legacy application:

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

It names the baseline item, states the reason and the risk, lists the compensating controls, and shows who accepted the risk and when it must be looked at again.

Write the monthly image rebuild as a standard change, so the work is pre-approved and the evidence, such as build logs, is produced automatically.

During an incident, an emergency change might disable a service. Afterwards, record it in the change system and decide whether it should become permanent, be reversed or be replaced by a better fix.

### Common mistakes

- Making "quick fixes" on production with no record.
- Approving an exception with no expiry, no owner or no compensating control.
- Making change control so slow that people bypass it.
- Not testing the rollback.

### Key ideas

- Change control makes changes deliberate and recorded, which reduces outages and unnoticed security weakening.
- A change record includes the reason, risk, test, approver, timing and a tested rollback.
- Standard changes are pre-approved, normal changes are reviewed, and emergency changes are approved fast and reviewed afterwards.
- An exception records an approved departure from the baseline with a reason, risk, compensating control, approver and review date.
- A register of exceptions lets drift reports show what is approved and what is not.

### Key terms

- **Change control**: the process for requesting, approving and recording changes.
- **Rollback**: returning to the previous working state after a failed change.
- **Exception**: an approved departure from a baseline, with a stated risk.
- **Compensating control**: an alternative control that reduces the risk of an exception.
- **Change advisory board (CAB)**: a group that reviews and approves higher-risk changes.
