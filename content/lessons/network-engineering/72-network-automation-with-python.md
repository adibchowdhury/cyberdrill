# Module 72: Network Automation with Python

Checking 50 switches by hand takes a day, and the person doing it will make a typo by switch 30. A script does the same check in minutes, the same way every time. This module teaches the Python an engineer needs, how to run commands on devices over SSH, how to turn output into data, and how to generate configurations from templates. Addresses, hostnames and credentials are invented examples. Commands are Cisco IOS unless marked otherwise, and the libraries are Netmiko, TextFSM, Nornir and Jinja2.

## Lesson 1: Why automate networks

Imagine you run the network for a company with 50 access switches, and the security team asks one question on Monday morning: "Does every switch point at our two internal time servers, and does every switch send logs to the log server?" Answering means opening a terminal session to each switch, typing a command, reading the reply and writing the result in a spreadsheet. At two minutes a switch that is over an hour and a half of dull, careful work, and by switch 30 your attention has drifted. You may skip one switch, misread another, or paste a result on the wrong row. Next month the security team asks again and you repeat the whole job. This lesson explains why that kind of work is the best place to start automating, and what automation does and does not change about your job.

### What automation means here

In this module, **automation** means writing a program that does network tasks you would otherwise do by hand: logging in to devices, running commands, reading the replies and applying changes. It does not mean a network that runs itself, and it does not replace the engineer. You still decide what the network should look like and what counts as correct. The program only carries out your decision faster and more consistently than you can.

The tool we use is **Python**, a general-purpose programming language that is easy to read and has ready-made libraries for talking to network devices. A **library** is code someone else wrote and published so you can use it in your own program. You will meet three: Netmiko for logging in, TextFSM for reading output, and Jinja2 for generating configuration.

### Why doing it by hand stops working

Manual work has two problems that grow with the size of the network. The first is time: the effort rises with every device you add, so a network that doubles in size doubles the work. The second is accuracy. A person typing the same command on device after device makes small mistakes, and they are hard to find later because nothing recorded what was typed. If the Monday check above is done by hand, nobody can tell next month which switches were checked, with what command, or what the answer was.

A program fixes both. It runs the same steps in the same order on every device, it takes about as long for 500 devices as for 50 (it just runs a little longer), and it can write down exactly what it found. Because the program is a text file, a colleague can read it before it runs and you can run it again next month without remembering anything.

### Which tasks to automate first

Not every task is a good candidate. The best ones are **frequent**, **rule-based** and **boring**. Frequent, because you earn back the time spent writing the script. Rule-based, because a program can only follow rules you can state clearly: "every switch must have `ntp server 192.0.2.123`" is a rule, and "the network feels slow" is not. Boring, because tedious tasks are where people make mistakes.

Start with **read-only tasks**, which collect information and change nothing: gathering `show` output, auditing settings, listing unused ports, finding devices that run old software, and saving a copy of every running configuration. A read-only script cannot take the network down, so you can learn on a real network without risk. Once you trust your scripts and your process, move on to changes such as building the same VLAN on many switches.

The Monday question above fits perfectly. The script loops over a list of switches, runs the same command on each, compares the reply with the standard, and prints only the switches that differ:

```text
Manual:    SSH to each switch, run "show running-config | include ntp server",
           read it, note the result in a spreadsheet. About 2 minutes each.

Scripted:  Loop over a list of switches, run the same command, compare the
           result with the standard, print only the switches that differ.
```

The script can run every week at no extra effort. By hand, the check tends to happen once and then be forgotten.

### Automation also speeds up mistakes

There is a catch. A program does exactly what it is told, and it does it everywhere at once. If you type a wrong command by hand you break one switch, and you notice. If a script sends a wrong command to 50 switches, you break 50 switches before you finish reading the first error. This is why good automation comes with habits: test on a lab device or one real device first, run read-only checks before changes, and follow your change process for anything that alters production, as described in module 71.

One idea helps here. A task is **idempotent** when running it twice leaves the same result as running it once. "Make sure VLAN 20 exists" is idempotent: the second run finds it already there and changes nothing. "Add a new VLAN every time you are called" is not. Scripts that are idempotent are safe to re-run after a failure halfway through, which will happen.

### A script is a record

The last benefit is easy to overlook. A script can be stored in **version control**, a system such as Git that keeps every version of a file and who changed it. A colleague can review the script before it touches the network, and in six months anyone can see what was run and why. A list of commands typed from memory leaves no trace of the same quality. For this reason many teams treat the script, and not the engineer's memory, as the documented way a task is done.

### In practice

- **A weekly audit.** You write down the standard once (two NTP servers, one syslog server, password encryption on). A script reads each switch and reports the ones that differ. The report is short, so the real problems are not lost in a long list.
- **A first change.** You want to rename a VLAN on 12 switches. You run the script on one lab switch, read the output, then on one production switch outside business hours, and only then on the rest, saving each device's configuration first.
- **A reality check.** Before you automate a process, run it by hand and write the steps down. If the steps are unclear, the script will copy that confusion at speed.

