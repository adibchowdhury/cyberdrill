# Module 52: Python for Sysadmins

Bash is the right tool for gluing commands together, but it gets awkward once a task needs data structures, real error handling or a structured format such as JSON. Python 3 is installed on nearly every Linux server and is the usual next step. This module covers enough Python to write small, reliable administration tools, and ends with a disk report tool that prints JSON.

## Lesson 1: Why Python for administration

Picture a shell script that started as three lines to check disk space. A month later it has grown to two hundred lines: it reads a list of servers, extracts numbers from text with `awk`, compares them, builds an email body with nested quotes, and nobody dares touch it. That is the moment a script has outgrown Bash. Python is a general-purpose language with a large standard library, and it is the usual next step for administrators. You do not need to become a developer. By the end of this lesson you will know when to choose Python over Bash, how to check what Python your server has, how to keep your own packages from damaging the system, and how to start a script.

### When Bash is enough and when it is not

Bash is excellent at one thing: running programs and connecting them. A pipeline such as `journalctl -u sshd | grep Failed | wc -l` is hard to beat in any language. Trouble starts when the task is about data instead of commands. Bash has no proper lists of records, so you simulate them with text columns and fragile splitting. It has weak error handling, so one failed step may or may not stop the script. It cannot read JSON, the format that most modern tools and web services speak, without calling an external program. And a long Bash script is difficult for a colleague to read.

Python handles these cases naturally. It has lists and **dictionaries** (collections of named values) built in, it reports errors as **exceptions** that you can catch, it reads and writes JSON with a few lines, and its code is easy to read. A useful rule: use Bash for short chains of commands, and use Python when you need data structures, JSON, careful error handling, command-line arguments with help text, or when other people will maintain the script. The two work together. A Python script can run a command and read its result, and a Bash script can call a Python tool. Do not rewrite a working three-line pipeline in Python just because you can.

### Python on a Linux server

Almost every mainstream distribution ships Python 3, because its own tools need it. Check with:

```bash
python3 --version
```

Always write `python3`. The bare name `python` may not exist, or on very old systems may mean the obsolete Python 2. Typing `python3` alone opens an interactive prompt where you can try a line and see the result immediately, which is a great way to learn; press `Ctrl+D` to leave.

The Python that comes with the operating system belongs to the operating system. Parts of the distribution, including some package-management and configuration tools, are written in Python and expect specific versions of specific libraries. If you install or upgrade packages system-wide with `pip`, Python's own package installer, you can break those tools. Recent distributions protect against this: following a Python standard called PEP 668, they mark the system Python as "externally managed", and `pip install` refuses with an error that says so. The advice is not to override the protection, but to install what you need in a safe place, which brings us to virtual environments.

### Virtual environments

A **virtual environment** is a private folder that contains its own Python interpreter link and its own set of installed packages, isolated from the system. Each project gets its own, so two tools that need different versions of the same library do not clash. You create one with the `venv` module that ships with Python:

```bash
mkdir ~/disk-report && cd ~/disk-report
python3 -m venv .venv
source .venv/bin/activate
python -m pip install requests
deactivate
```

The `-m venv .venv` part tells Python to run the `venv` module and create the environment in a folder named `.venv`. The `source` line **activates** it for your current shell: from then on, `python` and `pip` mean the ones inside `.venv`, and the prompt usually shows `(.venv)`. Packages you install while it is active go only into that folder. `deactivate` returns to normal. You can also skip activation and call `.venv/bin/python` directly, which is how cron jobs and `systemd` services should run such a tool. On Debian and Ubuntu you may first need `sudo apt install python3-venv`, because the module is packaged separately.

For things the distribution already packages, such as `python3-requests`, the plainest option is to install them with `apt` or `dnf`, since the package manager then keeps them updated with the rest of the system. Use a virtual environment when you need a package, or a version, the distribution does not offer.

### The standard library

Before installing anything, look at what comes with Python. The standard library already covers most administration work: `os` and `pathlib` for files and paths, `shutil` for copying and disk usage, `subprocess` for running commands, `json` for structured data, `argparse` for command-line options, `logging` for log messages and `socket` for network connections. A tool that uses only the standard library has no dependencies to install, update or audit, which is a real advantage on servers. Reach for outside packages only when the standard library is clearly not enough.

### Starting a script

A Python script is a text file. As with Bash, the first line, the **shebang**, tells the system which interpreter runs the file. For Python the usual form is `#!/usr/bin/env python3`, which finds `python3` on the `PATH`, so it also works inside an activated virtual environment. Make the file executable with `chmod +x` and you can run it as `./hello.py`. Without the executable bit you can still run it by naming the interpreter, as in `python3 hello.py`, which is handy for a quick test. Python files conventionally end in `.py`, and a script you install as a command is often given a name without the extension.

