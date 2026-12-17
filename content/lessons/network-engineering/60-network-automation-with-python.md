# Module 60: Network Automation with Python

Checking 50 switches by hand means 50 logins, 50 sets of commands and a lot of copying and pasting, and the answers are wrong by the time you finish. A short Python script does the same work in minutes, the same way every time. This module teaches the basics: why teams automate, enough Python to be useful, connecting to devices over SSH, turning command output into data, and building configurations from templates. Addresses and device names are invented examples from private and documentation ranges. Commands are Cisco IOS unless marked otherwise, and the Python is Python 3.

## Lesson 1: Why automate networks

Automation does not replace network knowledge. It repeats what you already know how to do, without typos and without getting tired.

### Key ideas
- **Manual work does not scale.** Logging in to each device means time grows with every device you add. A script does the same task for 5 devices or 500.
- **Scripts are consistent.** A person doing the same change on 40 switches will eventually mistype one. A script applies the same lines everywhere.
- **Automate the repeated, boring, risky tasks first.** Good starting points are audits (read-only `show` commands), backups of running configurations, and gathering inventory such as model, software version and serial number.
- **Read before you write.** Start with scripts that only read. A script that changes devices can break many of them at once, so earn trust with read-only work first.
- **Keep scripts in version control.** Store them in a Git repository so changes are reviewed, dated and reversible. This links to the change process in Module 59.
- **Know the building blocks.** Python is the most common language for network automation. The libraries you will meet here are `paramiko` (SSH), `netmiko` (SSH for network devices), `textfsm` (parsing) and `jinja2` (templates).

### In practice
A manager asks, "Which switches still run the old software version?" By hand, you log in to each one and run `show version`. With a script, you loop over a list of hostnames, run that same command, pull out the version and print one line per device. The script takes minutes to write, and you keep it for the next audit.

### Common mistakes
- Starting with a script that changes configuration instead of one that only reads.
- Running a new script on every device at once. Test on one lab or low-risk device, then a small group, then everything.
- Putting passwords inside the script (see Lesson 3).
- Automating a task you do not understand manually. If you cannot do it by hand, you cannot check the script is right.

### Key terms
- **Automation**: letting software perform a repeatable task you would otherwise do by hand.
- **Idempotent**: safe to run more than once, because running it again leaves the device in the same state.
- **Version control**: a system such as Git that records every change to files.
- **Audit**: a check that compares what a device is configured with against what it should have.

## Lesson 2: Python basics for engineers

You do not need to be a programmer. A small part of Python covers most network scripts.

### Key ideas
- **Variables hold values.** `hostname = "SW-A1"` stores text (a string). `vlan_id = 20` stores a whole number.
- **Lists hold many values in order.** `devices = ["SW-A1", "SW-A2", "SW-A3"]` is a list of hostnames.
- **Dictionaries hold labelled values.** `device = {"host": "192.0.2.11", "username": "admin"}` stores values by name. Network data is often a list of dictionaries, one per device or interface.
- **Loops repeat work.** `for` runs the same lines for each item in a list.
- **Conditions make decisions.** `if` runs lines only when a test is true.
- **Indentation is the syntax.** Python uses a consistent indent (four spaces is the convention) to show which lines belong to a loop or condition.
- **Functions package a task.** `def` names a block of code you can call again with different inputs.
- **Use a virtual environment.** Install libraries into one with `python3 -m venv venv` and `pip install netmiko`, so projects do not interfere with each other.

### In practice
This script goes through a list of VLANs and reports any that are missing from a device. It does not connect to anything yet, so you can run it to practise:

```python
required_vlans = [10, 20, 30]
found_vlans = [10, 30, 99]

for vlan in required_vlans:
    if vlan in found_vlans:
        print(f"VLAN {vlan}: present")
    else:
        print(f"VLAN {vlan}: MISSING")
```

The output is `present` for 10 and 30, and `MISSING` for 20. The same pattern of "what should exist" compared with "what does exist" is the core of most audits.