### Common mistakes

- Automating a process nobody has written down, so the script copies a bad habit.
- Starting with configuration changes instead of read-only checks.
- Running a new script against the whole network on the first try.
- Treating scripts as personal tools and not storing or reviewing them.

### Key ideas

- **Manual work does not scale.** Time and mistakes grow with every device added.
- **Automation gives consistency.** The same steps run in the same order on every device and leave a record.
- **Start read-only.** Collecting and auditing cannot break anything.
- **Good candidates are frequent, rule-based and boring.**
- **A script is a record.** It can be reviewed, stored and rerun.
- **Automation also speeds up mistakes.** Test on one device first and follow change control.

### Key terms

- **Automation**: using a program to perform network tasks that were done by hand.
- **Python**: a general-purpose programming language widely used for network automation.
- **Library**: code written by others that you import and use in your own program.
- **Idempotent**: safe to run more than once, because the second run leaves the same end result as the first.
- **Read-only task**: a task that collects information and changes nothing.
- **Version control**: a system such as Git that records every change to a file.

## Lesson 2: Python basics for engineers

You do not need to become a software developer to automate a network. A small set of Python ideas covers most network scripts: storing values, grouping them, repeating work, making decisions and reusing steps. This lesson teaches those ideas using a running example: a list of switches that must each be checked for two required configuration lines. By the end you will be able to read and write a short script of the kind you will use for the rest of the module.

### Variables and basic types

A **variable** is a name attached to a value, so you can use the value later. You create one by writing the name, an equals sign and the value:

```python
hostname = "SW-A1"
vlan_id = 20
is_core = False
```

Here `hostname` holds text, which Python calls a **string** and writes between quotes. `vlan_id` holds a whole number, and `is_core` holds `True` or `False`. The difference between text and numbers matters. `"20"` in quotes is text and `20` is a number, and Python will not add them together. Output from a device is always text, so when you need a number from it you convert it, for example `int("20")`.

### Lists and dictionaries

Real tasks involve many items. A **list** holds several values in order, written between square brackets:

```python
switches = ["SW-A1", "SW-A2", "SW-B1"]
```

A **dictionary** holds labelled values, written between curly brackets as `name: value` pairs. It is the natural way to describe one device:

```python
device = {"host": "192.0.2.11", "device_type": "cisco_ios", "site": "branch1"}
print(device["host"])      # 192.0.2.11
```

You look a value up by its label, here `"host"`, instead of by position. A list of dictionaries is a simple device inventory, with one dictionary per device. You will see this shape again when parsed command output arrives as a list of dictionaries in lesson 4.

### Loops and conditions

A **loop** repeats work for each item in a list. This is where a script beats a person:

```python
for switch in switches:
    print("Checking", switch)
```

The line `for switch in switches:` runs the lines under it once for each item, with `switch` holding the current one. A **condition** makes a decision. It runs code only when a test is true:

```python
if "ntp server" not in config:
    print("NTP is missing")
```

The words `in` and `not in` test whether one piece of text appears inside another. Together, loops and conditions give you the pattern behind almost every audit: for each device, get its configuration, and if a rule fails, report it.

### Indentation is part of the language

Python uses indentation, the spaces at the start of a line, to show which lines belong to a loop, condition or function. The standard is four spaces. In the loop above, the `print` line is indented, so it is inside the loop. If you un-indent it, it runs once after the loop instead. Mixing tabs and spaces in one file makes Python stop with an `IndentationError`, so set your editor to insert spaces. The error message names the line, which is where to look first: a line that is indented one space too far or too few is the usual cause.

### Functions

A **function** is a named block of steps you can call whenever you need them, so you write the logic once. You define it with `def`, give it inputs in brackets and return an answer:

```python
required = ["service password-encryption", "ntp server 192.0.2.123"]

def missing_lines(config_text):
    """Return the required lines that are not in the config."""
    return [line for line in required if line not in config_text]
```

The one-line expression inside the brackets is a **list comprehension**: it builds a new list from the lines in `required` that fail the test. Read it as "give me each line from required, if the line is not in the configuration". Now the check can be called on any configuration:

```python
sample = "hostname SW-A1\nservice password-encryption\n"
print(missing_lines(sample))
```

This prints `['ntp server 192.0.2.123']`, the one required line the sample lacks. Because the logic lives in a function, you can test it on sample text before pointing it at a real device, which is exactly the safe habit lesson 1 recommended.

### Libraries and virtual environments

You rarely write everything yourself. You install a library with `pip`, Python's package installer, and use it with `import`. Installing everything system-wide quickly causes trouble, because two projects may need different versions of the same library. A **virtual environment** solves this by giving each project its own private set of packages. Python includes the tool to create one:

```bash
python3 -m venv venv
source venv/bin/activate
pip install netmiko
```

The first line creates a folder called `venv`. The second **activates** it, so that `python` and `pip` now use that folder (on Windows the activation file is `venv\Scripts\activate`). The third installs Netmiko into it only. Activate the environment each time you open a new terminal for the project.

### Keeping secrets out of scripts

One rule matters more than the rest. Never type a password into a script. A script is saved in files, copied to colleagues and often stored in version control, where an old password stays in the history even after you delete it. Read secrets at run time instead, from an **environment variable** (a value set in your terminal session) or from a secrets store such as a vault:

```python
import os
password = os.environ["NET_PASS"]
```

If `NET_PASS` is not set, Python stops with a `KeyError` that names the missing variable, which is a clear failure and better than quietly using nothing.

### In practice

- **Check a configuration text.** You paste a saved configuration into a string, call `missing_lines`, and see the missing lines before ever touching a device.
- **Describe your devices once.** You write a list of dictionaries, one per switch, with host, site and device type. Later lessons loop over it.
- **Start every project the same way.** Create a folder, run `python3 -m venv venv`, activate it, install the libraries you need, and keep a note of them so a colleague can repeat the steps.

### Common mistakes

- Mixing tabs and spaces, which makes Python stop with an indentation error.
- Hard-coding passwords in a script and committing it.
- Writing one long script with no functions, so nothing can be reused or tested.
- Installing packages system-wide instead of in a virtual environment.
- Comparing text to a number, such as `"20" == 20`, which is never true.

### Key ideas

- **Variables hold values**, and strings and numbers are different types.
- **Lists hold many values and dictionaries hold labelled values.** A list of dictionaries is a simple inventory.
- **Loops repeat work and conditions make decisions.**
- **Indentation is syntax.** Use four spaces.
- **Functions package steps** so you write and test logic once.
- **Use a virtual environment** for each project, and keep secrets out of files.

### Key terms

- **Variable**: a name attached to a value.
- **String, list, dictionary**: Python's types for text, ordered collections and labelled values.
- **Loop**: code that repeats for each item.
- **Function**: a named block of code you can call repeatedly.
- **Virtual environment**: an isolated set of Python packages for one project.
- **Environment variable**: a named value set in your terminal session, used to pass secrets to a program.

## Lesson 3: Connect to devices over SSH

Your switches already accept SSH logins from engineers: you open a terminal, type a username and password and get a prompt. A script has to do exactly the same, with no human to type. This lesson covers preparing a device for SSH, using Netmiko to log in and send commands from Python, and making the script survive the devices that will not cooperate. The running example is the Monday check from lesson 1: ask three switches for their NTP status.

### Preparing the device

A script cannot log in to a device that has no SSH service. On Cisco IOS, enabling it takes a few lines. The device needs a hostname and a domain name, because the encryption key is built from them, then an RSA key, then a local account and a line configuration that allows SSH:

```text
hostname SW-A1
ip domain-name example.net
crypto key generate rsa modulus 2048
ip ssh version 2
username netauto privilege 15 secret <password>
line vty 0 15
 login local
 transport input ssh
```

`crypto key generate rsa` creates the key pair that SSH uses to prove the device's identity and encrypt the session. `ip ssh version 2` refuses the older, weaker SSH version 1. `login local` tells the VTY lines (the virtual terminal lines that remote sessions use) to check the local username list, and `transport input ssh` allows SSH and refuses Telnet. Many teams give automation its own account, such as `netauto` above, so its logins are easy to find in logs and its permissions can be limited.

### Why a network-aware library

Python has a general SSH library called **Paramiko**. It can log in and send text, but a network device is not an ordinary server. It shows a prompt such as `SW-A1#`, pauses long output with `--More--`, and needs a mode change before it accepts configuration. Handling those details yourself with Paramiko is slow and fragile. **Netmiko**, written on top of Paramiko, already knows how each major vendor's command line behaves. It waits for the prompt, turns off paging, enters and leaves configuration mode, and returns the output as text. Install it in your virtual environment with `pip install netmiko`.

### Describing the device and connecting

Netmiko needs to know what kind of device it is talking to, because prompts and modes differ by vendor. You pass a dictionary of connection details. The key setting is `device_type`, for example `cisco_ios`, `cisco_nxos` or `juniper_junos`:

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
    print(conn.find_prompt())
```

`ConnectHandler(**device)` unpacks the dictionary into named arguments and opens the SSH session. Using it in a `with` block means the session is closed automatically when the block ends, even if an error happens inside. `find_prompt()` returns the device's current prompt, such as `SW-A1#`, which is a quick way to confirm the login worked.

### Sending commands

Netmiko has two main methods. **`send_command`** sends one show command, waits until the prompt returns, and returns everything printed as one string:

```python
output = conn.send_command("show ntp status")
print(output)
```

