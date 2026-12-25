# Module 73: Infrastructure as Code and APIs

Typing commands into one device at a time does not scale, and it leaves no record of what was changed. Modern network teams manage devices through APIs and keep their configuration in version-controlled files. This module covers network APIs, NETCONF and RESTCONF, Ansible, Git for configurations, and automatic checks that catch drift. One task runs through it: Example Ltd must set the same NTP servers and interface descriptions on twenty switches, and prove that they stay that way. Addresses and device names are invented examples from private and documentation ranges. Commands are Cisco IOS XE unless marked otherwise, and support varies by platform and software version, so check your vendor's documentation.

## Lesson 1: Network APIs

Suppose you must find out which of twenty switches have the uplink port described as "Uplink to CORE-1". Logging in to each one and typing `show interfaces description` gives you twenty screens of text, which you then read by eye. A script could do the same job, but a script reading text has to guess where each value sits, and one change to the output format breaks it. An API (application programming interface) is built for programs, so it returns structured data instead of text meant for people. This lesson explains what an API is, the common data formats and HTTP methods, how to read a reply, and how to use one safely. By the end you should be able to read a simple REST request and its response.

### Why text output is a poor interface for programs

A command-line interface is designed for a person who can look at a table and see which column is which. A program has no such eye. To read `show interfaces description` it must find the line for GigabitEthernet1, count where the description begins, and cope with long descriptions that wrap, empty fields and different output between software versions. This is called screen scraping, and it is fragile: a new software release adds a column and the script silently picks the wrong value.

An API removes the guessing. The program sends a request that names what it wants and receives a reply in a known format, with each value under a name. It asks for "the description of GigabitEthernet1" and gets back a field called `description`. If a new release adds more fields, the old ones are still where they were.

### The data formats: JSON, XML and YAML

Structured replies are written in a few common text formats. **JSON** (JavaScript Object Notation) stores data as names and values in curly braces, and is the most common format for web-style APIs. **XML** does the same with tags, and is used by NETCONF, which the next lesson covers. **YAML** uses indentation and is popular for files people write and read, such as automation inventories and playbooks. All three can describe the same data: an interface called GigabitEthernet1 with a description and an on/off state. You will meet all of them, so learn to read each.

### REST: HTTP methods and URLs

Most network APIs follow **REST**, a style that reuses the web's own machinery. Every thing you can work with has a URL, for example an address that ends in `/interfaces/GigabitEthernet1`, and you act on it with an HTTP method. `GET` reads it. `POST` creates something new. `PUT` replaces it entirely. `PATCH` changes only part of it. `DELETE` removes it. A request to `GET` the interface URL reads the interface, and a `DELETE` to the same URL would remove it, so the method matters as much as the address.

### Status codes: how the device answers

The reply begins with a status code, a number that says whether the request worked. `200` means success. `201` means something was created. `401` means you are not authenticated, so the device does not know who you are. `403` means it knows who you are and will not allow it. `404` means the thing does not exist, which is often a typo in the URL. A script must check the code. An automation that ignores a `401` or a `404` and carries on reports success while having done nothing, which is the worst kind of failure.

### Controllers: one API for many devices

Some networks have a **controller**, a central system that manages many devices, and the controller offers an API of its own. You send one request to the controller, such as "set this VLAN everywhere", and it changes the devices for you. Cloud-managed networks work this way. The trade is convenience against dependence: the controller is a single point to protect and to keep running, and the detail of what it does on each device is hidden from you. When something fails, you may need to look at both the controller's log and the device itself to see where the request stopped.

### Protect the API like the console

An API can change a whole network in seconds, so it deserves at least the protection of SSH. Use HTTPS so that requests and credentials are encrypted in transit, and check the device's certificate in production. Give each person or script its own account or token instead of sharing one. Grant the least privilege that does the job: a monitoring script that only reads should have a read-only role. Never put a token or password into a script that you share or store in version control. Read it from an environment variable or a secrets store when the script runs.

### In practice

A request to read one interface through a REST-style API, shown with `curl`, a command-line tool for HTTP requests (the address is a documentation address, and the token is a placeholder):

```bash
curl -s -H "Accept: application/json" \
     -H "Authorization: Bearer $API_TOKEN" \
     https://192.0.2.10/api/v1/interfaces/GigabitEthernet1
```