### In practice

You are asked to prepare a place for a new disk report tool. Check the version, create a project folder with its own environment, and write the first script:

```python
#!/usr/bin/env python3
print("Hello from", __file__)
```

Save it as `hello.py`, then run `chmod +x hello.py` and `./hello.py`. It prints the script's path. Later, when you need a package, activate the environment first and install it with `python -m pip install requests`. Writing `python -m pip` instead of `pip` guarantees you install into the interpreter you are using. If you accidentally ran `sudo pip install` and got an "externally managed environment" message, that is the system protecting itself. Create a virtual environment instead.

### Common mistakes

- Running `sudo pip install` and changing the system's Python packages. Recent distributions refuse this by default with an "externally managed environment" message; use a virtual environment rather than overriding it.
- Forgetting to activate the virtual environment, so packages install somewhere else.
- Committing the `.venv` folder to version control. Record dependencies in a `requirements.txt` instead.
- Writing a 400-line Python script for something a three-line pipeline does.

### Key ideas

- Use Bash for short chains of commands and Python for data, JSON, error handling and maintainable tools.
- Check with `python3 --version` and always write `python3`.
- The system Python belongs to the operating system. Install your own packages in a virtual environment (`python3 -m venv .venv`, then `source .venv/bin/activate`).
- The standard library covers most administration tasks without extra packages.
- Start a script with `#!/usr/bin/env python3` and make it executable.

### Key terms

- **python3**: the Python 3 interpreter.
- **Virtual environment**: an isolated Python and package set for one project.
- **pip**: Python's package installer.
- **Standard library**: the modules that ship with Python.
- **Shebang**: the first line that tells the system which interpreter runs the file.

## Lesson 2: Basics

A handful of language features cover most administration scripts: variables, text, lists, dictionaries, conditions, loops, functions and error handling. This lesson teaches them through one running example: a check of several servers' disk usage against a limit. You will not learn all of Python, but by the end you can read a short script, change it safely and write a small one of your own.

### Variables and types

A **variable** is a name for a value, created by assigning to it: `threshold = 80`. Python works out the type from the value. The ones you meet most are `int` (whole numbers), `float` (numbers with decimals), `str` (text), `bool` (`True` or `False`) and `None` (no value). Unlike Bash, where everything is text, Python keeps text and numbers apart. Text read from a file or a command is a `str`, so `"80"` and `80` are different things, and comparing them with `<` or `>` raises an error. Convert explicitly: `int("80")` gives the number 80.

### Text and f-strings

You will build many messages. An **f-string** is a string that begins with `f` and has variable names inside braces, which are replaced by their values:

```python
host = "web1"
pct = 91.5
print(f"{host} is {pct}% full")
```

This prints `web1 is 91.5% full`. It is clearer than joining pieces with `+`, and numbers are converted to text automatically. You can also format a value inside the braces: `{pct:.1f}` shows a number with one decimal place. Quotes can be single or double, as long as they match. If you need a literal brace in an f-string, write it twice. Plain strings, without the leading `f`, never look inside the braces, so forgetting the `f` is a common reason a message shows `{host}` instead of the name.

### Lists and dictionaries

A **list** is an ordered collection in square brackets: `hosts = ["web1", "web2", "db1"]`. You reach items by position, starting at 0, so `hosts[0]` is `"web1"`, and you add with `hosts.append("db2")`. A **dictionary** stores values under names, called keys, in curly braces: `disk = {"mount": "/", "used": 91}`. `disk["mount"]` gives `"/"`. Dictionaries are how Python represents one record, such as one disk, and a list of dictionaries represents a table. This is exactly the shape of JSON, which makes the two fit together, as the next lesson shows.

### Conditions, loops and indentation

A condition starts with `if` and ends the line with a colon. The lines that belong to it are **indented**, and the indentation is part of the syntax: it is how Python knows where a block starts and ends. Use four spaces by convention, and never mix tabs and spaces. Comparisons use `==`, `!=`, `<`, `>`, `<=` and `>=`, and you combine tests with `and`, `or` and `not`. A single `=` assigns, and a double `==` compares, so writing `if x = 5:` is an error.

A `for` loop walks through a list. Applying it to our example:

```python
hosts = ["web1", "web2", "db1"]
for host in hosts:
    print(f"Checking {host}")
```