If a command prints a great deal of output, the default wait may be too short and Netmiko raises a timeout error. Pass a larger `read_timeout`, for example `send_command("show tech-support", read_timeout=120)`.

**`send_config_set`** sends configuration. You give it a list of lines. It enters configuration mode, sends each line in order, and leaves again:

```python
conn.send_config_set(["ntp server 192.0.2.123", "ntp server 192.0.2.124"])
conn.save_config()
```

Notice that `send_config_set` changes only the running configuration. It does not save to startup, so you call `save_config()` to do that, once you have checked the result. Treat this method as a tool for a lab or a small, reviewed change. Never aim a new configuration script at production first.

### Surviving failure

Across 50 switches, some will fail: one is being rebooted, one has a changed password, one sits behind a link that is down. If an error stops the script, you learn nothing about the other 49. Python's `try` and `except` let you catch a named error, record it and carry on. Netmiko raises `NetmikoTimeoutException` when it cannot reach the device and `NetmikoAuthenticationException` when the login is refused:

```python
from netmiko.exceptions import NetmikoAuthenticationException, NetmikoTimeoutException

switches = ["192.0.2.11", "192.0.2.12", "192.0.2.13"]

for ip in switches:
    device["host"] = ip
    try:
        with ConnectHandler(**device) as conn:
            first_line = conn.send_command("show ntp status").splitlines()[0]
            print(ip, "->", first_line)
    except (NetmikoTimeoutException, NetmikoAuthenticationException) as err:
        print(ip, "FAILED:", err)
```

A typical run prints `192.0.2.11 -> Clock is synchronized, stratum 3, reference is 192.0.2.123`, then the same for the others, and a `FAILED:` line for any switch it could not reach. The report now says which devices answered and which did not, and that is itself useful information.

When a login fails, check the device before you blame the script: is SSH enabled, does the account exist, does the VTY line allow SSH, and can you log in by hand from the same computer?

### Passwords and host keys

Take credentials from the environment or a vault, as in lesson 2, and use an account with only the permissions the script needs. A read-only audit does not need a privilege-15 account if the device can give a lower account the `show` commands. Where your security policy requires it, verify the device's SSH host key, so the script cannot be tricked into logging in to an impostor. Also remember that a script logs in without anyone watching, so a mistake in its account's permissions is not noticed until something goes wrong. Review what the account can do the way you would for a new engineer.

### In practice

- **NTP audit across switches.** The loop above collects `show ntp status` from each switch and prints one line each. You add a check for "synchronized" and print only the switches where it is missing.
- **Backup.** `send_command("show running-config")` returns the whole configuration, which you write to a file named after the switch and the date.
- **A failed login.** One switch prints `FAILED: Authentication failed`. You log in by hand, find the account was removed, and fix the device, not the script.

### Common mistakes

- Putting the password in the script.
- Letting one unreachable device crash the loop.
- Sending configuration commands to production before testing on a lab device.
- Forgetting to enable SSH and a login on the device, then blaming the script.
- Assuming `send_config_set` saves the configuration. It does not.

### Key ideas

- **Prepare the device**: hostname, domain name, RSA key, SSH version 2, a local account and SSH on the VTY lines.
- **Netmiko handles device quirks** that plain Paramiko leaves to you, and `device_type` selects the vendor.
- **`send_command` reads and `send_config_set` changes.** Save separately, and only after checking.
- **Catch failures per device** so one bad switch does not end the run.
- **Credentials come from the environment or a vault**, never from the script.

### Key terms

- **SSH**: Secure Shell, an encrypted protocol for remote command-line access.
- **Paramiko**: a Python library that implements SSH.
- **Netmiko**: a Python library that wraps Paramiko for network devices.
- **`device_type`**: the Netmiko setting that selects the vendor and operating system.
- **VTY lines**: the virtual terminal lines that remote logins use.
- **Exception**: an error that Python raises, which a `try` and `except` block can catch.

## Lesson 4: Parse command output

When your script runs `show ip interface brief`, the device replies with a block of text laid out for a human to read. A program cannot "look at" text as you do. To audit it, the script has to find the facts inside the text and turn them into data it can compare. This lesson teaches three ways to do that, from simplest to most reliable, using one example: find every interface that is not up on a switch.

### Why text output is awkward

Device output is **unstructured text**: characters in columns that line up for the eye, with no markers that say where one field ends. The same command can look different on another platform or software version, with extra columns, different wording or a different header. A script that works by searching for a word, or by counting characters, can break the day a software upgrade moves a column. Turning the text into **structured data** (named fields in a list, a dictionary or a table) makes the rest of the script simple and sturdy.

### Method 1: string methods

For a quick check, Python's string tools are enough. `output.splitlines()` breaks text into a list of lines, and `line.split()` breaks a line into words by whitespace. Suppose `show ip interface brief` returns:

```text
Interface              IP-Address      OK? Method Status                Protocol
Vlan10                 192.0.2.1       YES manual up                    up
GigabitEthernet1/0/1   unassigned      YES unset  up                    up
GigabitEthernet1/0/2   unassigned      YES unset  down                  down
```

You could loop over the lines, split each one, and read the first word as the interface name and the last as the protocol state. This works until a status such as `administratively down` appears, which is two words and shifts every position. Position-based parsing is the fragile approach, so use it for one-off jobs only.

### Method 2: regular expressions

A **regular expression** is a pattern that describes the shape of text you want to find. Python's `re` module uses them. When you need a single value from a long reply, such as the software version, a pattern is ideal:

```python
import re

text = conn.send_command("show version")
match = re.search(r"Version (\S+),", text)
version = match.group(1) if match else "unknown"
```

`re.search` scans the text for a place where the pattern matches. In the pattern, `Version ` is literal text, `\S+` means "one or more non-space characters", and the brackets capture that part so `match.group(1)` returns it. On a line such as `Cisco IOS Software, ... Version 15.2(7)E3, RELEASE SOFTWARE`, the captured value is `15.2(7)E3`. Notice the check `if match else "unknown"`. When the pattern does not match (a different platform, or an empty reply), `re.search` returns `None`, and calling `.group(1)` on `None` would crash the script.

### Method 3: templates that parse whole tables

Regular expressions become a burden when you want every row of a table. **TextFSM** solves this with a **template**, a small file that describes the layout of one command's output: which fields exist and how to recognise each line. The parser reads the output through the template and returns a list of dictionaries, one per row. Writing templates is a skill of its own, but you rarely need to, because the **ntc-templates** project (maintained by Network to Code) publishes ready-made templates for hundreds of commands across many vendors.

Netmiko can apply them for you. Pass `use_textfsm=True` and a command with a template returns data, not text:

```python
rows = conn.send_command("show ip interface brief", use_textfsm=True)
```

The result for the example above is a list like this, shown in a shortened form:

```python
[
  {"interface": "Vlan10", "ip_address": "192.0.2.1", "status": "up", "proto": "up"},
  {"interface": "GigabitEthernet1/0/2", "ip_address": "unassigned", "status": "down", "proto": "down"},
]
```

Now your code reads fields by name, not by position, and `administratively down` is simply the value of `status`. The field names come from the template, so look at the output once in your lab to confirm the names for your command and version of the templates before you rely on them.

### A trap: the result may not be a list

There is one behaviour of `use_textfsm=True` that catches almost every beginner. If no template matches the command on that platform, Netmiko does not raise an error. It quietly returns the raw text instead, which is a string, and a script that loops over it as if it were rows will misbehave in a confusing way: looping over a string gives you single characters. The same happens when a template exists but the output does not parse into any rows. If you would rather have an error, pass `raise_parsing_error=True` to `send_command`, and Netmiko raises `NetmikoParsingException` instead. Otherwise, always check what you got back:

```python
rows = conn.send_command("show ip interface brief", use_textfsm=True)

if isinstance(rows, str):
    print("No template for this command; parse the text instead")
else:
    for row in rows:
        if row["status"] != "up":
            print(row["interface"], row["status"], row["proto"])
```

### Better still: ask for structured data

Parsing text is a workaround for devices that only speak to humans. Many platforms can return **JSON** or XML directly, either by adding `| json` to a command (on Cisco NX-OS, for example) or through an API such as NETCONF or a REST interface. That data is meant for programs and does not change with cosmetic differences in text. Where you have the choice, use it. Module 73 covers APIs. Even then, keep the habit of checking the type of what you received before you use it, because an API can also return an error message in place of the data you asked for.

### From data to an audit

Once output is data, an audit is a comparison: the expected value against the actual value, and a report of the differences. Print only exceptions, such as "SW-A2: Gi1/0/2 is down and not on the spare list". Write the results to a CSV file with Python's `csv` module, or print a table, so a colleague can open the audit without running anything. Also decide what the script does with the unexpected, such as an empty reply, a missing line or an unfamiliar software version. It should print a clear message about that device and continue.

### In practice

- **Find down ports.** The loop above lists every interface whose status is not `up`. You compare that list with the ports that should be in use and report the difference.
- **Software inventory.** The `re.search` example runs on every switch and builds a table of hostname and version, which shows which devices are on old software.
- **A template gap.** A new platform returns a string from `use_textfsm=True`. The script prints "No template" for that device and carries on, and you either find a template or write a regular expression for it.

### Common mistakes

- Assuming the output looks the same on every device and software version.
- Using `use_textfsm=True` and not noticing it returned a string.
- Crashing on `None` when a regular expression does not match.
- Reporting every device, so the real problems are lost in a long list.
- Parsing text by character position, which breaks as soon as a column moves.

### Key ideas