`-s` hides the progress meter. Each `-H` adds a header: `Accept` asks for JSON, and `Authorization` carries the token, which comes from the environment variable `API_TOKEN`. The reply is data a script can use directly:

```json
{
  "name": "GigabitEthernet1",
  "description": "Uplink to CORE-1",
  "enabled": true
}
```

A script reads `description` by name. If it expected "Uplink to CORE-1" and found something else, it knows the switch needs fixing, with no text to pick apart. The API path above is a generic example: real platforms each define their own paths, so use your vendor's documentation.

### Common mistakes

- Sending credentials over plain HTTP.
- Hard-coding passwords or tokens in scripts.
- Assuming every platform supports the same API. Check the vendor's documentation.
- Ignoring the status code and assuming the change worked.

### Key ideas

- Text meant for humans is a fragile input for programs. An API returns named values in a known format.
- JSON, XML and YAML all hold structured data. JSON is the common web format.
- REST uses a URL for each thing and an HTTP method for the action: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.
- Always check the status code. Protect the API with HTTPS, individual credentials and least privilege, and keep tokens out of scripts.

### Key terms

- **API**: a defined interface for programs to talk to software or a device.
- **REST**: a style of API that uses HTTP methods and URLs.
- **JSON**: a text format for structured data using names and values.
- **Token**: a secret value that proves who is making a request.
- **Controller**: a central system that manages many devices and offers one API for them.

## Lesson 2: NETCONF and RESTCONF

Lesson 1 showed that a program can read a device through an API, but every vendor invents its own paths and field names, so a script for one vendor's switch does not work on another's. NETCONF and RESTCONF are standard protocols for configuring devices, and both work with data models written in a language called YANG, so the same model can describe the same setting on different devices. This lesson explains what a data model is, how the two protocols differ, when to choose each, and how to switch them on safely. By the end you should be able to say what YANG, NETCONF and RESTCONF each do, and read a basic request for each.

### The data model: what can be configured

A device has hundreds of settings, and a program needs to know exactly which exist, where they sit and what values each accepts. A **data model** is that description. **YANG**, defined in RFC 7950, is the language used to write network data models. A YANG model is organised as a tree. It says that a device has `interfaces`, that each interface has a `name`, a `description` and an `enabled` flag, and what type each value must be, such as text or true/false. Lesson 6 reads a model in detail.

It helps to keep two ideas apart. The **model** says what can be configured and read. The **protocol** carries a request about it. YANG is the model language, and NETCONF and RESTCONF are two different protocols for moving data described by it. Confusing them leads to wrong expectations: a model does not log in to anything, and a protocol does not know what an interface is.

### NETCONF: transactions over SSH

**NETCONF**, defined in RFC 6241, sends XML messages between a client and a device. It normally runs inside an SSH connection, and RFC 6242 assigns TCP port 830 as its default. Because it is built for configuration, it has features that matter when you change many settings together. It keeps separate **datastores**, which are places where configuration is held. The *running* datastore is what the device is using now. On devices that support it, a *candidate* datastore is a scratch copy where you can edit freely and then commit as one operation.

This gives NETCONF a transactional quality: either the whole change is applied or none of it is, so a failed edit does not leave the device half-configured. That is valuable for automation, where a partly applied change is hard to detect and harder to clean up.

### RESTCONF: the same data over HTTP

**RESTCONF**, defined in RFC 8040, offers a REST-style interface to the same YANG data. You use HTTPS and the familiar methods, `GET`, `POST`, `PUT`, `PATCH` and `DELETE`, with JSON or XML. It is easier to try by hand and to call from any language or tool that already speaks HTTP. It does not have NETCONF's multi-step candidate and commit model: each request is applied on its own. If you send three requests to change three settings and the second fails, the first has already taken effect, so a script must decide what to do about a half-finished set. A RESTCONF request is also stateless, meaning the device keeps no memory of earlier requests, so every call carries its own credentials and complete address.

### Choosing between them

Choose by need. NETCONF suits transactional changes and automation tools that manage many settings together. RESTCONF suits quick reads, dashboards and simple scripts. Many teams use both on the same device: NETCONF for the scheduled configuration push and RESTCONF for a quick read from a dashboard. Which one you can use also depends on the platform: not every device supports both, and support for individual models varies, so check the list of supported models for your software version before you design around either. A short test with a read-only `GET` against the exact model you plan to use is the cheapest way to find out.

