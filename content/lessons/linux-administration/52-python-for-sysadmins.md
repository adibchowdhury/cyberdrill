# Module 52: Python for Sysadmins

Bash is the right tool for gluing commands together, but it gets awkward once a task needs data structures, real error handling or a structured format such as JSON. Python 3 is installed on nearly every Linux server and is the usual next step. This module covers enough Python to write small, reliable administration tools, and ends with a disk report tool that prints JSON.

## Lesson 1: Why Python for administration

Python is a general-purpose language with a large standard library. You do not need to become a developer; you need to know when a script has outgrown Bash and how to start one.

### Key ideas
- Choose Bash for short chains of commands. Choose Python when you need lists and dictionaries, JSON, arguments with help text, careful error handling, or a script that other people will maintain.
- Check what is installed with `python3 --version`. Always use `python3` and never rely on a bare `python`, which may not exist. Many distributions ship Python 3 because their own tools need it.
- The system Python belongs to the operating system. Do not install packages into it with `pip` as root, because you can break tools such as the package manager. Use the distribution's packages (`apt`, `dnf`) or a virtual environment.
- A **virtual environment** is a private folder holding its own Python and packages. Create one with `python3 -m venv .venv`, activate it with `source .venv/bin/activate` and leave it with `deactivate`. On Debian and Ubuntu you may need the `python3-venv` package first.
- The standard library already covers most admin work: `os`, `pathlib`, `shutil`, `subprocess`, `json`, `argparse`, `logging` and `socket`. Reach for outside packages only when you must.
- Start a script with `#!/usr/bin/env python3` and make it executable with `chmod +x`, just like a Bash script.

### In practice
- Check Python and open the interactive prompt:

```bash
python3 --version
python3
```

- Create and use a virtual environment for a project:

```bash
mkdir ~/disk-report && cd ~/disk-report
python3 -m venv .venv
source .venv/bin/activate
python -m pip list
deactivate
```

- Install a package into the environment only, not the system:

```bash
source .venv/bin/activate
python -m pip install requests
```

- A first script:

```python
#!/usr/bin/env python3
print("Hello from", __file__)
```

### Common mistakes
- Running `sudo pip install` and changing the system's Python packages. Recent distributions refuse this by default with an "externally managed environment" message; use a virtual environment rather than overriding it.
- Forgetting to activate the virtual environment, so packages install somewhere else.
- Committing the `.venv` folder to version control. Record dependencies in a `requirements.txt` instead.
- Writing a 400-line Python script for something a three-line pipeline does.

### Key terms
- **python3**: the Python 3 interpreter.
- **Virtual environment**: an isolated Python and package set for one project.
- **pip**: Python's package installer.
- **Standard library**: the modules that ship with Python.
- **Shebang**: the first line that tells the system which interpreter runs the file.

## Lesson 2: Basics

A handful of language features cover most admin scripts: variables, strings, lists, dictionaries, conditions, loops and functions.

### Key ideas
- Variables are created by assignment: `threshold = 80`. Types include `int`, `float`, `str`, `bool`, `list`, `dict` and `None`.
- **Indentation is syntax.** A block after `if`, `for`, `while` or `def` is the lines indented under it, by convention four spaces. Do not mix tabs and spaces.
- A **list** is ordered: `hosts = ["web1", "web2"]`. A **dictionary** maps keys to values: `disk = {"mount": "/", "used": 91}`.
- f-strings insert values into text: `f"{host} is {pct}% full"`.
- Loops: `for host in hosts:` walks a list, and `for key, value in disk.items():` walks a dictionary.
- Define functions with `def name(arg):` and give back a value with `return`. Put the script's entry point under `if __name__ == "__main__":` so the file can also be imported.
- Errors are exceptions. Handle them with `try` and `except`, and catch the specific error, such as `FileNotFoundError`, not everything.
- Comparison uses `==`, `!=`, `<`, `>`, and `and`, `or`, `not`. Text and numbers are different types: `"80" > 5` is an error in Python 3, so convert with `int()`.

### In practice
- Check hosts in a list:

```python
hosts = ["web1", "web2", "db1"]
for host in hosts:
    print(f"Checking {host}")
```

- A function with a condition:

```python
def status(pct, threshold=80):
    if pct >= threshold:
        return "WARN"
    return "OK"

print(status(91))
```

