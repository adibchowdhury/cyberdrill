# Module 45: Scripting for Security Analysts

Analysts constantly meet data that is too big to read by eye: thousands of failed sign-ins, a month of proxy logs, a list of addresses from an intelligence report. A short script turns that data into an answer, and runs the same way every time. This module covers why analysts script, filtering and counting with Bash and PowerShell, Python basics for parsing logs, regular expressions for common fields, and how to write scripts that are readable and safe to run on untrusted data. Examples use the documentation address ranges (198.51.100.0/24 and 203.0.113.0/24), invented names and sample log lines only.

## Lesson 1: Why analysts script: repeatable log and data work

It is Monday morning and your team lead forwards a question from the IT manager: "Over the weekend, did anyone try to guess passwords on our web server, and from where?" The server's authentication log has 48,000 lines. You could scroll through it and tally addresses on paper, but you would take hours, miss some lines, and be unable to show anyone how you got your answer. A script answers the same question in seconds and can be checked by a colleague. By the end of this lesson you should be able to explain what scripting gives an analyst, which kinds of job suit it, and how to choose between Bash, PowerShell and Python.

### What a script is and what it gives you

A **script** is a text file of commands that a program runs in order. That is all. A script that counts failed sign-ins is not a different kind of thing from the command you would type by hand; it is the same command saved in a file so you can run it again. Three benefits follow from that small difference.

The first is **repeatability**. The same script run on the same data always gives the same answer, with no tiredness, typos or skipped lines. If next week's export arrives, you run the script again and get a comparable result. The second is **checkability**. A colleague can read ten lines of script and judge whether it counts what you claim it counts, which they cannot do with a number you typed into a ticket. The third is **speed on large data**. A log too big to open in a text editor is no obstacle to a program that reads one line at a time.

A saved script is also **evidence of method**. If an investigation later turns on "how did you get 41 failures?", the script and the file it ran on answer the question completely. Analysts who work from memory and screenshots cannot do that.

### The jobs scripts are good at

Most analyst scripts do one of a few things. They count events by account, address or hour. They extract fields, such as pulling the source address out of every failed-login line. They compare two lists, for instance checking whether any address from a threat intelligence report appears in your proxy log. They convert formats, turning a JSON export into a spreadsheet-friendly CSV. And they format results, producing a tidy table for a ticket or report.

You do not need to be a software developer to do this. The scripts that solve most analyst problems are a few lines long, built from small pieces. The skill is not in writing clever programs. It is in stating the question clearly and choosing the right small pieces.

### Choosing Bash, PowerShell or Python

Three tools cover almost everything, and each fits a situation. **Bash** is the command shell on Linux, and its small tools `grep`, `awk`, `sort` and `uniq` are installed nearly everywhere. It suits one-off questions about text logs, especially when you are already logged in to a Linux server. **PowerShell** is the native tool on Windows. It can read Windows event logs directly and work with their fields, which makes it the natural choice for Windows data. **Python** runs on both and suits larger or more complicated jobs: logs with awkward formats, work that needs counting by several things at once, or anything you will keep and reuse. When a Bash pipeline grows past a few lines and becomes hard to read, that is the signal to move to Python.

Whichever you pick, the tool is secondary. The method is the same: write the question down, look at a few lines of the real data, pick the smallest tool that works, test it on a sample whose answer you already know, and only then run it on the full export.

### A boundary: analysis scripts and action scripts

Everything in this module reads data and reports results. That is low risk. Scripts that change systems, delete files, disable accounts or contact other networks are a different matter. They can cause outages, and they need approval and testing before use, as module 44 explains for automation. When you are new, keep your scripts read-only: open files for reading, print results, and never write back to the original. Even a read-only script can cause trouble if it is slow enough to hog a production server, so run heavy analysis on a copy of the logs on your own workstation or an analysis machine, not on the server that produced them.

### In practice

