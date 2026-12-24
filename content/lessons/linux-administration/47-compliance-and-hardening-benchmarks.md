# Module 47: Compliance and Hardening Benchmarks

Earlier modules showed you how to harden a server one setting at a time. A benchmark gives you the whole list, written by experts, with a way to measure how close a server is. This module covers why benchmarks exist, scanning with Lynis, scanning against a profile with OpenSCAP, deciding which findings to fix first, and reporting the result so that the improvement is visible and stays in place. One example runs through it: a company that runs Ubuntu web servers such as `web02` and RHEL application servers such as `app01`, and has been asked by a customer to show that its servers follow a recognised standard.

## Lesson 1: Benchmarks and why they exist

The customer's security questionnaire has a question you cannot answer with "we think so": "Are your servers hardened to an industry standard? Please provide evidence." You know how to harden a server, from SSH settings to firewalls to file permissions. But hardened against what? Which settings, how do you know you did not forget any, and how do you show someone else? A benchmark answers those questions. By the end of this lesson you will be able to say what a benchmark is, name the main ones, explain the difference between compliance and security, and choose a target for your own servers.

### The problem a benchmark solves

Without a written standard, hardening depends on who built the server and what they remembered. One administrator disables root login over SSH and sets a strict umask. Another forgets both. Six months later nobody can say which servers are in which state, and an auditor cannot check anything because there is no fixed definition of "secure".

A **hardening benchmark** is a published checklist of secure settings for one operating system. Each item is a **recommendation**: it says what to set, explains why, describes how to test whether it is set (the **audit** step), and how to change it (the **remediation** step). Because it is written by many experts and reviewed, it is more complete than any one person's memory. And because it is written down, two administrators produce the same result, and an auditor can compare a server with the document.

### The main sources

The benchmark you will meet most often is the **CIS Benchmark**, published by the Center for Internet Security. There is one for each major system and release, such as Ubuntu 24.04 or RHEL 9. Most benchmarks define two **profiles**. **Level 1** contains the recommendations that are practical and should rarely harm a working system. **Level 2** adds stricter ones for environments where security matters more than convenience, and they are more likely to break something, so you test them before use. Many benchmarks also separate a **Server** profile from a **Workstation** profile, because a server that no one logs into at a desk needs different settings.

The second source is the **DISA STIG**. STIG stands for Security Technical Implementation Guide, and these are the hardening requirements of the United States Department of Defense, published by DISA. A STIG finding is rated by category: CAT I is the most severe, then CAT II and CAT III. A company outside government uses them when a contract demands it, or as a deliberately strict reference.

Laws and standards come into the picture from another direction. PCI DSS applies to payment card data, HIPAA to health data in the United States, and ISO 27001 is a general information security standard. They tell you what outcome you need, for example "restrict access to the system" and "keep logs", but not the exact settings. A benchmark supplies the settings that deliver those outcomes, which is why customers and auditors accept it as evidence.

### Compliance is not security

It is tempting to treat a high score as proof that a server is safe. It is not. **Compliance** means meeting a stated requirement. A server can pass every check in a benchmark and still run a web application with a flaw an attacker can exploit, because the benchmark describes the operating system's configuration and says nothing about your application's code. The reverse also happens: a sensible server can fail a check that does not suit its job. A benchmark is a **baseline**, an agreed minimum, and a very good one. It is the floor your servers stand on, not the ceiling.

For this reason, no benchmark is applied blindly. A recommendation may not fit a server's role. You may then apply it, apply a different control that reduces the same risk, or record an **exception**: a recommendation deliberately not applied, with the reason, the person responsible and a date to review it. An exception that is written down is part of good compliance. A gap that nobody noticed is not.

### Choosing and recording the target

Benchmarks are written for a specific operating system release, and a recommendation for Ubuntu 22.04 may be wrong or missing on 24.04. So before anything else, find out exactly what you run, choose the benchmark that matches, and note which version of the benchmark you used, since benchmarks are revised. Then write the target down in one line, for example "CIS Ubuntu Linux 24.04 LTS Benchmark, Level 1 Server". Every later scan, fix and report refers to that line, so everyone measures against the same baseline.