### Which models to use

Models come from different sources. **Standard models**, such as those from the IETF or the OpenConfig group, aim to work across vendors, so one request can configure an interface on devices from different manufacturers. **Native vendor models** cover every feature of one vendor's devices, including things no standard model describes. The standard model is portable but may not cover a feature you need. The native model covers everything but ties your automation to one vendor. Using a standard model where one exists and a native one where it does not is a sensible rule.

### Turn it on safely

Neither protocol is on by default on most devices, and switching them on exposes a way to change the whole configuration. Limit who can reach it: put the management interface on a dedicated management network and use an ACL (access control list) so that only your automation hosts can connect. Use HTTPS with a proper certificate, and give automation its own account with only the privileges it needs. Log every change made through the interfaces, with the account name, so that an unexpected change can be traced afterwards. Remember that these services are as powerful as the console: anyone who can use them with write access can change or erase the whole configuration.

### In practice

On a Cisco IOS XE device, NETCONF and RESTCONF are turned on in configuration mode:

```text
configure terminal
 netconf-yang
 restconf
 ip http secure-server
end
```

`netconf-yang` enables the NETCONF service, `restconf` enables RESTCONF, and `ip http secure-server` starts the HTTPS server that RESTCONF uses. Cisco's programmability guide for your release lists the further settings it expects, such as how HTTP logins are authenticated, so check it before relying on this on a real device. Then a RESTCONF `GET` reads an interface using the standard `ietf-interfaces` model:

```bash
curl -s -u "$USER:$PASS" \
     -H "Accept: application/yang-data+json" \
     https://192.0.2.10/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1
```

The path starts with `/restconf/data/`, followed by the module name, a colon and the nodes down to the interface you want. The `Accept` header names the RESTCONF JSON format. A NETCONF session starts with an SSH connection to the NETCONF port:

```bash
ssh -s -p 830 admin@192.0.2.10 netconf
```

`-s` asks SSH to start the `netconf` subsystem, and `-p 830` selects the port. After that, the client and the device exchange XML messages. In practice you use a library, such as Python's `ncclient`, instead of typing XML by hand.

### Common mistakes

- Turning on NETCONF or RESTCONF and leaving them reachable from every network. Limit access with an ACL and use a management network.
- Sending plain HTTP, or skipping certificate checks in production.
- Confusing the data model with the protocol. The model says what can be configured; the protocol carries the request.
- Assuming a model path that works on one platform works on another.

### Key ideas

- A data model describes what a device can be configured with. YANG is the language, and models are trees of containers, lists and leaves.
- NETCONF uses XML over SSH, usually on port 830, with datastores and transactions. RESTCONF uses HTTPS methods and JSON or XML.
- NETCONF suits transactional automation, and RESTCONF suits simple reads and scripts.
- Standard models are portable and native models are complete.
- Restrict who can reach these services, and use encryption and individual accounts.

### Key terms

- **YANG**: a language that describes the data a device can be configured with and report.
- **NETCONF**: an XML-based protocol, usually over SSH, for changing and reading device configuration.
- **RESTCONF**: an HTTP-based protocol for the same YANG data.
- **Datastore**: a place where configuration is stored, such as the running or candidate configuration.
- **ACL**: an access control list, a set of rules that permit or deny traffic.

## Lesson 3: Ansible for networks

Example Ltd's twenty switches need the same two NTP servers. Doing it by hand means twenty logins, twenty chances to mistype and no proof afterwards. Ansible is an automation tool that runs a plan of tasks against many devices at once. You describe the result you want, and Ansible connects to each device and makes it so. This lesson explains how Ansible is organised, how to read and write a small playbook, why running it twice is safe, and how to check what it will do before it does it. By the end you should be able to read an inventory and a playbook and run them safely.

### How Ansible reaches a network device

Ansible runs on one machine, the **control node**, and connects out to each device. It needs no software installed on a switch or router, which is a great advantage, because most network devices cannot run extra software. For network devices it connects over SSH and types commands the way an engineer would, or it uses an API such as NETCONF where the platform supports it. Because it connects from outside, the control node needs network access to the devices' management addresses and a login with the right privileges.

### The inventory: which devices