Always work on a **copy** of the log export, never the only copy, so that a slip cannot destroy evidence. Write the question first in plain words: "Which accounts had more than 20 failed sign-ins in one hour?" Then choose a tool. Test on a small sample file of ten or twenty lines where you already know the answer. If your script says four failures and you counted three by eye, you have a bug, and it is far easier to find on twenty lines than on forty-eight thousand.

Check the result against a few lines read by hand, even after the test passes. Real logs contain surprises, such as lines in a slightly different format, that a clean sample does not. A script that silently ignores those lines produces a confident, wrong number. Reading a few real lines first, before writing anything, is the cheapest insurance an analyst has.

### Common mistakes

- Running a script found online without reading it (lesson 5 explains why).
- Trusting a result without checking it against a few lines read by hand.
- Writing a long script when a single command line would do, or the reverse.

### Key ideas

- A script is saved commands: it makes work repeatable, checkable and fast on large data, and it records your method.
- Analyst scripts mostly count, extract, compare, convert and format.
- Bash suits quick questions on Linux text logs, PowerShell suits Windows data, and Python suits larger or reusable jobs.
- Keep early scripts read-only; scripts that change systems need approval and testing.
- State the question first, test on a small sample with a known answer, and spot-check the full result.

### Key terms

- **Script**: a text file of commands that a program runs in order.
- **Parsing**: breaking text into its meaningful fields.
- **Sample data**: a small set of records with a known answer, used to test.

## Lesson 2: Bash and PowerShell for filtering and counting log lines

Almost every question you ask of a log has the same three parts. First you filter, keeping only the lines that matter, such as failed sign-ins. Then you extract the field you care about, such as the source address. Then you count, to see which values appear most. Bash and PowerShell both do this well, but they work in different ways, and understanding the difference makes both easier to learn. By the end of this lesson you should be able to count failed SSH logins by source address on Linux and failed Windows logons by account in PowerShell, and explain what each stage of the command does.

### Bash: small tools joined by pipes

Bash follows a simple idea: each tool does one job on text, and the **pipe** character `|` sends the output of one tool into the next. You build an answer by chaining tools. The four you will use most are these. `grep` keeps the lines that contain a pattern. `awk` splits each line into fields and lets you print the ones you want. `sort` puts lines in order. `uniq -c` collapses runs of identical adjacent lines into one line with a count in front. The last point is easy to miss: `uniq` only notices duplicates that sit next to each other, so you must `sort` first, or you will get many small counts instead of one total.

Look at what a failed SSH sign-in looks like in a Linux authentication log (module 33):

```text
Dec 17 03:12:01 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2
```

The line holds a timestamp, the host name, the program (`sshd`, the SSH server), and a message. The message says the password was wrong, that the account `admin` does not exist on this machine, and that the attempt came from 203.0.113.50. To count attempts per address we filter for "Failed password", then pull out the word that follows `from`.

### Reading the Bash pipeline stage by stage

```bash
grep 'Failed password' auth.log \
  | awk '{for (i=1; i<=NF; i++) if ($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -nr | head -10
```

The backslashes at the end of a line tell Bash the command continues on the next line. `grep 'Failed password' auth.log` prints only the failed lines from the file. `awk` reads each of those lines, where `NF` is the number of fields in the line. The loop walks along the fields and, when a field equals `from`, prints the field after it, which is the address. Using the word `from` as an anchor, instead of a fixed field number, matters because the "invalid user" form of the line has two extra words, which would shift a fixed position. Then `sort` groups equal addresses together, `uniq -c` counts each group, `sort -nr` orders by that count from highest to lowest, and `head -10` keeps the first ten lines. For two failures from 203.0.113.50 and one from 198.51.100.7, the output is `2 203.0.113.50` then `1 198.51.100.7`.

### PowerShell: passing objects, not text

PowerShell has the same chaining idea with one big difference. Commands pass **objects**, which are structured items with named properties, rather than plain text. You rarely need to cut up lines, because the data already has fields. `Select-String` searches text files like `grep`. `Group-Object` counts items by a property, `Sort-Object` orders them and `Select-Object` chooses which properties to show.