### In practice

Find out what you are hardening before you choose a benchmark. On `web02`:

```bash
cat /etc/os-release
uname -r
```

`/etc/os-release` names the distribution and its version, for example Ubuntu 24.04 LTS, which decides which benchmark applies. `uname -r` shows the running kernel, which some checks depend on.

Next, download the matching benchmark from the CIS website (a free account is needed for the PDF) or the matching STIG from DISA, and read its introduction. It explains the profiles, how items are scored, and what the authors assume about the system, such as whether it is a server and whether a separate partition for `/var` exists. Then write the target profile down before the first scan.

### Common mistakes

- Using the benchmark for the wrong distribution or an old release.
- Applying Level 2 settings everywhere without testing them, and breaking an application.
- Treating a passing scan as proof of security.
- Applying every recommendation blindly without reading what it changes.
- Not recording which benchmark version was used.

### Key ideas

- A benchmark is a written list of secure settings with a reason, an audit step and a fix for each. It makes hardening repeatable and checkable.
- CIS Benchmarks have Level 1 (practical) and Level 2 (stricter) profiles. DISA STIGs rate findings CAT I to CAT III.
- Laws and standards state the outcome. Benchmarks supply the settings.
- Compliance is meeting a stated requirement. It is not the same as being secure.
- Match the benchmark to your release, write the target down, and record exceptions with a reason and an owner.

### Key terms

- **Benchmark**: a published list of recommended secure settings for a system.
- **CIS Level 1 / Level 2**: a practical profile, and a stricter one.
- **STIG**: a DISA hardening guide with findings rated CAT I to CAT III.
- **Baseline**: the agreed minimum configuration for a type of server.
- **Exception**: a recommendation deliberately not applied, with a recorded reason.

## Lesson 2: Scanning with Lynis

Reading a benchmark and checking 200 settings by hand on `web02` would take a day and produce mistakes. A scanner does the checking in minutes. Lynis is the easiest one to start with: it is a free, open-source auditing tool that you run on the server itself, and it gives you a score and a list of things to improve. In this lesson you will learn what Lynis does and does not do, how to read its output, and how to use it to measure a server before and after you harden it.

### What Lynis does

Lynis is a program you run on the machine you want to examine. It performs hundreds of small tests, grouped by area: boot and services, authentication, SSH, file permissions, the firewall, installed software and more. Each test has an identifier such as `SSH-7440` or `AUTH-9286`, which is how you refer to it. Lynis only reads: it inspects the system and reports, and it changes nothing. That makes it safe to run on a live server. You run it as root, because without root rights it cannot read many of the files it needs, and the result would be partial.

An important point is what Lynis is not. It runs the same family of checks across many Unix-like systems and is not built around one benchmark, so its output is not a CIS or STIG compliance report. It is a general audit that is very useful for finding weak spots and measuring progress. Do not describe its score as "CIS compliance" in a report. Lesson 3 covers the tool that does check a real profile.

### Reading the output

At the end of a run Lynis prints a summary. Two kinds of finding matter. A **warning** is something that Lynis considers a real problem needing action, such as a service with a known weakness or a setting that is clearly unsafe. A **suggestion** is an improvement: it may be sensible for most servers, but it is advice, not a verdict. Each finding carries a test id so that you can look it up.

The summary also shows the **hardening index**, a number out of 100 based on how many of the tests passed. The number is useful in only one way: compare the same server with itself, before and after your changes, to see progress. It is not a quality grade. A server with 61 and a server with 74 are not necessarily different in security, because they may run different software and so be subject to different tests, and chasing 100 means spending time on changes that reduce no real risk or even break the system.

### Where the details are

The terminal output scrolls past, so Lynis also writes files. `/var/log/lynis.log` records what each test did, including those that were skipped, and is where you look when a result surprises you. `/var/log/lynis-report.dat` is a machine-readable list of results as `key=value` lines, which you can search with ordinary tools and compare between runs. Lynis overwrites the report file on every run, so copy it under a dated name if you want to keep it.

