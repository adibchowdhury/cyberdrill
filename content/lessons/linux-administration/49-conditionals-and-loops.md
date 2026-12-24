# Module 49: Conditionals and Loops

A script that only runs commands in a fixed order is just a saved checklist. Conditions let it make decisions, and loops let it repeat work over a list of files, users or servers. This module covers testing values and files, `if` and `case`, `for` and `while` loops, and arithmetic and string comparison. One example runs through it: HR sends you a list of new employees, and you have to create an account for each one on the server `web01` without typing the same commands thirty times. By the end you will read a list, check each item, act on it and report what happened, which is the pattern behind most real automation.

## Lesson 1: Tests and conditions

Before a script creates an account for a new employee, it should ask a question: does that account already exist? Before it copies a file, it should ask whether the file is there. Every decision in a script starts with a question like these, and the shell answers them in a way that surprises people who have programmed in other languages. This lesson shows how the shell represents "yes" and "no", how to write the tests that ask about files, text and numbers, and how to combine them. After it you will be able to write any condition the next lessons need.

### A condition is a command and its exit status

When a command finishes, it leaves behind a small number called its **exit status**. By convention 0 means the command succeeded, and any other number (1 to 255) means something went wrong. You can see the status of the last command in the special variable `$?`. For example, `grep root /etc/passwd` finds a line and leaves 0, while `grep nobody-here /etc/passwd` finds nothing and leaves 1.

The shell builds its decisions on this number. In a condition, an exit status of 0 counts as **true** and anything else counts as **false**. This is the reverse of most programming languages, where 0 is false, and it is the first thing to get comfortable with. It makes sense once you remember that 0 means "the command worked". The question "did it work?" is answered yes with 0.

A consequence is that any command can be a condition. You do not need a special comparison operator to ask whether a user exists: you run a command that succeeds when the user exists. For instance `id alice` prints the user's details and exits with 0 if `alice` exists, and prints an error and exits with 1 if not. When you only want the answer and not the output, you silence it with `> /dev/null 2>&1`, or use a command's quiet option. `grep -q` is the common one: it prints nothing and just reports through its exit status whether it found a match.

### The test command and square brackets

For comparisons that are not already a command, the shell has a command named `test`. It looks at its arguments, decides whether the statement they make is true, and exits with 0 or 1. Typing `test -f /etc/passwd` asks whether `/etc/passwd` is a regular file. Writing it as `[ -f /etc/passwd ]` is exactly the same: the opening bracket `[` is just another name for the `test` command, and the closing `]` is its last argument, there only to make the line easier to read.

Because `[` is a command, it follows the rules of every command: it is separated from its arguments by spaces. You need a space after `[`, a space before `]`, and a space around every operator. `[ "$a" = "$b" ]` is correct. `["$a"="$b"]` fails because the shell looks for a command with that whole odd name. The mistake `[ $a=$b ]` is worse because it runs without an error: it contains one argument, the single word `x=y`, and the test of a single non-empty word is always true. A condition that is true no matter what is a hard bug to spot.

Tests come in three families. **File tests** ask about the file system: `-e` means exists, `-f` a regular file, `-d` a directory, `-L` a symbolic link, `-s` exists and is not empty, and `-r`, `-w` and `-x` mean readable, writable and executable by the user running the script. **String tests** compare text: `=` for equal, `!=` for not equal, `-z` for empty and `-n` for not empty. **Number tests** use letters instead of symbols: `-eq` equal, `-ne` not equal, `-lt` less than, `-le` less than or equal, `-gt` greater than and `-ge` greater than or equal. The letters exist because `<` and `>` already mean redirection in the shell, as you learned in the pipes module. Use number tests for numbers and `=` for text. Mixing them up gives wrong answers or an error such as `integer expression expected`.

One habit prevents most failures: always put variables in double quotes inside `[ ]`. If `name` is empty, `[ $name = "alice" ]` loses its first operand and becomes `[ = "alice" ]`, which is a syntax error. With quotes it becomes `[ "" = "alice" ]`, which is simply false. A value containing a space, such as `Jo Smith`, breaks the unquoted form in a similar way.