The **inventory** is the list of devices. It gives each device a name and a management address, and groups them, for example a group called `switches` and one called `routers`. Groups let one task target many devices: "all switches". The inventory also holds the connection settings, such as which network operating system and connection type to use, and per-device or per-group variables, such as an NTP server that differs by site. A variable defined for the group applies to every member unless a single device overrides it, which is how a standard is set once and exceptions are recorded in one place. Keep the inventory in version control with the playbooks, so that it is reviewed like any other change.

### The playbook: what to do

A **playbook** is a YAML file that lists plays, and each play names a group of devices and a list of tasks to run on them. Each task calls a **module**, a unit of work. For Cisco IOS, `cisco.ios.ios_config` pushes configuration lines, and `cisco.ios.ios_facts` collects information such as the software version. Using the module built for the job is better than a list of raw commands, because the module knows how to compare the existing state with what you ask for.

### Idempotence: safe to run twice

A well-written module is **idempotent**: running it twice leaves the same result as running it once, and the second run reports no change. If the playbook says the NTP server must be 192.0.2.123 and it is already set, the module sees that and does nothing. This turns a playbook into a statement of the desired state rather than a list of actions, and it means you can re-run it at any time to bring a device back into line. Not every module behaves so. Modules that run raw commands may repeat their action on every run, so check what each does.

### Check mode and diff: look before you change

Never run a playbook against a production network without previewing it. The `--check` option runs it in **check mode**, which reports what would change without changing anything. The `--diff` option shows the exact lines that would be added or removed. Together they let you read the effect of a playbook the way you would review a change, and they catch mistakes such as a wrong group or a missing line before they become an outage. On a first run, also limit the target with `--limit sw-a1` to one switch, confirm it works, then widen it. Check mode is a good guide, not a guarantee. Ansible's documentation says that a module that does not support check mode reports nothing and does nothing in it, so a quiet preview can mean "no change" or "this module cannot preview". Also, a module can only predict a change by comparing text, so some platforms report a change in check mode that does not occur, or the reverse. Treat a clean check as a strong hint and the first real run on one device as the confirmation.

### Keep secrets out of playbooks

A playbook ends up in version control and is shared widely, so it must not contain passwords. Ansible Vault encrypts secret values so that the files can be stored safely, and a prompt option such as `--ask-pass` asks for the password at run time. The inventory is not exempt: a password in plain text in `inventory.yml` is as exposed as one in the playbook. For automation that runs unattended, use a dedicated account whose password lives in the vault or in a secrets service, and consider SSH keys where the platform supports them. Rotate the secret when someone who knew it leaves the team.

### In practice

An inventory file, `inventory.yml`:

```yaml
all:
  children:
    switches:
      hosts:
        sw-a1:
          ansible_host: 192.0.2.21
        sw-a2:
          ansible_host: 192.0.2.22
      vars:
        ansible_network_os: cisco.ios.ios
        ansible_connection: ansible.netcommon.network_cli
        ansible_user: automation
```

This defines a group `switches` with two hosts and the settings they share: the operating system, the connection type, which uses SSH and a command line, and the user name. A playbook, `ntp.yml`, that makes sure two NTP servers are set:

```yaml
- name: Standard NTP settings
  hosts: switches
  gather_facts: false
  tasks:
    - name: Configure NTP servers
      cisco.ios.ios_config:
        lines:
          - ntp server 192.0.2.123
          - ntp server 192.0.2.124
```

`hosts: switches` targets the group. `gather_facts: false` skips the default step that collects facts about the target, which does not suit network devices. The single task sends two configuration lines. Run it in check mode first, then for real:

```bash
ansible-playbook -i inventory.yml ntp.yml --check --diff
ansible-playbook -i inventory.yml ntp.yml
```

The first command shows what would change. If it lists only the NTP lines on the switches you expect, run the second. Run it a third time: the report should show no changes, which proves the playbook is idempotent. The password comes from Ansible Vault or a prompt (`--ask-pass`), never from the playbook.

### Common mistakes

- Running a playbook against every device at once without testing on one.
- Skipping `--check`, so the first sign of a mistake is an outage.
- Writing a long list of raw commands instead of using a module built for the job.
- Storing passwords in plain text in the inventory.

### Key ideas

- Ansible runs from a control node and connects to devices over SSH or an API, so nothing is installed on them.
- An inventory lists and groups devices. A playbook lists tasks, and each task uses a module.
- Idempotent modules make a playbook a statement of desired state that is safe to repeat.
- Preview with `--check --diff`, test on one device, then widen.
- Keep passwords out of the inventory and playbooks.