For Windows event logs (module 31) the command is `Get-WinEvent`. Its `-FilterHashtable` parameter lets you say which log, which event ID and which time range you want, and Windows does the filtering before returning events. Microsoft's documentation notes this is more efficient than retrieving everything and filtering afterwards with `Where-Object`, so on a busy server it is the difference between seconds and minutes. Event ID 4625 is Windows' record of a failed logon.

### Reading the PowerShell pipeline

```powershell
Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4625 } -MaxEvents 5000 |
  Group-Object { $_.Properties[5].Value } |
  Sort-Object Count -Descending |
  Select-Object -First 10 Count, Name
```

The first line fetches up to 5,000 events from the Security log with ID 4625. `Get-WinEvent` returns the newest events first by default, so `-MaxEvents 5000` gives you the 5,000 most recent failures, not the oldest. `Group-Object` groups them by the expression in braces. Inside it, `$_` stands for the current event, and `Properties` is the list of fields in the event. According to Microsoft's description of event 4625, the fields appear in a fixed order: index 5 is the name of the account that failed to log on, and index 19 is the source network address. The position is easy to get wrong by one, so confirm it on your own system by printing `$_.Properties` for one event before relying on it. `Sort-Object Count -Descending` puts the most-targeted accounts at the top and `Select-Object` shows the count and the account name.

Reading the Security log needs an elevated PowerShell session or an account that has been granted permission to read it. Without that you will see an error rather than events, which is a common first surprise.

### In practice

Build a pipeline one pipe at a time. Run only `grep 'Failed password' auth.log | head` first and look at the lines. Then add the `awk` stage and look again. Most mistakes become visible at the first stage whose output looks wrong, and you find them in seconds instead of staring at a final result that is somehow empty.

Compare the two answers for the same question. Bash gives you an address count from text; PowerShell gives you an account count from objects. In a real investigation you often need both: the Linux web server for who tried to sign in remotely and a Windows file server for which accounts were hit.

### Common mistakes

- Forgetting `sort` before `uniq -c`, which gives many small counts instead of one total.
- Matching the wrong field because a log line has a different shape. The failed-user line has an extra word, "invalid user", for unknown accounts.
- Using `-MaxEvents` without realising it returns only the newest events, so older failures are missed.

### Key ideas

- Most log questions are filter, extract, count.
- Bash chains small text tools with pipes; `uniq -c` needs sorted input.
- Anchor on a word like `from` rather than a field number when line shapes vary.
- PowerShell passes objects, so you group and sort by property instead of cutting text.
- `Get-WinEvent -FilterHashtable` filters at the source and is faster than filtering afterwards; event 4625 is a failed logon, with the account name at `Properties[5]` and source address at `Properties[19]`.
- Build and test a pipeline one stage at a time.

### Key terms

- **Pipe**: an operator that sends one command's output into the next command.
- **Object pipeline**: PowerShell's way of passing structured objects between commands.
- **`Get-WinEvent`**: the PowerShell command that reads Windows event logs.

## Lesson 3: Python basics for parsing and summarising logs

The Bash pipeline from lesson 2 is fine for "who failed most?" Now the IT manager asks a harder question: "Which addresses made more than 20 failed attempts within a single hour, and against which accounts?" That needs counting by two things at once, a threshold, and a tidy report. You could stretch a Bash pipeline to do it, but nobody would be able to read it afterwards. Python is the next step when a pipeline gets hard to read. By the end of this lesson you should be able to read a log line by line in Python, pull out fields, count them, apply a threshold and check that the parser did not quietly skip data.

### Reading a file one line at a time

A Python script that reads a log follows a pattern you will reuse constantly. You open the file, loop over its lines, and do something with each one. Writing the loop with `with open(...) as f:` makes sure the file is closed properly when the block ends, even if an error occurs. Looping directly over `f` reads one line at a time, so the script works on a log of several gigabytes without loading it into memory.

