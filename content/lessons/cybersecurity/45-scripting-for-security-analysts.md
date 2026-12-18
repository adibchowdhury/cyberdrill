# Module 45: Scripting for Security Analysts

Analysts constantly meet data that is too big to read by eye: thousands of failed sign-ins, a month of proxy logs, a list of addresses from an intelligence report. A short script turns that data into an answer, and runs the same way every time. This module covers why analysts script, filtering and counting with Bash and PowerShell, Python basics for parsing logs, regular expressions for common fields, and how to write scripts that are readable and safe to run on untrusted data. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented names and sample log lines only.

## Lesson 1: Why analysts script: repeatable log and data work

A script is a written, repeatable version of what you would do by hand.

### Key ideas
- Scripting turns a manual task into a repeatable one. The same script on the same data gives the same answer, and a colleague can read it, check it and rerun it.
- Typical analyst jobs for scripts are: counting events by account or source address, extracting fields from logs, comparing two lists (for example indicators against logs), converting formats and formatting results for a ticket or report.
- You do not need to be a software developer. Short scripts of a few lines, built from small pieces, solve most analyst problems.
- Choose the tool that fits the data and the system. **Bash** (with `grep`, `awk`, `sort`, `uniq`) is everywhere on Linux. **PowerShell** is the native tool for Windows and its event logs. **Python** works on both and handles larger or more complex jobs.
- Use scripts for analysis of data you are allowed to handle. Scripts that change systems, delete data or contact other networks need approval and testing first (module 44).
- A script is also **evidence of method**: in an investigation, a saved script shows exactly how you reached a number.

### In practice
- Work on a **copy** of the log export, never on the only copy.
- Write down the question first, for example "Which accounts had more than 20 failed sign-ins in one hour?", then choose the tool.
- Test on a small sample file where you already know the answer before running on the full export.

### Common mistakes
- Running a script found online without reading it (see lesson 5).
- Trusting a result without checking it against a few lines read by hand.
- Writing a long script when a single command line would do, or the reverse.

### Key terms
- **Script**: a text file of commands that a program runs in order.
- **Parsing**: breaking text into its meaningful fields.
- **Sample data**: a small set of records with a known answer, used to test.

## Lesson 2: Bash and PowerShell for filtering and counting log lines

Most log questions are the same three steps: filter, extract, count.

### Key ideas
- In Bash, small tools are joined with the **pipe** (`|`), which sends the output of one command into the next. `grep` keeps matching lines, `awk` picks out fields, `sort` orders lines and `uniq -c` counts runs of identical lines. `uniq` only counts neighbouring duplicates, so always `sort` first.
- A Linux SSH log (module 33) records a failed sign-in as a line such as: `Dec 17 03:12:01 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2`.
- In PowerShell, commands pass **objects**, not text. `Select-String` searches text files, `Group-Object` counts by a property, `Sort-Object` orders and `Select-Object` chooses columns.
- For Windows event logs (module 31), `Get-WinEvent` with `-FilterHashtable` filters at the source, which is much faster than reading everything and filtering afterwards. Event ID 4625 is a failed logon.
- In event 4625 the `Properties` array holds the fields in a fixed order: index 5 is the target account name and index 19 is the source network address. Confirm the order on your own system before relying on it, since it is easy to be off by one.
- Reading the **Security** log needs an elevated PowerShell session or an account allowed to read it.

### In practice
- Count failed SSH sign-ins per source address in Bash:

```bash
grep 'Failed password' auth.log \
  | awk '{for (i=1; i<=NF; i++) if ($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -nr | head -10
```

- Count failed Windows logons per account (event 4625) in PowerShell:

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 5000 |
  Group-Object { $_.Properties[5].Value } |
  Sort-Object Count -Descending |
  Select-Object -First 10 Count, Name
