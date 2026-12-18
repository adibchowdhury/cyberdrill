# Module 49: Conditionals and Loops

A script that only runs commands in a fixed order is just a saved checklist. Conditions let it make decisions, and loops let it repeat work over a list of files, users or servers. This module covers testing values and files, `if` and `case`, `for` and `while` loops, and arithmetic and string comparison, finishing with the pattern behind most real automation: read a list, check each item, act, and report.

## Lesson 1: Tests and conditions

Every decision in a script comes from a command's exit status. The `test` command, written `[ ]`, and Bash's `[[ ]]` produce that status from a comparison.

### Key ideas
- A condition is a command. If it exits with status 0 it counts as **true**; any other status is **false**. This is the reverse of many programming languages.
- `[ expression ]` is the `test` command. It needs **spaces** inside the brackets, and around every operator: `[ "$a" = "$b" ]`.
- `[[ expression ]]` is a Bash keyword with extra features: pattern matching with `==`, regular expressions with `=~`, `&&` and `||` inside the brackets, and no word splitting of unquoted variables. It does not work in plain `sh`.
- **File tests**: `-e` exists, `-f` is a regular file, `-d` is a directory, `-r` `-w` `-x` are readable, writable and executable by you, `-s` exists and is not empty, `-L` is a symbolic link.
- **String tests**: `=` equal, `!=` not equal, `-z` is empty, `-n` is not empty.
- **Number tests** use letters, not symbols: `-eq` `-ne` `-lt` `-le` `-gt` `-ge`.
- Combine tests with `&&` (and), `||` (or) and `!` (not). `command1 && command2` runs the second only if the first succeeded.
- Any command can be a condition. `grep -q pattern file` returns 0 when it finds a match and prints nothing, which makes it ideal in an `if`.

### In practice
- Test things from the command line and look at the status:

```bash
[ -f /etc/passwd ]; echo $?     # 0
[ -d /etc/passwd ]; echo $?     # 1
[ "$USER" = "root" ]; echo $?
[ 5 -gt 3 ]; echo $?            # 0
```

- Use `&&` and `||` as short conditions:

```bash
[ -d /var/backups ] || mkdir -p /var/backups
grep -q '^deploy:' /etc/passwd && echo "deploy user exists"
```

- Check that a script is running as `root`:

```bash
if [ "$(id -u)" -ne 0 ]; then
    echo "run as root" >&2
    exit 1
fi
```

- Match a pattern with `[[ ]]`:

```bash
file="report-2026-12.csv"
[[ $file == report-*.csv ]] && echo "looks like a report"
```

### Common mistakes
- Leaving out the spaces: `[$a=$b]` is an error, and `[ $a=$b ]` always tests as true because it is a single non-empty word.
- Comparing numbers with `=` or strings with `-eq`. Use `-eq` for numbers and `=` for text.
- Not quoting a variable inside `[ ]`. If it is empty, `[ $name = "bob" ]` becomes `[ = "bob" ]` and fails with an error.
- Using `==` inside `[ ]` and relying on it. It works in Bash but is not portable to `sh`; use `=`.
- Forgetting that 0 is true in the shell.

### Key terms
- **Exit status**: the number a command returns; 0 is success and counts as true.
- **test / `[ ]`**: the command that evaluates a condition.
- **`[[ ]]`**: Bash's extended test with pattern and regular-expression matching.
- **File test**: an operator such as `-f` or `-d` that checks a file's type or permissions.
- **Short-circuit**: `&&` and `||` running the second command only when the first's result requires it.

## Lesson 2: if and case

`if` runs commands only when a condition is true. `case` chooses between several actions by matching a value against patterns, and is neater than a long chain of `if` statements.

### Key ideas
- The form of `if` is: `if condition; then ... elif condition; then ... else ... fi`. The `elif` and `else` parts are optional. `fi` is `if` backwards and closes the block.
- The condition is any command, so you can write `if grep -q root /etc/passwd; then`, with no brackets.
- Indent the body of every block. The shell does not need it, but people do.
- `case "$value" in pattern) commands ;; esac` compares `$value` to each pattern in turn and runs the first match. Each branch ends with `;;`.
- Patterns in `case` use shell globs (`*`, `?`, `[a-z]`). Use `|` to match alternatives, such as `start|begin)`. A final `*)` catches everything else.
- `case` is the standard tool for handling a command word or option, as init scripts do with `start`, `stop` and `restart`.
- Check for the failure case first and exit early. This keeps the main work from being nested several levels deep.

### In practice
- An `if` with all three parts:

```bash
#!/bin/bash
usage=$(df --output=pcent / | tail -n 1 | tr -dc '0-9')

if [ "$usage" -ge 90 ]; then
    echo "CRITICAL: root filesystem ${usage}% full"
elif [ "$usage" -ge 75 ]; then
    echo "WARNING: root filesystem ${usage}% full"
else
    echo "OK: root filesystem ${usage}% full"
fi
```

- Use a command directly as the condition:

```bash
if systemctl is-active --quiet sshd; then
    echo "sshd is running"
else
    echo "sshd is NOT running" >&2
fi
```

- Handle an action word with `case`:

```bash
#!/bin/bash
case "$1" in
    start)
        echo "Starting the service" ;;
    stop|halt)
        echo "Stopping the service" ;;
    status)
        systemctl status myapp ;;
    *)
        echo "usage: $0 {start|stop|status}" >&2
        exit 2 ;;
esac
```

- Fail early when a file is missing:

```bash
config=/etc/myapp.conf
if [ ! -r "$config" ]; then
    echo "cannot read $config" >&2
    exit 1
fi
```

### Common mistakes
- Forgetting `then` or `fi`, which gives errors such as `syntax error: unexpected end of file`.
- Putting `then` on the same line without a `;` before it (`if [ ... ] then` is wrong; `if [ ... ]; then` is right).
- Forgetting `;;` at the end of a `case` branch.
- Writing `else if` where `elif` was meant, and then missing a `fi`.
- Using `case` with a quoted pattern when you wanted a wildcard to expand. Quoting turns `"*"` into a literal asterisk.

### Key terms
- **if / elif / else / fi**: the shell's conditional block.
- **case**: a statement that chooses a branch by matching a value to patterns.
- **Glob**: a file-name style pattern such as `*.log`.
- **Guard clause**: a check near the top of a script that exits early on a bad condition.
- **Branch**: one path a script can take after a decision.

## Lesson 3: for loops

A `for` loop runs the same commands once for each item in a list. It is how you apply an action to every file, user or server.

### Key ideas
- The form is `for item in list; do ... done`. The variable holds one item at a time.
- The list can be words you type (`for host in web01 web02 db01`), a pattern that expands to files (`for f in /var/log/*.log`), a brace range (`{1..5}`), or the output of a command.
- A glob such as `*.txt` is expanded by the shell into separate file names, and each stays whole even if it contains a space, provided you quote the variable when you use it: `"$f"`.
- If a glob matches nothing, Bash passes the pattern itself as the item. Test that the item exists (`[ -e "$f" ]`) or run `shopt -s nullglob` to make an unmatched pattern expand to nothing.
- Avoid `for f in $(ls)` and `for line in $(cat file)`. Command output is split on every space, so names containing spaces break. Use globs for files and `while read` for lines.
- A C-style loop is also available: `for ((i = 1; i <= 5; i++)); do ... done`.
- `break` leaves the loop. `continue` skips to the next item.

### In practice
- Loop over a few named items:

```bash
for svc in sshd cron rsyslog; do
    if systemctl is-active --quiet "$svc"; then
        echo "$svc: running"
    else
        echo "$svc: NOT running"
    fi
done
```

- Loop over files, with a safe check for an empty match:

```bash
shopt -s nullglob
for f in /var/log/*.log; do
    size=$(stat -c %s "$f")
    echo "$f is $size bytes"
done
```

- Rename every `.txt` file to `.bak` (the `${f%.txt}` removes the extension):

```bash
for f in *.txt; do
    mv -- "$f" "${f%.txt}.bak"
done
```

- Count with a range and with the C-style form:

```bash
for n in {1..3}; do echo "attempt $n"; done
for ((i = 0; i < 3; i++)); do echo "i=$i"; done
```

- Skip some items and stop early:

```bash
for user in alice bob carol; do
    [ "$user" = "bob" ] && continue
    echo "processing $user"
done
```

### Common mistakes
- Looping over `$(ls)`, which breaks on names with spaces and tabs.
- Forgetting to quote `"$f"` inside the loop and breaking on file names with spaces.
- Running a loop that changes many files without testing it first. Put `echo` before the dangerous command, read the output, then remove the `echo`.
- Not handling a pattern that matches nothing, so the loop runs once with the literal text `*.log`.
- Using `{1..$n}` with a variable. Brace ranges do not expand variables; use the C-style loop or `seq`.

### Key terms
- **for loop**: repeats commands once for each item in a list.
- **Loop variable**: the variable that holds the current item.
- **Brace expansion**: `{1..5}` or `{a,b}` expanded by the shell into several words.
- **nullglob**: a Bash option that makes an unmatched glob expand to nothing.
- **break / continue**: leave the loop, or skip to its next item.

## Lesson 4: while loops

A `while` loop repeats as long as a condition is true. It suits reading a file line by line, retrying until something works and waiting for an event.

### Key ideas
- The form is `while condition; do ... done`. The loop ends when the condition becomes false. `until` is the opposite: it runs until the condition becomes true.
- The standard way to read a file is `while IFS= read -r line; do ... done < file`. `IFS=` keeps leading and trailing spaces, and `-r` keeps backslashes.
- The `< file` goes after `done`, so the whole loop reads from the file. Putting it there, instead of piping `cat file |` into the loop, keeps variables set inside the loop (see Module 48).
- Use `while read -r a b c` to split each line into fields, such as the user name and the department from a list.
- A loop that waits needs a **limit**, such as a counter or `timeout`, or it may run forever on a problem.
- `while true; do ...; done` is an endless loop, normally ended with `break` or by the user pressing `Ctrl+C`.
- Command output can feed a loop with **process substitution**: `while read -r line; do ...; done < <(command)`.