- **Device output is text for humans**, so a program must parse it before it can compare it.
- **String methods suit quick jobs; regular expressions suit single values.**
- **Templates parse whole tables.** TextFSM with ntc-templates returns a list of dictionaries.
- **Check the type you get back**, because a missing template returns plain text.
- **Prefer JSON or an API** when the device offers one.
- **An audit is expected against actual**, reporting only the differences.

### Key terms

- **Parsing**: turning text into structured data a program can use.
- **Regular expression**: a pattern language for matching text.
- **TextFSM**: a template-based parser for command-line output.
- **ntc-templates**: a community collection of ready-made TextFSM templates for network commands.
- **Structured data**: information in a fixed form such as a list of dictionaries, JSON or CSV.
- **JSON**: a text format for structured data that programs read easily.

## Lesson 5: Generate configurations from templates

Suppose you must build 12 new access switches. They share almost everything: the same banner, logging, NTP servers and VLAN names. Only a few things differ: the hostname, the management address and which VLANs each switch needs. Typing each configuration by hand, or copying one and editing it, invites mistakes, such as a hostname left from the last switch. A **template** keeps the fixed text in one place and fills in the differences from data. This lesson shows how to build and use one with Jinja2. The approach also changes how you think about a configuration: instead of a file you edit for each switch, it becomes the output of a process you can repeat and check. By the end you will be able to write a template with a loop and a condition, keep device values in a data file, render the result with Python and review it before anything is sent to a device. The sections follow the order you would work in: the idea, the syntax, the data, the rendering, the review and the push.

### Separate the pattern from the data

The idea behind templating is to split a configuration into two parts. The **template** is the pattern: the text that is the same on every device, with placeholders where values go. The **data** is the list of values that differ for each device. Combine one template with one device's data and you get that device's complete configuration. Change the template once and every device built from it changes with it, which makes the template the one place where your company standard for banners, logging or VLANs lives.

The data that says how each device should be configured is often called the **source of truth**. Module 74 returns to it. For now, think of it as a file you maintain carefully.

### Jinja2 syntax

**Jinja2** is the template language most Python network tools use, and Ansible uses the same syntax. Three pieces cover most needs:

- `{{ hostname }}` inserts the value of a variable.
- `{% for vlan in vlans %} ... {% endfor %}` repeats a block for each item in a list.
- `{% if condition %} ... {% endif %}` includes text only when the condition is true.

Here is a template for an access switch. Save it as `access.j2`:

```text
hostname {{ hostname }}
{% for vlan in vlans %}
vlan {{ vlan.id }}
 name {{ vlan.name }}
{% endfor %}
ntp server {{ ntp_server }}
{% if is_stack %}
switch 1 priority 15
{% endif %}
```

`vlan.id` reads the `id` field of one item in the list. The last block adds a line only for switches that are part of a stack. Notice that the template contains nothing specific to one switch. The hostname, NTP server, VLAN list and stack flag all come from outside, which is what lets the same file build every switch you own. When you find yourself typing a real value into a template, ask whether it should be a variable instead, because a template with values copied in can only ever build one device.

### The data file

Keep each device's values in a simple file that a person can edit without touching the template. **YAML** is a popular choice because it is easy to read: it uses indentation to show structure, a dash for each item in a list, and `name: value` for each setting. A colleague who has never programmed can open it and see what SW-A1 is supposed to look like. JSON works equally well, and the choice usually follows what the rest of your tools use. Save this as `sw-a1.yaml`:

```yaml
hostname: SW-A1
ntp_server: 192.0.2.123
is_stack: false
vlans:
  - {id: 10, name: STAFF}
  - {id: 20, name: SERVERS}
```

### Rendering

**Rendering** means filling the template with data to produce the final text. The Python is short. It uses the PyYAML library (`pip install pyyaml jinja2`) to read the data:

```python
import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined

env = Environment(
    loader=FileSystemLoader("."),
    trim_blocks=True,
    lstrip_blocks=True,
    undefined=StrictUndefined,
)
template = env.get_template("access.j2")

with open("sw-a1.yaml") as f:
    data = yaml.safe_load(f)

print(template.render(**data))
```

Two options in the environment save you trouble. `trim_blocks` and `lstrip_blocks` remove the blank lines and spaces that the `{% ... %}` lines would otherwise leave in the output, so the result is clean configuration text. `StrictUndefined` makes Jinja2 raise an error when the template uses a variable that the data does not contain. Without it, a missing value is silently replaced by nothing, and you get a line such as `ntp server ` that is invalid or, worse, quietly wrong. `yaml.safe_load` is the safe way to read a YAML file, since it only builds plain data.

The output is plain configuration:

```text
hostname SW-A1
vlan 10
 name STAFF
vlan 20
 name SERVERS
ntp server 192.0.2.123
```

### Review before you send

Rendering produces text, and nothing has touched a device yet. That gap is valuable. Read the output, or compare it with the device's current configuration using Python's `difflib` or a diff tool, before you send anything. A mistake you find in text costs nothing. The same mistake found on a production switch costs an outage. For a new switch, compare against a similar switch that already works and check the hostname, the address and the VLAN numbers by eye. For an existing switch, ask what the rendered text would change, and whether anything on the device is not covered by the template and would be left behind.