To walk through a dictionary's keys and values together, write `for key, value in disk.items():`. Do not add or remove items from a list while looping over it, as the loop will skip items. Build a new list instead.

### Functions

A **function** is a named block of code that you write once and call many times. You define one with `def`, give it parameters, and send a value back with `return`. Parameters can have defaults:

```python
def status(pct, threshold=80):
    if pct >= threshold:
        return "WARN"
    return "OK"

print(status(91))
```

This prints `WARN`. Calling `status(91, 95)` uses a different limit. Functions let you test small pieces and reuse them, and they are the main way to keep a script from becoming a long list of commands. A function that reaches the end without `return` gives back `None`, so a function you meant to return a value but forgot to is a typical source of confusing errors further down.

### Handling errors with try and except

When Python meets a problem, such as opening a file that does not exist, it raises an **exception**. If nothing handles it, the program stops and prints a **traceback**: the chain of calls that led to the error, which is the first thing to read when debugging. To handle an error, wrap the risky code in `try` and write what to do under `except`:

```python
try:
    with open("/etc/hostname") as f:
        name = f.read().strip()
except FileNotFoundError:
    name = "unknown"
```

Name the specific exception you expect. A bare `except:` catches everything, including your own typing mistakes and the `Ctrl+C` that tells the program to stop, and hides the real cause. Catch what you can deal with and let the rest stop the script with its traceback.

### The entry point

Finally, scripts are conventionally organised with a `main()` function and a last block:

```python
def main():
    print("working")

if __name__ == "__main__":
    main()
```

The special variable `__name__` equals `"__main__"` when the file is run directly, and holds the module's name when another file imports it. The block therefore runs the program when you execute the file but not when the file is imported to reuse its functions or to test them. Without it, importing the file for a test would immediately run the whole tool, which is rarely what you want. Get into the habit of writing this block in every script, however small, because scripts have a way of growing into tools that other files import.

### In practice

Put the pieces together for the disk check. You have a dictionary of used percentages and want to flag the ones over a limit:

```python
usage = {"web1": 91.5, "web2": 54.0, "db1": 82.3}
for host, pct in usage.items():
    print(f"{host}: {status(pct)} ({pct}%)")
```

With the `status` function above, `web1` and `db1` print `WARN` and `web2` prints `OK`. If a value arrived as text from a file, `status("91")` would fail with a `TypeError` mentioning `>=` and `str`, which tells you at once that a conversion with `float()` is missing.

### Common mistakes

- Inconsistent indentation, which raises `IndentationError`.
- Using `=` where `==` is meant in a condition.
- Writing a bare `except:` that hides every error, including typing mistakes.
- Forgetting to convert text from a file or command into a number before comparing.
- Modifying a list while looping over it.

### Key ideas

- Python keeps types apart. Convert text to numbers with `int()` or `float()` before comparing.
- Use f-strings to build messages: `f"{host} is {pct}% full"`.
- Lists are ordered, dictionaries map keys to values, and a list of dictionaries is a table.
- Indentation defines blocks. Use four spaces.
- Define functions with `def` and `return`, and start the program from `main()` under `if __name__ == "__main__":`.
- Catch specific exceptions with `try` and `except`.

### Key terms

- **List**: an ordered collection of values.
- **Dictionary**: a collection of key and value pairs.
- **f-string**: a string with `{}` placeholders filled from variables.
- **Exception**: an error condition that stops the program unless it is handled.
- **Traceback**: the report Python prints for an unhandled exception, showing the chain of calls.
- **Function**: a named, reusable block of code created with `def`.

## Lesson 3: Files and JSON

Administrators constantly read configuration, write reports and exchange data with other tools. Files are how data survives between runs, and JSON is the common format when one program hands structured data to another: monitoring systems, web services and many Linux commands all speak it. In this lesson you will learn how to read and write files safely, how to work with paths and disk usage, and how to convert between Python data and JSON text.

### Reading and writing files

Python opens a file with `open(path)`, which returns a file object you can read from or write to. The safe way is the `with` statement:

```python
with open("/etc/hostname") as f:
    name = f.read().strip()
```

When the indented block ends, Python closes the file automatically, even if an error occurs inside. Without `with`, a failure could leave the file open. The optional second argument of `open` is the mode: `"r"` reads (the default), `"w"` writes and **replaces** any existing content, and `"a"` appends to the end. The most common way to lose data is to open a file you meant to append to with `"w"`. For text files, loop over the file object to get one line at a time, which keeps memory use small even for large files. `.strip()` removes the line break and spaces at the ends.

### Paths with pathlib

