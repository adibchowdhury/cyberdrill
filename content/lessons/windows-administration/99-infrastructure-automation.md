# Module 99: Infrastructure Automation

Building a server by clicking through wizards takes a day, and no two servers come out quite the same. Automation turns that day into a script you can run again, review, test and improve. This module teaches you to choose what to automate and why, to use PowerShell at scale across many servers, to manage Windows with Ansible, to keep scripts and configuration in Git, and to apply configuration management so that servers stay in the state you defined instead of drifting away from it. The running example is Harbor Logistics, an imaginary company that needs to build and look after a growing set of web and file servers.

## Lesson 1: Automation strategy

Harbor Logistics builds a new web server about once a month. Each build takes an administrator most of a day, and the servers differ in small ways: one has a service set to manual, another is missing a firewall rule, a third was never registered with backup. Automation fixes this, but only if it is applied with some thought. A script that automates a bad process just makes the mistakes faster. By the end of this lesson you should be able to decide which work is worth automating, describe the properties good automation has, and plan a first small project.

### Which work to automate

Automation is an investment: it costs time now and pays back each time the task would otherwise be done by hand. The best candidates share one or more traits. They are **repeated**, so the effort is spread over many runs. They are **error-prone**, because people skip steps when tired. They are **slow**, or they must be **consistent**, as when every server needs the same security settings. For Harbor, building servers, joining them to the domain, applying the security baseline, creating accounts and collecting inventory all qualify. A task done twice a year that takes ten minutes does not.

Just as important is what not to automate yet. If you do not understand a task, you cannot automate it well, because code can only repeat what you told it. So do the task by hand first, and write down every step as you go, including the ones that seem obvious, such as which account you sign in with. That written list is both the specification for the automation and a useful document in its own right. Only then turn the steps into code.

### Properties of good automation

The most useful property is being **idempotent**: you can run it many times and it produces the same end state, with the second run changing nothing. Idempotence matters because automation fails halfway all the time, through a network blip or a locked file. If the script is idempotent, you simply run it again and it carries on from where it needs to. If it is not, a rerun may fail on "role already installed" or, worse, apply a change twice. The way to get it is to check the current state first and change it only when it differs.

A related idea is to describe results rather than steps. An **imperative** script says "run this installer, then edit that file". A **declarative** description says "the web server role must be installed and this service must be running", and leaves the tool to work out the steps. Where the tool allows it, declarative is better, because it is naturally idempotent and easier to read. Both approaches are common in Windows administration, and you will use both: PowerShell scripts are often imperative, while tools such as Ansible and DSC, which later lessons cover, are declarative.

### Infrastructure as code and disposable servers

**Infrastructure as code** means the definition of your servers lives in text files, such as scripts, playbooks and templates, and not in the memory of whoever built them. Text files can be reviewed by a colleague, kept with a full history, tested and reused. That is the foundation of everything else in this module.

It also changes how you treat a broken server. A hand-built server becomes a "pet": unique, nursed back to health and impossible to replace. A server built from code is "cattle": if it misbehaves, rebuild it from the code and move on. You cannot do this for everything, since some servers hold data that needs restoring, but where it applies it removes a great deal of anxiety. Start small to get there. Automate one part of the build, prove it works, then extend it, and measure the hours saved and the mistakes avoided so that you can show the value.

### Secrets and logging from day one

Automation needs credentials, and it is the easiest place to leak them. Never put a password in a script or in a repository, because anyone who can read the script can then use the password, and in a shared repository that may be many people. Use a vault, a secure prompt or a credential store that the tool supports. Also keep a log of what the automation does. When something changes on a server at 02:00 you will want to know whether a script did it, and which version of the script ran.


### In practice
- Write down the manual build and mark each step:
  1. Install Windows from an image.
  2. Set the name and a static IP address.
  3. Join the domain.
  4. Install roles (file services, IIS).
  5. Apply the security baseline and patches.
  6. Register with monitoring and backup.
- Decide for each step: script it, use a tool, or leave it manual for now. Imaging and the domain join are good first candidates.
- Define "done": a new server built from the code passes the same checks as a hand-built one.
- Keep a log of what the automation does, so you can see what changed and when.

### Common mistakes

- Automating a bad process, which only makes the mistakes faster.
- Writing scripts that only work once, such as one that fails if the role is already installed.
- Embedding passwords in scripts and committing them.
- Building something huge before proving a small piece.

### Key ideas