### The double-bracket test and combining conditions

Bash also has `[[ ]]`, a built-in **keyword** rather than a command. Because the shell understands it directly, it can be kinder than `[ ]`. It does not split unquoted variables into words, so an empty variable does not break it. It allows `&&` and `||` inside the brackets. It lets `==` match a pattern on the right, so `[[ $file == report-*.csv ]]` is true for any name starting with `report-` and ending in `.csv`. And `=~` matches a regular expression. The price is portability: `[[ ]]` works in Bash but not in every `sh`, so a script that starts with `#!/bin/sh` should stay with `[ ]`.

To combine tests, use the shell's operators. `&&` means "and" and `||` means "or": `command1 && command2` runs the second command only if the first succeeded, and `command1 || command2` runs it only if the first failed. This is called **short-circuiting**, and it is useful on its own as a one-line condition. An exclamation mark negates a test, so `[ ! -d /var/backups ]` is true when the directory is missing. A line such as `[ -d /var/backups ] || mkdir -p /var/backups` reads naturally: either the directory exists, or create it.

For `web01`, the account script needs three tests before it does anything: that the list file exists and can be read (`[ -r users.txt ]`), that the script is running as root (`[ "$(id -u)" -eq 0 ]`, because only root can create users), and, for each name, that the account does not already exist (`! id "$name" > /dev/null 2>&1`). Every one of them is a command's exit status in disguise.

### In practice

Try tests from the command line and read the status straight away:

```bash
[ -f /etc/passwd ]; echo $?     # 0, it is a regular file
[ -d /etc/passwd ]; echo $?     # 1, it is not a directory
[ 5 -gt 3 ]; echo $?            # 0
[ "$USER" = "root" ]; echo $?   # 1 unless you are root
```

Create a directory only when it is missing, and report an existing user using a command as the condition:

```bash
[ -d /var/backups ] || mkdir -p /var/backups
grep -q '^deploy:' /etc/passwd && echo "deploy user exists"
```

Refuse to run as anyone but root. `id -u` prints your numeric user ID, which is 0 for root, and the message goes to standard error with `>&2`:

```bash
if [ "$(id -u)" -ne 0 ]; then
    echo "run as root" >&2
    exit 1
fi
```

Match a file name with a pattern:

```bash
file="report-2026-12.csv"
[[ $file == report-*.csv ]] && echo "looks like a report"
```

### Common mistakes

- Leaving out the spaces: `[$a=$b]` is an error, and `[ $a=$b ]` is always true because it is a single non-empty word.
- Comparing numbers with `=` or text with `-eq`. Use `-eq` and its relatives for numbers and `=` for text.
- Not quoting a variable inside `[ ]`, so an empty value turns the test into a syntax error.
- Using `==` inside `[ ]` in a script meant for `sh`. Bash accepts it, but the portable form is `=`.
- Forgetting that 0 means true in the shell, and writing the logic backwards.

### Key ideas

- A condition is a command. Exit status 0 is true and any other status is false.
- `[ ]` is the `test` command, so it needs spaces inside the brackets and around every operator, and variables should be quoted.
- Use file tests for files, `=` and `-z` for text, and `-eq`, `-lt`, `-gt` and similar for numbers.
- `[[ ]]` is a Bash keyword that adds patterns, regular expressions and safer handling of empty variables, but is not portable to `sh`.
- `&&`, `||` and `!` combine and reverse conditions, and `&&` and `||` also work as one-line decisions.

### Key terms

- **Exit status**: the number a command returns; 0 is success and counts as true.
- **test / `[ ]`**: the command that evaluates a condition.
- **`[[ ]]`**: Bash's extended test with pattern and regular-expression matching.
- **File test**: an operator such as `-f` or `-d` that checks a file's type or permissions.
- **Short-circuit**: `&&` and `||` running the second command only when the first's result requires it.