Joining paths with plain text is error-prone, because of missing or doubled slashes. The `pathlib` module represents a path as an object. The `/` operator joins parts, so `Path("/var/log") / "syslog"` gives `/var/log/syslog`. Useful methods include `.exists()`, `.is_dir()`, `.read_text()`, `.write_text()` and `.glob("*.log")`, which lists matching files in a folder. These replace many calls to `ls`, `test`, `cat` and `find`, and they work with proper Python values instead of text to be split. A path object also knows its parts, so `.name` gives the file name, `.suffix` the extension and `.parent` the folder that holds it, which saves you from slicing strings by hand.

### Disk usage

Python can answer a question you would normally ask `df`. The function `shutil.disk_usage(path)` returns the total, used and free bytes of the file system that holds the path:

```python
import shutil

usage = shutil.disk_usage("/")
pct = round(usage.used / usage.total * 100, 1)
print(f"/ is {pct}% used")
```

It returns one file system at a time. Here `usage.used` and `usage.total` are numbers of bytes, so dividing them and multiplying by 100 gives a percentage, and `round(..., 1)` keeps one decimal. Note that `df` computes its percentage from space available to ordinary users, which can differ slightly from this figure when the file system reserves space for root.

### What JSON is

**JSON** is a text format for structured data. It has objects (named values in braces), arrays (ordered lists in square brackets), strings, numbers, `true`, `false` and `null`. A Python dictionary becomes a JSON object, a list becomes an array, `True` becomes `true` and `None` becomes `null`. JSON does not allow comments, and strings must use double quotes. Because the mapping is so direct, JSON is an excellent way to move data between your Python script and other tools. Compared with the formats administrators already know, it is stricter than a text file of columns, which needs a convention for separators, and simpler than XML. You will meet it in web service responses, in the output of commands such as `lsblk --json`, and in the configuration files of many modern tools.

The `json` module does the conversion. Reading: `json.loads(text)` turns a string into Python data and `json.load(file)` reads from an open file. Writing: `json.dumps(obj, indent=2)` produces an indented string, and `json.dump(obj, file)` writes to a file. Reading a settings file looks like this:

```python
import json
from pathlib import Path

config = json.loads(Path("settings.json").read_text())
print(config["threshold"])
```

Never build JSON by joining strings yourself. A quotation mark or backslash inside a value would make the output invalid, whereas `json.dumps` escapes everything correctly. Numbers keep their type through the round trip: `90` stays a number, but `"90"` in quotes is text, and the difference matters when you compare the value with a threshold. Remember that the keys of a JSON object are always text, so a dictionary with number keys comes back with text keys after it has been written and read again.

### Missing keys and careful output

A file you read may not contain every key. `config["threshold"]` raises a `KeyError` if the key is missing, which is right when the value is required, but for an optional value use `config.get("threshold", 80)`, which returns the default instead. If a JSON file is damaged, `json.loads` raises `json.JSONDecodeError`, which you can catch and report with a clear message.

When you write a report, build the whole text first and write it in one step. If the script builds the file line by line and crashes halfway, other programs find a half-written file. Likewise, keep output clean: print results to standard output and messages for humans, such as progress and warnings, to standard error with `print("...", file=sys.stderr)`. This is the same split you use in Bash, and it means the output can be piped into another program without debug text breaking the JSON.

### In practice

Produce a small report that another tool can read. Collect one dictionary per file system, put them in a list, and print the JSON:

```python
import json

report = [{"mount": "/", "percent": 91.0}, {"mount": "/var", "percent": 54.2}]
print(json.dumps(report, indent=2))
```

Redirect the output to a file with `python3 report.py > report.json`, then check that it is valid, and view it formatted, with `python3 -m json.tool report.json`. The tool prints the file indented if it is valid JSON and shows an error with a line number if it is not.

### Common mistakes

- Opening a file with mode `"w"` and wiping data you meant to keep.
- Building JSON by hand with string concatenation, which breaks on quotes. Use `json.dumps`.
- Assuming a key exists. Use `config.get("threshold", 80)` for an optional value.
- Printing debug text to standard output, which makes the JSON invalid for the next program.

### Key ideas

- Open files with `with open(...) as f:` so they are always closed. Mode `"w"` replaces content and `"a"` appends.
- Use `pathlib.Path` for paths: `/` joins, and `.exists()`, `.read_text()` and `.glob()` do common jobs.
- `shutil.disk_usage(path)` gives total, used and free bytes for one file system.
- `json.loads` and `json.load` read JSON, and `json.dumps` and `json.dump` write it. Dictionaries become objects and lists become arrays.
- Use `.get(key, default)` for optional keys.
- Send results to standard output and messages to standard error.

