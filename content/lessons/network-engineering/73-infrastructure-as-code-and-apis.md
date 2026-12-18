# Module 73: Infrastructure as Code and APIs

Typing commands into one device at a time does not scale, and it leaves no record of what was changed. Modern network teams manage devices through APIs and keep their configuration in version-controlled files. This module covers network APIs, NETCONF and RESTCONF, Ansible, Git for configurations, and automatic checks that catch drift. Addresses and device names are invented examples from private and documentation ranges. Commands are Cisco IOS XE unless marked otherwise, and support varies by platform and software version, so check your vendor's documentation.

## Lesson 1: Network APIs

A command-line interface is built for humans. An API (application programming interface) is built for programs, so it returns structured data instead of text you have to read.

### Key ideas
- **An API is a defined way for software to talk to a device.** The program sends a request and receives a reply in a known format, so it does not have to guess where a value sits in a screen of text.
- **Most network APIs use JSON, XML or YAML.** These formats store data as named fields, such as an interface name and its description, which makes them easy for code to read.
- **REST APIs use HTTP methods.** `GET` reads, `POST` creates, `PUT` replaces, `PATCH` changes part of something and `DELETE` removes it. The address is a URL that names the thing you want.
- **Status codes tell you what happened.** `200` means success, `201` means created, `401` means you are not authenticated, `404` means the thing does not exist.
- **Use HTTPS and real credentials.** An API can change a whole network, so protect it as strictly as SSH: encrypted transport, individual accounts or tokens, and the least privilege that does the job.
- **Controllers expose one API for many devices.** Cloud-managed and controller-based networks let you send one request to the controller, which changes the devices for you.

### In practice
A request to read one interface through a REST-style API, shown with `curl` (the address is a documentation address, and the token is a placeholder):

```bash
curl -s -H "Accept: application/json" \
     -H "Authorization: Bearer $API_TOKEN" \
     https://192.0.2.10/api/v1/interfaces/GigabitEthernet1
```

The reply is data a script can use directly:

```json
{
  "name": "GigabitEthernet1",
  "description": "Uplink to CORE-1",
  "enabled": true
}
```

Never put a real token in a script you share or store in version control. Read it from an environment variable or a secrets store.

### Common mistakes
- Sending credentials over plain HTTP.
- Hard-coding passwords or tokens in scripts.
- Assuming every platform supports the same API. Check the vendor's documentation.
- Ignoring the status code and assuming the change worked.

### Key terms
- **API**: a defined interface for programs to talk to software or a device.
- **REST**: a style of API that uses HTTP methods and URLs.
- **JSON**: a text format for structured data using names and values.
- **Token**: a secret value that proves who is making a request.

## Lesson 2: NETCONF and RESTCONF

NETCONF and RESTCONF are standard protocols for configuring devices. Both work with data models written in YANG, so the same model can describe a setting on different devices.

### Key ideas
- **YANG is the language of the data model.** It defines which settings and status values a device has and what type each one is (RFC 7950). A model is organised as a tree.
- **NETCONF is defined in RFC 6241.** It sends XML messages and normally runs over SSH, on TCP port 830 by default (RFC 6242).
- **NETCONF has datastores and transactions.** You can edit a candidate configuration and commit it on devices that support that feature, and a failed edit does not leave a half-applied change.
- **RESTCONF is defined in RFC 8040.** It offers a REST-style interface to the same YANG data over HTTPS, using `GET`, `POST`, `PUT`, `PATCH` and `DELETE`, with JSON or XML.
- **Choose by need.** NETCONF suits transactional changes and automation tools. RESTCONF suits quick reads and simple scripts that already speak HTTP.
- **Models differ by source.** Standard models (such as those from the IETF and OpenConfig) aim to work across vendors. Native vendor models cover every feature on that vendor's devices.

### In practice
On a Cisco IOS XE device, NETCONF and RESTCONF are turned on in configuration mode:

```text
configure terminal
 netconf-yang
 restconf
 ip http secure-server
end
```

Then a RESTCONF `GET` reads an interface using the standard `ietf-interfaces` model:

```bash
curl -s -u "$USER:$PASS" \
     -H "Accept: application/yang-data+json" \
     https://192.0.2.10/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1
```

A NETCONF session starts with an SSH connection to the NETCONF port:

```bash
ssh -s -p 830 admin@192.0.2.10 netconf
```

In practice you use a library, such as Python's `ncclient`, instead of typing XML by hand.