## Lesson 2: if and case

The list from HR contains a department for each new employee, and each department needs different groups: engineers join `dev`, finance joins `finance`, everyone else joins `staff`. The script must do one thing in one situation and something else in another. Conditions on their own only produce a status; `if` and `case` are the statements that act on it. This lesson teaches both, explains when each is the better choice, and shows how to keep decisions readable. After it you can make a script choose between two paths, many paths, or stop early on bad input.

### The if statement

The `if` statement runs a block of commands only when a condition is true. Its full form is:

```
if condition; then
    commands
elif other-condition; then
    commands
else
    commands
fi
```

Three parts are optional. `elif` (short for "else if") adds another condition that is checked only if the earlier ones were false, and you can have as many as you need. `else` has no condition and runs when everything above was false. The block always ends with `fi`, which is `if` spelled backwards. The shell runs the first branch whose condition is true and skips the rest, so the order matters: put the most specific condition first.

The condition is a command, as the last lesson showed, so it can be a bracket test or any other command: `if grep -q root /etc/passwd; then` needs no brackets at all. The word `then` must start a new command, which is why there is a semicolon before it when it sits on the same line (`if [ -f x ]; then`), or you can put `then` on the next line instead. Indent the commands inside each block by four spaces. The shell ignores the indentation, but a reader sees the structure at once, and a missing `fi` is much easier to find.

A common shape is to check for the failure first and leave early. Instead of wrapping the whole script in "if everything is fine", you write "if something is wrong, say so and exit", and the main work follows with no extra nesting. These early checks are sometimes called **guard clauses**. In the account script, the first lines check that the list file is readable and that the script runs as root, and exit with a message if not. Everything after them can assume both are true.

### Choosing between many options with case

Imagine you wrote the department rule with `if`: if the department is `engineering`, then ...; elif it is `finance`, then ...; elif it is `support` or `sales`, then ... . It works, but every line repeats `[ "$dept" = "..." ]`. The `case` statement is built for exactly this: compare one value against several patterns and run the commands of the first one that matches.

```
case "$dept" in
    engineering) group=dev ;;
    finance)     group=finance ;;
    support|sales) group=staff ;;
    *)           group=staff ;;
esac
```

Each branch is a pattern, a closing parenthesis, the commands, and a double semicolon `;;` that ends the branch. The patterns are shell globs, the same wildcard patterns used for file names: `*` matches anything, `?` one character and `[a-z]` a range. A vertical bar separates alternatives, as in `support|sales`. A final `*)` branch matches whatever is left and is the place to handle unexpected input, much like `else`. The statement ends with `esac`, which is `case` backwards.

Use `case` when you compare one value against many fixed possibilities, such as a department, a command-line action word or a file extension. Use `if` when each branch tests something different, for instance a file, then a number, then a user. A well-known use of `case` is the `start`, `stop` and `restart` handling in older service scripts, where the first argument chooses the action.

### Keeping decisions safe

Two details matter for correctness. First, quote the value in `case "$dept" in`, so an empty variable or one containing spaces is handled properly. Second, remember that patterns in a `case` branch are globs; if you want a literal asterisk, quote it. A pattern such as `"*"` with quotes matches only an asterisk character.

Think also about what the script does in the case you did not plan for. A `case` without a `*)` branch silently does nothing for an unknown department, and the new employee gets no group. Usually it is better to either choose a safe default or print a warning and carry on, so that you find out. When a script's behaviour depends on input from a person or another system, such as an HR export, treat every unexpected value as possible.

### In practice

An `if` with all three parts, used to warn about disk usage. `df --output=pcent /` prints a header line and then a figure such as ` 45%`; `tail -n 1` keeps the figure and `tr -dc '0-9'` deletes everything that is not a digit:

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

Use a command directly as the condition. `systemctl is-active --quiet sshd` prints nothing and exits with 0 only if the service is running:

```bash
if systemctl is-active --quiet sshd; then
    echo "sshd is running"
else
    echo "sshd is NOT running" >&2
fi
```