- Handle a missing file:

```python
try:
    with open("/etc/hostname") as f:
        name = f.read().strip()
except FileNotFoundError:
    name = "unknown"
print(name)
```

- A script entry point:

```python
def main():
    print("working")

if __name__ == "__main__":
    main()
```

### Common mistakes
- Inconsistent indentation, which raises `IndentationError`.
- Using `=` where `==` is meant in a condition.
- Writing a bare `except:` that hides every error, including typing mistakes.
- Forgetting to convert text from a file or command into a number before comparing.
- Modifying a list while looping over it.

### Key terms
- **List**: an ordered collection of values.
- **Dictionary**: a collection of key and value pairs.
- **f-string**: a string with `{}` placeholders filled from variables.
- **Exception**: an error condition that stops the program unless it is handled.
- **Function**: a named, reusable block of code created with `def`.

## Lesson 3: Files and JSON

Administrators constantly read configuration, write reports and exchange data with other tools. JSON is the common format for the last of these.

### Key ideas
- Use `with open(path) as f:` so the file is closed even if an error occurs. Modes are `"r"` (read, the default), `"w"` (write, replacing the file) and `"a"` (append).
- `pathlib.Path` represents paths as objects: `Path("/var/log") / "syslog"`, `.exists()`, `.read_text()`, `.glob("*.log")`.
- `shutil.disk_usage(path)` returns total, used and free bytes for the file system holding that path. It is the Python equivalent of reading one row of `df`.
- The `json` module converts between text and Python data: `json.loads(text)` and `json.load(file)` read JSON, `json.dumps(obj, indent=2)` and `json.dump(obj, file)` write it.
- JSON has objects, arrays, strings, numbers, `true`, `false` and `null`. A Python dictionary becomes an object and a list becomes an array. Comments are not allowed in JSON.
- Write output files carefully: build the text first, then write it. A report that crashes halfway through leaves a half-written file.
- Print results to standard output and messages for humans to standard error (`print(..., file=sys.stderr)`), as with Bash, so the output can be piped.

### In practice
- Read a JSON file and use a value:

```python
import json
from pathlib import Path

config = json.loads(Path("settings.json").read_text())
print(config["threshold"])
```

- Report a file system's usage:

```python
import shutil

usage = shutil.disk_usage("/")
pct = round(usage.used / usage.total * 100, 1)
print(f"/ is {pct}% used")
```

- Write a list of dictionaries as JSON:

```python
import json

report = [{"mount": "/", "percent": 91.0}, {"mount": "/var", "percent": 54.2}]
print(json.dumps(report, indent=2))
```

- Inspect JSON on the command line with the standard library:

```bash
python3 -m json.tool report.json
```

### Common mistakes
- Opening a file with mode `"w"` and wiping data you meant to keep.
- Building JSON by hand with string concatenation, which breaks on quotes. Use `json.dumps`.
- Assuming a key exists. Use `config.get("threshold", 80)` for an optional value.
- Printing debug text to standard output, which makes the JSON invalid for the next program.

### Key terms
- **JSON**: a text format for structured data.
- **pathlib**: the standard library module for file paths.
- **Serialise**: convert Python data to text, as `json.dumps` does.
- **shutil**: a module for file and disk operations.
- **Standard error**: the stream for messages that are not results.

## Lesson 4: Running commands with subprocess

Sometimes the best way to get information is an existing command. The `subprocess` module runs one and captures its output safely.

### Key ideas
- `subprocess.run([...], capture_output=True, text=True, check=True)` runs a command given as a **list** of arguments and returns an object with `.stdout`, `.stderr` and `.returncode`.
- Pass a list, not a single string with `shell=True`. A list avoids the shell, so spaces and special characters in values are not interpreted. `shell=True` with user-supplied input is a command injection risk.
- `check=True` raises `subprocess.CalledProcessError` when the command exits non-zero. Catch it and report a clear message.
- `text=True` returns strings instead of bytes. `timeout=30` stops a command that hangs.
- Prefer a Python module over a command when one exists: `shutil.disk_usage` over parsing `df`, `pathlib` over `ls`.
- Some commands have machine-friendly output. `lsblk --json` and `ip -j addr` print JSON, and `df --output=target,pcent` prints chosen columns. Use these rather than scraping text meant for people.
- Exit codes matter: `0` is success, and anything else is a failure whose meaning is defined by that command.