```

- Read each stage of a pipeline separately by running it one pipe at a time. Most mistakes are visible at the first stage that looks wrong.

### Common mistakes
- Forgetting `sort` before `uniq -c`, which gives many small counts instead of one total.
- Matching the wrong field because a log line has a different shape. The failed-user line has an extra word, "invalid user", for unknown accounts.
- Using `-MaxEvents` without realising it returns only the newest events, so older failures are missed.

### Key terms
- **Pipe**: an operator that sends one command's output into the next command.
- **Object pipeline**: PowerShell's way of passing structured objects between commands.
- **`Get-WinEvent`**: the PowerShell command that reads Windows event logs.

## Lesson 3: Python basics for parsing and summarising logs

Python is the next step when a pipeline gets hard to read.

### Key ideas
- A Python script reads a file line by line, pulls out fields and stores counts in a **dictionary** (a set of key and value pairs). `collections.Counter` is a ready-made dictionary for counting.
- Open files with `with open(...) as f:` so the file closes properly, and loop over `f` to read one line at a time. This works on files too large to fit in memory.
- Name the encoding when you open a log (`encoding="utf-8"`), and use `errors="replace"` so a single odd byte does not stop the whole run.
- Keep three things apart: **reading** the data, **extracting** fields and **summarising**. Separate functions for each make a script easier to test and change.
- **Threshold logic** compares counts to a limit. To flag anything over 20 failures in an hour, count per (source address, hour) pair and report those above the limit.
- Check your assumptions in the output: print the number of lines read, lines that matched and lines skipped. A parser that silently skips half the file produces a confident wrong answer.
- Use the standard library where you can (`re`, `collections`, `csv`, `json`, `datetime`). Fewer dependencies means fewer things to install and trust.

### In practice
- A small script that counts failed SSH sign-ins per source address and hour:

```python
import re
from collections import Counter

pattern = re.compile(r"Failed password for (?:invalid user )?(\S+) from (\d{1,3}(?:\.\d{1,3}){3})")
counts = Counter()
read = matched = 0

with open("auth.log", encoding="utf-8", errors="replace") as f:
    for line in f:
        read += 1
        m = pattern.search(line)
        if not m:
            continue
        matched += 1
        user, ip = m.groups()
        hour = line[:9]          # e.g. "Dec 17 03" from a syslog timestamp
        counts[(ip, hour)] += 1

print(f"lines read: {read}, matched: {matched}")
for (ip, hour), n in counts.most_common():
    if n > 20:
        print(f"{hour}h  {ip}  {n} failures")
```

- The syslog timestamp has no year and the time zone is the host's, so combine files from several hosts carefully. Many modern systems can log ISO 8601 timestamps, which are easier to sort and compare.
- Save results as a CSV with the `csv` module when someone else will read them in a spreadsheet.

### Common mistakes
- Reading the whole file into memory when a line-by-line loop would do.
- Assuming every line matches, then crashing on the first line that does not.
- Cutting a timestamp by position (`line[:9]`) when the format varies. It is fine for a known syslog sample; check the format on your own logs.

### Key terms
- **Dictionary**: a collection of key and value pairs.
- **`Counter`**: a Python dictionary specialised for counting items.
- **Threshold**: the count above which something is reported.

## Lesson 4: Regular expressions for IP addresses, timestamps and usernames

A regular expression describes the shape of the text you want to find.

### Key ideas
- A **regular expression** (regex) is a pattern that matches text. Tools such as `grep -E`, PowerShell's `-match` operator, `Select-String` and Python's `re` module all use regex, with small differences in syntax.
- Building blocks: `\d` a digit, `\w` a letter, digit or underscore, `\S` any non-space character, `.` any character, `+` one or more, `*` zero or more, `{1,3}` between one and three, `( )` a **group** that captures a part of the match and `|` for "or".
- A simple IPv4 pattern is `\d{1,3}(\.\d{1,3}){3}`. It matches the **shape** of an address, so it also matches `999.1.1.1`, which is not valid. If validity matters, check the matched text afterwards, for example with Python's `ipaddress` module.
- A syslog-style time such as `03:12:01` can be matched with `\d{2}:\d{2}:\d{2}`. An ISO 8601 date and time looks like `2026-12-17T03:12:01Z`.
- **Capture groups** pull a field out of a line. In `for (\S+) from (\S+)`, group 1 is the account and group 2 is the address.
- Use **raw strings** in Python (`r"..."`) so backslashes are not treated as escape characters.
- Build patterns up slowly and test them on real sample lines. A pattern that is too loose matches junk; one that is too tight misses valid lines, such as the "invalid user" form of a failed login.
- Beware of patterns that scan very slowly on certain inputs. Nested repeats like `(a+)+` can take a very long time on crafted text, an issue known as **ReDoS**. Keep patterns simple, especially if the text comes from outside.

### In practice
- Test patterns on a sample of lines before using them on the full export. An online tester is convenient, but never paste real log data into a public site.
- Print what each capture group returned for five lines and compare with the log by eye.
- Keep a short notes file of working patterns for the logs you handle most.

```python
import re