Handle an action word with `case`, ending with a usage message and exit status 2 for a wrong call:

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

Fail early when a file cannot be read:

```bash
config=/etc/myapp.conf
if [ ! -r "$config" ]; then
    echo "cannot read $config" >&2
    exit 1
fi
```

### Common mistakes

- Forgetting `then` or `fi`, which gives errors such as `syntax error: unexpected end of file`.
- Writing `if [ ... ] then` on one line with no semicolon before `then`.
- Forgetting `;;` at the end of a `case` branch that is followed by another branch, which makes the shell report a syntax error. Only the last branch may leave it out, so write it everywhere.
- Writing `else if` where `elif` was meant, and then missing the extra `fi` it needs.
- Quoting a `case` pattern when you wanted a wildcard, so `"*"` matches only a literal asterisk.

### Key ideas

- `if condition; then ... elif ... else ... fi` runs the first branch whose condition is true. `elif` and `else` are optional.
- The condition can be any command, with or without brackets.
- `case "$value" in pattern) commands ;; esac` compares one value against glob patterns, with `|` for alternatives and `*)` as the catch-all.
- Use `case` for one value against many fixed options and `if` when each branch tests something different.
- Check for the failure case first and exit early, so the main work stays flat and readable.

### Key terms

- **if / elif / else / fi**: the shell's conditional block.
- **case**: a statement that chooses a branch by matching a value to patterns.
- **Glob**: a file-name style pattern such as `*.log`.
- **Guard clause**: a check near the top of a script that exits early on a bad condition.
- **Branch**: one path a script can take after a decision.

## Lesson 3: for loops

HR's list has thirty names. Creating thirty accounts by hand means typing `useradd` thirty times, and thirty chances to make a typo. A loop repeats a block of commands once for each item in a list, and the `for` loop is the one you reach for when you know the list in advance: every file in a directory, every server in a fleet, every name in a short list. This lesson explains how the `for` loop works, where its list can come from, and the traps with file names and empty matches that catch many beginners. After it you will be able to apply one action safely to many things.

### How a for loop runs

The form is:

```
for item in first second third; do
    commands that use "$item"
done
```

The shell takes the words after `in` as a list. It sets the variable `item` to the first word, runs the commands between `do` and `done`, then sets `item` to the second word and runs them again, and so on until the list is used up. The variable keeps its last value afterwards. You choose its name, so pick one that says what it holds: `svc` for a service, `f` for a file, `user` for a user.

The list does not have to be typed out. It can be the result of **expansion**, the work the shell does on a word before running a command. A pattern such as `/var/log/*.log` expands to every matching file name, sorted alphabetically. A brace range such as `{1..5}` expands to `1 2 3 4 5`. And `"$@"` expands to the arguments the script was given. In each case the loop sees the already-expanded list, which is why a pattern in a `for` loop gives you file names and not the text `*.log`.

If you need a counter, Bash also has a C-style form: `for ((i = 1; i <= 5; i++)); do ... done`. It sets `i` to 1, repeats while `i <= 5`, and adds one after each pass. Use it when the number of repeats is calculated, because a brace range cannot contain a variable: `{1..$n}` does not expand.

### Looping over files safely

Files are the most common thing to loop over, and the most common source of bugs, because file names can contain spaces. The safe pattern is to let the shell expand a glob and to quote the variable wherever you use it:

```
for f in /var/backups/*.tar.gz; do
    echo "checking $f"
done
```

Each file name stays one item even if it contains a space, because the shell splits the expanded results by name, not by space. What goes wrong is using command output instead. `for f in $(ls)` takes the printed text of `ls` and splits it on every space and tab, so `my report.txt` becomes two items, `my` and `report.txt`. The same applies to `for line in $(cat file)`. For files, use a glob. For the lines of a file, use a `while read` loop, which the next lesson teaches.