Before changing anything because of a suggestion, read what it means. The command `lynis show details <TEST-ID>` prints the explanation for one test. Suggestions that sound simple can have side effects: disabling a protocol, for example, may break an application that needs it. Understand each one, then decide.

Here is how a typical first run on `web02` goes. Lynis reports an index of 61 and a handful of warnings. One warning says that SSH allows root to log in directly, and a suggestion says that password ageing is not configured for local accounts. You read the details of each, confirm that they describe the real server, and note them. Other suggestions mention software such as an intrusion detection tool that the server does not have. Whether you install it is a decision for the team and the policy, not something the scanner can decide for you. The value of the first run is the list and the baseline score; the changes come afterwards, in order of importance, as Lesson 4 describes.

Lynis also has a quiet cost: because it checks so many things, it reports on software and features the server does not need, and a long list of suggestions on a small server can be mostly irrelevant. Learn to skim for warnings first, then for suggestions in areas you care about, such as authentication and the network.

### In practice

Install Lynis. It is in the standard Debian and Ubuntu repositories and in EPEL on RHEL-family systems. The CISOfy repository has newer versions if you need them:

```bash
sudo apt install lynis            # Debian and Ubuntu
sudo dnf install epel-release && sudo dnf install lynis   # RHEL family
```

Run the audit on `web02` and keep a copy of the output, which is your "before":

```bash
sudo lynis audit system | tee ~/lynis-before.txt
```

`tee` shows the output on the screen and also writes it to the file. The scan takes a few minutes. Pull the score, warnings and suggestions out of the report file:

```bash
sudo grep -E '^(hardening_index|warning\[\]|suggestion\[\])' /var/log/lynis-report.dat
```

You will see a line `hardening_index=61`, and one line for each warning and suggestion, each starting with its test id. Read one finding in full before you act:

```bash
sudo lynis show details SSH-7440
```

Finally, keep the report so that you can compare it after your changes:

```bash
sudo cp /var/log/lynis-report.dat ~/lynis-report-$(date +%F).dat
```

`$(date +%F)` inserts today's date in the form 2026-12-14, so each saved report has its own name.

### Common mistakes

- Running Lynis without `sudo` and getting a partial result.
- Chasing a score of 100 instead of fixing the risks that matter.
- Applying a suggestion without reading it, for example disabling a service the application needs.
- Forgetting to save the first report, so there is no "before" to compare with.
- Comparing the score of two different servers as if it measured quality.

### Key ideas

- Lynis is a read-only audit run locally as root. It reports warnings (action needed) and suggestions (improvements), each with a test id.
- The hardening index compares one server before and after. It is not a grade.
- It is a general audit and not a CIS or STIG compliance check.
- Details are in `/var/log/lynis.log` and `/var/log/lynis-report.dat`. Save the report before the next run overwrites it.
- Read a finding with `lynis show details <ID>` before acting on it.

### Key terms

- **Lynis**: an open-source security auditing tool for Unix-like systems.
- **Hardening index**: Lynis's score out of 100 for the tests that passed.
- **Warning / suggestion**: a finding needing action, and a recommended improvement.
- **Test id**: the code such as `SSH-7440` that names one Lynis check.

## Lesson 3: OpenSCAP and profiles

The customer wants evidence against a named standard, "CIS Level 1 Server for RHEL 9". Lynis cannot give it, because it is not built on that checklist. OpenSCAP can. It reads the benchmark in a form a computer understands, checks `app01` against each rule, and produces a report that an auditor can read. This lesson explains how that works, what the files are, and how to scan and remediate with care.

### From a document to something a program can check

A benchmark in PDF form is for people. To check hundreds of rules automatically, the rules must be written in a machine-readable form. **SCAP**, the Security Content Automation Protocol, is a set of standards for doing exactly that: it describes what to check, how to check it and what the result means. **OpenSCAP** is the open-source implementation, and its command-line tool is `oscap`.