### In practice
- Run a command and read its output:

```python
import subprocess

result = subprocess.run(
    ["systemctl", "is-active", "sshd"],
    capture_output=True, text=True,
)
print(result.stdout.strip(), result.returncode)
```

- Fail loudly on error:

```python
import subprocess, sys

try:
    out = subprocess.run(["df", "--output=target,pcent"],
                         capture_output=True, text=True, check=True).stdout
except subprocess.CalledProcessError as err:
    print(f"df failed: {err.stderr}", file=sys.stderr)
    sys.exit(1)
print(out)
```

- Parse structured output from a command:

```python
import json, subprocess

out = subprocess.run(["lsblk", "--json"], capture_output=True,
                     text=True, check=True).stdout
for dev in json.loads(out)["blockdevices"]:
    print(dev["name"])
```

### Common mistakes
- Using `shell=True` and building the command with f-strings from input.
- Passing `"ls -l /tmp"` as one string without a shell, which fails because there is no program of that name.
- Ignoring the return code and reporting success when the command failed.
- Parsing `df -h` output meant for humans, whose layout changes with long device names.
- Forgetting `text=True` and getting bytes such as `b"ok\n"`.

### Key terms
- **subprocess**: the module for running other programs.
- **Return code**: the exit status of the command.
- **Command injection**: an attack that makes a program run commands the author did not intend.
- **capture_output**: collect a command's standard output and error instead of printing them.
- **Timeout**: a limit on how long to wait for a command.

## Lesson 5: Packaging a small tool

A script becomes a tool when it takes arguments, documents itself, fails with a clear message and is easy to install and share.

### Key ideas
- `argparse` builds a command-line interface from a few lines: options, defaults, types, and a free `--help`.
- Use exit codes: `sys.exit(0)` for success, and a non-zero code for failure. A monitoring system or a cron job reads this code.
- Send results to standard output and errors to standard error. Give the tool an option for the output format only if you need one.
- Keep logic in functions that return data and let `main()` do the printing. Functions are easier to test and reuse.
- Add a `requirements.txt` listing third-party packages (a tool that uses only the standard library needs none), and a short `README` with an example.
- Put the script somewhere on the `PATH` for system-wide use, such as `/usr/local/bin`, or keep it in a project folder with its virtual environment.
- Keep scripts under version control (Module 53) and treat them as code: review changes, and never put passwords or API keys in the file.

### In practice
- A small disk report tool:

```python
#!/usr/bin/env python3
"""Report file systems that are over a usage threshold, as JSON."""
import argparse
import json
import shutil
import sys


def read_mounts():
    mounts = []
    with open("/proc/mounts") as f:
        for line in f:
            device, mount, fstype = line.split()[:3]
            if device.startswith("/dev/"):
                mounts.append(mount)
    return sorted(set(mounts))


def over_threshold(threshold):
    rows = []
    for mount in read_mounts():
        try:
            u = shutil.disk_usage(mount)
        except OSError:
            continue
        pct = round(u.used / u.total * 100, 1)
        if pct >= threshold:
            rows.append({"mount": mount, "percent": pct})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--threshold", type=float, default=80,
                        help="percent used to report (default 80)")
    args = parser.parse_args()
    rows = over_threshold(args.threshold)
    print(json.dumps(rows, indent=2))
    sys.exit(1 if rows else 0)


if __name__ == "__main__":
    main()
```

- Run it and read the exit code:

```bash
chmod +x diskreport.py
./diskreport.py --threshold 70
echo $?
```

- See the generated help:

```bash
./diskreport.py --help
```

- Install it for all users:

```bash
sudo install -m 0755 diskreport.py /usr/local/bin/diskreport
```

### Common mistakes
- Hard-coding values such as the threshold instead of taking an argument.
- Printing a table and JSON in the same output.
- Returning exit code 0 on failure, so a cron job or monitor never notices.
- Running the tool as root when it only reads data, and not as an ordinary user.
- Leaving secrets in the script instead of reading them from the environment or a protected file.

### Key terms
- **argparse**: the standard library module for command-line arguments.
- **Exit code**: the number a program returns to say whether it worked.
- **requirements.txt**: a list of the packages a project needs.
- **Entry point**: the function or block where a program starts.
- **Docstring**: the text at the top of a file or function that documents it.

