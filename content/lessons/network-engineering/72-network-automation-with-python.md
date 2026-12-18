# Module 72: Network Automation with Python

Checking 50 switches by hand takes a day, and the person doing it will make a typo by switch 30. A script does the same check in minutes, the same way every time. This module teaches the Python an engineer needs, how to run commands on devices over SSH, how to turn output into data, and how to generate configurations from templates. Addresses, hostnames and credentials are invented examples. Commands are Cisco IOS unless marked otherwise, and the libraries are Netmiko, TextFSM and Jinja2.

## Lesson 1: Why automate networks

Automation is not about replacing the engineer. It is about moving repetitive, error-prone work from a person to a program that you can review and test.

### Key ideas
- **Manual work does not scale.** Logging in to every device to type the same command takes time that grows with each device added, and each login is a chance to make a mistake.
- **Automation gives consistency.** A script applies the same steps to every device, in the same order, and produces the same record each time.
- **Start with read-only tasks.** Collecting `show` output, auditing settings and backing up configurations cannot break anything. Build confidence there before you push changes.
- **Good candidates are frequent, rule-based and boring.** Examples: checking NTP and logging settings on every switch, listing unused ports, finding devices on old software, and building the same VLAN on many switches.
- **A script is a record.** It can be stored in version control, reviewed by a colleague and rerun. A set of commands typed from memory cannot.
- **Automation also speeds up mistakes.** A wrong command sent to 50 devices breaks 50 devices. This is why you test on one device first and follow your change process.

### In practice
Compare two ways to check that every switch has the right NTP server:

```text
Manual:    SSH to each switch, run "show running-config | include ntp server",
           read it, note the result in a spreadsheet. About 2 minutes each.

Scripted:  Loop over a list of switches, run the same command, compare the
           result with the standard, print only the switches that differ.
```

The script can run every week. Run by hand, the check tends to happen once and then be forgotten.

### Common mistakes
- Automating a process nobody has written down, so the script copies a bad habit.
- Starting with configuration changes instead of read-only checks.
- Running a new script against the whole network on the first try.
- Treating scripts as personal tools and not storing or reviewing them.

### Key terms
- **Automation**: using a program to perform network tasks that were done by hand.
- **Idempotent**: safe to run more than once, because the second run leaves the same end result as the first.
- **Read-only task**: a task that collects information and changes nothing.
- **Version control**: a system such as Git that records every change to a file.

## Lesson 2: Python basics for engineers

Python is the most common language for network automation because it is readable and has libraries for almost every device and protocol. You do not need to be a programmer; you need a small set of ideas.

### Key ideas
- **Variables hold values.** `hostname = "SW-A1"` stores text (a string). `vlan_id = 20` stores a number.
- **Lists hold many values.** `switches = ["SW-A1", "SW-A2", "SW-B1"]` is a list of devices.
- **Dictionaries hold labelled values.** `device = {"host": "192.0.2.11", "device_type": "cisco_ios"}` stores facts about one device by name. A list of dictionaries is a simple inventory.
- **Loops repeat work.** `for switch in switches:` runs the indented lines once for each item.
- **Conditions make decisions.** `if "ntp server" not in config:` runs code only when a check fails.
- **Functions package steps.** `def check_ntp(config):` lets you reuse the same check.
- **Indentation is part of the syntax.** Python uses four spaces to show what belongs inside a loop, condition or function.
- **Keep secrets out of scripts.** Read passwords from environment variables or a secrets store, never type them into a file you save in version control.

### In practice
A small script that checks a list of configuration lines:

```python
required = ["service password-encryption", "ntp server 192.0.2.123"]

def missing_lines(config_text):
    """Return the required lines that are not in the config."""
    return [line for line in required if line not in config_text]

sample = "hostname SW-A1\nservice password-encryption\n"
print(missing_lines(sample))
```

Running it prints `['ntp server 192.0.2.123']`, which is the line the sample config lacks. Install libraries in a virtual environment so one project does not disturb another:

```bash
python3 -m venv venv
source venv/bin/activate
pip install netmiko
```

### Common mistakes
- Mixing tabs and spaces, which makes Python stop with an indentation error.
- Hard-coding passwords in a script and committing it.
- Writing one long script with no functions, so nothing can be reused or tested.
- Installing packages system-wide instead of in a virtual environment.

### Key terms
- **String, list, dictionary**: Python's types for text, ordered collections and labelled values.
- **Function**: a named block of code you can call repeatedly.
- **Virtual environment**: an isolated set of Python packages for one project.
- **Library**: code written by others that you import and use, such as Netmiko.

## Lesson 3: Connect to devices over SSH

Network devices already accept SSH logins for engineers. A library lets your script log in the same way, send commands and read the reply.