There is one more trap. If a glob matches nothing, Bash does not give an empty list: it passes the pattern itself, so the loop runs once with `f` set to the literal text `/var/backups/*.tar.gz`, and the first command on it fails. There are two fixes. Test inside the loop with `[ -e "$f" ] || continue`, or run `shopt -s nullglob` before the loop, which makes an unmatched pattern expand to nothing so the loop does not run at all.

### Controlling the loop

Two commands change the flow from inside a loop. `continue` stops the current pass and moves on to the next item, which is useful for skipping things you do not want to process, such as blank names or accounts that already exist. `break` leaves the loop altogether, for example once you have found what you were looking for.

Loops that change things deserve extra care, because a mistake runs many times before you notice. A habit worth learning early is the **dry run**: put `echo` before the dangerous command, run the loop, and read what it would have done. When the output is right, remove the `echo`. For the account script, `echo useradd -m "$name"` prints thirty lines you can check by eye before any account exists.

Finally, a `for` loop is not always the right tool. If the list is long, comes from a file, or is produced by another command, a `while read` loop reads one line at a time and does not hit the word-splitting problems. If the work is a single command on many files, such as `chmod 640 *.log`, no loop is needed at all.

### In practice

Check a few named services and report each one. `systemctl is-active --quiet` gives its answer through the exit status:

```bash
for svc in sshd cron rsyslog; do
    if systemctl is-active --quiet "$svc"; then
        echo "$svc: running"
    else
        echo "$svc: NOT running"
    fi
done
```

Print the size of each log file, with `nullglob` so that an empty directory does not run the loop. `stat -c %s` prints a file's size in bytes on GNU systems:

```bash
shopt -s nullglob
for f in /var/log/*.log; do
    size=$(stat -c %s "$f")
    echo "$f is $size bytes"
done
```

Rename every `.txt` file to `.bak`. The expression `${f%.txt}` removes `.txt` from the end of the value, and `--` tells `mv` that the arguments that follow are names, not options:

```bash
for f in *.txt; do
    mv -- "$f" "${f%.txt}.bak"
done
```

Count with a brace range and with the C-style form:

```bash
for n in {1..3}; do echo "attempt $n"; done
for ((i = 0; i < 3; i++)); do echo "i=$i"; done
```

Skip an item and carry on:

```bash
for user in alice bob carol; do
    [ "$user" = "bob" ] && continue
    echo "processing $user"
done
```

### Common mistakes

- Looping over `$(ls)`, which breaks on file names that contain spaces or tabs.
- Forgetting to quote `"$f"` inside the loop, so names with spaces break the commands.
- Running a loop that changes many files without a dry run first.
- Not handling a pattern that matches nothing, so the loop runs once with the literal text `*.log`.
- Using `{1..$n}` with a variable. Brace ranges do not expand variables; use the C-style loop or `seq`.

### Key ideas

- `for item in list; do ... done` runs the commands once for each word in the list, with the variable set to that word.
- The list can be typed words, a glob, a brace range or the script's arguments, all expanded before the loop starts.
- Use globs for files and quote the variable. Never loop over `$(ls)` or `$(cat file)`.
- An unmatched glob stays as literal text unless `nullglob` is set or you test with `[ -e ]`.
- `continue` skips to the next item, `break` leaves the loop, and `echo` in front of a command gives a safe dry run.

### Key terms

- **for loop**: repeats commands once for each item in a list.
- **Loop variable**: the variable that holds the current item.
- **Brace expansion**: `{1..5}` or `{a,b}` expanded by the shell into several words.
- **nullglob**: a Bash option that makes an unmatched glob expand to nothing.
- **break / continue**: leave the loop, or skip to its next item.

## Lesson 4: while loops

A `for` loop is the right tool when the list is known before the loop starts. The HR list is a file, though, and you want to read it one line at a time, taking the name and department from each. Other jobs have no list at all: wait until a service opens its port, or retry a command until it works. A `while` loop repeats as long as a condition stays true, so it handles both. This lesson teaches the loop, the standard way to read a file, how to split a line into fields, and how to keep a waiting loop from running forever.