### Pushing in a controlled way

When you are ready to apply, work in this order. First, save a backup of the device's `show running-config`, so you can restore it. Second, send the rendered lines with `send_config_set`, splitting the text into lines first (`rendered.splitlines()`). Third, verify with a `show` command, for example confirming the VLANs now exist. Fourth, save the configuration. Run on one device first and only then widen. For a brand-new switch with an empty configuration, the risk is low. For an existing device, remember that a template only adds lines. It does not remove lines already on the device, so a rendered configuration does not necessarily match what is running.

### In practice

- **A new branch office.** One template, six switches, six small YAML files. The renders are read by a colleague and applied one at a time.
- **A standard change.** The security team changes the NTP servers. You edit one line in the template, re-render every device, compare each result with the running configuration and push only the lines that differ.
- **A missing variable.** A data file lacks `ntp_server`. With `StrictUndefined`, rendering stops with an error naming the variable, before any device is touched.

### Common mistakes

- Pushing a rendered configuration without reading it.
- Putting secrets such as passwords in the template or data file you store in version control.
- Forgetting to back up the running configuration first.
- Building templates with values copied in, so they cannot be reused for the next device.
- Leaving out `StrictUndefined`, so a missing variable becomes an empty value.

### Key ideas

- **The template is the pattern and the data is the difference.**
- **Jinja2 uses `{{ }}` for values, `{% for %}` for repetition and `{% if %}` for conditions.**
- **Keep data in YAML or JSON** that a person can edit.
- **Render, then review.** Read or compare the output before sending anything.
- **Back up, push to one device, verify and save.**
- **Templates standardise** banners, logging and VLANs across the network.

### Key terms

- **Template**: text with placeholders that are filled in from data.
- **Jinja2**: the Python template engine used for generating configurations.
- **Rendering**: filling a template with data to produce final text.
- **YAML**: a human-readable text format for structured data.
- **Source of truth**: the data that defines how each device should be configured.

## Lesson 6: Netmiko, Nornir and structured output parsing

The scripts in lessons 3 and 4 connect to one device at a time in a loop. That is fine for ten switches and slow for five hundred, because each login waits for the one before. The inventory of devices is also typed into the script, which becomes hard to maintain. This lesson adds **Nornir**, a Python framework that holds your inventory in files and runs a task on many devices in parallel. It also gathers the parsing options from lesson 4 so you can choose between them. The running example is a site-wide interface check on every switch at the site `branch1`.

### What Nornir adds

Nornir is not a replacement for Netmiko. It sits above it. Nornir's job is organisation: it knows which devices exist, which belong to which group, which credentials and platform each uses, and how to run your function on a chosen set of them at the same time. Netmiko still does the SSH work, through the `nornir_netmiko` plugin. The pieces are:

- An **inventory**: the list of hosts and groups with their connection details and your own facts about each (site, role).
- **Tasks**: ordinary Python functions that do work on one host. Nornir runs a task for every selected host, using a pool of threads so many hosts run at once.
- **Results**: what each task returned, kept per host.

This split is useful because each part changes for a different reason. You add a switch by editing the inventory, you add a check by writing a task, and you move to a different device vendor by changing a plugin or the platform setting.

Install the pieces with `pip install nornir nornir-netmiko nornir-utils` in your virtual environment.

### The inventory

Nornir's default inventory plugin reads three YAML files. The **hosts file** has one entry per device:

```yaml
sw-a1:
  hostname: 192.0.2.11
  platform: cisco_ios
  groups:
    - access
  data:
    site: branch1
    role: access

sw-a2:
  hostname: 192.0.2.12
  platform: cisco_ios
  groups:
    - access
  data:
    site: branch1
    role: access
```

`hostname` is the address Nornir connects to, `platform` tells the Netmiko plugin the device type, `groups` names the groups the host belongs to, and `data` holds any facts you choose. The **groups file** has the same layout, so settings shared by many hosts are written once. The **defaults file** applies to everything. A small `config.yaml` tells Nornir where the files are:

```yaml
inventory:
  plugin: SimpleInventory
  options:
    host_file: "inventory/hosts.yaml"
    group_file: "inventory/groups.yaml"
    defaults_file: "inventory/defaults.yaml"
```

Do not write passwords in these files if they are stored in version control. Set the credentials in the script, from the environment, as the next example shows.

### Running a task on many hosts

Here is the whole script. It keeps credentials out of the files, selects the hosts at one site, runs a command on all of them in parallel and prints what came back:

```python
import os
from nornir import InitNornir
from nornir_netmiko.tasks import netmiko_send_command
from nornir_utils.plugins.functions import print_result

nr = InitNornir(config_file="config.yaml")
nr.inventory.defaults.username = os.environ["NET_USER"]
nr.inventory.defaults.password = os.environ["NET_PASS"]

branch1 = nr.filter(site="branch1")

results = branch1.run(
    task=netmiko_send_command,
    command_string="show ip interface brief",
    use_textfsm=True,
)

print_result(results)

for host in results.failed_hosts:
    print("FAILED:", host)
```

Follow it from the top. `InitNornir` reads the configuration and builds the inventory. Assigning to `nr.inventory.defaults` gives every host the same login without writing it in a file. `nr.filter(site="branch1")` returns a new Nornir object that contains only the hosts whose `data` has `site: branch1`. This is how you aim a task at a subset: a site, a role or a single host. Running a task on the filtered object leaves the rest of the inventory alone.

`run` calls the task on each selected host. `netmiko_send_command` is a ready-made task from the plugin, and the extra arguments are passed to Netmiko, so `use_textfsm=True` works just as in lesson 4. `print_result` prints each host's output, and `results.failed_hosts` lists the hosts where the task raised an error, such as a timeout or a refused login. Nornir does not stop when one host fails: it records the failure and continues with the others.

### Writing your own task

A task is a function that takes the host's task object and returns a `Result`. You can call a plugin task from inside it and process the output:

```python
from nornir.core.task import Result

def down_interfaces(task):
    reply = task.run(
        task=netmiko_send_command,
        command_string="show ip interface brief",
        use_textfsm=True,
    )
    rows = reply.result
    if isinstance(rows, str):
        return Result(host=task.host, result="no template", failed=True)
    down = [r["interface"] for r in rows if r["status"] != "up"]
    return Result(host=task.host, result=down)
```

Run it the same way: `branch1.run(task=down_interfaces)`. Each host now returns its own list of down interfaces. Marking `failed=True` when no template matches means a host you could not read shows up in `failed_hosts`, instead of silently looking healthy. This is the design to copy: a task should say clearly when it could not do its job, because a script that reports nothing for a device looks the same as a script that found nothing wrong. The first argument to your function is always the task object for the host currently being processed, and `task.host` is how you reach that host's name and data.

### Choosing how to parse

You now have several ways to get structured data, so choose by what the device offers. If it can return JSON or has an API such as NETCONF or a REST interface, use that, because it needs no screen-scraping. Otherwise use TextFSM with ntc-templates through `use_textfsm=True`. Cisco's Genie parsers (`use_genie=True`) and the TTP library do the same job with different template styles, and you may meet them in other teams' scripts. A maintained template beats a regular expression you write yourself, because someone else keeps it working when output formats change. Fall back to regular expressions only for a single value or an unsupported command.

### Safety at scale

Parallel automation multiplies power and risk, so add safeguards. Keep read-only tasks and configuration tasks in separate functions, so nobody runs a change by accident. Run any new task on a lab or on one filtered host before the whole inventory. Always read the failed hosts: a report that is missing five unreachable switches describes a healthy-looking network that may not be. By default Nornir does not raise an error when a host fails (this is the `raise_on_error` setting), so the check is your job. Finally, keep credentials in the environment or a vault and the inventory files free of secrets.

### In practice

- **A site audit.** The filtered run above lists down interfaces at `branch1`. You send the combined result to a CSV file and note the failed hosts at the bottom.
- **A configuration change.** You write a separate task using the `netmiko_send_config` task from the plugin, test it on `nr.filter(name="sw-a1")`, check the output, then widen the filter.
- **Older examples.** You find a tutorial where the imports or arguments differ. Nornir and its plugins have changed between versions, so check `pip list` in your lab and the plugin documentation before copying.

### Common mistakes

- Assuming `use_textfsm=True` always returns a list. Without a matching template it returns plain text.
- Leaving credentials in the inventory files that are committed to version control.
- Running a configuration task on the whole inventory before testing it on one filtered host.
- Ignoring failed hosts, then reporting a network as healthy because the unreachable devices were missing from the report.
- Parsing the same output by hand when a maintained template already exists.

### Key ideas

- **Nornir organises and parallelises**; Netmiko, through a plugin, does the SSH work.
- **The inventory holds hosts, groups and your own data**, in YAML files.
- **`filter` aims a task at a subset** such as one site or one device.
- **Each host returns its own result**, and a failure on one does not stop the others.
- **Check `failed_hosts`** before trusting a report.
- **Choose structured data from an API first**, then maintained templates, then your own patterns.

### Key terms

- **Structured data**: information in named fields, such as a list of dictionaries, that code can read reliably.
- **TextFSM**: a template-based parser that turns CLI text into structured records.
- **ntc-templates**: a community collection of TextFSM templates for network commands.
- **Nornir**: a Python framework that runs tasks against an inventory of devices in parallel.
- **Inventory**: the list of devices, their groups and their connection details.
- **Task**: a Python function that Nornir runs once for each selected host.