The rules themselves come as **content**. The **SCAP Security Guide**, a project packaged as `scap-security-guide`, provides ready-made content for RHEL, Rocky Linux, AlmaLinux, Fedora and others. It installs files into `/usr/share/xml/scap/ssg/content/`. Each file is a **data stream**: one XML file that holds all the rules, with their checks and explanations, for one operating system release. The file name carries the release, for example `ssg-rhel9-ds.xml`. Using content for the wrong release is a common source of confusing results, since rules and file paths differ between releases.

### Profiles select the rules

A data stream contains many more rules than any one standard requires. A **profile** is a named selection of rules, with chosen settings, that matches a standard: a CIS Level 1 Server profile, a STIG profile, a general "standard" profile, and so on. When you scan, you choose a profile, and OpenSCAP checks only its rules. The names of the profiles depend on the content and its version, so never copy one from a guide. List them with `oscap info`, and take the identifier from the output.

Every rule returns a result. The ones you read first are `fail`. But look at the others as well: `error` means the check itself could not run, `notchecked` means it was not evaluated, and `notapplicable` means the rule does not apply to this system, for example a rule about a package that is not installed. The two that mean "not tested" are easy to miss, and a report that quietly contains many of them overstates compliance.

### Reports and remediation

A scan produces two outputs, and you want both. The **HTML report** is for people: it lists every rule with its result, the reason and the fix. The **XML results file** is for tools: it holds the same information in a form you can store, compare between scans and feed back into OpenSCAP. Keep the XML even if you only read the HTML.

The results file can also be turned into a **remediation script**, in Bash or Ansible, that contains the changes needed to make the failed rules pass. This is powerful and risky. Some remediations change authentication, the boot loader, the firewall or remote access, and a rule applied to a server whose role it does not suit can break a service or lock you out. Treat the script as a draft: read it, test it on a copy or from a snapshot, and apply it to production only after it has run safely elsewhere. Running it on a live server as the very first step is the mistake to avoid.

Ubuntu is handled differently. Canonical provides hardening and auditing for Ubuntu through its Ubuntu Security Guide, which is part of Ubuntu Pro. Content for other distributions may be limited. Check what is available for your system before planning around OpenSCAP.

A short example shows the difference between the result words. Suppose a rule requires that the `rsh-server` package is not installed. If it is installed, the result is `fail`. If it is absent, it is `pass`. If the rule only applies to systems with a graphical desktop and `app01` has none, the result is `notapplicable`. If the scanner could not read a file it needed, you get `error`, and you must find out why before trusting the rest of the report. The HTML report shows for each rule the description, the reason it matters and the remediation text, so you can understand a failure without opening the benchmark.

Because a data stream is tied to a release, keep the content up to date as well. The `scap-security-guide` package is updated when benchmarks change, and a scan with old content measures yourself against an old checklist.

### In practice

On `app01`, install the scanner and the content and list the profiles:

```bash
sudo dnf install openscap-scanner scap-security-guide
ls /usr/share/xml/scap/ssg/content/
oscap info /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml
```

The last command prints the profiles in the data stream with their identifiers, which look like `xccdf_org.ssgproject.content_profile_cis_server_l1`. Scan against one, using an identifier from that output:

```bash
sudo oscap xccdf eval \
  --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
  --results ~/scan-before.xml \
  --report ~/scan-before.html \
  /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml
```

`xccdf eval` runs the evaluation. `--profile` chooses the rules, `--results` writes the XML, `--report` writes the HTML, and the last argument is the data stream. The scan takes a few minutes. Count the results by status, and copy the HTML file to your workstation to read it in a browser:

```bash
grep -o '<result>[a-z]*</result>' ~/scan-before.xml | sort | uniq -c
```

Then generate a remediation script from the results, and read it before doing anything with it:

```bash
sudo oscap xccdf generate fix \
  --result-id xccdf_org.open-scap_testresult_xccdf_org.ssgproject.content_profile_cis_server_l1 \
  --fix-type bash --output ~/remediate.sh ~/scan-before.xml
less ~/remediate.sh
```