- Automate work that is repeated, error-prone, slow or must be consistent, and do it by hand first so that you understand it.
- Idempotent automation can be rerun safely, which is the most useful property.
- Declarative descriptions state the end state and let the tool choose the steps.
- Infrastructure as code puts server definitions in reviewable, versioned files, so servers can be rebuilt instead of repaired.
- Keep secrets out of scripts, and log what automation does.

### Key terms

- **Automation**: using code or tools to perform tasks without manual steps.
- **Idempotent**: producing the same result no matter how many times it runs.
- **Declarative**: describing the desired end state rather than the steps.
- **Imperative**: describing the exact steps to perform.
- **Infrastructure as code**: defining infrastructure in version-controlled files.

## Lesson 2: PowerShell at scale

Harbor's administrator needs to know which of forty servers are low on disk space and which have not restarted in months. Logging on to each one is out of the question. PowerShell is the automation language built into Windows, and its great strength is that one command can reach many machines at once. Scaling from one machine to hundreds, however, takes more than a loop: you need remote execution, parallelism, error handling and code that others can reuse. By the end of this lesson you should be able to run a check across a list of servers, collect the results as data and know which machines did not answer.

### Running commands on other computers

**PowerShell remoting** runs commands on other computers across the network, using **WinRM** (Windows Remote Management), a protocol that carries PowerShell traffic. PowerShell 7 can also use SSH. The key command is `Invoke-Command`. Give it one or more computer names and a **script block**, which is the code in braces to run, and it executes that code on each machine and sends the results back. Each result object carries a `PSComputerName` property, so you always know which server produced it.

Remoting is enabled by default on current Windows Server versions, and `Enable-PSRemoting` turns it on elsewhere. It still has to be allowed through the firewall, and the computer you run from has to be permitted to connect, usually through the domain. If a server does not answer, the cause is almost always one of those: WinRM not running, a firewall rule or a name that does not resolve.

### Running in parallel, and keeping a connection open

Given a list of computers, `Invoke-Command` contacts many at once rather than one after another, up to a limit set by `-ThrottleLimit`. The default is 32. A higher figure finishes sooner but loads the network and your own machine more, so pick one that suits the environment. If you need to run several commands against the same server, such as copying a file, running a command and reading a log, `New-PSSession` opens a **session**, a connection that stays open, and you pass it to `Invoke-Command -Session`. This avoids reconnecting each time and keeps variables you set on the remote side.

### Return objects, not text

A habit that separates good automation from fragile scripts is to work with **objects**. PowerShell commands return structured objects with named properties, not lines of text. Build a result with `[pscustomobject]`, filter it with `Where-Object`, sort it and finally `Export-Csv` it. Avoid turning output into text and picking pieces out of it with string matching. Text changes with the language of the system or a new version, while property names do not. For example, to find servers with less than 20 GB free you can compare a numeric property directly, and the comparison keeps working whichever language the server uses. Objects also pass cleanly from one command to the next, so the same data can be filtered, shown on screen and saved to a file without being rewritten each time.

### Handle failure honestly

When you run against forty servers, some will fail: one is switched off, one refuses the connection, one has a full disk. If your script ignores this, the report says "all good" while three servers were never checked. Use `-ErrorAction Stop` with `try/catch` for operations that must succeed, and when you collect results, compare the list of servers you intended to reach with the list that answered. The ones that did not answer are a finding in themselves, so report them, not silently skip them.

### When remoting is the wrong tool

Remoting is not the answer to everything. It is a push model: you decide when to run it, and it only reaches machines that are on and reachable at that moment. A laptop that is off, or a server in a network segment you cannot reach, simply misses the change. For work that must reach every machine eventually, such as an enforced setting, use a tool that checks in on a schedule, like Group Policy or DSC. Remoting also needs an account with rights on every target, so protect that account carefully and give it only the access the task needs. Prefer a run that uses your own admin account and leaves an audit trail over a shared password that nobody can trace.

### Safe, reusable code

Long scripts that do one thing are hard to test and reuse. Put the logic in **functions** with named parameters, comments and help, and group related functions in a **module**. When a function changes something, add `SupportsShouldProcess` so that it understands `-WhatIf`, which shows what would happen without doing it, and `-Confirm`, which asks first. Before you run a destructive command against a whole list, run it against a single test server and read the result. Where you want a state to be enforced continuously, not changed once, PowerShell offers **Desired State Configuration (DSC)**, which the last lesson of this module covers.

### In practice
- Run a check across a list of servers and keep the results:

```powershell
$servers = Get-Content .\servers.txt
$results = Invoke-Command -ComputerName $servers -ThrottleLimit 16 -ErrorAction SilentlyContinue -ScriptBlock {
    [pscustomobject]@{
        Computer = $env:COMPUTERNAME
        Uptime   = (Get-Date) - (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
        FreeGB   = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
    }
}
$results | Export-Csv .\server-health.csv -NoTypeInformation
```

- Find the ones that did not answer, and treat that as a result, not a silent skip:

```powershell
$failed = $servers | Where-Object { $_ -notin $results.PSComputerName }
```

- Write an idempotent step: check the state first, then change it only if needed.

```powershell
if (-not (Get-WindowsFeature Web-Server).Installed) {
    Install-WindowsFeature Web-Server -IncludeManagementTools
}
```

### Common mistakes
- Running a destructive command against a whole list without testing on one machine first.
- Ignoring errors, so the report says everything succeeded.
- Passing credentials in plain text instead of using a secure method.
- Writing one enormous script instead of small, reusable functions.

### Key ideas

- Remoting with `Invoke-Command` runs a script block on many computers in parallel, and `PSComputerName` identifies each result.
- `-ThrottleLimit` controls how many run at once; sessions keep a connection open for several commands.
- Return and export objects, not text, and compare the machines you meant to reach with those that answered.
- Use `try/catch` with `-ErrorAction Stop`, and test destructive commands on one machine first.
- Write functions and modules with `-WhatIf` support so a person can preview a change.

### Key terms

- **PowerShell remoting**: running PowerShell commands on remote computers.
- **WinRM**: Windows Remote Management, the protocol behind remoting.
- **Script block**: a piece of PowerShell code in braces that can be passed to a command.
- **Session**: a persistent remote connection.
- **Throttle limit**: the number of machines a command runs on at once.

## Lesson 3: Ansible for Windows

PowerShell is excellent when your fleet is all Windows, but many organizations also run Linux, network devices and cloud services, and want one way to describe all of them. Harbor Logistics wants to write down what a web server should look like once and apply it to two, or twenty, machines. **Ansible** is an open-source automation tool that does this. You describe a desired state in simple text files and it applies that state to many machines. By the end of this lesson you should understand how Ansible is organized, how it reaches Windows servers, and how to write and safely run a small playbook.

### How Ansible works

Ansible is **agentless**. You do not install Ansible software on each server. It runs on one machine, called the **control node**, and connects out to the managed machines, which for Windows means over WinRM (or SSH). The control node must be Linux or macOS. Ansible cannot run natively on Windows. On a Windows computer you can run it inside WSL (the Windows Subsystem for Linux) or a container to learn, but Ansible's documentation says WSL is not supported for production use. Windows is supported as the **managed node**, the machine being configured, but not as the control node.

Three pieces make up a typical project. The **inventory** is a list of machines, grouped, for example a `[webservers]` group with two servers. Group variables hold connection details such as `ansible_connection=winrm`. A **playbook** is a YAML file, a simple indented text format, containing one or more **plays**. Each play names a group of hosts and a list of **tasks** to carry out on them. Each task calls a **module**, the unit of work, such as `ansible.windows.win_feature` to install a Windows role or `ansible.windows.win_service` to manage a service.

### Describing state, not steps

Look at a task in the playbook below: it says the feature `Web-Server` should be `present`. It does not say "run the installer". The module checks the machine and acts only if the state is different, so it is idempotent, which Lesson 1 described. Every task reports **ok** if nothing needed changing and **changed** if the module corrected something. This is why you can run a playbook over and over: the second run should report no changes at all, and that is the simplest test that your playbook is well written.

When many playbooks repeat the same tasks, move them into a **role**, a packaged set of tasks, variables and files that other playbooks can include. Roles are how an organization builds a shared library, such as a "windows baseline" role that every server build uses.

### Run it safely

Two flags make Ansible much safer to use. `--check` performs a dry run: Ansible reports what it would change without changing anything. `--diff` shows the exact differences, for example the lines that would change in a file. Run both before you run a playbook on production for the first time, and read the output. Compare this with PowerShell's `-WhatIf` from the last lesson: it is the same idea, supported by most modules. Not every module can predict its result exactly, so a dry run is a strong hint, not a guarantee. A task that runs a raw command, for example, cannot be previewed at all. That is one more reason to prefer real modules over raw commands, and to try a new playbook on a test machine before the production group.

### Variables and templates