### Key terms

- **JSON**: a text format for structured data.
- **pathlib**: the standard library module for file paths.
- **Serialise**: convert Python data to text, as `json.dumps` does.
- **shutil**: a module for file and disk operations.
- **Standard error**: the stream for messages that are not results.

## Lesson 4: Running commands with subprocess

Many things you want to know are already printed by a Linux command: whether a service is running, what block devices exist, which addresses an interface has. Rewriting each of those in Python would be wasted effort, so a Python tool often asks the existing command. The `subprocess` module is how it does that. Used carefully it is safe and reliable, and used carelessly it is a classic source of security holes. This lesson shows the careful way, and what to look at in the result.

### Running a command

The main function is `subprocess.run`. You give it the command as a **list** of strings, where the first item is the program and the others are its arguments:

```python
import subprocess

result = subprocess.run(
    ["systemctl", "is-active", "sshd"],
    capture_output=True, text=True,
)
print(result.stdout.strip(), result.returncode)
```

By default the command's output goes straight to the terminal. With `capture_output=True`, Python collects it instead, and `text=True` gives you strings instead of bytes, so you see `"active\n"` and not `b"active\n"`. The returned object has `.stdout`, `.stderr` and `.returncode`. The **return code** is the command's exit status, the same number you read as `$?` in Bash: `0` is success and any other value is a failure whose meaning that command defines. For `systemctl is-active`, a non-zero code means the service is not active, and that is information, not a crash.

Two details of the result are worth knowing. The output is collected only once the command has finished, so `run` is a poor fit for a command that produces a stream of output for hours, such as `tail -f`. And standard output and standard error are kept apart: a program that printed an error message put it in `result.stderr`, not in `result.stdout`, so a script that only prints `stdout` may appear to do nothing when a command fails. If you want both together in one string, pass `stderr=subprocess.STDOUT` as well as `stdout=subprocess.PIPE`, though keeping them separate is usually better, because you can then show the user only the error.

### Why a list and not a string

Passing a list means Python starts the program directly, without a shell in between. Every item is passed as exactly one argument, whatever characters it contains. A file name with spaces, quotes or a semicolon is harmless. If you instead write one string and add `shell=True`, the shell parses it, so special characters are interpreted. Suppose a script builds `f"ping {host}"` and `host` comes from a web form or a file, and someone supplies `example.com; rm -rf ~`. With the shell, the second command runs too. That is **command injection**, and it is one of the most common ways a helpful script becomes a vulnerability. So the rule is a list of arguments, no `shell=True`, and never an f-string of untrusted input into a shell command.

The reverse mistake is passing `"ls -l /tmp"` as a single string without a shell. Python then looks for a program literally named `ls -l /tmp`, finds none and raises `FileNotFoundError`. Write `["ls", "-l", "/tmp"]`.

### Failing loudly

By default, `run` does not complain when the command fails, and a script that ignores the return code will report success over a failure. Add `check=True` and Python raises `subprocess.CalledProcessError` when the exit status is non-zero. The exception holds the return code and the captured `stderr`, so you can report a clear message:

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

If the program itself does not exist, `FileNotFoundError` is raised instead, so a tool that depends on a command may want to catch that too. Add `timeout=30` to stop waiting for a command that hangs. When the time runs out, Python raises `subprocess.TimeoutExpired`, which you can catch the same way.

### Environment, working folder and input

Sometimes a command needs more than arguments. You can run it in a different folder with `cwd="/srv/data"`, give it extra environment variables with `env={**os.environ, "LC_ALL": "C"}`, and feed it standard input with `input="some text"`. Forcing the `C` locale is a common trick to make a command print its messages in the default English format regardless of the server's language setting, so that your parsing does not break on a server configured for another language. `LANG` is only the fallback, and a more specific variable such as `LC_MESSAGES` or `LC_ALL` overrides it, so for a reliable result set `"LC_ALL": "C"` instead. Copying `os.environ` first, as shown, keeps the other variables such as `PATH`; passing only your own variables would leave the command without them. The command still runs with the same user and privileges as your script, so a tool that needs root for one command should not run entirely as root.

### Prefer Python, then machine-readable output

Before running a command, ask whether Python can do it directly. `shutil.disk_usage` is better than parsing `df`, and `pathlib` better than `ls`, because you get numbers and not text laid out for people. When you do need a command, choose options meant for programs. The layout of `df -h` changes with long device names and different locales, so scraping it breaks in surprising ways. Many tools can print structured data: `lsblk --json` and `ip -j addr` print JSON, and `df --output=target,pcent` prints just the columns you ask for. You then pass the text to `json.loads` and get ordinary dictionaries and lists back. Check the manual page of the command for such options, because they differ between tools and between versions, and an old server may lack the option you used on your test machine. When you do have to parse plain text, pick the narrowest tool: split on a known separator, and handle the case where a line has fewer fields than you expect.

