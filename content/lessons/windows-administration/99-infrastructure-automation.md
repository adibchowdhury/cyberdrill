# Module 99: Infrastructure Automation

Building a server by clicking through wizards takes a day, and no two servers come out quite the same. Automation turns that day into a script you can run again, review, test and improve. This module teaches you to choose what to automate and why, to use PowerShell at scale across many servers, to manage Windows with Ansible, to keep scripts and configuration in Git, and to apply configuration management so that servers stay in the state you defined instead of drifting away from it.

## Lesson 1: Automation strategy

Automation is an investment. Start by choosing the right work and the right approach, not by writing code.

### Key ideas
- Automate tasks that are **repeated, error-prone, slow or must be consistent**: building servers, joining domains, applying baselines, creating accounts, collecting inventory.
- Do not automate what you do not understand. Do the task by hand first, write down the steps, then turn the steps into code.
- **Idempotent** automation can run many times and produce the same end state. Running it twice changes nothing the second time. This is the single most useful property, because you can safely re-run it after a failure.
- Prefer **declarative** descriptions ("this role must be installed") to **imperative** ones ("run this installer"), where the tool allows. A declarative approach says what the end state is and lets the tool work out the steps.
- **Infrastructure as code** means the definition of your servers lives in text files that can be reviewed, versioned and tested like software.
- Treat **servers as cattle rather than pets**, where practical: if a server breaks, rebuild it from code instead of nursing it by hand.
- Start small. Automate one part of the build, prove it, then extend. Measure the time saved and the errors avoided.
- Plan for **secrets**. Never put passwords in a script or repository. Use a vault, secure prompts or credential stores.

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

### Key terms
- **Automation**: using code or tools to perform tasks without manual steps.
- **Idempotent**: producing the same result no matter how many times it runs.
- **Declarative**: describing the desired end state rather than the steps.
- **Infrastructure as code**: defining infrastructure in version-controlled files.

## Lesson 2: PowerShell at scale

PowerShell is the built-in automation language on Windows. Scaling it from one machine to hundreds means working remotely, in parallel and with good error handling.

### Key ideas
- **PowerShell remoting** runs commands on other computers over WinRM (or SSH in PowerShell 7). `Invoke-Command -ComputerName` runs a script block on one or many machines and returns the results.
- Enable remoting on a server with `Enable-PSRemoting`. Windows Server enables it by default, but firewall and trust rules must still allow it.
- `Invoke-Command` runs on many computers in parallel, controlled by `-ThrottleLimit`. Results include the computer name in `PSComputerName`.
- A **session** (`New-PSSession`) keeps a connection open so you can run several commands against the same machine without reconnecting.
- Write **functions and modules** instead of long scripts. Give them parameters, comments and help, so they can be reused and tested.
- Handle failures. Use `-ErrorAction Stop` with `try/catch`, and write results so that you can see which machines succeeded and which did not.
- Use **`-WhatIf` and `-Confirm`** in your own functions with `SupportsShouldProcess`, so a person can preview a change.
- Prefer **objects over text**. Pipe objects, filter with `Where-Object` and export with `Export-Csv`, rather than scraping text.
- **Desired State Configuration (DSC)** and other tools cover cases where you want an enforced state, not just a one-off action.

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

### Key terms
- **PowerShell remoting**: running PowerShell commands on remote computers.
- **WinRM**: Windows Remote Management, the protocol behind remoting.
- **Session**: a persistent remote connection.
- **Throttle limit**: the number of machines a command runs on at once.

## Lesson 3: Ansible for Windows

**Ansible** is an open-source automation tool that describes a desired state in simple files and applies it to many machines. It is **agentless**: for Windows it connects over WinRM (or SSH) rather than installing its own software on each server.