### Common mistakes

- Running a profile that does not match the server's role, and treating every failure as a defect.
- Running the generated remediation on production without review or a snapshot.
- Ignoring `error` and `notchecked` results.
- Scanning with content for a different release of the distribution.
- Keeping only the HTML report and not the XML results, which tools need for comparisons.

### Key ideas

- SCAP makes benchmark rules machine-readable. OpenSCAP and `oscap` run them, and `scap-security-guide` supplies the content.
- A data stream is the XML file for one OS release. A profile is a named set of its rules. Always list profiles with `oscap info`.
- Read `fail` results, and also `error` and `notchecked`, which were not tested.
- Keep the XML results and the HTML report. Remediation scripts change the system, so review and test them first.
- Ubuntu uses a different route, the Ubuntu Security Guide.

### Key terms

- **SCAP / OpenSCAP**: the standard for security checks, and its open-source implementation.
- **Data stream**: the XML file that holds the rules and profiles.
- **Profile**: a named set of rules to check, such as CIS Level 1 Server.
- **oscap**: the OpenSCAP command-line tool.
- **Remediation**: a change that makes a failed rule pass.

## Lesson 4: Prioritising findings

The first scan of `web02`, a fresh install, lists 140 findings. You cannot fix them all this afternoon, and a few of them you should not fix at all. If you start at the top of the list and work down, you will spend a day on trivia while the one serious problem waits at number 90. Prioritising turns a long list into an order of work. In this lesson you will learn how to rank findings, which ones usually come first, and how to make changes without causing an outage.

### Four questions for every finding

Rank each finding by asking four questions. **Severity**: what does an attacker gain if they exploit this? Root login over SSH is severe, and a missing banner message is not. **Exposure**: how easily can an attacker reach it? A weakness in a service that listens on the internet matters much more than the same weakness on a machine reachable only from a management network. **Effort**: how long does the fix take? **Risk of change**: what could break? A one-line change to a file permission is cheap and safe, while moving `/tmp` to its own partition is slow and cannot be undone casually.

Put severity and exposure together to find what is dangerous. Then use effort and risk to find what to do first. The best candidates are findings that are both serious and cheap: allowing root login over SSH, empty or weak passwords, services running that should not be, world-writable files, a missing firewall rule, and missing security updates. They tend to give the biggest reduction in risk for the least work, so they go first.

### Group, verify, and accept

Look for shared causes before you start fixing. Many failed rules come from one missing piece, such as an absent set of audit rules or a missing mount option, and a single change closes several findings. Grouping them saves time and avoids making the same change in five slightly different ways.

Also verify before you trust. A **false positive** is a finding that is reported but is not a real problem, for instance because the server is built differently from what the check assumed. Look at the setting by hand, as the benchmark's audit step describes, and decide for yourself.

Sometimes a setting cannot be applied: the application would break, or the vendor does not support it. Then you record a **risk acceptance**. It states the finding, the reason it is not fixed, any **compensating control** that reduces the same risk another way, such as a firewall rule that restricts a service you could not disable, the owner who accepted it, and a date when it will be reviewed. A risk acceptance with those parts is a professional decision. One without them is just a finding that was ignored.

### Changing things safely

Hardening changes can lock you out or stop an application, so work carefully. Take a snapshot or a backup first. Change one thing at a time and test the application after each change, so that when something breaks you know which change did it. When you edit SSH or the firewall, keep a second session open until you have confirmed that new connections work, since a mistake in the only open session ends your access. Some changes need a service restart or a reboot, and some are hard to reverse, such as re-partitioning. Plan those for a maintenance window.

Above all, make the fix repeatable. A setting changed by hand on one server is forgotten when the server is rebuilt, and the next server never receives it. Put the change into configuration management, such as an Ansible playbook, so that it applies to every server now and to every new one later. That also turns your hardening into the recorded evidence that Lesson 5 needs.