### In practice
- Read a list of names, skipping blank lines and comments:

```bash
#!/bin/bash
while IFS= read -r name; do
    [ -z "$name" ] && continue
    [[ $name == \#* ]] && continue
    echo "Found: $name"
done < users.txt
```

- Read several fields from a comma-separated file:

```bash
while IFS=, read -r user dept; do
    echo "$user works in $dept"
done < staff.csv
```

- Wait for a service to listen, with a limit:

```bash
tries=0
until ss -ltn | grep -q ':8080 '; do
    tries=$((tries + 1))
    if [ "$tries" -ge 10 ]; then
        echo "port 8080 did not open" >&2
        exit 1
    fi
    sleep 2
done
echo "port 8080 is open"
```

- Process the lines of a command's output and keep a counter:

```bash
count=0
while read -r line; do
    count=$((count + 1))
done < <(journalctl -p err -b --no-pager -q)
echo "$count error lines since boot"
```

### Common mistakes
- Piping into the loop (`cat file | while read ...`) and then finding that a counter is back to 0 after the loop, because the loop ran in a subshell.
- Forgetting `-r`, so backslashes in the data are changed.
- Having a command inside the loop read standard input too, such as `ssh` or `ffmpeg`, which swallows the rest of the file. Give it `< /dev/null` or use `ssh -n`.
- Writing a wait loop with no limit, so a failed service leaves the script hanging forever.
- A last line with no trailing newline is skipped by `read`. Handle it with `while read -r line || [ -n "$line" ]`.

### Key terms
- **while / until**: loops that run while, or until, a condition is true.
- **IFS**: the characters used to split a line into fields.
- **Process substitution**: `<(command)`, which lets a command's output be read like a file.
- **Subshell**: a child shell, where variable changes do not reach the parent.
- **Timeout**: a limit that stops a script waiting forever.

## Lesson 5: Arithmetic and string comparison

Scripts count things, compare sizes and match text. Bash does whole-number arithmetic itself, and has built-in string tools, so you rarely need an external command for simple jobs.

### Key ideas
- `$(( expression ))` does **integer arithmetic**: `+ - * / %` and `**` (power). Variables inside do not need a `$`. Division discards the remainder: `$((7 / 2))` is 3.
- `(( expression ))` is an arithmetic test that is true when the result is not zero, and lets you write `(( count > 5 ))` or `(( i++ ))`.
- Bash cannot do decimals. For those, use `bc` (`echo "scale=2; 7/2" | bc`) or `awk`.
- A number written with a leading zero, such as `08`, is treated as octal in arithmetic, so `$((08))` is an error. Strip the zero or write `$((10#08))`.
- Compare numbers with `-eq -lt -gt` in `[ ]`, or with `== < >` inside `(( ))`. Compare text with `=` and `!=`.
- In `[[ ]]`, `<` and `>` compare strings by alphabetical order. Inside `[ ]` they must be escaped, or the shell treats them as redirection.
- String tools built into Bash: `${#var}` length, `${var:2:3}` a substring, `${var#prefix}` and `${var%suffix}` remove text from the start or end, `${var/old/new}` replace, `${var^^}` upper case and `${var,,}` lower case.
- Compare text without regard to case by converting it first: `[ "${a,,}" = "${b,,}" ]`.

### In practice
- Do arithmetic and keep totals:

```bash
total=0
for f in /var/log/*.log; do
    [ -f "$f" ] || continue
    size=$(stat -c %s "$f")
    total=$((total + size))
done
echo "logs use $((total / 1024 / 1024)) MiB"
```

- Use `(( ))` as a condition and a counter:

```bash
attempts=0
while (( attempts < 3 )); do
    echo "try $((attempts + 1))"
    (( attempts++ ))
done
```

- Work out a percentage with integers:

```bash
used=45
total=60
echo "$(( used * 100 / total ))% used"
```

- Check text with a pattern or a regular expression:

```bash
ip="192.168.10.5"
if [[ $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
    echo "looks like an IPv4 address"
fi

answer="Yes"
[ "${answer,,}" = "yes" ] && echo "confirmed"
```

- Change text with parameter expansion:

```bash
fqdn="web01.example.com"
short="${fqdn%%.*}"
echo "${short^^}"     # WEB01
```

### Common mistakes
- Expecting decimals. `$((10 / 4))` is 2, not 2.5.
- Writing `$((08 + 1))` with a leading zero and getting an "invalid number" error from octal handling.
- Using `-eq` on text, which prints `integer expression expected`.
- Using `<` or `>` in `[ ]` without escaping, which silently creates or reads a file called by the other operand.
- Matching an address with a regular expression and assuming it is valid. The pattern above also accepts `999.999.999.999`, so check each number's range if it matters.

### Key terms
- **Arithmetic expansion**: `$(( ))`, replaced by the result of an integer calculation.
- **Integer arithmetic**: calculation with whole numbers only.
- **Octal**: base 8, which Bash assumes for numbers written with a leading zero.
- **Parameter expansion**: operations such as `${var%suffix}` that change a variable's value as it is used.
- **Regular expression**: a pattern language for matching text, used in Bash with `=~`.