Two options on `open` save trouble on real logs. `encoding="utf-8"` says how to turn bytes into text, so you are not at the mercy of the machine's default. `errors="replace"` tells Python to substitute a placeholder for any byte it cannot decode instead of crashing. Logs routinely contain odd bytes, because attackers deliberately send them in usernames and user-agent strings, and one bad byte should not abort a run that has processed a million good lines.

### Counting with dictionaries and Counter

To count things you need somewhere to keep the counts. A **dictionary** stores pairs of a key and a value, such as an address and the number of times you have seen it. Python's `collections.Counter` is a dictionary designed for counting: you write `counts[key] += 1` and a key you have not seen before starts at zero without any extra code. Keys can be pairs. Using `(address, hour)` as the key lets you count per address per hour, which is exactly what the threshold question needs.

**Threshold logic** is then a simple comparison. After counting, you go through the totals and report any that exceed your limit, here more than 20 failures. Put that limit in a named variable at the top of the script so that anyone reading it can see and change it.

### Separate reading, extracting and summarising

As scripts grow, keep three jobs apart: reading the lines, extracting fields from a line, and summarising the counts. Putting each in its own function makes the script easier to test, because you can feed the extraction function a single sample line and check what it returns. It also makes changes safer. If the log format changes, only the extraction function needs to change. A function that takes one line and returns the account and address, or nothing at all when the line is not a failed login, is also easy to test by calling it on three sample lines and checking each answer.

### Check that the parser did what you think

The most important habit in log scripting is to distrust your own parser. If your pattern matches only half the lines because of a format difference, the script will not complain. It will print a clean, confident, wrong table. So make the script count and print how many lines it read, how many matched and how many it skipped. If 48,000 lines were read and 120 matched, ask whether that is plausible. If the log also contains an "Accepted password" line you were not expecting to match, check that too.

### A complete example

This script counts failed SSH sign-ins per source address and hour, and reports the busy ones:

```python
import re
from collections import Counter

THRESHOLD = 20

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
    if n > THRESHOLD:
        print(f"{hour}h  {ip}  {n} failures")
```

Walk through it. The `re.compile` line builds the pattern once, instead of rebuilding it for every line; lesson 4 explains the pattern itself. `read` and `matched` are the sanity counters. For each line, `pattern.search(line)` returns a match object if the pattern is found and `None` if not, so `if not m: continue` skips lines that are not failed logins. `m.groups()` returns the captured pieces, the account and the address. Slicing the first nine characters of a syslog line gives the month, day and hour, such as `Dec 17 03`, which is a rough hour bucket. `counts.most_common()` gives pairs sorted from highest count to lowest, and the loop prints those over the threshold. On the sample from the previous lesson, with only three failures, nothing exceeds 20, so only the summary line prints, which is correct.

### Timestamps need care

Syslog timestamps do not include a year, and they use the clock and time zone of the host that wrote them. If you combine logs from several servers, lines that look simultaneous may not be. Where possible, prefer logs with ISO 8601 timestamps such as `2026-12-17T03:12:01Z`, which include the year and time zone and sort correctly as plain text. The slicing used above is acceptable for a known syslog sample, but check the format on your own logs before relying on character positions.

### Using only what you need

Prefer Python's standard library: `re` for patterns, `collections` for counting, `csv` and `json` for formats, `datetime` for dates. Every outside package you install is code you have to trust, and standard-library scripts run on any machine with Python. That matters on an investigation workstation or a locked-down server, where you may not be allowed to install anything, and where a script that needs no setup is one you can hand to a colleague and expect to run. If someone else will read the results in a spreadsheet, write them out with the `csv` module rather than printing text.

### In practice

Start by running the script on your sample file and compare its output with your hand count. Then run it on the full export and compare the matched count with a quick `grep -c 'Failed password' auth.log` in Bash. The two numbers should agree. If they do not, your pattern is missing lines, and finding out why is the real work.

### Common mistakes

- Reading the whole file into memory when a line-by-line loop would do.
- Assuming every line matches, then crashing on the first line that does not.
- Cutting a timestamp by position (`line[:9]`) when the format varies. It is fine for a known syslog sample; check the format on your own logs.