### How while and until work

The form is `while condition; do commands; done`. Before every pass the shell runs the condition, which is any command, and checks its exit status. While the status is 0 (true) it runs the body, then checks again. When the status is not 0, the loop ends and the script carries on after `done`. The sibling `until` has the opposite meaning: it runs the body until the condition becomes true. Use whichever reads more naturally: `until ss -ltn | grep -q ':8080 '` says "until the port is open".

The body must do something that can eventually change the condition. A loop such as `while true; do ...; done` never ends by itself and is stopped only with `break`, an `exit`, or `Ctrl+C`. Sometimes that is exactly what you want, such as a monitor that keeps checking. When it is not, give the loop a **limit**: a counter that stops after a number of tries.

### Reading a file line by line

The standard way to process a file is:

```
while IFS= read -r line; do
    commands that use "$line"
done < users.txt
```

The `read` command reads one line of standard input into a variable and succeeds as long as there was a line to read; when the file ends, it fails and the loop stops. The redirection `< users.txt` comes after `done` and feeds the whole loop. Two details in `read` matter. `-r` stops `read` from treating a backslash as an escape, so the data arrives unchanged. Setting `IFS=` for this one command empties the **internal field separator**, the characters the shell uses to split text into words, so leading and trailing spaces on the line are kept. Without these two details, a name with a backslash or a leading space would be altered.

If a line holds several values, give `read` several variables and it splits the line for you. The first words go to the first variables, and the remainder of the line goes to the last. By setting `IFS` to a comma for that command, `IFS=, read -r user dept` splits a line such as `alice,engineering` into `alice` and `engineering`. This is how the account script gets the name and the department it needs for the `case` statement of the last lesson.

Why redirect into the loop rather than writing `cat users.txt | while read ...`? In a pipeline, each side runs in its own child shell, called a **subshell**. A variable changed inside the loop, such as a counter, is changed only in that child, and the parent script still sees the old value after the loop. Redirecting the file into the loop keeps it in the current shell, so the counter survives. If the lines come from a command rather than a file, use **process substitution**, `done < <(command)`, which presents the command's output as if it were a file.

### Waiting and retrying safely

A typical waiting loop starts a service and then checks that it came up before the next step. Without care, a service that never starts leaves the script stuck forever, with nobody watching. So pair the wait with a counter: increase it on every pass, give up with an error when it reaches a limit, and `sleep` for a second or two between checks so the loop does not use the whole processor. The script then either proceeds or fails loudly after a fixed time, which is far easier to deal with than a hang.

Also be careful with commands inside a `read` loop that read standard input themselves. `ssh` and some other tools read from the same input as the loop and swallow the remaining lines of the file, so the loop seems to stop after the first line. Give such a command its own empty input with `< /dev/null`, or for `ssh` use its `-n` option.

### In practice

Read the HR list, skipping blank lines and lines starting with `#` (the backslash stops `#` being treated as a comment character inside the pattern):

```bash
#!/bin/bash
while IFS= read -r name; do
    [ -z "$name" ] && continue
    [[ $name == \#* ]] && continue
    echo "Found: $name"
done < users.txt
```

Split a comma-separated file into fields:

```bash
while IFS=, read -r user dept; do
    echo "$user works in $dept"
done < staff.csv
```

Wait for a service to listen on port 8080, but give up after ten tries. `ss -ltn` lists listening TCP sockets numerically:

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

Count the lines of a command's output with process substitution, so the counter survives. `journalctl -p err -b` shows error-level messages since boot:

```bash
count=0
while read -r line; do
    count=$((count + 1))
done < <(journalctl -p err -b --no-pager -q)
echo "$count error lines since boot"
```

### Common mistakes

- Piping into the loop (`cat file | while read ...`) and finding the counter is back to 0 afterwards, because the loop ran in a subshell.
- Forgetting `-r`, so backslashes in the data are changed.
- A command inside the loop, such as `ssh`, reads the same input and swallows the rest of the file.
- A wait loop with no limit, which leaves the script hanging when a service fails.
- A last line without a trailing newline is skipped by `read`. Handle it with `while read -r line || [ -n "$line" ]`.