Real playbooks avoid repeating values. A **variable** holds a value such as a site name or a port, defined once in the inventory or a variables file and used in many tasks. Different groups can hold different values, so the same playbook configures a test web server with one name and a production one with another. For files that differ per machine, such as a configuration file with the server's own name inside it, Ansible offers **templates**: a file with placeholders that are filled in from variables when the task runs. Together, variables and templates let one playbook serve many servers, and they are the first step from a script that builds one server to a design that builds a fleet.

### Requirements and secrets

The managed Windows hosts need WinRM enabled and reachable, a supported PowerShell version, and an account with administrator rights. Check Ansible's Windows guide for the current requirements, and set up certificate-based HTTPS for WinRM in anything other than a lab. Turning off certificate validation makes the connection work, but it also removes the protection that stops someone impersonating your server, so fix the certificate instead.

Passwords are a particular risk because the inventory is a text file in a repository. Use **Ansible Vault**, which encrypts values and files, or an external secret store, and never commit a plaintext password. Finally, know where Ansible fits. It suits repeatable server builds and fleet-wide changes. **Group Policy** remains the right tool for many domain-wide user and computer settings, and **DSC** is a Windows-native alternative for enforcing state. They can work together, and a good administrator picks the one that suits each job.

### In practice
- A small inventory and playbook:

```yaml
# inventory.ini
[webservers]
web01.corp.example.com
web02.corp.example.com

[webservers:vars]
ansible_connection=winrm
ansible_winrm_transport=ntlm
ansible_winrm_server_cert_validation=validate
```

```yaml
# site.yml
- name: Build web servers
  hosts: webservers
  tasks:
    - name: Install IIS
      ansible.windows.win_feature:
        name: Web-Server
        state: present
        include_management_tools: true

    - name: Ensure the W3SVC service is running and automatic
      ansible.windows.win_service:
        name: W3SVC
        state: started
        start_mode: auto
```

- Test and run it:

```bash
ansible -i inventory.ini webservers -m ansible.windows.win_ping
ansible-playbook -i inventory.ini site.yml --check --diff
ansible-playbook -i inventory.ini site.yml
```

- Run the playbook twice. The second run should report no changes, which proves idempotence.

### Common mistakes
- Trying to run Ansible's control node natively on Windows.
- Disabling certificate validation for WinRM permanently instead of fixing the certificate.
- Putting passwords in plain text in the inventory and committing them.
- Using raw commands (`win_shell`) where a proper module would be idempotent.

### Key ideas

- Ansible is agentless: a Linux or macOS control node connects to Windows managed nodes over WinRM or SSH.
- An inventory lists hosts, a playbook lists plays and tasks, and each task calls a module.
- Modules describe a state and are idempotent, reporting ok or changed, so a second run should change nothing.
- Use `--check` and `--diff` before changing production, and keep secrets in Ansible Vault.
- Choose between Ansible, DSC and Group Policy according to the job; they complement each other.

### Key terms

- **Ansible**: an agentless automation tool that applies a desired state.
- **Control node**: the machine Ansible runs from; it must be Linux or macOS.
- **Inventory**: the list of managed hosts and groups.
- **Playbook**: a YAML file describing tasks to apply to hosts.
- **Module**: a unit of work, such as installing a Windows feature.
- **Role**: a reusable package of tasks, variables and files.

## Lesson 4: Git for scripts

Two of Harbor's administrators edit the same build script on a shared drive. One saves over the other's fix, and nobody notices until a server is built wrong. A year later nobody can say which version built which server. Scripts and configuration are valuable and easy to break, and **Git** is the tool that solves this. It records every change, lets people work together without overwriting each other and gives you a safe way back. After this lesson you should be able to put your automation under version control, make a change safely on a branch, get it reviewed and undo a bad change.

### Repositories and commits

A **repository** is a project folder together with its complete history. Git stores history as a series of **commits**. A commit is a saved snapshot of your changes plus a message that says why you made them. You choose what goes into the next commit with `git add`, then save it with `git commit`. This two-step process lets you group related changes into one logical commit, such as "Apply security baseline after role install", and leave unrelated edits for another one.

Aim for small, focused commits with a message that a stranger can understand in a year: a short summary line, then the reason if it is not obvious. A commit called "updates" that changes ten files gives the history no value. A good history answers the questions "what changed", "who did it" and "why" for every line of every file.

### Branches and sharing

A **branch** is an independent line of work. Instead of editing the main branch directly, you create a branch, make and test your change there, and merge it back only when it works. The main branch therefore always holds something that is known to work, and several people can work at once without affecting each other. If the change turns out to be a bad idea, you delete the branch.