### In practice

You want the names of the block devices on a server. Run `lsblk --json` and read the result:

```python
import json, subprocess

out = subprocess.run(["lsblk", "--json"], capture_output=True,
                     text=True, check=True).stdout
for dev in json.loads(out)["blockdevices"]:
    print(dev["name"])
```

Running the script on a server with one disk prints names such as `sda` and `sr0`. If `lsblk` were missing or failed, `check=True` would stop the script with a traceback naming the command and its exit status. In a production tool you would catch `CalledProcessError`, print the error and exit with status 1, so that cron or monitoring notices.

### Common mistakes

- Using `shell=True` and building the command with f-strings from input.
- Passing `"ls -l /tmp"` as one string without a shell, which fails because there is no program of that name.
- Ignoring the return code and reporting success when the command failed.
- Parsing `df -h` output meant for humans, whose layout changes with long device names.
- Forgetting `text=True` and getting bytes such as `b"ok\n"`.

### Key ideas

- `subprocess.run([...], capture_output=True, text=True, check=True)` runs a command and returns its output and return code.
- Pass a list of arguments, not a string with `shell=True`, to avoid command injection.
- `check=True` turns a non-zero exit into `CalledProcessError`. `timeout=` stops commands that hang.
- Prefer a Python module over a command, and prefer machine-readable output (`--json`, `-j`, `--output=`) over text meant for people.

### Key terms

- **subprocess**: the module for running other programs.
- **Return code**: the exit status of the command.
- **Command injection**: an attack that makes a program run commands the author did not intend.
- **capture_output**: collect a command's standard output and error instead of printing them.
- **Timeout**: a limit on how long to wait for a command.

## Lesson 5: Packaging a small tool

A script you wrote for yourself usually has the threshold and the paths written into it, prints whatever came to mind and stops with a traceback when something goes wrong. A **tool** is a script other people, or cron, can use without reading its code: it takes arguments, explains itself with `--help`, reports problems clearly and tells the caller whether it worked through its exit code. This lesson turns the pieces from the earlier lessons into one such tool, a disk report that prints JSON and fails when a file system is too full.

### Arguments with argparse

The standard library module `argparse` builds a command-line interface from a few lines. You describe the options, and it parses them, converts types, applies defaults, checks the input and writes `--help` for you. For example, `parser.add_argument("--threshold", type=float, default=80, help="percent used to report")` defines an option that accepts a number and uses 80 when it is not given. If someone passes `--threshold abc`, `argparse` prints a clear error and exits with status 2 without any code from you. Anything the user may reasonably want to change, such as limits, paths and host names, should be an argument and not a value fixed inside the code.

### Output and exit codes

Decide what the tool produces and where it goes. Results go to standard output, in one format. Mixing a human-readable table and JSON in the same output makes both hard to use. Messages meant for people, such as errors, go to standard error.

The **exit code** is how the tool tells the caller whether it worked, and it is what cron, systemd and monitoring systems read. Use `sys.exit(0)` for success and a non-zero number for failure. It is up to you to define what failure means, but it must be documented. In our tool, exit code 1 means "at least one file system is over the threshold", so a monitoring system can raise an alert from the code alone. A tool that always exits 0 can never be noticed failing. It helps to separate two kinds of non-zero result: a tool that ran correctly and found something to report, as ours does, is not the same as a tool that crashed. Many administrators use 1 for "found a problem" and 2 or higher for "could not do the job". `argparse` already uses 2 for a bad command line, so staying consistent with that avoids confusion. Write the meaning of each code in the tool's help text or README, because the person who reads the monitoring alert needs to know it.

### Structure for testing and reuse

Keep the logic in functions that take arguments and return data, and let `main()` do the argument parsing, printing and exiting. A function such as `over_threshold(threshold)` that returns a list is easy to test and reuse, while code that prints in the middle of a calculation is not. This is the same layout you saw in lesson 2, with the `if __name__ == "__main__":` block at the end. It also keeps the work and the presentation apart: if you later want the same check to produce a table, or to send an email, you change `main` and leave the checking function alone.

### The disk report tool

Here is the finished tool. It reads `/proc/mounts` to find real devices, measures each mount with `shutil.disk_usage` and prints those over the limit as JSON:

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
        if u.total == 0:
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