## Lesson 6: REST APIs, log parsing at scale and a tested CLI with argparse

Real administration scripts talk to web APIs, chew through large log files and need to be trusted. This lesson joins those three: call an API safely, read a big log without loading it into memory, and put an `argparse` command line around the result that you can test.

### Key ideas
- Many tools expose a **REST API**: you send an HTTP request to a URL and get JSON back. The standard library's `urllib.request` is enough for simple calls; the third-party `requests` package is more convenient. Install it in a virtual environment, never system-wide.
- Always set a **timeout**. Without one a hung server hangs your script forever. Check the status code, and handle errors (`HTTPError`, `URLError`, timeouts) instead of letting a traceback reach the user.
- Never put an API token in the script or on the command line, where `ps` can show it. Read it from an environment variable or a protected file.
- A log file can be gigabytes. Reading it with `f.read()` or `readlines()` loads everything into memory. Loop over the file object instead: Python reads one line at a time.
- Parse lines with a compiled **regular expression** (`re.compile`) or by splitting on a known separator. Count with `collections.Counter`. Skip lines that do not match rather than crashing on them.
- Put the work in functions that take arguments and return values (parse a line, summarise a file), with a `main(argv=None)` function that builds the parser and returns an exit code. Then a test can call `main([...])` directly.
- Test with the standard library `unittest` (or `pytest` if the project uses it). Test the small functions with sample lines, and test `main` for a good run, a bad argument and a missing file.
- Exit codes matter to cron and monitoring: `0` for success, non-zero for failure, and `argparse` already exits with `2` for a bad command line.

### In practice
- Call an API with a timeout and a token from the environment:

```python
import json
import os
import urllib.request

def fetch_hosts(url):
    req = urllib.request.Request(
        url, headers={"Authorization": "Bearer " + os.environ["API_TOKEN"]}
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.load(resp)
```

- Count failed SSH logins per source address without loading the file:

```python
import re
from collections import Counter

FAILED = re.compile(r"Failed password .* from (\d+\.\d+\.\d+\.\d+)")

def count_failures(path):
    counts = Counter()
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            m = FAILED.search(line)
            if m:
                counts[m.group(1)] += 1
    return counts
```

- Wrap it in a command line that returns an exit code:

```python
import argparse
import json
import sys

def main(argv=None):
    p = argparse.ArgumentParser(description="Report failed SSH logins")
    p.add_argument("logfile")
    p.add_argument("--top", type=int, default=10)
    args = p.parse_args(argv)
    try:
        counts = count_failures(args.logfile)
    except OSError as err:
        print(f"error: {err}", file=sys.stderr)
        return 1
    print(json.dumps(counts.most_common(args.top)))
    return 0

if __name__ == "__main__":
    sys.exit(main())
```

- Test it with a small file written to a temporary directory:

```python
import tempfile
import unittest

class CountTests(unittest.TestCase):
    def test_counts_failures(self):
        with tempfile.NamedTemporaryFile("w", suffix=".log", delete=False) as f:
            f.write("Failed password for root from 192.0.2.10 port 22 ssh2\n")
            f.write("Accepted password for sam from 192.0.2.11 port 22 ssh2\n")
        self.assertEqual(count_failures(f.name)["192.0.2.10"], 1)

    def test_missing_file(self):
        self.assertEqual(main(["/no/such/file"]), 1)

if __name__ == "__main__":
    unittest.main()
```

Run it with `python3 -m unittest -v`. The addresses above are from the documentation range `192.0.2.0/24`, so they are safe to use in examples.

### Common mistakes
- Calling an API with no timeout, then wondering why a cron job never finishes.
- Printing a token in a log line or error message while debugging.
- Reading a whole large log into a list, then running out of memory.
- Assuming every log line matches the pattern, so one odd line crashes the run.
- Calling `sys.exit()` deep inside helper functions, which makes them impossible to test.
- Writing the tool but no tests, then fearing to change it.

### Key terms
- **REST API**: a web interface where HTTP requests return data, usually JSON.
- **Timeout**: the longest a request may take before it fails.
- **Generator / streaming read**: processing a file one line at a time instead of all at once.
- **`Counter`**: a dictionary that counts how often each item appears.
- **`unittest`**: the standard library's test framework.