### Key terms

- **Inventory**: the list of devices and their settings.
- **Playbook**: a YAML file describing the tasks to run.
- **Module**: a unit of work, such as pushing configuration or collecting facts.
- **Idempotent**: giving the same result however many times it is run.
- **Control node**: the machine that runs Ansible and connects to the devices.

## Lesson 4: Version control for configurations

Three weeks after the NTP change, one switch has the wrong server and nobody knows why. Who changed it? When? Was it deliberate? Without a record, the only answer is a shrug. Version control records every change to a set of files, including who changed it, when, and why. For network configurations that gives you history, review and an easy way back. This lesson explains how Git works at the level a network engineer needs, what to store and what to keep out, how a change travels through review, and how to undo one. By the end you should be able to make a reviewed change and find out who changed a line.

### What Git keeps

**Git** is the standard tool for version control. A **repository** is a project folder together with its complete history. Each **commit** is a saved snapshot of the files with a message that says what changed and why, plus the author and the time. Because every snapshot is kept, you can see the project as it was on any date, compare two versions, and return to one. The history cannot be rewritten by accident: a mistake is corrected by a new commit, not by erasing the old one.

### What to store

Store what you could rebuild the network from: playbooks, templates, inventory, variable files and documentation. Also store backups of device configurations, which are a record of what is actually running, with secrets removed first. Keep the repository organised the way the team thinks, for example one folder per site or per device role, so that a change to "site B switches" touches a predictable place. Also store a short file that explains how to run things and who owns the repository, so that a new engineer can start without asking. Configuration backups taken as text files work well with Git, because it shows exactly which lines changed between two backups.

### Branches and review

You do not edit the main branch directly. A **branch** is a separate line of work. You create a branch, make the change there, and propose merging it into the main branch through a pull request or merge request, which a colleague reviews. This is the peer review from change management, built into the tool: the reviewer sees exactly which lines change, can comment, and approves before anything reaches the main branch. A mistake caught in review costs minutes. The same mistake caught on a live network may cost an outage.

### The repository as the source of truth

Treat the repository as the **source of truth**, the record the live network is meant to match. Changes happen through the repository, and the devices follow, usually through an automation run. If an engineer changes a device by hand, the device no longer matches the repository. That difference is drift, which the next lesson deals with, and the repair is either to correct the device or to commit the change properly. This rule only works if the team keeps to it. If hand changes are common, the repository falls behind and people stop trusting it, so make the repository the quickest way to change something, not the slowest.

### Commit messages that help later

A message such as "update" tells the reader nothing. A good message states the change and the reason, and refers to the change ticket: "Add NTP server 192.0.2.124 for site B (CHG-1042)". A year later, when someone asks why the line is there, the message answers the question. Write each message for the person who will find it in a year, and that person may be you. Keep a short first line that says what changed, and add a longer paragraph below it when the reason is not obvious, for example why one site uses a different server. Messages like these turn `git log` into a readable history of the network, and they are what make `git blame` useful, since it points at a commit and the commit explains itself.

### Secrets and history

Never commit passwords, keys, tokens or SNMP community strings. Git remembers everything, so a secret that was committed and then deleted in a later commit is still in the history and can be read by anyone who has the repository. If it happens, treat the secret as exposed: change it first, then clean up. Keep secrets in a vault, and have the repository refer to them by name. Also protect the repository itself: limit who can approve merges to the main branch, and require review.

### Tags: known-good states

A **tag** gives a name to one commit, such as `2026-12-release`. Tag a version after it has been deployed and checked, and you can return to a state that worked, or compare it with the current one, without hunting through the history for the right commit. Tags also work as the unit of rollback: if a release causes trouble, you redeploy the previous tag instead of working out which individual commits to undo. Choose names that sort and mean something, such as a date or a version, and tag only after the checks have passed, so that every tag marks a version you trust.

### In practice

A change from start to finish:

```bash
git switch -c add-site-b-ntp
# edit group_vars/switches.yml
git diff
git add group_vars/switches.yml
git commit -m "Add NTP server 192.0.2.124 for site B (CHG-1042)"
git push -u origin add-site-b-ntp
```