Read it from the bottom up. `main` builds the parser, calls `over_threshold` and prints the JSON, then exits with 1 when any file system was reported. `over_threshold` loops over the mount points, skips any it cannot read (the `OSError` branch) or that report zero size, and keeps those at or over the limit. `read_mounts` reads `/proc/mounts`, a file the kernel provides that lists every mounted file system, with the device, mount point and type on each line. It keeps only entries whose device starts with `/dev/`, which leaves out virtual file systems such as `proc` and `tmpfs`. The docstring on the first line becomes the description in `--help`.

### Sharing the tool

For a project that uses only the standard library, nothing needs installing, but record any third-party packages in a `requirements.txt` file, one per line, so others can recreate the environment with `python -m pip install -r requirements.txt`. Add a short `README` with an example command. To make a tool available to every user, copy it into a directory on the `PATH`, such as `/usr/local/bin`, with the `install` command, which sets permissions as it copies. Keep tools under version control, which Module 53 covers, and treat them as code: have changes reviewed, and never write passwords or API keys in the file. Read secrets from an environment variable or a protected file.

### In practice

On a server, make the script executable and run it with a low threshold so that something is reported:

```bash
chmod +x diskreport.py
./diskreport.py --threshold 70
echo $?
```

The output is a JSON array such as `[{"mount": "/", "percent": 74.3}]`, and `echo $?` prints `1` because a file system was over the limit. With `--threshold 99` you would normally see `[]` and status `0`. Run `./diskreport.py --help` to see the generated help text. To install it for all users: `sudo install -m 0755 diskreport.py /usr/local/bin/diskreport`. A cron line can then run `diskreport --threshold 85` and mail the JSON whenever the exit code is non-zero.

### Common mistakes

- Hard-coding values such as the threshold instead of taking an argument.
- Printing a table and JSON in the same output.
- Returning exit code 0 on failure, so a cron job or monitor never notices.
- Running the tool as root when it only reads data, and not as an ordinary user.
- Leaving secrets in the script instead of reading them from the environment or a protected file.

### Key ideas

- `argparse` turns a few lines into a command-line interface with types, defaults, errors and `--help`.
- Results go to standard output in one format, and messages go to standard error.
- The exit code is the tool's signal to cron and monitoring: 0 for success, non-zero for failure.
- Keep logic in functions and let `main()` handle arguments, output and exit.
- Record dependencies in `requirements.txt`, install tools to a directory on the `PATH`, and keep secrets out of the code.

### Key terms

- **argparse**: the standard library module for command-line arguments.
- **Exit code**: the number a program returns to say whether it worked.
- **requirements.txt**: a list of the packages a project needs.
- **Entry point**: the function or block where a program starts.
- **Docstring**: the text at the top of a file or function that documents it.

## Lesson 6: REST APIs, log parsing at scale and a tested CLI with argparse

Real administration scripts talk to web services, work through log files far too large to open in an editor, and are run unattended, so they need to be trusted. This lesson combines three skills: calling a web API safely, reading a large log without exhausting memory, and wrapping the result in a command-line tool that has tests. The running example is a tool that counts failed SSH logins per source address.

### Calling a REST API

Many tools and services expose a **REST API**: you send an HTTP request to a URL and receive data, usually JSON, in the response. Monitoring systems, ticket systems and cloud platforms all work this way. In Python you can use `urllib.request` from the standard library for simple calls, or the third-party `requests` package, which is more convenient, installed in a virtual environment as lesson 1 explained.

Three habits keep an API client reliable. First, always set a **timeout**. Without one, a server that accepts the connection and then never answers makes your script wait forever, and a cron job that never finishes is worse than one that fails. Second, check that the call worked. A non-success status such as 401 or 500 comes back as an exception (`HTTPError` in `urllib`), and network problems come as `URLError` or a timeout. Catch them and print a clear message instead of letting a traceback reach the user. Third, keep the credentials out of sight. An API token written in the script ends up in version control, and one passed on the command line is visible to every user through `ps`. Read it from an environment variable or a file only the service account can read:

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

The `Authorization: Bearer` header is the common way to present a token, though the exact scheme depends on the service, so follow its documentation. Also avoid printing the token in log lines or error messages while you debug.

### Reading a big log one line at a time

A busy server's authentication log can grow to gigabytes. If you call `f.read()` or `f.readlines()`, Python loads the entire file into memory first, and the script may be killed for using too much. A file object is already an iterator, which means a `for` loop over it gives one line at a time, and the memory used stays small however long the file is. Open it with `errors="replace"` so that a line with bytes that are not valid text does not stop the run.