Consider a concrete choice on `web02`. The scan lists 140 findings, of which 18 are about auditing, 9 about SSH, 6 about passwords, and the rest scattered. Fixing SSH takes fifteen minutes and closes the most exposed problem, so it comes first. The 18 audit findings need an audit rule set and a decision about log storage, so you schedule them as one piece of work instead of 18 small ones. Three findings concern a disk layout that would need re-partitioning, which is high effort for low gain on a server that will be rebuilt in a few months, so you record them as accepted with a review date. In an hour you have a plan that removes most of the risk, not a list that makes you feel behind.

### In practice

Write the findings in a table before you touch the server. The identifiers and figures below are illustrative:

```text
ID          Finding                           Severity  Exposure   Effort  Decision
SSH-7412    Root login over SSH allowed       High      Internet   5 min   Fix now
AUTH-9328   Default umask too open            Medium    Local      5 min   Fix now
FIRE-4513   Unused port 8080 listening        Medium    LAN        10 min  Fix now
KRNL-6000   Sysctl hardening values           Low       Local      30 min  Plan
FILE-6310   /tmp not a separate partition     Low       Local      2 hrs   Window
```

The last column is the decision, and it is what makes the table a plan. Take the first row. Check the actual state by hand, then change it and verify:

```bash
sudo sshd -T | grep -i permitrootlogin
sudo sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sudo sshd -t && sudo systemctl reload sshd
```

`sshd -T` prints the settings the SSH server is really using, which is more reliable than reading the file, because included files and defaults also apply. The `sed` command replaces the `PermitRootLogin` line, whether or not it was commented out, with `PermitRootLogin no`. `sshd -t` tests the configuration for errors, and only if that succeeds does `&&` run the reload. On RHEL-family systems the service is named `sshd`, and on Ubuntu it is `ssh`, so use the name your system has. Check from a second terminal that you can still log in, then run the scan again to confirm the finding is gone.

### Common mistakes

- Fixing the easiest findings first and leaving the serious ones.
- Disabling a service without checking what depends on it.
- Locking yourself out by changing SSH or the firewall in the only open session.
- Editing a file by hand on one server and not recording it, so the next rebuild loses the fix.
- Marking a finding "accepted" with no reason, owner or review date.

### Key ideas

- Rank by severity, exposure, effort and risk of change. Do the serious and cheap findings first.
- Group findings with a shared cause, and verify by hand before treating a result as real.
- Record accepted risks with a reason, a compensating control, an owner and a review date.
- Snapshot first, change one thing at a time, keep a second session open and test after each change.
- Use configuration management so fixes are repeatable.

### Key terms

- **Severity**: how much damage the weakness could allow.
- **Exposure**: how reachable the weakness is by an attacker.
- **False positive**: a reported finding that is not a real problem.
- **Risk acceptance**: a recorded decision to live with a finding, with a reason and owner.
- **Compensating control**: another control that reduces the same risk.

## Lesson 5: Reporting and tracking

You have scanned, prioritised and fixed. The customer still has not seen anything, and the person who pays for the work asks what it achieved. A scan nobody can read, with changes nobody recorded, proves nothing and cannot be repeated. Reporting is how the work becomes visible, and tracking is how it stays in place. In this lesson you will learn what a good before-and-after report contains, how to keep evidence, and how to catch the slow slide back to an insecure state.

### What a report contains

The most convincing thing you can show is a comparison. A good report names the **server** and the **baseline** (the benchmark and its version), states the date and the tool, and gives the score or the number of failed rules **before**, the list of changes made, and the same figure **after**. Showing only the "after" figure hides how much was fixed and invites the question of whether the server was ever bad.

The comparison is only fair if you compare like with like. Use the same tool, the same profile and the same content version for both scans. If the second scan used a newer version of the content with more rules, the numbers measure different things, and neither you nor the auditor can tell how much of the change was real.

### Evidence and honesty

Keep the raw output of every scan: the XML or report file with the date in its name, stored where it will not be lost. This is your **evidence**. A summary says what you claim, and the raw file lets someone else check it. An auditor will ask for it, and so will you, six months later, when you need to know exactly when a finding first appeared.