`git switch -c` creates and moves to a new branch. `git diff` shows the uncommitted change, which you read before saving it. `git add` chooses the file for the next commit, and `git commit` saves the snapshot with its message. `git push` sends the branch to the shared repository so a colleague can review it. After review the branch is merged. To see who changed a line and why, or to undo a change:

```bash
git log --oneline -- group_vars/switches.yml
git blame group_vars/switches.yml
git revert <commit-id>
```

`git log` lists the commits that touched the file. `git blame` shows, line by line, which commit last changed it. `git revert` adds a new commit that reverses an earlier one, so the history stays honest and the undo is itself reviewed and recorded.

### Common mistakes

- Committing secrets, then deleting them in a later commit. They are still in the history.
- Working directly on the main branch with no review.
- Making a change on a device by hand and never updating the repository.
- Writing commit messages that say nothing.

### Key ideas

- Git keeps every version of your files with who changed them, when, and why.
- Store playbooks, templates, inventory and configuration backups, and keep secrets out.
- Make changes on a branch and merge them after a colleague reviews them.
- The repository is the source of truth, and the devices follow it.
- Write messages that explain the reason, tag known-good states, and undo with `git revert`.

### Key terms

- **Repository**: a project folder with its full change history.
- **Commit**: a saved snapshot of changes with a message.
- **Branch**: a separate line of work that can be reviewed and merged.
- **Source of truth**: the record the live network is meant to match.
- **Tag**: a name given to one commit, such as a known-good release.

## Lesson 5: Continuous validation

Configuration drifts. Someone makes a quick fix on a device at midnight, a replacement is set up slightly differently, or a change is applied to nine switches out of ten. Months later the network no longer matches the repository, and nobody knows. Continuous validation checks automatically, before and after changes, that the network is what the code says it should be. This lesson explains drift, where to put checks in the life of a change, how a pipeline runs them, and what to do when they find a difference. By the end you should be able to describe a pipeline that tests a proposed change and a check that notices drift.

### What drift is

**Configuration drift** is the difference between the network's intended state and its actual state. The intended state is what the repository says. The actual state is what you read from the devices. Drift happens through manual fixes, partial rollouts, replaced hardware and software upgrades that change defaults. It is harmful mainly because it is invisible: everything seems fine until the one device that differs fails in a way the others do not. A switch that was never given the standard logging setting, for example, produces no log entries on the day you most need them. Drift also makes automation unreliable, since a playbook written for the standard configuration may behave differently on a device that departed from it.

### Check before you deploy

The cheapest place to find a mistake is before it reaches a device. Automated tests on a pull request can check that files are valid YAML, that templates produce valid configuration, and that rules are met, such as "every switch has an NTP server" or "no interface description is empty". These checks run in seconds and apply the team's standards every time, without relying on a reviewer's attention. A reviewer is still valuable, but for judgement: is this the right change, and is the timing sensible? Leave the mechanical questions to the checks, which never get tired. Write each rule as a small test with a clear failure message, so that the person who broke it knows what to fix.

### Test on a copy

Some mistakes only show when the configuration is applied. A lab or virtual network, built from the same templates, lets you apply a change where an error costs nothing. If the change passes there, the risk in production is lower, though it is never zero, because a lab is not identical to the real network. Virtual versions of routers and switches run on an ordinary server and can be created from the same configuration files as the real ones. They cannot reproduce the real load, the real cabling or every hardware difference, so treat a lab pass as evidence, not as proof, and still deploy in stages.

### Check after you deploy

A command that succeeds has not necessarily had the effect you intended. After a change, compare the device's state with what you expected: is the interface up, is the neighbour present, does the route exist, is NTP synchronised? Make these checks part of the change itself, so that a change is not complete until they pass. Then keep running them on a schedule, because a check that passed on Tuesday says nothing about Friday. Typical checks include that the expected neighbours appear in the discovery tables, that the routing table holds the routes it should, and that the device's clock is synchronised. Keep each check small and specific, and make its output say what it expected and what it found, so that a failure explains itself.

### Pipelines run it for you

A **CI/CD pipeline** (continuous integration and continuous delivery) is automation that runs your checks whenever a change is proposed. A common pipeline lints the files, builds the configuration, applies it to a lab, runs the post-change checks and reports pass or fail on the pull request. Further stages can deploy to production, with a person approving the last step. The benefit is consistency: every change goes through the same tests, whoever proposed it and however busy the day. The pipeline also leaves a record, in its logs, of what was tested and what passed for each change, which is useful evidence when someone asks later why a change was approved.