### Key ideas

- `while` repeats while its condition is true, and `until` repeats until it becomes true.
- `while IFS= read -r line; do ... done < file` is the safe way to read a file line by line.
- `IFS=, read -r a b` splits each line into fields; the last variable takes the rest of the line.
- Redirect a file into the loop, or use `< <(command)`, so variables set in the loop are kept.
- Every waiting loop needs a limit and a `sleep`, so a failure ends the script instead of hanging it.

### Key terms

- **while / until**: loops that run while, or until, a condition is true.
- **IFS**: the characters used to split a line into fields.
- **Process substitution**: `<(command)`, which lets a command's output be read like a file.
- **Subshell**: a child shell, where variable changes do not reach the parent.
- **Timeout**: a limit that stops a script waiting forever.

## Lesson 5: Arithmetic and string comparison

The account script needs to count how many accounts it created, skipped and failed, to report a percentage, and to tidy the names in the list: HR types `Alice.Smith`, and Linux user names are conventionally lower case. Doing this takes arithmetic and text handling. Bash can do both without any outside program, which keeps small scripts fast and simple. This lesson shows how whole-number arithmetic works, why decimals need another tool, how to compare and reshape text, and which surprises to expect. After it you will be able to count, compute and clean values inside a script.

### Whole-number arithmetic

The shell's variables hold text, so `total=5` stores the character `5`. To calculate, you ask the shell to evaluate an arithmetic expression: `$(( expression ))` is replaced by the result. `$((3 + 4))` becomes `7`. The usual operators work: `+`, `-`, `*`, `/`, `%` for the remainder and `**` for a power. Inside the double parentheses you can write variable names without the dollar sign, so `total=$((total + size))` adds `size` to `total`.

This arithmetic works only on **integers**. Division discards the remainder, so `$((7 / 2))` is `3`, and `$((10 / 4))` is `2`, not 2.5. For decimals use another tool: `echo "scale=2; 7/2" | bc` prints `3.50` (the `scale` setting is the number of decimal places), or use `awk`. When you only need a percentage, multiply first and divide after, with integers: `$(( used * 100 / total ))` gives a whole-number percentage. If you divide first, `used / total` gives 0 for any value below the total, and the result is wrong.

The form `(( expression ))`, without the dollar sign, is an arithmetic **test** rather than a value. It succeeds, with status 0, when the result is not zero, so `(( count > 5 ))` reads like a normal comparison and can be used in an `if` or a `while`. Inside it you may use `<`, `>` and `==` for numbers, and `count++` to add one. A trap: `(( n++ ))` exits with status 1 when `n` was 0, because the expression's value was 0. In a script that uses `set -e` (stop on any failure), that harmless-looking line stops the script. Writing `n=$((n + 1))` avoids the problem.

One more surprise: a number written with a leading zero is read as **octal**, base 8. `$((08 + 1))` fails with `value too great for base`, because 8 is not a digit in base 8. This catches scripts that process dates and times such as `08` and `09`. Force decimal with `10#`, as in `$((10#08 + 1))`.

### Comparing and testing text

You already know that `=` and `!=` compare text inside `[ ]`. Remember that these compare exactly, including case: `Yes` is not `yes`. To ignore case, convert both sides first, as `[ "${a,,}" = "${b,,}" ]` does, where `${var,,}` gives the value in lower case. Inside `[[ ]]` you can also use `<` and `>` to compare text in lexicographic order, which follows the current locale's sorting rules; inside `[ ]` they must be written `\<` and `\>`, because an unescaped `>` is a redirection and silently creates a file instead of comparing.