### Key ideas

- Open the file with `with`, loop line by line, and give an encoding and `errors="replace"`.
- A dictionary, or a `Counter`, stores counts; a pair such as address and hour can be the key.
- Threshold logic compares totals with a named limit.
- Keep reading, extracting and summarising apart.
- Print lines read, matched and skipped, and cross-check with another tool.
- Prefer the standard library and ISO 8601 timestamps.

### Key terms

- **Dictionary**: a collection of key and value pairs.
- **`Counter`**: a Python dictionary specialised for counting items.
- **Threshold**: the count above which something is reported.

## Lesson 4: Regular expressions for IP addresses, timestamps and usernames

Look again at the line `Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2`. A person sees the account and the address instantly. A program needs a precise description of where they are, and that description must still work when the account is `root` and the words "invalid user" are missing. A regular expression is that description. By the end of this lesson you should be able to read a simple pattern, write one for a log field, and know the two main ways patterns go wrong.

### What a regular expression is

A **regular expression**, or regex, is a pattern that describes the shape of text. `grep -E`, PowerShell's `-match` operator and `Select-String`, and Python's `re` module all understand it, with small differences in syntax. Instead of saying "find the exact text 203.0.113.50", you say "find three groups of one to three digits separated by dots", which finds every address in the log, not just one.

The pieces are few. A backslash plus a letter is a class of character: `\d` is one digit, `\w` is a letter, digit or underscore, and `\S` is any character that is not a space. A dot `.` matches any single character. Quantifiers say how many: `+` means one or more, `*` means zero or more, and `{1,3}` means between one and three. Round brackets make a **group**, and the text a group matches can be pulled out as a field. A vertical bar `|` means "or". A group written `(?: ... )` groups without capturing, and a question mark after a group makes it optional.

### Building the address pattern

Start with one number: `\d{1,3}` matches one to three digits. An address is that, followed three times by a dot and another number. A dot must be escaped as `\.`, because a bare `.` means "any character" and would let `203x0x113x50` match. So the pattern is `\d{1,3}(\.\d{1,3}){3}`: a number, then three repetitions of dot and number.

This pattern describes the **shape** of an address, not whether one is valid. It also matches `999.1.1.1`, which no network would assign. For a log written by a real system, the shape is usually enough, because the system only writes real addresses. If validity matters, as when the text came from outside, check the matched string afterwards with Python's `ipaddress` module, which rejects impossible values.

### Timestamps and capture groups

A syslog-style time such as `03:12:01` matches `\d{2}:\d{2}:\d{2}`, exactly two digits, a colon, two digits, a colon, two digits. An ISO 8601 date and time, such as `2026-12-17T03:12:01Z`, matches `\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z`. Both patterns find the timestamp, but reading it as a date is a separate step handled by `datetime`.

**Capture groups** are how you pull a field out. In `for (\S+) from (\S+)`, the first group captures whatever non-space text follows "for" and the second captures what follows "from". After a successful match, group 1 is the account and group 2 is the address. Because the "invalid user" form puts two extra words between "for" and the account, a pattern that must work on both lines includes an optional, non-capturing piece: `for (?:invalid user )?(\S+) from`. The optional part is present on lines for unknown accounts and absent otherwise, and the capture group still holds just the account.

### A worked example

```python
import re

line = "Dec 17 03:12:01 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2"
m = re.search(r"Failed password for (?:invalid user )?(\S+) from (\d{1,3}(?:\.\d{1,3}){3})", line)
print(m.group(1), m.group(2))   # admin 203.0.113.50
```

The `r` before the quotation mark makes this a **raw string**, so Python leaves the backslashes alone for the regex engine. Without it, Python would try to interpret sequences such as `\d` itself and warn or misbehave. `re.search` looks for the pattern anywhere in the line and returns a match object. `m.group(1)` is the first captured group, `admin`, and `m.group(2)` is the address. Try the same code on a line for the account `root`, with no "invalid user", and you will get `root` and its address. That is the test that proves the optional piece works.