To pull data out of each line, use a **regular expression**, a compact pattern that describes text. You compile it once with `re.compile`, outside the loop, and call `.search(line)` for each line. The result is `None` when the line does not match, so test it before using it. Skipping lines that do not match is important: logs always contain lines you did not expect, and one of them should not crash a report that took an hour. To count occurrences, use `collections.Counter`, a dictionary that counts how often each item appears and can list the most common:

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

The parentheses in the pattern capture the address, and `m.group(1)` returns it. The pattern matches the text that OpenSSH writes for a rejected password, such as `Failed password for root from 192.0.2.10 port 22 ssh2`. The exact wording can vary between versions and distributions, so check against a real log on your systems. The pattern also only handles IPv4 addresses.

### A command line you can test

Wrap the function in a command-line tool, following lesson 5. The detail that makes it testable is that `main` accepts the arguments as a parameter, `main(argv=None)`, and returns the exit code instead of calling `sys.exit` itself. With `argv=None`, `argparse` reads the real command line, and a test can pass its own list. Only the last line of the file turns the returned code into a real exit:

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

A missing log file produces a clear message and exit code 1 instead of a traceback. A bad command line makes `argparse` itself exit with 2. Calling `sys.exit()` from deep inside helper functions would make them impossible to test, because the exit would end the test run too.

### Testing with unittest

A tool you cannot test is a tool you are afraid to change. The standard library includes `unittest`, and `pytest` is a popular alternative if your project already uses it. Test the small functions with sample input, and test `main` for a good run, a bad argument and a missing file. Use a temporary file so that the test needs no real log:

```python
import os
import tempfile
import unittest

class CountTests(unittest.TestCase):
    def test_counts_failures(self):
        with tempfile.NamedTemporaryFile("w", suffix=".log", delete=False) as f:
            f.write("Failed password for root from 192.0.2.10 port 22 ssh2\n")
            f.write("Accepted password for sam from 192.0.2.11 port 22 ssh2\n")
        self.addCleanup(os.remove, f.name)
        self.assertEqual(count_failures(f.name)["192.0.2.10"], 1)

    def test_missing_file(self):
        self.assertEqual(main(["/no/such/file"]), 1)

if __name__ == "__main__":
    unittest.main()
```

The first test writes two lines, one failure and one success, and checks that only the failure is counted. The second checks that a missing file gives exit code 1. The addresses are from the range `192.0.2.0/24`, which is reserved for documentation, so they are safe to use in examples. If the tool is in a file called `logreport.py` and the tests are in `test_logreport.py` with an `from logreport import count_failures, main` line at the top, run `python3 -m unittest -v` in that folder.

### In practice

After a burst of alerts you run `./logreport.py /var/log/auth.log --top 5` (on Red Hat family systems the file is `/var/log/secure`, and on Debian 12 and later `/var/log/auth.log` exists only if `rsyslog` is installed, because the journal is the default there, so use `journalctl -u ssh` to read the same messages) and get a JSON list of the five noisiest addresses with their counts. Reading the list, you find one address with thousands of attempts and pass it to whoever manages the firewall. Because the exit code is 0 on success and 1 on error, you can put the same command in a cron job and trust that a silent run means it worked. Run the tests again after every change to the parser, because a log format change is exactly the kind of thing that quietly breaks a regular expression.

### Common mistakes

- Calling an API with no timeout, then wondering why a cron job never finishes.
- Printing a token in a log line or error message while debugging.
- Reading a whole large log into a list, then running out of memory.
- Assuming every log line matches the pattern, so one odd line crashes the run.
- Calling `sys.exit()` deep inside helper functions, which makes them impossible to test.
- Writing the tool but no tests, then fearing to change it.

### Key ideas

- A REST API call needs a timeout, error handling and a token read from the environment or a protected file, never written in the script or on the command line.
- Loop over a file object to read it one line at a time, and use `re.compile` and `Counter` to extract and count.
- Skip lines that do not match instead of crashing.
- Give `main(argv=None)` and have it return an exit code. Call `sys.exit(main())` only at the bottom of the file.
- Test small functions and `main` with `unittest` and temporary files.

### Key terms

- **REST API**: a web interface where HTTP requests return data, usually JSON.
- **Timeout**: the longest a request may take before it fails.
- **Streaming read**: processing a file one line at a time instead of all at once.
- **Regular expression**: a pattern that describes text to be matched.
- **`Counter`**: a dictionary that counts how often each item appears.
- **`unittest`**: the standard library's test framework.
