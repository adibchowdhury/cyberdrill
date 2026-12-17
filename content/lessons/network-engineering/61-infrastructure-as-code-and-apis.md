# Module 61: Infrastructure as Code and APIs

Typing commands into one device at a time does not scale, and it leaves no record of what was intended. Infrastructure as code treats device configuration like software: it is described in text files, stored in version control, changed through review and checked automatically. This module covers network APIs, NETCONF and RESTCONF, Ansible, Git, and continuous validation. Addresses are invented examples from private and documentation ranges (RFC 1918 and RFC 5737). Commands are Cisco IOS XE or standard Linux tools unless marked otherwise.

## Lesson 1: Network APIs

A command-line interface is built for people: it prints text that a person reads. An application programming interface (API) is built for programs: it accepts a structured request and returns structured data.

### Key ideas
- **An API gives a program a stable way to talk to a device or controller.** Instead of scraping `show` output, the program asks for named data and receives fields it can use directly.
- **Most network APIs use HTTP.** A REST-style API uses HTTP methods on URLs: `GET` reads, `POST` creates, `PUT` replaces, `PATCH` changes part of a resource and `DELETE` removes it. The response carries a status code such as 200 (OK), 201 (created), 401 (not authenticated), 404 (not found).
- **Data comes as JSON or XML.** JSON is the common choice: objects in braces, lists in square brackets, keys and values. XML is used by NETCONF and by some older APIs.
- **Devices and controllers both offer APIs.** Some devices expose an API directly. Controllers, cloud platforms and management systems expose one for the whole network.
- **Authenticate every call.** APIs use a username and password, a token or a certificate. Always send them over HTTPS, and never put credentials in a script that is stored in version control.
- **Structured data beats parsed text.** A field name does not change when the output layout changes with a software release.

### In practice
Reading data from a REST API with `curl` (a documentation address and an invented token):

```bash
curl -s -H "Accept: application/json" \
     -H "Authorization: Bearer $API_TOKEN" \
     https://192.0.2.10/api/v1/devices/sw-a1
```

```json
{
  "hostname": "sw-a1",
  "model": "example-48p",
  "mgmt_ip": "10.0.99.11",
  "uptime_seconds": 864000
}
```

The same call in Python with the `requests` library:

```python
import os
import requests

resp = requests.get(
    "https://192.0.2.10/api/v1/devices/sw-a1",
    headers={"Authorization": f"Bearer {os.environ['API_TOKEN']}"},
    timeout=10,
)
resp.raise_for_status()
print(resp.json()["hostname"])
```

The token comes from an environment variable, the call has a timeout, and `raise_for_status()` turns an HTTP error into an exception instead of silently continuing.

### Common mistakes
- Turning off certificate checking to make an error go away, instead of installing the right certificate.
- Hard-coding credentials in a script.
- Making a call with no timeout, so one unreachable device stops a whole run.
- Assuming a `PUT` changes one field; it replaces the resource.

### Key terms
- **API**: a defined way for one program to request data or actions from another.
- **REST**: a style of API that uses HTTP methods on resource URLs.
- **JSON**: a text format for structured data made of objects, lists, strings and numbers.
- **Token**: a secret value that proves who is calling.

## Lesson 2: NETCONF and RESTCONF

NETCONF and RESTCONF are standard protocols for configuring and reading devices. Both work with data models written in YANG, so the same structured model can describe a configuration on different devices.

### Key ideas
- **YANG describes the data.** YANG (RFC 7950) is a modelling language that defines the structure of configuration and state: which containers, lists and fields exist, and their types. Standard models come from the IETF and OpenConfig, and vendors publish their own.
- **NETCONF (RFC 6241) uses XML over SSH.** It runs as an SSH subsystem, on TCP port 830 by default (RFC 6242). Its main operations are `get` (state and configuration), `get-config`, `edit-config`, `lock` and `unlock`, `commit` and `close-session`.
- **NETCONF works with datastores.** The `running` datastore holds the active configuration. Some devices also offer a `candidate` datastore: you stage changes there, then `commit`, so a set of changes applies together or not at all.
- **RESTCONF (RFC 8040) maps the same models to HTTP.** It uses HTTPS with JSON or XML, and the usual methods `GET`, `POST`, `PUT`, `PATCH` and `DELETE`. Its data lives under the `/restconf/data` path.
- **Choose by the job.** NETCONF suits transactional changes with locks and commits. RESTCONF suits simple reads and small changes from scripts and web tools.
- **Support depends on the platform.** Check that the device software supports the protocol and the models you need before you design around it.