To collaborate you use a **remote**, a shared copy of the repository hosted on a service such as GitHub, Azure DevOps or GitLab. `git push` sends your commits to it and `git pull` fetches other people's. The usual rule is that changes reach the main branch through a **pull request**, also called a merge request, which asks colleagues to review the change first. Reviewing finds mistakes before they reach a server, and it spreads knowledge about how the automation works.

### Keep secrets out, and mark what you released

Git remembers everything, which is a danger for secrets. If someone commits a password, key or token, deleting it in a later commit does not remove it from the history, and anyone with access to the repository, or a copy, can still find it. Treat any committed secret as exposed and change it immediately. Prevent the problem with a `.gitignore` file, which lists files Git must not track, such as logs, local settings and files containing credentials, and by keeping secrets in a vault or in Ansible Vault.

**Tags** give a name to a particular commit, such as `v1.2`. If you tag the version of the build code you used for a release, you can always recover exactly what ran on a given date, which is useful when an auditor or a colleague asks.

### Working with others and fixing mistakes

When two people change the same lines on different branches, Git cannot decide which version wins, and reports a **merge conflict** when you try to combine them. It is a normal event and not a failure. Git marks the disputed lines in the file, you choose what the text should be, and you commit the result. Keeping branches short-lived and committing small changes makes conflicts rare and small. To avoid editing stale code, run `git pull` before you start work.

Mistakes happen, and Git offers different ways back depending on how far the change has travelled. If you have changed a file but not yet committed, you can discard the change. If the commit is already shared, use `git revert`, which creates a new commit that undoes an earlier one and leaves the history intact for everyone. Avoid rewriting shared history, because other people's copies will no longer match. Because every earlier version is stored, nothing you committed is lost, which is what makes it safe to experiment.

### Automated checks and protected branches

Finally, make the process enforce itself. On most hosting services you can **protect the main branch**, so that nothing merges without an approved review and a passing check. The check is typically run by a pipeline, an automated job that runs on every change. For automation code useful checks include PSScriptAnalyzer, which examines PowerShell for common problems, and `ansible-lint`, which does the same for playbooks. This catches many mistakes before a human even looks at the change, and it makes review about the design instead of the typing.

### In practice
- Start a repository for your build automation:

```bash
git init server-builds
cd server-builds
git add build-server.ps1 site.yml inventory.ini
git commit -m "Add first server build script and playbook"
```

- Make a change safely:

```bash
git switch -c add-baseline-settings
# edit files, then
git add site.yml
git commit -m "Apply security baseline after role install"
git push -u origin add-baseline-settings
```

- Open a pull request, have a colleague review it, then merge.
- See what changed and who changed it, and go back if a change causes trouble:

```bash
git log --oneline
git diff HEAD~1
git revert <commit>
```

- Keep a `README` that explains how to run the code, what it needs and what it changes.

### Common mistakes
- Committing passwords, keys or tokens.
- Making huge commits with vague messages such as "updates".
- Editing the main branch directly with no review.
- Keeping the only copy of important scripts on one laptop.

### Key ideas

- A repository holds files and full history; commits are snapshots with messages that explain why.
- Branches isolate work, and pull requests get changes reviewed before they reach the main branch.
- Committed secrets stay in history, so keep them out with `.gitignore` and a vault, and rotate any that leak.
- Tags mark released versions so you can recover exactly what ran.
- Protect the main branch and run linters in a pipeline on every change.

### Key terms

- **Repository**: a project folder with its full history.
- **Commit**: a saved snapshot of changes.
- **Branch**: an independent line of development.
- **Remote**: a shared copy of a repository on a hosting service.
- **Pull request**: a request for review before merging a branch.
- **Tag**: a name attached to a specific commit, such as a release.

## Lesson 5: Configuration management

Harbor's web servers were built from the same script in March, and in March they were identical. By October, one has a service set to manual after an urgent fix, another has a registry change nobody remembers, and a third missed a security setting. Building a server correctly is only half the job. **Configuration management** keeps it correct. Without it, servers slowly **drift** as people make manual changes, until no two are alike and nobody can predict how any of them behaves. This lesson explains drift, how desired-state tools deal with it and how to build, test and document a configuration that lasts.

### What drift is and why it hurts