### Common mistakes
- Turning on NETCONF or RESTCONF and leaving them reachable from every network. Limit access with an ACL and use a management network.
- Sending plain HTTP, or skipping certificate checks in production.
- Confusing the data model with the protocol. The model says what can be configured; the protocol carries the request.
- Assuming a model path that works on one platform works on another.

### Key terms
- **YANG**: a language that describes the data a device can be configured with and report.
- **NETCONF**: an XML-based protocol, usually over SSH, for changing and reading device configuration.
- **RESTCONF**: an HTTP-based protocol for the same YANG data.
- **Datastore**: a place where configuration is stored, such as the running or candidate configuration.

## Lesson 3: Ansible for networks

Ansible is an automation tool that runs a plan of tasks against many devices. You describe the result you want, and Ansible connects to each device and does the work.

### Key ideas
- **It needs no agent on the device.** For network devices Ansible runs on a control machine and connects to each device over SSH, or over an API such as NETCONF.
- **An inventory lists your devices.** It groups them (for example `switches` and `routers`) and holds connection settings and per-device variables.
- **A playbook is a YAML file of tasks.** Each task calls a module, such as `cisco.ios.ios_config` to push configuration or `cisco.ios.ios_facts` to collect information.
- **Modules aim to be idempotent.** Running the same task twice should leave the same result, and the second run should report no change. Check what each module does, because raw command modules are not always idempotent.
- **Use check mode and diff first.** `--check` shows what would change without changing it, and `--diff` shows the lines affected.
- **Keep secrets out of playbooks.** Use Ansible Vault or a secrets store for passwords.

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

A playbook, `ntp.yml`, that makes sure two NTP servers are set:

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

Run it in check mode first, then for real:

```bash
ansible-playbook -i inventory.yml ntp.yml --check --diff
ansible-playbook -i inventory.yml ntp.yml
```

The password comes from Ansible Vault or a prompt (`--ask-pass`), never from the playbook.

### Common mistakes
- Running a playbook against every device at once without testing on one.
- Skipping `--check`, so the first sign of a mistake is an outage.
- Writing a long list of raw commands instead of using a module built for the job.
- Storing passwords in plain text in the inventory.

### Key terms
- **Inventory**: the list of devices and their settings.
- **Playbook**: a YAML file describing the tasks to run.
- **Module**: a unit of work, such as pushing configuration or collecting facts.
- **Idempotent**: giving the same result however many times it is run.

## Lesson 4: Version control for configurations

Version control records every change to a set of files: who changed it, when, and why. For network configurations that gives you history, review and an easy way back.

### Key ideas
- **Git is the standard tool.** A repository holds your files, and each commit is a saved snapshot with a message.
- **Store what you can rebuild from.** Keep playbooks, templates, inventory and variable files. Keep device configuration backups too, with secrets removed.
- **Use branches for changes.** Make the change on a branch, open a pull request or merge request, and have a colleague review it before it reaches the main branch. This is the peer review from change management, built into the tool.
- **Write meaningful commit messages.** "Add NTP server for site B (CHG-1042)" is useful in a year; "update" is not.
- **The repository is the source of truth.** Changes happen through the repository, and the devices follow. A change made by hand on a device is drift (see the next lesson).
- **Protect the repository.** Limit who can approve merges, and never commit passwords, keys or SNMP communities. A secret that was committed stays in the history, so change it.
- **Tags mark known-good states.** A tag such as `2026-12-release` lets you return to a version that worked.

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

After review the branch is merged. To see who changed a line and why, or to undo a change:

```bash
git log --oneline -- group_vars/switches.yml
git blame group_vars/switches.yml
git revert <commit-id>
```

`git revert` adds a new commit that reverses an earlier one, so the history stays honest.

### Common mistakes
- Committing secrets, then deleting them in a later commit. They are still in the history.
- Working directly on the main branch with no review.
- Making a change on a device by hand and never updating the repository.
- Writing commit messages that say nothing.

### Key terms
- **Repository**: a project folder with its full change history.
- **Commit**: a saved snapshot of changes with a message.
- **Branch**: a separate line of work that can be reviewed and merged.
- **Source of truth**: the record the live network is meant to match.

## Lesson 5: Continuous validation

Configuration drifts: someone makes a quick fix on a device, a replacement is set up slightly differently, or a change is applied to nine switches out of ten. Continuous validation checks automatically, before and after changes, that the network is what the code says it should be.