### In practice
Turning on both on a Cisco IOS XE device (RESTCONF needs the HTTPS server and an authenticated user):

```text
conf t
 netconf-yang
 restconf
 ip http secure-server
 ip http authentication local
end
```

Reading one interface over RESTCONF, using the IETF interfaces model:

```bash
curl -s -u "$NET_USER:$NET_PASS" \
  -H "Accept: application/yang-data+json" \
  https://192.0.2.20/restconf/data/ietf-interfaces:interfaces/interface=GigabitEthernet1
```

A NETCONF `get-config` request, sent inside an SSH session on port 830 after the hello exchange:

```xml
<rpc message-id="101" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
  <get-config>
    <source><running/></source>
    <filter type="subtree">
      <interfaces xmlns="urn:ietf:params:xml:ns:yang:ietf-interfaces"/>
    </filter>
  </get-config>
</rpc>
```

In Python, the `ncclient` library handles the session; `manager.connect(host=..., port=830, ...)` opens it and `get_config(source="running")` returns the reply.

### Common mistakes
- Using the wrong media type: RESTCONF expects `application/yang-data+json` or `application/yang-data+xml`.
- Editing the running configuration of a device with no plan to save it, then losing the change on reload.
- Forgetting to `lock` a datastore, so two tools change it at once.
- Assuming a model path from one vendor exists on another.

### Key terms
- **YANG**: the language that defines the structure of configuration and state data.
- **Datastore**: a store of configuration, such as `running` or `candidate`.
- **NETCONF**: an XML protocol over SSH for managing devices.
- **RESTCONF**: an HTTP protocol that gives REST-style access to YANG data.

## Lesson 3: Ansible for networks

Ansible is an automation tool that runs tasks on many devices from one control machine. It needs no software on the devices: for network gear it connects over SSH (or an API) and runs the commands for you.

### Key ideas
- **An inventory lists the devices.** It groups them (for example `switches` and `routers`) and holds variables for each group or host.
- **A playbook is a YAML file of plays and tasks.** Each task calls a module, such as `cisco.ios.ios_config` to push configuration or `cisco.ios.ios_facts` to gather facts.
- **Network devices use a network connection.** Set `ansible_connection=ansible.netcommon.network_cli` and `ansible_network_os=cisco.ios.ios` so Ansible connects over SSH and talks to the CLI.
- **Modules are idempotent where possible.** Run twice, the second run changes nothing because the device already matches. Idempotence makes a playbook safe to repeat.
- **Variables and templates separate data from logic.** Put the VLAN list or the NTP servers in variables, and write the tasks once.
- **Check mode shows what would change.** `ansible-playbook --check --diff` reports differences without applying them, for modules that support it.
- **Protect secrets.** Keep passwords in Ansible Vault (`ansible-vault encrypt`) or an external secrets store, not in plain text.

### In practice
An inventory file, `inventory.ini`, with private management addresses:

```ini
[switches]
sw-a1 ansible_host=10.0.99.11
sw-a2 ansible_host=10.0.99.12

[switches:vars]
ansible_connection=ansible.netcommon.network_cli
ansible_network_os=cisco.ios.ios
ansible_user=automation
```

A playbook, `ntp.yml`, that makes sure two NTP servers are set:

```yaml
---
- name: Standard NTP configuration
  hosts: switches
  gather_facts: false
  tasks:
    - name: Set NTP servers
      cisco.ios.ios_config:
        lines:
          - ntp server 10.0.0.1
          - ntp server 10.0.0.2
        save_when: modified
```

Preview first, then apply:

```bash
ansible-playbook -i inventory.ini ntp.yml --check --diff
ansible-playbook -i inventory.ini ntp.yml
```

The first command shows any lines that would be added. The second applies them and saves only on devices that changed.

### Common mistakes
- Running a playbook against every device at once with no test on one device first. Use `--limit sw-a1` to start small.
- Writing tasks that are not idempotent, such as raw commands that always report a change.
- Storing the password in the inventory file in plain text.
- Skipping `--check`, then discovering a typo on fifty switches.

### Key terms
- **Inventory**: the list of managed devices and their variables.
- **Playbook**: a YAML file that describes the tasks to run on a set of hosts.
- **Module**: a unit of work that a task calls, such as `ios_config`.
- **Idempotent**: safe to run repeatedly, because it changes only what differs.

## Lesson 4: Version control for configurations

Version control records every change to a set of files: who made it, when, and why. Git is the standard tool. Configurations and playbooks stored in Git become a history you can review, compare and restore.