Bash has a family of **parameter expansions**, small operations on a variable written inside `${ }`. `${#var}` gives the length. `${var:2:3}` takes three characters starting at position 2, counted from 0. `${var#prefix}` removes the shortest match of a pattern from the start and `${var%suffix}` removes it from the end; doubling the symbol (`##`, `%%`) removes the longest match. `${var/old/new}` replaces the first match of `old` and `${var//old/new}` replaces all. `${var^^}` converts to upper case and `${var,,}` to lower case. For `web01.example.com`, `${fqdn%%.*}` removes everything from the first dot onwards and leaves `web01`.

For patterns that are more than a wildcard, `[[ ]]` has the `=~` operator, which matches a **regular expression**: a compact pattern language for text, for instance `^[a-z][a-z0-9_-]*$` for a valid user name. Write the expression without quotes on the right, or put it in a variable first, since quoting turns it into literal text. A regular expression tells you only that the shape is right. The common one for an IPv4 address also accepts `999.999.999.999`, so if the values matter, check each number's range afterwards.

### Putting the module together

You now have every piece of the account script. It checks that it runs as root and that the list is readable (lesson 1). It reads the list with a `while read` loop that splits each line into name and department (lesson 4). It lowers the name with `${name,,}`, uses `case` to pick the group (lesson 2), checks whether the account exists with `id`, and uses `useradd` only if not. It keeps counters for created, skipped and failed accounts with `$(( ))`, and prints a short report at the end. First run it with `echo` in front of `useradd` as a dry run, and read the output before running it for real.

### In practice

Add up the size of the log files and print it in mebibytes. The `[ -f "$f" ] || continue` line skips anything that is not a regular file, such as an unmatched pattern:

```bash
total=0
for f in /var/log/*.log; do
    [ -f "$f" ] || continue
    size=$(stat -c %s "$f")
    total=$((total + size))
done
echo "logs use $((total / 1024 / 1024)) MiB"
```

Use `(( ))` as a loop condition with a counter:

```bash
attempts=0
while (( attempts < 3 )); do
    echo "try $((attempts + 1))"
    attempts=$((attempts + 1))
done
```

Work out a percentage with integers:

```bash
used=45
total=60
echo "$(( used * 100 / total ))% used"     # 75% used
```

Check a shape with a regular expression, and compare answers regardless of case:

```bash
ip="192.168.10.5"
if [[ $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
    echo "looks like an IPv4 address"
fi

answer="Yes"
[ "${answer,,}" = "yes" ] && echo "confirmed"
```

Reshape text with parameter expansion:

```bash
fqdn="web01.example.com"
short="${fqdn%%.*}"
echo "${short^^}"     # WEB01
name="Alice.Smith"
echo "${name,,}"      # alice.smith
```

### Common mistakes

- Expecting decimals. `$((10 / 4))` is 2, not 2.5.
- Writing `$((08 + 1))` with a leading zero and getting an error from octal handling.
- Using `-eq` on text, which prints `integer expression expected`.
- Using `<` or `>` in `[ ]` without escaping, which creates or reads a file instead of comparing.
- Treating a regular expression match as proof of validity. The pattern above accepts `999.999.999.999`.

### Key ideas

- `$(( expression ))` calculates with whole numbers and `(( expression ))` is a test that is true when the result is not zero.
- Bash has no decimals; use `bc` or `awk` for them, and multiply before dividing when working out percentages.
- A leading zero means octal. Use `10#08` to force decimal.
- `${var#x}`, `${var%x}`, `${var/old/new}`, `${var^^}`, `${var,,}` and `${#var}` reshape text without an outside program.
- `[[ $text =~ regex ]]` matches a pattern, but a match shows only the shape of a value, not that it is correct.

### Key terms

- **Arithmetic expansion**: `$(( ))`, replaced by the result of an integer calculation.
- **Integer arithmetic**: calculation with whole numbers only.
- **Octal**: base 8, which Bash assumes for numbers written with a leading zero.
- **Parameter expansion**: operations such as `${var%suffix}` that change a variable's value as it is used.
- **Regular expression**: a pattern language for matching text, used in Bash with `=~`.