**Configuration drift** is the gap between the state you defined for a server and the state it is really in. Each manual change seems reasonable on its own. Together they cause problems that are hard to trace: an update that works on five servers and fails on the sixth, or a security setting that is quietly missing on one machine and which an attacker finds first. Drift also breaks the "rebuild instead of repair" approach, because a rebuilt server no longer matches the one it replaces.

### Desired state: define, check, correct

A configuration management tool has three jobs. It holds the **desired state**, a definition of how servers should be. It checks the actual state against it. And it either reports the differences or corrects them, which is called **convergence**. Windows has **Desired State Configuration (DSC)**, a PowerShell feature for declaring and enforcing configuration, and Ansible, Chef and Puppet do similar work. Microsoft has more than one DSC generation and some Azure services build on it, so check Microsoft's current documentation for the one that suits your environment.

Decide carefully between detecting and correcting. Automatic correction fixes drift quickly, but it can also undo an emergency change that someone made on purpose, and then the outage they fixed returns. A sensible approach is to enforce only the settings that the organization has agreed, such as security baselines, and to report on the rest for a person to decide.

### Baselines, layers and Group Policy

A **baseline** defines what every server of a type should look like: which roles are installed, which services run, registry and firewall settings, local groups and the patch level. Microsoft publishes security baselines that make a good starting point, so you do not need to invent every setting. Build the configuration in **layers**: a base image, then a common baseline for every server, then a role layer for each kind of server, such as web server or file server. A change to the baseline then reaches every server, while a change to the web layer reaches only web servers.

Group Policy is also a configuration tool, and in a domain it remains the right way to apply many computer and user settings. Configuration management adds what Group Policy does not do well: installing roles, laying down files, configuring services and setting up applications. They are partners, so avoid configuring the same setting in both places because the two will fight.

### Reporting on drift without a special tool

You do not need a large product to start. A scheduled script that checks the settings you care about, such as that key services are running, that a baseline setting has its agreed value and that required software is installed, and writes the result to a file or a monitoring system, already finds most drift. Run it daily and look at what changed since yesterday. Start with the handful of settings whose failure would hurt most, then add more as you learn. When the report finds a difference, decide whether the server is wrong or the definition is. If someone made a real improvement by hand, put it into the code so it reaches every server; if it was a mistake, correct the server.

### Test and document

Treat changes to configuration like software changes. Test them on a non-production machine first, ideally through the pipeline from the last lesson, and then roll out gradually. A good test is to build a new virtual machine from nothing using only your automation, then run the same checks you would use on a hand-built server: roles are present, services are running, the baseline is applied, patches are installed, and monitoring and backup are registered. Then run the automation a second time on the same machine and confirm it changes nothing.

Keep documentation with the code, in the repository. It should say what the build does, how to run it, how to test it and who owns it. If only the author can use the automation, it is a single point of failure.

### In practice
- Check a server against the defined state with Ansible, without changing it:

```bash
ansible-playbook -i inventory.ini site.yml --check --diff
```

- A simple scheduled check with PowerShell that reports drift:

```powershell
$expected = 'W3SVC','Netlogon'
foreach ($name in $expected) {
    $svc = Get-Service -Name $name
    if ($svc.Status -ne 'Running') {
        Write-Warning "$env:COMPUTERNAME: $name is $($svc.Status)"
    }
}
```

- Test the whole build on a new VM: run the automation, then run the same checks you would use on a hand-built server (roles present, services running, baseline applied, patches installed, monitoring and backup registered).
- Run it a second time on the same VM and confirm it makes no changes.
- Document usage:
  1. What the repository contains.
  2. Prerequisites and how to authenticate.
  3. The command to build a server.
  4. How to test and how to roll back or rebuild.

### Common mistakes
- Enforcing settings no one has agreed, then undoing urgent fixes.
- Letting manual changes continue without recording them in code.
- Testing only in production.
- Writing no documentation, so only the author can use the automation.

### Key ideas

- Drift is the gap between defined and actual state, and it causes hard-to-trace failures and security gaps.
- Configuration management tools hold the desired state, check reality against it and report or correct the differences.
- Baselines in layers, with Microsoft's security baselines as a start, keep servers consistent.
- Group Policy and configuration management complement each other; do not set the same item in both.
- Decide what is enforced and what is only reported, test changes first and document the automation.

### Key terms

- **Configuration drift**: the gradual difference between intended and actual server state.
- **Desired State Configuration (DSC)**: a PowerShell feature for declaring and enforcing configuration.
- **Baseline**: the standard configuration a class of servers should have.
- **Convergence**: bringing a system to its desired state.