### Key ideas
- **A repository holds the files and their history.** Each saved change is a commit with an author, a time and a message.
- **Commit small, with clear messages.** "Add VLAN 30 to access switches (ticket CHG-1042)" is useful in a year. "Updates" is not.
- **Branches separate work.** Make changes on a branch, then merge to the main branch only after review. The main branch then always matches the intended network.
- **Review catches mistakes.** A pull request (or merge request) shows the exact difference. A second person reads it before it is merged, which fits the change process from Module 59.
- **History makes rollback easy.** `git revert` creates a commit that undoes an earlier one, and `git log` shows when a line changed.
- **Keep secrets out.** A repository keeps history forever. A password committed once must be treated as exposed and changed. Use a `.gitignore` file and a secrets store.
- **Treat Git as the source of truth.** If the device differs from the repository, the repository is the intended state and the difference is drift.

### In practice
Starting a repository and making a reviewed change:

```bash
git init net-configs
cd net-configs
git add inventory.ini ntp.yml
git commit -m "Add NTP playbook for access switches"

git switch -c add-ntp-server-3
# edit ntp.yml to add a third server
git diff
git commit -am "Add third NTP server 10.0.0.3 (CHG-1043)"
git push -u origin add-ntp-server-3
```

The pull request for `add-ntp-server-3` shows one added line. A reviewer approves it, it merges, and the pipeline applies it. To see the history of one file:

```bash
git log --oneline -- ntp.yml
```

A simple layout keeps things findable: `inventory/`, `group_vars/`, `playbooks/`, `templates/` and `README.md`.

### Common mistakes
- Committing passwords, private keys or SNMP community strings.
- Making changes directly on devices and never updating the repository, so the repository is wrong.
- Committing large unrelated changes together, which cannot be reviewed or reverted cleanly.
- Working straight on the main branch with no review.

### Key terms
- **Commit**: a saved set of changes with a message.
- **Branch**: a separate line of work that can be merged later.
- **Pull request**: a request to merge a branch, with a review of the difference.
- **Drift**: a device configuration that no longer matches the intended one.

## Lesson 5: Continuous validation

Writing a configuration as code only helps if it is checked. Continuous validation runs automatic tests every time something changes, and again on a schedule, so errors are found before and after a change rather than by users.

### Key ideas
- **Test before the change.** On every pull request a pipeline can run checks in order: file syntax (`yamllint`), playbook syntax (`ansible-playbook --syntax-check`), a style check (`ansible-lint`) and a dry run with `--check --diff`.
- **Test after the change.** Confirm the result on the device: the neighbour is up, the route is present, the service answers. A change that applied but broke traffic is a failed change.
- **Test on a lab first.** A virtual or lab copy of the network lets the pipeline apply the change somewhere harmless. Promote it to production only if the tests pass.
- **Detect drift on a schedule.** Run a check-mode job regularly. Any reported change means a device was altered outside the process, which is what the repository exists to prevent.
- **Keep the rollback ready.** Store the previous known-good configuration, and write the rollback step before the change, as Module 59 teaches.
- **Make results visible.** A failed pipeline should stop the merge or the rollout and tell a person.
- **Start small.** A few reliable checks that people trust are worth more than a large suite that is ignored.

### In practice
A minimal pipeline definition in the style of GitHub Actions, `.github/workflows/validate.yml`:

```yaml
name: validate-network
on: [pull_request]
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install ansible ansible-lint yamllint
      - run: yamllint .
      - run: ansible-playbook -i inventory.ini ntp.yml --syntax-check
      - run: ansible-lint
```

After a change, a post-check playbook can confirm the result:

```yaml
- name: Verify NTP is synchronised
  cisco.ios.ios_command:
    commands: show ntp status
  register: ntp
  failed_when: "'Clock is synchronized' not in ntp.stdout[0]"
```

A nightly drift job runs `ansible-playbook -i inventory.ini ntp.yml --check --diff`. If the output shows changes, a person investigates why a device differs from the repository.

### Common mistakes
- Checking only syntax, so a valid but wrong configuration still passes.
- Never testing the rollback.
- Letting the pipeline fail for weeks until nobody reads it.
- Applying changes to every device at once with no staged rollout.

### Key terms
- **Pipeline**: an automatic series of checks and steps that runs when code changes.
- **Linting**: automatic checking of files for errors and bad style.
- **Drift detection**: a scheduled comparison of devices against the intended configuration.
- **Post-change validation**: tests that confirm the network works after a change.