### When drift is found

An alert on drift is only useful if someone decides what to do. There are two answers, and the choice matters. Either the device is wrong, and a run of the automation corrects it, or the code is wrong, because the manual change was right, and the repository is updated through review to match. Never ignore the difference, and never correct it blindly: an unexplained manual change may be the fix to a problem you do not know about. Ask the person who made it, look at the device's log for the time of the change, and decide with that information. Each decision should end in a commit or in a device correction, so that the same alert does not appear again tomorrow.

### Automation makes mistakes spread faster

An error in one engineer's hand-typed command affects one device. An error in an automation run can affect twenty in a minute. So keep the rollback ready, deploy to a few devices first (a canary group) before the rest, and stop the run if the first devices fail their checks. Bounded rollout turns an automation mistake into a small incident and not a large one. A sensible order is the lab, then one low-risk production device, then a group, then everything, with the checks run at each step. Build in a pause or an approval between stages so that a person can look at the result, and make the pipeline stop on the first failure instead of pressing on to the remaining devices.

### In practice

Compare devices with the code, using check mode and diff from the last lessons:

```bash
ansible-playbook -i inventory.yml ntp.yml --check --diff
```

If the output shows changes, the device has drifted from the code. A simple post-change check with `ios_command` confirms what you expect:

```yaml
- name: Verify NTP is synchronised
  cisco.ios.ios_command:
    commands: show ntp status
  register: ntp
  failed_when: "'Clock is synchronized' not in ntp.stdout[0]"
```

The task runs `show ntp status`, stores the output in a variable called `ntp`, and marks the task as failed unless the text `Clock is synchronized` appears in the output. A pipeline might run, on every pull request:

1. Lint the YAML and templates.
2. Deploy to a lab or virtual network.
3. Run the post-change checks.
4. Report pass or fail on the pull request.

Only a change that passes all four steps goes forward for human approval.

### Common mistakes

- Automating deployment but not validation, so errors are found by users.
- Running checks only once, so drift returns unnoticed.
- Pushing straight to every production device.
- Letting engineers keep changing devices by hand, which makes the repository wrong.

### Key ideas

- Drift is the gap between the intended state in the repository and the actual state on the devices.
- Check before deploying (syntax and rules), test on a lab copy, and check after deploying (the real state).
- Run checks on a schedule as well as at change time, so drift is found.
- A pipeline applies the same tests to every proposed change.
- When drift appears, decide whether the device or the code is wrong, and use staged rollouts with a ready rollback.

### Key terms

- **Configuration drift**: devices differing from their intended configuration.
- **Validation**: automatic checks that the network matches what is intended.
- **CI/CD pipeline**: automation that tests and deploys changes when they are proposed.
- **Intended state**: how the network should be, as recorded in the repository.
- **Canary group**: a few devices changed first, to catch a mistake before it spreads.

## Lesson 6: YANG models and RESTCONF calls

Lesson 2 introduced YANG and RESTCONF. A beginner can copy a request from a vendor's page, but cannot change it for a different interface or a different setting, because the request looks like a string of unrelated punctuation. In fact it follows exactly from the model. This lesson reads a small model and shows how its structure becomes the URL and body of a RESTCONF call, so you can write requests instead of copying them. By the end you should be able to read a model fragment, build the URL for one entry, and choose between `PUT` and `PATCH`.

### The three building blocks of a model

A YANG model is built from a few kinds of node, and nearly everything you will read uses three (RFC 7950). A **container** groups related data under one name, like a folder. A **list** holds many entries of the same shape, and each entry is identified by a **key**, a leaf whose value is unique in the list. A **leaf** holds one value with a type, such as a string, a number or a true/false value. Interfaces are the classic example: `interfaces` is a container, `interface` is a list keyed by `name`, and `description` and `enabled` are leaves in each entry.

### Configuration and state

Not everything in a model can be changed. Data marked `config true` is configuration, which you can read and write. Data marked `config false` is state, which is read-only status reported by the device, such as traffic counters or whether an interface is operationally up. The difference matters: you can set `enabled` to say that you want the interface on, but you can only read the operational state that tells you whether it actually is. Trying to write a read-only node returns an error.

### How the model decides the URL