Be honest about the limits. A host benchmark covers the operating system's configuration. It does not cover the application's code, the network design or what users do. So do not write "compliant" when the scan covered only part of the benchmark, or "secure" when you mean "scored 74". State what was measured, against what, and what remains open. That makes the report more believable, not less.

### Tracking what is left

Findings that are not fixed immediately must not vanish. Turn each into a ticket with an owner and a target date, so that someone is asked about it when the date passes. Keep the accepted risks from Lesson 4 in an **exception register**, a list with the reason, the compensating control, the owner and the review date for each one, and review it on a schedule. Otherwise a temporary exception becomes permanent through neglect. When the review date comes, the owner either renews the exception with a fresh reason or fixes the finding. Either way, the register shows an auditor that the decision is made on purpose and made again regularly, which is what mature compliance looks like.

### Drift and re-scanning

A server hardened today will not stay hardened. **Drift** is the slow return to the old state: an administrator fixes an outage by loosening a setting, an update restores a default, new software arrives with its own configuration. The only defence is to look again. Re-scan on a schedule, for example monthly, and after significant changes such as an upgrade. Reduce drift at the source by building servers from a hardened image, or with configuration management that re-applies the settings regularly, so a manual change is overwritten.

### Writing for the reader

Write a report for the person who will read it. A manager wants the risk and the result in two or three sentences: what was wrong, what you did, what is left. A fellow administrator wants the exact commands, files and ticket numbers so that the work can be repeated or reversed. Give each their own version and keep the evidence as the shared source behind both. For example, the manager's version of the `web02` work is "We hardened the web server against the Level 1 baseline, the score went from 61 to 74, and two low-risk items remain scheduled". The administrator's version lists the five tickets, the files changed and the commands used. Both are true, and both can be checked against the saved reports.

Treat the report as a living document. When you re-scan next month, add a new line instead of replacing the old one, so the history shows whether the server is holding its position or sliding back. A server whose score slowly falls between scans is telling you that someone is changing it outside the process, and that is worth finding out before an attacker does. The same history also helps you plan: it shows which findings keep coming back after being fixed, and those are the ones to move into configuration management or a hardened image so that they cannot return.

### In practice

Record the before and after figures in a short summary. The numbers and ticket here are illustrative:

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

The tool line is worth a second look. Lynis is not the CIS benchmark, so this summary honestly gives the Lynis score as the measure while naming the baseline the work was aimed at. For a real compliance statement, use the OpenSCAP results from Lesson 3.

Compare two saved Lynis reports from the command line, showing only the warnings and suggestions:

```bash
diff <(sort lynis-report-2026-12-14.dat | grep -E '^(warning|suggestion)') \
     <(sort lynis-report-2026-12-16.dat | grep -E '^(warning|suggestion)')
```

`<( ... )` feeds the output of a command to `diff` as if it were a file. Lines that start with `<` exist only in the older report, which means they were fixed. Lines that start with `>` are new, and a new line after you meant only to fix things deserves attention.

Finally, schedule the next scan, for example a monthly systemd timer or cron entry that runs the scan and stores the dated report where the security team can read it.

### Common mistakes

- Reporting only the "after" figure, which hides how much was fixed.
- Comparing scans made with different profiles or tools.
- Not saving the raw results, so the report cannot be checked later.
- Claiming "compliant" when the scan covered only part of the benchmark.
- Treating the work as finished and never re-scanning.

### Key ideas

- A good report shows before and after, with the baseline, the tool, the dates and the changes made.
- Compare scans made with the same tool, profile and content version.
- Keep the raw scan files as evidence, and say honestly what the scan does and does not cover.
- Track open findings as tickets and accepted risks in a register with review dates.
- Drift is constant. Re-scan on a schedule and build servers from a hardened image or configuration management.

### Key terms

- **Evidence**: the saved scan files that back up a report.
- **Drift**: the gradual change of a server away from its hardened baseline.
- **Exception register**: the list of accepted findings with reasons, owners and review dates.
- **Re-scan**: running the same check again to confirm fixes and catch drift.