### Key ideas
- **Prepare the device first.** The device needs SSH enabled and a login account. On Cisco IOS this means a hostname and domain name, an RSA key (`crypto key generate rsa`), `ip ssh version 2`, a local user and `transport input ssh` on the VTY lines.
- **Use a library that understands devices.** Paramiko is a general Python SSH library. Netmiko is built on it and handles device quirks such as prompts, paging and configuration mode for many vendors.
- **Tell the library what the device is.** Netmiko uses a `device_type` such as `cisco_ios`, `cisco_nxos` or `juniper_junos`.
- **Send show commands with `send_command`.** It sends the command, waits for the prompt and returns the output as text.
- **Send configuration with `send_config_set`.** It enters configuration mode, sends each line and leaves. Test it on a lab device first.
- **Handle failures.** Devices can be down, passwords can be wrong and connections can time out. Catch these errors so one failed switch does not stop the whole run.
- **Prefer keys or a secrets store.** Take the password from the environment (`os.environ`) or a vault. Verify host keys where your policy requires it.

### In practice
Collect the NTP status from a list of switches, and keep going when one is unreachable:

```python
import os
from netmiko import ConnectHandler
from netmiko.exceptions import NetmikoAuthenticationException, NetmikoTimeoutException

switches = ["192.0.2.11", "192.0.2.12", "192.0.2.13"]

for ip in switches:
    device = {
        "device_type": "cisco_ios",
        "host": ip,
        "username": os.environ["NET_USER"],
        "password": os.environ["NET_PASS"],
    }
    try:
        with ConnectHandler(**device) as conn:
            output = conn.send_command("show ntp status")
            print(ip, "->", output.splitlines()[0])
    except (NetmikoTimeoutException, NetmikoAuthenticationException) as err:
        print(ip, "FAILED:", err)
```

### Common mistakes
- Putting the password in the script.
- Letting one unreachable device crash the loop.
- Sending configuration commands to production before testing on a lab device.
- Forgetting to enable SSH and a login on the device, then blaming the script.

### Key terms
- **SSH**: Secure Shell, an encrypted protocol for remote command-line access.
- **Paramiko**: a Python library that implements SSH.
- **Netmiko**: a Python library that wraps Paramiko for network devices.
- **`device_type`**: the Netmiko setting that selects the vendor and operating system.

## Lesson 4: Parse command output

A device replies with text meant for people. To audit it, a script has to find the facts inside that text and turn them into data.

### Key ideas
- **Output is unstructured text.** Different commands, platforms and software versions format text differently, so searching for a word is fragile.
- **Simple parsing uses string methods and regular expressions.** `output.splitlines()` splits text into lines, and Python's `re` module matches patterns such as an IP address or a version number.
- **Templates parse whole tables.** TextFSM reads a template that describes a command's output and returns a list of dictionaries, one for each row. The ntc-templates project provides ready-made templates for many commands.
- **Netmiko can apply them.** `send_command("show ip interface brief", use_textfsm=True)` returns structured data when a template exists for that platform and command, and plain text when it does not. Check the type you got back.
- **Some devices can return structured data themselves.** Many platforms offer JSON output or an API, which is more reliable than parsing text. Use it where you can.
- **Compare against a standard.** Once output is data, the audit is a simple comparison: expected value against actual value, and a report of the differences.
- **Handle the unexpected.** Missing lines, a different software version or an empty reply should produce a clear message, not a crash.

### In practice
Find interfaces that are down on a switch:

```python
rows = conn.send_command("show ip interface brief", use_textfsm=True)

if isinstance(rows, str):
    print("No template for this command; parse the text instead")
else:
    for row in rows:
        if row["status"] != "up":
            print(row["interface"], row["status"], row["proto"])
```

For a single value, a regular expression is enough:

```python
import re
match = re.search(r"Version (\S+),", conn.send_command("show version"))
version = match.group(1) if match else "unknown"
```

Finish by writing the results to a CSV file or printing a table, so the audit is something a colleague can read.

### Common mistakes
- Assuming the output looks the same on every device and software version.
- Using `use_textfsm=True` and not noticing it returned a string.
- Crashing on `None` when a regular expression does not match.
- Reporting every device, so the real problems are lost in a long list.

### Key terms
- **Parsing**: turning text into structured data a program can use.
- **Regular expression**: a pattern language for matching text.
- **TextFSM**: a template-based parser for command-line output.
- **Structured data**: information in a fixed form such as a list of dictionaries, JSON or CSV.

## Lesson 5: Generate configurations from templates

Many devices need nearly the same configuration with a few different values. A template holds the fixed text once and fills in the differences from data.

### Key ideas
- **Separate the pattern from the data.** The template says what a configuration looks like. The data says what is different for each device.
- **Jinja2 is the common template language in Python.** `{{ hostname }}` inserts a value, `{% for %}` repeats a block and `{% if %}` includes text only when a condition holds. Ansible uses the same syntax.
- **Keep the data in a simple file.** YAML or JSON lists each device's values, so a person can edit it without touching the template.
- **Render, then review.** Rendering produces the final text. Read the output, or compare it with the current configuration, before sending anything.
- **Push in a controlled way.** Send the rendered lines with `send_config_set`, save the configuration, and verify with a `show` command. Start with one device.
- **Take a backup first.** Save `show running-config` before changing anything so you can restore it.
- **Use templates for standards.** A template makes the company standard for banners, logging and VLANs the only way to build a switch.

### In practice
A template for an access switch (`access.j2`):