A RESTCONF address is built from the model, following RFC 8040. After `/restconf/data/` comes the module name, a colon, and then the nodes down the tree, separated by slashes. For a list entry, an equals sign and the key value name the entry. So `ietf-interfaces:interfaces/interface=GigabitEthernet1` reads as: in the module `ietf-interfaces`, the container `interfaces`, the list `interface`, the entry whose key is `GigabitEthernet1`. Once you see this, you can write the URL for any other interface by changing one word, and for any other model by following its tree.

### The methods and what they do to data

The methods keep their web meanings, with exact consequences. `GET` reads the resource. `PUT` replaces the target resource with the data you send. `PATCH` merges the data you send into the existing resource, changing only those fields. `POST` creates a child resource under the target. `DELETE` removes it. The difference between `PUT` and `PATCH` is the one that causes damage: a `PUT` of an interface that lists fewer fields than the device already has can remove the settings you left out. When you mean to change one field, use `PATCH`.

### Content types and the module prefix

RESTCONF uses its own media types, `application/yang-data+json` and `application/yang-data+xml`, not plain `application/json`. Send the wrong one in the `Content-Type` header and the device may answer `415`, unsupported media type. In JSON, the top-level name of the body carries the module prefix, such as `ietf-interfaces:interface`, so that the device knows which model the data belongs to. The prefix is needed because two models can define a node with the same name, and the prefix says which one you mean. A body missing it, or carrying the wrong one, is rejected with a `400` error, and the reply usually names the node it could not understand, which is the first place to look.

### Reading the reply

The status code tells you how the request went. `200` means success with a body, and `204` means success with no body. `201` means a resource was created. `400` means the request is malformed, `401` that authentication failed, `404` that the path does not exist, and `409` that the request conflicts with the current state, such as creating something that exists. Do not stop at the code: read the data back with a `GET` and compare it with what you intended, which proves the device holds what you think it does. Some platforms apply a RESTCONF change to the running configuration only. If you want it to survive a reload, find out whether your platform saves it automatically or needs a separate save step, because a change that vanishes at the next reboot is a classic automation surprise.

### In practice

A trimmed view of the `ietf-interfaces` model, showing the shape and not every node:

```text
module: ietf-interfaces
  +--rw interfaces
     +--rw interface* [name]
        +--rw name         string
        +--rw description? string
        +--rw type         identityref
        +--rw enabled?     boolean
```

`rw` means writable, `*` marks a list, the name in brackets is the key, and `?` marks an optional leaf. Now build a request to change only the description. Use a `PATCH`, and because `interface` is a list, the JSON encoding of RFC 7951 puts its entries in an array (the address is a documentation address, and credentials come from variables):

```bash
curl -s -X PATCH -u "$USER:$PASS" \
     -H "Content-Type: application/yang-data+json" \
     -d '{"ietf-interfaces:interface": [{"name": "GigabitEthernet1", "description": "Uplink to CORE-1"}]}' \
     https://192.0.2.10/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1
```

The URL names one interface by its key. The body repeats the key, `name`, so the device can check it matches the URL, and carries only the field being changed. A `204 No Content` reply means the change was accepted. Read the interface back with a `GET` and compare it with what you intended. Platforms differ in which models and which nodes they support, and in how strictly they accept the body shape, so confirm in your vendor's documentation.

### Common mistakes

- Using `PUT` when `PATCH` was meant, and removing settings by leaving them out.
- Sending the body without the module prefix, such as `interface` instead of `ietf-interfaces:interface`.
- Forgetting the list key in the URL, so the request does not name one entry.
- Trying to write a `config false` node.
- Using `application/json` as the content type and getting a `415` error.

### Key ideas

- A YANG model is a tree of containers, lists with keys, and leaves with types.
- `config true` data can be changed, and `config false` data is read-only state.
- The model decides the URL: module, nodes, then `=key` for a list entry.
- `PUT` replaces, `PATCH` merges, `POST` creates, `DELETE` removes. Use `PATCH` to change part of something.
- Use the RESTCONF content types and the module prefix, check the status code, and read back what you changed.

### Key terms

- **Container**: a YANG node that groups other nodes.
- **List**: a YANG node holding many entries, each identified by a key.
- **Leaf**: a YANG node that holds a single value.
- **Merge**: adding or changing only the fields you send, which is what `PATCH` does.
- **Key**: the leaf whose value identifies one entry in a list.