### Common mistakes
- Mixing tabs and spaces. Python raises an `IndentationError`.
- Forgetting that a number and a string are different types: `"10"` is not `10`, which breaks comparisons.
- Writing everything in one long block instead of small functions.
- Ignoring error messages. The last line of a Python traceback says what went wrong, and the line above it says where.

### Key terms
- **String, integer, list, dictionary**: the basic data types for text, whole numbers, ordered collections and labelled collections.
- **Loop**: code that repeats for each item.
- **Function**: a named, reusable block of code.
- **Virtual environment**: an isolated set of installed libraries for one project.

## Lesson 3: Connect to devices over SSH

Scripts reach devices the same way you do: over SSH. Telnet sends everything in clear text and should not be used.

### Key ideas
- **SSH must be set up on the device first.** The device needs a hostname, a domain name, an RSA key, a local user or an AAA server, and SSH enabled on the VTY lines. Use SSH version 2.
- **Netmiko handles the awkward parts.** It is a Python library built on `paramiko` that knows how each vendor's command line behaves, such as the prompt, paging and configuration mode. You choose a `device_type`, for example `cisco_ios`.
- **`send_command` reads.** It sends one command and returns the output as text.
- **`send_config_set` writes.** It enters configuration mode, sends a list of lines and leaves. It does not save: you must save the configuration yourself, for example with `save_config()`.
- **Never store credentials in a script.** Read them from environment variables, a prompt (`getpass`), or a secrets manager. Never commit them to Git.
- **Handle failures.** A device can be unreachable, reject the login or time out. Catch the exceptions, log which device failed, and carry on with the others.
- **Prefer key-based authentication where you can.** It avoids passwords in scripts altogether.

### In practice
Device-side setup on a lab switch (Cisco IOS):

```text
hostname SW-A1
ip domain-name lab.example
crypto key generate rsa modulus 3072
ip ssh version 2
username automation privilege 15 secret <strong-password>
line vty 0 15
 login local
 transport input ssh
```

A read-only script, using the Python library `netmiko`:

```python
import os
from getpass import getpass
from netmiko import ConnectHandler
from netmiko.exceptions import NetmikoAuthenticationException, NetmikoTimeoutException

password = os.environ.get("NET_PASSWORD") or getpass("Password: ")

for host in ["192.0.2.11", "192.0.2.12"]:
    device = {
        "device_type": "cisco_ios",
        "host": host,
        "username": "automation",
        "password": password,
    }
    try:
        with ConnectHandler(**device) as conn:
            output = conn.send_command("show version")
            print(f"{host}: connected, {len(output)} characters returned")
    except (NetmikoTimeoutException, NetmikoAuthenticationException) as err:
        print(f"{host}: FAILED - {err}")
```

Using `with` closes the SSH session even if something goes wrong. If one host fails, the loop continues to the next.

### Common mistakes
- Hard-coding the password, then committing the file to Git.
- Forgetting to save the configuration (`write memory`) after a change, so the change disappears at the next reload.
- Wrong `device_type`, which causes prompt-matching timeouts.
- Sending changes to every device before testing on one.
- Disabling host key checking everywhere without understanding the risk.

### Key terms
- **SSH**: Secure Shell, an encrypted protocol for remote command lines (TCP port 22).
- **Netmiko**: a Python library for SSH connections to network devices.
- **`device_type`**: the setting that tells Netmiko which vendor's command line to expect.
- **VTY lines**: the virtual terminal lines a Cisco device uses for remote logins.

## Lesson 4: Parse command output

A `show` command returns text meant for a person. To compare, count or report, you first turn that text into data.

### Key ideas
- **Output is text, so extract the parts you need.** The first step is to split the output into lines and then into fields.
- **Simple searches work for simple jobs.** Python string methods such as `in`, `split()` and `startswith()` are enough to check whether a line exists.
- **Regular expressions find patterns.** The `re` module can pull a version number or an address from a line. Keep each pattern simple and test it against real output.
- **Use a parser for tables.** TextFSM, with the community `ntc-templates` collection, turns the output of many common commands into a list of dictionaries. In Netmiko, `send_command("show ip interface brief", use_textfsm=True)` returns that list when a template exists, and plain text when it does not, so always check the type.
- **Some devices can return structured data directly.** Many platforms offer NETCONF, RESTCONF or a JSON API, which avoids parsing text at all (see Module 61).
- **Output changes between software versions.** A parser that works today may fail after an upgrade, so test scripts after upgrades.