### Key ideas
- **Drift is a difference between intended and actual.** The intended state is in the repository. The actual state is read from the devices.
- **Check before you deploy.** Automated tests on a pull request can check that files are valid YAML, that templates produce valid configuration and that rules such as "every switch has an NTP server" are met.
- **Test on a copy first.** A lab or virtual network lets you try a change where a mistake costs nothing.
- **Check after you deploy.** Compare the device's state with what you expected: is the interface up, is the neighbour present, does the route exist? Do this as part of the change, then keep running it on a schedule.
- **Pipelines run the checks for you.** A CI/CD pipeline runs your tests on each pull request and can deploy to a lab, then to production, with a person approving the last step.
- **Alert on drift, then decide.** Either the device is wrong and gets corrected, or the code is wrong and gets updated. Never ignore the difference.
- **Keep the rollback ready.** Automation makes a mistake spread faster, so deploy to a few devices first and keep a way back (see change management).

### In practice
Compare a device with its stored configuration, using the check mode and diff from earlier:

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

A pipeline might run, on every pull request:

1. Lint the YAML and templates.
2. Deploy to a lab or virtual network.
3. Run the post-change checks.
4. Report pass or fail on the pull request.

### Common mistakes
- Automating deployment but not validation, so errors are found by users.
- Running checks only once, so drift returns unnoticed.
- Pushing straight to every production device.
- Letting engineers keep changing devices by hand, which makes the repository wrong.

### Key terms
- **Configuration drift**: devices differing from their intended configuration.
- **Validation**: automatic checks that the network matches what is intended.
- **CI/CD pipeline**: automation that tests and deploys changes when they are proposed.
- **Intended state**: how the network should be, as recorded in the repository.

## Lesson 6: YANG models and RESTCONF calls

Lesson 2 introduced YANG and RESTCONF. This lesson reads a small model and shows how its structure turns into the URL and body of a RESTCONF call, so you can write requests instead of copying them.

### Key ideas
- **A YANG model is a tree.** A `container` groups related data, a `list` holds many entries identified by a `key`, and a `leaf` holds one value with a type, such as a string or a boolean (RFC 7950).
- **Configuration and state are different.** Data marked `config true` can be changed. Data marked `config false` is read-only status, such as counters or the operational state of an interface.
- **The model decides the URL.** A RESTCONF path is built from module and node names. `ietf-interfaces:interfaces/interface=GigabitEthernet1` means the `interface` list entry whose key is `GigabitEthernet1` in the `ietf-interfaces` module (RFC 8040).
- **Methods keep their meaning.** `GET` reads. `PUT` replaces the target resource. `PATCH` merges the supplied data into it. `POST` creates a child resource. `DELETE` removes it.
- **Content types matter.** RESTCONF uses `application/yang-data+json` or `application/yang-data+xml`, not plain `application/json`.
- **Replace and merge are not the same.** A `PUT` of an interface with fewer fields can remove settings you left out. Use `PATCH` when you mean to change only some fields.
- **Reply codes are specific.** `200` and `204` mean success, `201` means a resource was created, `400` means the request is malformed, `401` means authentication failed, `404` means the path does not exist and `409` means the request conflicts with current state.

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

`rw` means writable, `*` marks a list, the name in brackets is the key, and `?` marks an optional leaf. Use a `PATCH` to change only the description (the address is a documentation address, and credentials come from variables):

```bash
curl -s -X PATCH -u "$USER:$PASS" \
     -H "Content-Type: application/yang-data+json" \
     -d '{"ietf-interfaces:interface": {"name": "GigabitEthernet1", "description": "Uplink to CORE-1"}}' \
     https://192.0.2.10/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1
```

A `204 No Content` reply means the change was accepted. Read the interface back with a `GET` and compare it with what you intended. Platforms differ in which models and which nodes they support, so confirm in your vendor's documentation.

### Common mistakes
- Using `PUT` when `PATCH` was meant, and removing settings by leaving them out.
- Sending the body without the module prefix, such as `interface` instead of `ietf-interfaces:interface`.
- Forgetting the list key in the URL, so the request does not name one entry.
- Trying to write a `config false` node.
- Using `application/json` as the content type and getting a `415` error.

### Key terms
- **Container**: a YANG node that groups other nodes.
- **List**: a YANG node holding many entries, each identified by a key.
- **Leaf**: a YANG node that holds a single value.
- **Merge**: adding or changing only the fields you send, which is what `PATCH` does.