### Key ideas
- The **control node** is where Ansible runs, and it must be Linux or macOS (or Linux inside WSL on a Windows machine). Windows itself is the **managed node**, not the control node.
- An **inventory** lists the machines and groups them, for example `[fileservers]`. Variables for a group set connection details such as `ansible_connection=winrm`.
- A **playbook** is a YAML file of **plays**, each applying **tasks** to a group of hosts. A task calls a **module**, such as `ansible.windows.win_feature` or `ansible.windows.win_service`.
- Ansible modules are designed to be **idempotent**. Each task reports **ok** (no change needed) or **changed** (it fixed something).
- A **role** packages tasks, variables and files so they can be reused.
- Use **`--check`** for a dry run and **`--diff`** to see what would change.
- Use **Ansible Vault** (or an external secret store) to protect passwords. Do not store them in plain text in the inventory.
- The managed Windows hosts need WinRM enabled, a supported PowerShell version and a user with administrator rights.
- Ansible suits repeatable builds and fleet-wide changes. Compare it to DSC and Group Policy: each has a place, and they can work together.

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

### Key terms
- **Ansible**: an agentless automation tool that applies a desired state.
- **Inventory**: the list of managed hosts and groups.
- **Playbook**: a YAML file describing tasks to apply to hosts.
- **Module**: a unit of work, such as installing a Windows feature.

## Lesson 4: Git for scripts

Scripts and configuration are valuable and easy to break. **Git** records every change, lets people work together and gives you a safe way back.

### Key ideas
- A **repository** holds your files and their complete history. A **commit** is a saved snapshot with a message explaining why it was made.
- A **branch** is a separate line of work. You make a change on a branch, test it and merge it back, so the main branch stays working.
- A **remote** (on a service such as GitHub, Azure DevOps or GitLab) is a shared copy. `git push` sends your commits and `git pull` fetches others'.
- A **pull request** (or merge request) asks others to review a change before it joins the main branch. Review catches mistakes and spreads knowledge.
- Write **good commit messages**: short summary, then why. Make small, focused commits.
- Use a **`.gitignore`** to keep out files that must not be shared, such as logs and local settings. Never commit **secrets**: if one is committed, treat it as exposed and change it, because deleting it later does not remove it from history.
- Use **tags** to mark released versions, such as `v1.2`, so you can rebuild exactly what ran on a given date.
- Protect the main branch: require review and a passing check, such as a linter, before merge.
- Pipelines can run tests on each change. PSScriptAnalyzer checks PowerShell and `ansible-lint` checks playbooks.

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

### Key terms
- **Repository**: a project folder with its full history.
- **Commit**: a saved snapshot of changes.
- **Branch**: an independent line of development.
- **Pull request**: a request for review before merging a branch.

## Lesson 5: Configuration management

Building a server correctly is half the job. **Configuration management** keeps it correct. Without it, servers slowly **drift** as people make manual fixes, until no two are alike.

### Key ideas
- **Configuration drift** is the gap between the state you defined and the state a server is actually in. Drift causes mysterious failures and weakens security.
- A configuration management tool defines the **desired state**, checks the real state, and either reports or corrects differences. Windows has **Desired State Configuration (DSC)**; Ansible, Chef, Puppet and others do similar work.
- **Baselines** define what every server of a type should look like: roles, services, registry settings, firewall rules, local groups and patch level. Microsoft's security baselines are a starting point.
- **Group Policy** also enforces settings, and it is still the right tool for many domain-wide settings. Configuration management adds server roles, files, services and application setup.
- Build **layers**: a base image, a common baseline for every server, and a role layer for each type, such as web or file server.
- **Test** configuration changes on a non-production machine, using a pipeline where possible, before they reach production.
- Combine **detect and correct** carefully. Auto-correcting can fix drift quickly, and it can also undo an emergency fix someone made on purpose. Decide which settings are enforced and which only reported.
- Keep **documentation** next to the code: what the build does, how to run it, how to test it and who owns it.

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

### Key terms
- **Configuration drift**: the gradual difference between intended and actual server state.
- **Desired State Configuration (DSC)**: a PowerShell feature for declaring and enforcing configuration.
- **Baseline**: the standard configuration a class of servers should have.
- **Convergence**: bringing a system to its desired state.