### In practice
Find every interface that is down on a switch, once the output has been parsed into a list of dictionaries:

```python
rows = conn.send_command("show ip interface brief", use_textfsm=True)

if isinstance(rows, str):
    raise RuntimeError("No template matched; output was not parsed")

for row in rows:
    if row["status"].lower() != "up":
        print(f"{row['interface']}: {row['status']}/{row['proto']}")
```

The field names (such as `interface`, `status` and `proto`) come from the template, so print one row to see the names before you rely on them. A regular expression version for the software version in `show version`:

```python
import re

match = re.search(r"Version (\S+),", output)
version = match.group(1) if match else "unknown"
```

Then write the results to a CSV file with Python's `csv` module so the team can open it in a spreadsheet.

### Common mistakes
- Assuming parsing worked. Always handle the case where nothing matched.
- Writing one huge regular expression nobody can read.
- Reading `use_textfsm=True` output as a list when it came back as a string.
- Ignoring blank lines and the trailing prompt in raw output.
- Comparing values of different types, for example the string `"10"` with the number `10`.

### Key terms
- **Parsing**: turning text into structured data.
- **Regular expression**: a pattern that matches text.
- **TextFSM**: a template-based tool for parsing semi-structured text into records.
- **ntc-templates**: a community collection of TextFSM templates for many network commands.

## Lesson 5: Generate configurations from templates

Many devices need almost the same configuration with a few values changed. A template keeps the shared part in one place and fills in the differences.

### Key ideas
- **Separate the template from the data.** The template holds the shape of the configuration. A data file (such as YAML or a Python dictionary) holds the values for each device.
- **Jinja2 is the usual tool.** Variables appear as `{{ name }}`, loops and conditions use `{% ... %}`.
- **Templates enforce standards.** Every access switch gets the same banner, logging and port settings, with only hostname, VLANs and addresses changing.
- **Review the output before you push it.** Render the configuration to a file first and read it, or compare it against the device's current configuration.
- **Check inputs.** Make sure VLAN IDs are in range and addresses are valid before they reach a template. Python's `ipaddress` module does this.
- **Keep both parts in version control.** Template and data changes then go through the normal change process.

### In practice
A Jinja2 template for an access switch:

```text
hostname {{ hostname }}
!
{% for vlan in vlans %}
vlan {{ vlan.id }}
 name {{ vlan.name }}
{% endfor %}
!
interface Vlan{{ mgmt_vlan }}
 ip address {{ mgmt_ip }} {{ mgmt_mask }}
```

Rendering it from Python:

```python
from jinja2 import Environment, FileSystemLoader

env = Environment(loader=FileSystemLoader("."), trim_blocks=True, lstrip_blocks=True)
template = env.get_template("access-switch.j2")

data = {
    "hostname": "SW-A1",
    "mgmt_vlan": 99,
    "mgmt_ip": "192.0.2.11",
    "mgmt_mask": "255.255.255.0",
    "vlans": [{"id": 10, "name": "USERS"}, {"id": 20, "name": "VOICE"}],
}

config_text = template.render(**data)
print(config_text)
```

Print the result and read it. When it looks right, split it into lines and send it to a lab device with `send_config_set(config_text.splitlines())`, then save the configuration.

### Common mistakes
- Putting values inside the template instead of the data, so each device needs its own copy of the template.
- Pushing generated configuration without reading it.
- Skipping input checks, so a mistyped mask or VLAN reaches a live device.
- Forgetting that a template only builds text. Applying it to a device is a separate, riskier step.

### Key terms
- **Template**: a configuration pattern with placeholders.
- **Jinja2**: a Python templating engine.
- **Rendering**: filling a template's placeholders with data.
- **Source of truth**: the single set of data from which configurations are built.