```text
hostname {{ hostname }}
{% for vlan in vlans %}
vlan {{ vlan.id }}
 name {{ vlan.name }}
{% endfor %}
ntp server {{ ntp_server }}
```

The Python that fills it in:

```python
from jinja2 import Environment, FileSystemLoader

env = Environment(loader=FileSystemLoader("."), trim_blocks=True, lstrip_blocks=True)
template = env.get_template("access.j2")

data = {
    "hostname": "SW-A1",
    "ntp_server": "192.0.2.123",
    "vlans": [{"id": 10, "name": "STAFF"}, {"id": 20, "name": "SERVERS"}],
}
print(template.render(**data))
```

The output is plain configuration text that you can read, store, compare and then send.

### Common mistakes
- Pushing a rendered configuration without reading it.
- Putting secrets such as passwords in the template or data file you store in version control.
- Forgetting to back up the running configuration first.
- Building templates with values copied in, so they cannot be reused for the next device.

### Key terms
- **Template**: text with placeholders that are filled in from data.
- **Jinja2**: the Python template engine used for generating configurations.
- **Rendering**: filling a template with data to produce final text.
- **Source of truth**: the data that defines how each device should be configured.

## Lesson 6: Netmiko, Nornir and structured output parsing

Lessons 3 and 4 connected to devices one at a time and parsed text with your own code. Two additions make that practical at scale: Nornir runs a task on many devices in parallel, and a parser turns command output into structured data without hand-written regular expressions.

### Key ideas
- **Structured output.** A parser converts text such as `show ip interface brief` into a list of dictionaries with named fields (interface, address, status). Your code then reads `row["status"]` and not a position in a string.
- **TextFSM and ntc-templates.** Netmiko can parse output with TextFSM when you pass `use_textfsm=True` to `send_command`. It needs the `ntc-templates` package, which holds templates for many vendor commands. If no template matches the command, you get the raw text back, so always check the type of what you receive.
- **Other parsers.** Cisco's Genie library (`use_genie=True`) and the TTP library do the same job with different template styles. Devices with an API, such as NETCONF or a REST interface, return structured data directly and need no screen-scraping.
- **Nornir.** A Python automation framework. You describe your devices in an inventory (hosts, groups, credentials, platform), write tasks as ordinary Python functions, and Nornir runs them across many hosts at once with a pool of threads.
- **Plugins.** Nornir keeps connection code in plugins. `nornir_netmiko` provides tasks such as `netmiko_send_command` and `netmiko_send_config`, and `nornir_utils` provides helpers such as `print_result`.
- **Filtering.** Run a task on a subset, for example only hosts in the group `access` or at one site, before you run it everywhere.
- **Results and failures.** Each host returns its own result, and a host that fails does not stop the others. Check which hosts failed before you trust a report.
- **Safety.** Keep read-only checks and configuration changes in separate tasks. Test changes on a lab or a filtered group first, and keep credentials in the environment or a vault, not in the inventory files in your repository.

### In practice
First, structured output with Netmiko alone. This lists interfaces that are down:

```python
import os
from netmiko import ConnectHandler

device = {
    "device_type": "cisco_ios",
    "host": "192.0.2.11",
    "username": os.environ["NET_USER"],
    "password": os.environ["NET_PASS"],
}

with ConnectHandler(**device) as conn:
    rows = conn.send_command("show ip interface brief", use_textfsm=True)

if isinstance(rows, list):
    for row in rows:
        if row["status"] != "up":
            print(row["interface"], row["status"], row["proto"])
else:
    print("No template matched; raw output returned")
```

Now the same check across the whole inventory with Nornir. A `config.yaml` points to the inventory files (`hosts.yaml`, `groups.yaml`), and the task code looks like this:

```python
from nornir import InitNornir
from nornir_netmiko.tasks import netmiko_send_command
from nornir_utils.plugins.functions import print_result

nr = InitNornir(config_file="config.yaml")
access = nr.filter(site="branch1")

results = access.run(
    task=netmiko_send_command,
    command_string="show ip interface brief",
    use_textfsm=True,
)

print_result(results)

for host in results.failed_hosts:
    print("FAILED:", host)
```

The task runs on every matching host in parallel, `print_result` shows each host's output, and `results.failed_hosts` names the devices that could not be reached or logged into. The exact keyword arguments and module paths depend on the installed Nornir and plugin versions, so check the versions you have in your lab before copying examples from older tutorials.

### Common mistakes
- Assuming `use_textfsm=True` always returns a list. Without a matching template it returns plain text.
- Leaving credentials in the inventory files that are committed to version control.
- Running a configuration task on the whole inventory before testing it on one filtered host.
- Ignoring failed hosts, then reporting a network as healthy because the unreachable devices were missing from the report.
- Parsing the same output by hand when a maintained template already exists.

### Key terms
- **Structured data**: information in named fields, such as a list of dictionaries, that code can read reliably.
- **TextFSM**: a template-based parser that turns CLI text into structured records.
- **ntc-templates**: a community collection of TextFSM templates for network commands.
- **Nornir**: a Python framework that runs tasks against an inventory of devices in parallel.
- **Inventory**: the list of devices, their groups and their connection details.