### Too loose and too tight

Two opposite mistakes cause most trouble. A pattern that is too loose matches things you did not intend. A single greedy `.*` will happily run across the line and swallow far more than you wanted, so a pattern like `for (.*) from` can capture `invalid user admin` as the account. A pattern that is too tight misses valid lines. If you wrote `for (\S+) from` and nothing else, every attempt on an unknown account would be skipped, and your count would be wrong in the exact case attackers cause most often. Build the pattern up slowly, test it on real sample lines, and print what each group captured for five lines to compare against what you can see by eye.

### Patterns that run for too long

Some patterns can take enormous time on particular input. A nested repeat such as `(a+)+` forces the engine to try an exploding number of ways to split a long string of `a` characters when the match fails. An attacker who controls the text can send such input on purpose, which is called **ReDoS**, regular expression denial of service. For analysts the practical rule is to keep patterns simple, avoid repeats inside repeats, and be most careful when the text comes from outside, since log lines frequently do.

### In practice

Test patterns on a small sample before running on the full export. Online regex testers are convenient for learning, but never paste real log data into a public site, because it may include usernames and addresses that belong to your organisation. Use invented lines or a tester you run locally. Keep a short notes file of patterns that have worked for the logs you handle most, such as your firewall, SSH and web server formats. Next time you will start from a tested pattern, not from scratch.

### Common mistakes

- Forgetting to escape the dot in an address. An unescaped `.` matches any character.
- Treating "matches the shape" as "is valid".
- Using one greedy `.*` across a whole line and capturing more than intended.

### Key ideas

- A regular expression describes the shape of text, and the same ideas work in grep, PowerShell and Python.
- `\d`, `\S`, `+`, `{1,3}`, groups and `|` are the building blocks; escape dots in addresses.
- A pattern matches shape, not validity: use `ipaddress` when validity matters.
- Capture groups extract fields, and a non-capturing optional piece handles variants such as "invalid user".
- Use raw strings in Python.
- Test on real sample lines; avoid patterns that are too loose, too tight or that repeat inside repeats.

### Key terms

- **Regular expression (regex)**: a pattern used to match and extract text.
- **Capture group**: the part of a pattern in brackets whose match is returned as a field.
- **ReDoS**: regular expression denial of service, caused by a pattern that runs very slowly on some input.

## Lesson 5: Writing safe, readable scripts and handling untrusted data

Your script reads a web server log. One request in that log carries a username that an attacker typed: `x"; rm -rf ~; echo "`. If your script ever pastes that username into a shell command, the shell will run the attacker's text as instructions, on your machine, with your permissions. The log is not just data. Some of it was written by the people you are defending against. By the end of this lesson you should be able to explain why log text is untrusted, name the dangerous habits in Bash, Python and PowerShell, and write scripts that others can read and trust.

### Log content is untrusted input

Everything in a log that a remote user could influence is **untrusted input**: usernames typed into a login form, URL paths and parameters, user-agent strings, email subjects, file names. Attackers know that analysts read these fields, and they sometimes fill them with quotes, shell symbols, escape sequences or very long text, hoping to break the tool that reads them. Your scripts must treat such text as plain data to be counted and printed, never as something to be run. The same applies to files you are given during an investigation, such as a suspicious attachment's name or a malware report copied from a forum.

### Never build commands out of log text

The root of most script vulnerabilities is gluing data into a command. In Bash, an unquoted variable such as `$user` can split into several words, and `eval` on a field runs it as code. Quote variables as `"$file"` so that each stays one word. In Python, avoid `os.system` and `eval` on data. If you must run another program, pass the arguments as a list to `subprocess.run([...])` without a shell, so that each item is one argument, whatever characters it contains. In PowerShell, avoid `Invoke-Expression` on anything that came from data. If you ever want to use one of these "to make parsing easier", that is the moment to stop and find another way.