line = "Dec 17 03:12:01 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2"
m = re.search(r"Failed password for (?:invalid user )?(\S+) from (\d{1,3}(?:\.\d{1,3}){3})", line)
print(m.group(1), m.group(2))   # admin 203.0.113.50
```

### Common mistakes
- Forgetting to escape the dot in an address. An unescaped `.` matches any character.
- Treating "matches the shape" as "is valid".
- Using one greedy `.*` across a whole line and capturing more than intended.

### Key terms
- **Regular expression (regex)**: a pattern used to match and extract text.
- **Capture group**: the part of a pattern in brackets whose match is returned as a field.
- **ReDoS**: regular expression denial of service, caused by a pattern that runs very slowly on some input.

## Lesson 5: Writing safe, readable scripts and handling untrusted data

Log data comes from the outside world, and some of it comes from attackers.

### Key ideas
- **Log content is untrusted input.** A username, a web request path or a user-agent string in a log can contain whatever an attacker sent, including quotes, shell symbols and very long text.
- Never build a command by pasting log text into it. In Bash, an unquoted variable or `eval` on a field can run commands the attacker chose. In Python, avoid `os.system` and `eval` on data; if you must call a program, pass arguments as a list with `subprocess.run([...])` and no shell. In PowerShell, avoid `Invoke-Expression` on data.
- Quote variables in Bash (`"$file"`), and consider `set -euo pipefail` at the top of a script so it stops on errors rather than carrying on with bad data.
- Treat spreadsheets as an output risk too: a value that starts with `=`, `+`, `-` or `@` can be run as a formula when a CSV is opened in a spreadsheet program. Prefix such cells with a quote or a space when exporting data you did not generate.
- **Defang** indicators when you share them in tickets or chat, for example `203.0.113[.]50` and `hxxps://example[.]com`, so nobody clicks a live link by accident.
- Do not put passwords, API keys or tokens in scripts. Read them from the environment or a secrets store, and never commit them to a shared repository.
- Make scripts readable: meaningful names, a comment saying what the script is for and what input it expects, constants (such as the threshold of 20) at the top, and one clear output.
- Be careful with data about real people. Sign-in logs identify employees, so keep results to the people who need them and follow your organisation's policy.
- Handle failures: say which file is missing, and print how many lines were skipped, instead of ending with a blank result.

### In practice
- Before you run anyone else's script, read all of it, and run it first on a throwaway virtual machine (module 8) with no access to real data.
- Put the threshold in one named variable, `THRESHOLD = 20`, so a reviewer can see and change it.
- Keep scripts and notes in version control (a shared repository) so changes are tracked and reviewed by a colleague.

```bash
#!/usr/bin/env bash
# Count failed SSH logins per source address in the file given as the first argument.
set -euo pipefail

file="$1"
grep 'Failed password' "$file" \
  | awk '{for (i=1; i<=NF; i++) if ($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -nr | head -10
```

### Common mistakes
- Running a downloaded script as an administrator without reading it.
- Using `eval` or `Invoke-Expression` to "make parsing easier".
- Pasting real indicators or log lines into public paste sites and online tools.
- Leaving a secret in a script that is then shared.

### Key terms
- **Untrusted input**: data that comes from outside your control and might be malicious.
- **Defang**: changing an indicator so it cannot be clicked or resolved by accident.
- **CSV injection**: a spreadsheet cell that contains a formula which runs when the file is opened.
- **Version control**: a system that records the history of changes to files.