A Bash script can also protect itself. Putting `set -euo pipefail` at the top makes the script stop on the first error (`-e`), refuse to use a variable that was never set (`-u`) and treat a failure anywhere in a pipeline as a failure of the whole pipeline (`pipefail`). Without it, a script can carry on after a failed step and print a result built on missing data.

### Output can be hostile too

Spreadsheets are an overlooked risk. If you write results to a CSV and open it in a spreadsheet program, any cell that begins with `=`, `+`, `-` or `@` may be treated as a formula and executed. An attacker can arrange for a username such as `=HYPERLINK(...)` to appear in your results. When you export data you did not generate, neutralise such cells by putting a single quote in front of them, or a tab character at the start of the quoted field. OWASP warns that neither is fully reliable once Excel reopens a saved file, so where you can, write the results as plain text instead.

Be careful with indicators too. When you put a suspicious address or web address in a ticket or chat message, **defang** it so nobody can click it by accident: write `203.0.113[.]50` and `hxxps://example[.]com`. A defanged indicator is still readable and searchable by people but not a live link.

### Secrets, privacy and failure

Never put passwords, API keys or tokens in a script. Read them from the environment or from your organisation's secrets store, and never commit them to a shared repository, where they stay in the history even after deletion. Sign-in logs identify real employees, so treat the results as personal data, share them only with people who need them and follow your organisation's policy.

Finally, scripts should fail loudly and helpfully. If the input file is missing, say which file and exit. If some lines were skipped because they did not match, print how many. A script that ends with a blank result tells you nothing, whereas one that says "0 lines matched out of 48,000" tells you the pattern is wrong.

### Readable scripts

A script is read many times more often than it is written, often by a colleague checking your work under pressure. Give it a comment at the top saying what it is for and what input it expects. Use meaningful names such as `failed_by_ip`, not `x`. Put constants such as the threshold of 20 at the top where a reviewer can find them. Produce one clear output. These habits cost seconds and decide whether a script can be trusted.

Here is a short Bash script that follows them:

```bash
#!/usr/bin/env bash
# Count failed SSH logins per source address in the file given as the first argument.
set -euo pipefail

file="$1"
grep 'Failed password' "$file" \
  | awk '{for (i=1; i<=NF; i++) if ($i=="from") print $(i+1)}' \
  | sort | uniq -c | sort -nr | head -10
```

The first line chooses the interpreter. The comment states the purpose and input. `set -euo pipefail` makes failures visible. `file="$1"` stores the first argument and the quotes around `"$file"` keep a file name with spaces in one piece. If the file does not exist, `grep` fails and the script stops with an error rather than printing nothing.

### In practice

Before you run anyone else's script, read all of it, even if it came from a colleague or a well-known site. Then run it first on a throwaway virtual machine (module 8) that holds no real data and has no access to your network. Keep your own scripts and notes in version control, a shared repository that records every change, so a colleague can review them and you can see what changed when a result looks different from last month's.

### Common mistakes

- Running a downloaded script as an administrator without reading it.
- Using `eval` or `Invoke-Expression` to "make parsing easier".
- Pasting real indicators or log lines into public paste sites and online tools.
- Leaving a secret in a script that is then shared.

### Key ideas

- Log fields can be written by attackers, so treat all of them as untrusted data.
- Never build a command from log text: quote variables, avoid `eval`, `os.system` and `Invoke-Expression`, and pass arguments as lists.
- `set -euo pipefail` makes Bash scripts stop on errors.
- Guard outputs: neutralise spreadsheet formulas and defang indicators.
- Keep secrets out of scripts and treat user data with care.
- Make scripts readable, report what they skipped, read others' scripts before running them, and use a throwaway machine.

### Key terms

- **Untrusted input**: data that comes from outside your control and might be malicious.
- **Defang**: changing an indicator so it cannot be clicked or resolved by accident.
- **CSV injection**: a spreadsheet cell that contains a formula which runs when the file is opened.
- **Version control**: a system that records the history of changes to files.
