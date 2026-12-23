# Module 50: Functions and Robust Scripts

A script that works on your laptop is not yet a script you can trust at 2 a.m. from `cron`. Nobody is watching when it runs, so it has to notice its own failures, refuse to do harm when something is wrong, clean up after itself and leave a trail you can read in the morning. This module builds those habits one at a time: functions to organise the code, strict mode to stop on errors, `trap` to clean up, `getopts` to accept options, and ShellCheck to catch mistakes before the script runs. The running example is a nightly backup script, `backup.sh`, that archives `/srv/data` into `/backups`.

## Lesson 1: Functions

A function is a named block of commands that you write once and run as often as you like. Without functions, a script that grows past a screenful turns into one long list of commands in which the same five lines appear three times and a fix has to be made in all three places. With functions, each job has a name, the script reads from the top like an outline, and a fix is made once. By the end of this lesson you will be able to write a function, pass it values, get a result back and keep its variables from leaking into the rest of the script.

### Defining and calling a function

Imagine the backup script has to check that three services are running before it starts. The first version repeats the same `systemctl` test three times. A function lets you write the test once and call it three times with different names.

You define a function by giving it a name, a pair of parentheses and a block of commands in braces. You call it by writing its name as if it were any other command, followed by its arguments. The shell must have read the definition before the line that calls it runs, so definitions go near the top of the script and the calls come after them. Bash does not look ahead.

```bash
greet() {
    echo "Hello, $1"
}
greet "backup operator"
```

The definition does nothing by itself. Only the last line runs it. Inside the braces, `$1` is the first argument given to the function, `$2` the second, `$#` the number of arguments and `"$@"` all of them. These are the same names a script uses for its own arguments, but inside a function they refer to the function's arguments. That is why a function cannot see the script's first argument unless you hand it over when you call it: `greet "$1"`. The one exception is `$0`, which still holds the name of the script.

### What a function gives back

Functions in a shell script work differently from functions in most programming languages, and this catches almost everyone. A shell function does not return a value. It returns an **exit status**, a number from 0 to 255 that tells the caller whether it worked. By the shell's convention, 0 means success and anything else means failure. You set it with `return`, for example `return 1`. If you write no `return`, the function's status is the status of the last command it ran.

That status is exactly what `if` and `&&` look at, so a function can be used as a test in the same way as `grep` or `test`. The function below checks one service and reports through its status.

```bash
check_service() {
    local svc="$1"
    if systemctl is-active --quiet "$svc"; then
        echo "$svc: running"
        return 0
    else
        echo "$svc: NOT running" >&2
        return 1
    fi
}

check_service sshd
check_service cron || echo "cron needs attention"
```

If `sshd` is running and `cron` is stopped, the output is `sshd: running` and then `cron: NOT running` followed by `cron needs attention`. The second message goes to standard error because it is a problem report, which keeps it out of anything that captures the normal output. `systemctl is-active --quiet` prints nothing and only sets its own status, which the `if` reads.

To get text or a number out of a function, print it and capture it with **command substitution**, `$(...)`. The shell runs the command inside, collects what it printed and substitutes it into the line. The return status stays reserved for success or failure.

```bash
timestamp() {
    date '+%Y-%m-%d %H:%M:%S'
}
echo "Started at $(timestamp)"
```

One consequence is worth knowing. The commands inside `$(...)` run in a separate copy of the shell, so a variable that the function sets in there is lost when it finishes. If you need both a result and a side effect, print the result and do the side effect outside the substitution.

### Keeping variables local

By default every variable in a shell script is **global**: once any part of the script sets it, every other part sees it. Inside a function this is a trap. Suppose the main script loops with a variable called `i`, and a function you call from inside that loop also uses `i` as a counter. The function quietly changes the loop's variable and the loop misbehaves in a way that is hard to trace.

The `local` keyword fixes this. A variable declared with `local` exists only while its function runs and, in Bash, in the functions that function calls. Declare every variable a function uses with `local` the first time you set it.

```bash
count_files() {
    local dir="$1" n
    n=$(find "$dir" -type f | wc -l)
    echo "$n"
}
```

Notice that `n` is declared on one line and assigned on the next. When you write `local n=$(command)`, the status you see afterwards belongs to `local`, which succeeds, and not to `command`. A failure in the command is then invisible to strict mode, which the next lesson covers. Declaring first and assigning second keeps the real status.

### Return and exit

Two keywords look alike and behave very differently. `return` leaves the function and gives control back to the line that called it. `exit` ends the entire script. If a function discovers a fatal problem you may want `exit`, but then say so deliberately, usually in a helper whose name makes it obvious.

Most production scripts begin with two small helpers. `log` prints a message with the time in front of it, so the output of a nightly run can be read in order the next morning. `die` logs an error to standard error and stops with a failing status.

```bash
log() { echo "$(date '+%F %T') $*"; }
die() { log "ERROR: $*" >&2; exit 1; }

[ -d /srv/data ] || die "/srv/data is missing"
```

The `$*` inside the helpers joins all the arguments into one string, so `die "backup failed"` and `die backup failed` print the same text. With these two helpers in place, the rest of the script can say what it is doing and stop cleanly with one short line instead of repeating `echo` and `exit` everywhere.

### Structuring a whole script

A script written as a list of functions reads like an outline when the last lines are the only part that actually does anything. The common pattern is to put the work into functions, gather the sequence of steps in a function called `main`, and call it on the final line with the script's arguments.

```bash
main() {
    log "Backup started"
    check_service cron
    # the backup steps go here
    log "Backup finished"
}
main "$@"
```

Writing `"$@"` with the quotes passes each argument through unchanged, even when one contains spaces. Because every function is defined before `main` runs, the order problem from the start of the lesson never appears. When several scripts need the same helpers, move them into one file such as `/usr/local/lib/backup-common.sh` and load it in each script with `source /usr/local/lib/backup-common.sh` (or `. /usr/local/lib/backup-common.sh`). The commands in that file run in the current script, so its functions become available to it. That is how teams share a `log` function instead of pasting it into forty scripts.

### In practice

- Your backup script should not start when the database is down. You add `check_service postgresql || die "postgresql is not running"` at the top of `main`, and the nightly job now refuses to produce an empty backup.
- A colleague's script prints a different date format on every line. You replace each `echo "$(date) ..."` with one `log` call, and the change to the format is made in one place.
- You want the number of files in `/srv/data` in a variable. `total=$(count_files /srv/data)` captures what the function printed, and `echo "$total files"` shows it.

```bash
./backup.sh; echo "status: $?"
```

The `$?` after a command holds its exit status. With the service check above, a stopped service gives `status: 1`, which is what `cron` and monitoring tools use to see that a run failed.

### Common mistakes

- Forgetting `local`, so a loop counter in a function overwrites a variable of the same name elsewhere.
- Using `return` to send back text or a number above 255. Use `echo` and command substitution for data.
- Calling a function before it is defined.
- Writing `exit` in a function when you meant `return`. `exit` ends the whole script.
- Using `$1` in a function and expecting the script's first argument. Pass it in: `my_function "$1"`.

### Key ideas
- A function is defined with `name() { ... }` and called like a command, after its definition has been read.
- Inside a function, `$1`, `$2`, `$#` and `"$@"` are the function's own arguments.
- A function returns an exit status (0 for success), not a value. Print data and capture it with `$(...)`.
- Declare function variables with `local`, and declare before assigning when the status of a command matters.
- `return` leaves the function; `exit` ends the script.
- Helpers such as `log` and `die`, a `main` function and a shared file loaded with `source` keep scripts short and consistent.

### Key terms
- **Function**: a named, reusable block of shell commands.
- **local**: a keyword that limits a variable to its function.
- **Return status**: the exit number a function gives back to its caller.
- **Command substitution**: `$(...)`, which runs a command and replaces itself with what it printed.
- **Helper function**: a small function such as `log` that the rest of the script uses.
- **main**: the conventional name of the function that runs the script's work.

## Lesson 2: Strict mode

By default, a shell script carries on after an error as if nothing happened. That is convenient at a keyboard, where you read the error and decide what to do. It is dangerous in an unattended script, where one failed step can feed a bad result into the next step. By the end of this lesson you will know the three settings, `set -e`, `set -u` and `set -o pipefail`, that make a script stop at the first problem, what each one does and, just as important, what each one does not catch.

### Why a script must be told to stop

Here is the failure that strict mode exists to prevent. The backup script contains these lines:

```bash
cd /srv/data/old
rm -rf ./*
```

The intention is to clear an old directory. Now suppose `/srv/data/old` has been renamed. The `cd` fails and prints an error, but the shell does not stop. The next line runs in whatever directory the script was already in, and `rm -rf ./*` removes everything there. One failed command, followed by a command that assumed it had worked, destroyed data. Unattended scripts need a rule: when something fails, stop.

### set -e: stop when a command fails

`set -e`, also called **errexit**, tells the shell to exit as soon as a simple command returns a failing status. With it, the script above stops at the `cd`, and the `rm` never runs. You place it near the top, right after the shebang line.

It has deliberate exceptions, because scripts often test commands that are expected to fail. The shell does not exit when the failing command is the condition of an `if`, `elif`, `while` or `until`, when it is part of a `&&` or `||` list but not the last command in it, when it is any command of a pipeline except the last, or when its status is being inverted with `!`. A failure inside a function that is called from one of these contexts is ignored too. You can see this with a short test:

```bash
bash -c 'set -e; f() { false; echo "still running"; }; f && echo "f finished"'
```

It prints `still running` and `f finished`, even though `false` failed inside `f`, because `f` was called as the left side of `&&`. This is why `set -e` is a safety net and not a complete error handler. Important steps still deserve their own check, such as `cd /srv/data || die "cannot enter /srv/data"`.

Two more cases surprise people. Arithmetic such as `(( count++ ))` returns a failing status when its result is 0, so with `set -e` and `count` at 0 it stops a script that did nothing wrong. Write `count=$((count + 1))` instead. And `local dir=$(command)` hides the status of `command`, as you saw in the previous lesson, so declare the variable first and assign it on its own line.

### set -u: unset variables are errors

Without `set -u`, a variable that was never set silently becomes an empty string. That turns a harmless typo into a dangerous command. If the script says `rm -rf "$BACKUP_DIR/"` but the variable was spelled `BAKCUP_DIR` when it was set, the command becomes `rm -rf "/"`.

With `set -u`, also called **nounset**, using an unset variable is an error and the script stops, naming the variable. That makes typos visible the first time the script runs. When a value is legitimately optional, give it a default so that `set -u` does not stop you. `${1:-}` means "the first argument, or an empty string if there is none", and `${LOGDIR:-/var/log}` means "`LOGDIR`, or `/var/log` if it is unset".

The opposite form is `${1:?message}`. It stops the script with your message when the value is missing, which makes it a compact way to demand a required argument.

```bash
backup_dir="${1:?usage: backup.sh <directory>}"
```

### set -o pipefail: a pipeline fails if any step fails

A pipeline sends the output of one command into the next, as in `mysqldump appdb | gzip > appdb.sql.gz`. By default the status of the whole pipeline is the status of its last command only. If `mysqldump` fails halfway, `gzip` still compresses whatever it received and exits successfully, so the script believes the backup worked and you are left with a truncated file.

`set -o pipefail` changes the rule: the pipeline's status is the status of the last command that failed, or 0 if all succeeded. Try it to see the difference:

```bash
false | true; echo "without pipefail: $?"
set -o pipefail
false | true; echo "with pipefail: $?"
```

The first line prints `without pipefail: 0` and the second `with pipefail: 1`. Anything that reads a pipeline's status, including `set -e` and `if`, now sees the failure.

### Putting them together

The three settings are normally written as one line right below the shebang:

```bash
#!/bin/bash
set -euo pipefail
```

Put the line first so that no command runs before the protection is on. Strict mode applies from the line where it appears onwards, and it covers the script's own functions. It does not reach other programs the script starts, such as another script, which have their own settings.

Handle the commands you expect to fail on purpose. `grep -q "^backup:" /etc/passwd || true` ignores the failure, and `if ! grep -q ... ; then` tests it. Either way the decision to carry on is written down where a reader can see it.

### Debugging with set -x and bash -n

When a strict script stops, you need to know where. `set -x` prints every command, after expansion, with a `+` in front, just before it runs. You can turn it on for a whole run with `bash -x ./backup.sh /srv/data`, or around a few lines with `set -x` and `set +x`. Be careful with scripts that handle passwords, because the expanded values are printed too. A separate check, `bash -n ./backup.sh`, reads the script and reports syntax errors without running anything.

### In practice

- Your nightly job reports success, yet last night's archive is 0 bytes. The script runs `tar -czf - /srv/data | ssh backup-host 'cat > data.tgz'` without `pipefail`. You add `set -euo pipefail`, and the next failure of `tar` makes the script exit with a failing status that `cron` can mail to you.
- A script fails only on one server. You run `bash -x ./backup.sh /srv/data 2>&1 | less` and find a line starting `+ cd` that shows the directory path the script really used.
- You deploy a script that needs a destination. `dest="${2:?destination is required}"` makes the script stop with a clear message when someone forgets it, before any data is touched.

### Common mistakes

- Believing `set -e` catches every error. A failure inside `if`, `&&` or `||`, or in a function called from one of these, does not stop the script.
- Writing `(( count++ ))` under `set -e` when `count` is 0, and being stopped by a harmless expression.
- Turning on `set -u` and then using `$1` without a default when the script is run with no arguments.
- Putting `set -e` in a file that you `source` from an interactive shell. A later typo then closes your terminal.
- Leaving `set -x` on in a script that handles secrets.

### Key ideas
- `set -e` stops the script when a simple command fails, with exceptions for tests, `&&` and `||` lists, pipelines and functions called from them.
- `set -u` makes an unset variable an error; use `${var:-default}` for optional values and `${var:?message}` for required ones.
- `set -o pipefail` makes a pipeline fail when any command in it fails.
- Together they are `set -euo pipefail`, placed right after the shebang.
- `bash -x` shows what ran, and `bash -n` checks syntax without running.

### Key terms
- **errexit (`set -e`)**: exit when a command fails.
- **nounset (`set -u`)**: treat an unset variable as an error.
- **pipefail**: make a pipeline's status reflect any failing command.
- **Strict mode**: the common name for `set -euo pipefail`.
- **Trace**: the `set -x` output showing each command as it runs.

## Lesson 3: Error handling and trap

Stopping at the first error is only half of a robust script. A script that stops in the middle of a backup may leave a half-written archive, a temporary directory full of copies and a lock that stops tomorrow's run. By the end of this lesson you will be able to make a script clean up however it ends, report where it failed, avoid two copies running at once and exit with a code that other programs can act on.

### Signals and exit: how a script ends

A script can end in several ways. It reaches the last line. It calls `exit`. `set -e` stops it because a command failed. Someone presses `Ctrl+C`, which sends the signal `SIGINT`. Or a program sends `SIGTERM`, the polite request to stop that `kill` sends by default and that `systemd` sends when it stops a service. A **signal** is a small message the kernel delivers to a process, and by default most signals end it at once.

The `trap` command lets the script run its own commands when one of these events happens. You give it the commands in quotes, or the name of a function, and then the events. `EXIT` fires whenever the shell exits, for any reason, which makes it the right place for cleanup. `ERR` fires when a command fails. `INT` and `TERM` fire on `Ctrl+C` and on `kill`. One signal cannot be caught: `SIGKILL`, sent by `kill -9`, ends the process immediately and no script code runs. That is one reason to treat `kill -9` as a last resort.

You can see how an `EXIT` trap behaves with a one-line test:

```bash
bash -c 'trap "echo cleanup ran" EXIT; exit 3'; echo "status: $?"
```

The output is `cleanup ran` and then `status: 3`. The trap ran, and the script's exit code was kept.

### Cleaning up temporary files

The backup script needs a scratch area to assemble files before archiving them. The safe way to make one is `mktemp -d`, which creates a directory with a unique name that only the current user can open. A fixed name such as `/tmp/backup-work` is a mistake, because two runs would share it and, worse, another user could create it first and steer your output. The pattern is to create the directory, then immediately register a cleanup function in an `EXIT` trap:

```bash
#!/bin/bash
set -euo pipefail

workdir=$(mktemp -d)
cleanup() {
    rm -rf -- "$workdir"
}
trap cleanup EXIT

cp -a /etc "$workdir/etc-copy"
tar -czf /backups/etc.tar.gz -C "$workdir" etc-copy
```

Set the trap straight after creating the resource, before any risky work, so an early failure still cleans up. If `tar` fails, `set -e` ends the script, the `EXIT` trap removes the scratch directory and the script's failing status is kept. The `--` after `rm -rf` marks the end of options, so a path that begins with a dash cannot be read as an option.

### Reporting where it failed

When a script stops under `set -e`, the only sign is a failing status, which is hard to use at 2 a.m. An `ERR` trap can say where it happened. Inside the trap, `$LINENO` is the line number and `$BASH_COMMAND` is the command that failed.

```bash
trap 'echo "backup failed at line $LINENO: $BASH_COMMAND" >&2' ERR
```

There is a catch. By default an `ERR` trap is not inherited by functions, command substitutions or subshells, so a failure inside a function would not trigger it. Add `set -E` (or `set -o errtrace`) and the trap applies there too. Use the message together with the nonzero exit status, not instead of it.

If your cleanup needs the exit code, read `$?` as the first thing the trap does, because any command you run after that replaces it. A trap that ends by running a successful command does not change the script's exit status, since the shell remembers the code it was exiting with, but a cleanup that calls `exit 0` would hide the failure.

### Interrupts

On `Ctrl+C` or `kill`, a script with only an `EXIT` trap already cleans up, because the shell runs the `EXIT` trap when it exits on these signals. If you also want to print a message and choose the exit code, trap the signals and call `exit`:

```bash
trap 'echo "interrupted" >&2; exit 130' INT TERM
```

By convention, a process stopped by a signal exits with 128 plus the signal number, so `SIGINT` (2) gives 130 and `SIGTERM` (15) gives 143. Calling `exit` inside the trap also fires the `EXIT` trap, so the cleanup still runs.

### Making sure only one copy runs

A nightly backup that takes two hours is safe until one night it takes six. If `cron` starts the next run while the first is still going, two copies write to the same archive. A **lock** prevents that. The simplest reliable tool is `flock`, which takes an advisory lock on a file. Open a file on a spare file descriptor, then try to lock it without waiting:

```bash
exec 9>/var/lock/backup.lock
if ! flock -n 9; then
    echo "backup is already running" >&2
    exit 1
fi
```

`exec 9>file` opens the file for writing as file descriptor 9 and keeps it open for the life of the script. `flock -n 9` tries to lock it and, because of `-n` (non-blocking), exits at once with a failing status if another process already holds the lock. The kernel releases the lock when the process ends, even if it was killed with `kill -9`, so unlike a hand-made "lock file" there is no stale lock left behind. Scripts that only check whether a file exists with `[ -e lockfile ]` have a gap between the check and the creation in which two copies can both pass.

### Exit codes that others can use

Everything above serves one goal: the exit code must tell the truth. `cron` mails a job's output when it prints something, systemd marks a service failed on a failing status, and monitoring tools alert on it. Use 0 only for real success, send error messages to standard error with `>&2`, and name the step that failed. Choose different non-zero codes for different failures if a caller needs to tell them apart, for example 2 for bad usage and 1 for a general failure.

### In practice

- The backup is stuck on a hung network mount and the next night's run starts anyway. With the `flock -n` block above, the second run prints `backup is already running` and exits 1, and `cron` reports it.
- Admins complain that `/tmp` fills with `tmp.XXXX` directories. The script creates them with `mktemp -d` but has no trap. Adding `trap cleanup EXIT` removes them on success, on failure and on `Ctrl+C`.
- You run `./backup.sh; echo "status: $?"` after unmounting `/backups` and see `backup failed at line 14: tar -czf /backups/etc.tar.gz ...` and `status: 1`. The line number points you straight at the command.

### Common mistakes

- Using a fixed temporary file name, which can clash with another run or be pre-created by another user to redirect your output.
- Putting `rm -rf "$dir"` in a trap before `dir` is set. With `set -u` this stops the script; without it the command can remove the wrong path.
- Setting the trap after the risky work has begun, so an early failure leaves files behind.
- Overwriting an existing trap by setting another one for the same signal.
- Ending a cleanup function with `exit 0`, which hides the original failure.

### Key ideas
- `trap` runs your commands when the shell exits or receives an event; `EXIT` is the place for cleanup.
- `SIGKILL` cannot be trapped; `INT` and `TERM` can, and by convention exit with 128 plus the signal number.
- `mktemp` creates unique, safe temporary files, and the trap is set immediately after.
- An `ERR` trap with `$LINENO` and `$BASH_COMMAND` shows where a script failed; `set -E` extends it into functions.
- `flock -n` stops two copies running, and the kernel releases the lock when the process ends.
- Exit with a non-zero code and an error message on standard error so callers can see the failure.

### Key terms
- **trap**: a command that runs when the shell receives a signal or event.
- **EXIT trap**: a trap that runs whenever the script ends, for any reason.
- **mktemp**: a command that creates a uniquely named temporary file or directory.
- **flock**: a command that takes a lock so that only one copy of a script runs.
- **Signal**: a message to a process, such as `SIGTERM`, that asks it to stop.
- **File descriptor**: a number, such as 9, that a process uses to refer to an open file.

## Lesson 4: Options with getopts

A script that only one person uses can hard-code everything. A script that a team uses needs choices: back up a different directory, write to a different destination, print more detail. Users expect to give those choices as options such as `-v` or `-d /mnt/nas`, the same way they do with `ls`, `tar` and `grep`. By the end of this lesson you will be able to give `backup.sh` options with Bash's built-in `getopts`, print help when the options are wrong, and finish with the script's real arguments sorted out.

### Why not read $1 and $2 directly

The simplest way to take input is to read `$1` and `$2`. That works until you want options. Do you read `-v` as `$1` or `$2`? What if the user types the destination before the source? Once a script has two or three optional switches, hand-written checks of `$1` become long and fragile. Linux tools follow a convention that users already know: single-letter options start with a dash, some options take a value after them (`-d /mnt/nas`), several flags can be joined (`-vq`), and the remaining words are the arguments. `getopts` implements that convention so that your script behaves like the standard tools.

### How getopts reads options

`getopts` is a Bash built-in that reads one option each time it is called. Because it handles one at a time, you use it as the condition of a `while` loop that ends when no options are left:

```bash
while getopts ":vd:h" opt; do
    case "$opt" in
        v) verbose=1 ;;
        d) dest="$OPTARG" ;;
        h) usage ;;
    esac
done
```

The first argument, `":vd:h"`, is the **optstring**. Each letter is an option the script accepts. A letter followed by a colon takes a value, so `d:` means `-d` needs something after it, which `getopts` puts in the variable `OPTARG`. The second argument, `opt`, is the variable that receives the option letter on each pass, so the `case` statement can act on it.

Two more variables matter. `OPTIND` holds the index of the next argument to be processed, starting at 1. When the loop ends, `OPTIND` points at the first argument that is not an option. That is why a script that takes options follows the loop with:

```bash
shift $((OPTIND - 1))
```

`shift N` discards the first N arguments, so afterwards `$1` is the first real argument, such as the source directory, and `$#` counts only those.

### Handling wrong options yourself

The leading colon in the optstring switches on **silent error reporting**. Without it, `getopts` prints its own terse messages. With it, you decide what to say. When the user gives an option that is not in the optstring, `getopts` sets `opt` to `?` and puts the offending letter in `OPTARG`. When an option that needs a value has none, `opt` is set to `:` and `OPTARG` holds the letter. Handle both branches and print the usage text:

```bash
        :)  echo "option -$OPTARG needs a value" >&2; usage ;;
        \?) echo "unknown option -$OPTARG" >&2; usage ;;
```

The question mark is escaped as `\?` in the `case` pattern because a bare `?` is a wildcard that matches any single character.

A good script always offers `-h` and defines a `usage` function that prints how to call it, to standard error, and exits with a non-zero status when the options were wrong. Exit code 2 is a common choice for incorrect usage, leaving 1 for general failures.

### The whole backup script

Here is `backup.sh` with three options: `-v` for verbose, `-d` for the destination and `-h` for help. It uses the functions and strict mode from the earlier lessons. Defaults are set at the top, options override them, and the values are checked before any work happens.

```bash
#!/bin/bash
set -euo pipefail

usage() {
    echo "usage: $0 [-v] [-d destination] source" >&2
    exit 2
}

verbose=0
dest=/backups

while getopts ":vd:h" opt; do
    case "$opt" in
        v) verbose=1 ;;
        d) dest="$OPTARG" ;;
        h) usage ;;
        :) echo "option -$OPTARG needs a value" >&2; usage ;;
        \?) echo "unknown option -$OPTARG" >&2; usage ;;
    esac
done
shift $((OPTIND - 1))

[ "$#" -eq 1 ] || usage
src="$1"
[ -d "$src" ] || { echo "$src is not a directory" >&2; exit 1; }
[ -d "$dest" ] || { echo "$dest does not exist" >&2; exit 1; }

if [ "$verbose" -eq 1 ]; then echo "Backing up $src to $dest"; fi
tar -czf "$dest/$(basename "$src").tar.gz" "$src"
```

The order matters. First the defaults, then the loop that reads options, then `shift`, then a check that exactly one argument remains, then validation of the values, and only then the real work. A script that checks its input before acting never leaves a job half done because of a typing mistake.

### What getopts cannot do

`getopts` understands short, single-letter options only. It does not read long options such as `--verbose` or `--destination=/mnt/nas`, and it stops at the first word that is not an option, so `./backup.sh /srv/data -v` leaves `-v` as an ordinary argument. For long options, write a `while` loop with a `case` statement over `"$1"` and `shift`, or use the external `getopt` command from util-linux, which is more powerful but more awkward to use correctly. For most administration scripts, short options are enough.

If a user may need to pass a file name that starts with a dash, the usual convention is that `--` ends the options. `getopts` honours it: everything after `--` is left alone for you, and `OPTIND` points just past it. Document that in your usage text if your script takes arbitrary names.

### In practice

- Each form below does what you expect, and the last one shows the failure path:

```bash
./backup.sh /srv/data
./backup.sh -v -d /mnt/nas /srv/data
./backup.sh -vd /mnt/nas /srv/data
./backup.sh -x /srv/data
```

The third line joins `-v` and `-d` into `-vd`, which `getopts` splits for you, with `/mnt/nas` taken as the value of `-d`. The fourth prints `unknown option -x`, then the usage line, and exits with status 2.

- A colleague asks how to use your script. You run `./backup.sh -h; echo "status: $?"` and show them the usage line.
- A `cron` entry gives `-d /mnt/nas` but the NAS is not mounted. The `[ -d "$dest" ]` check stops the job with `/mnt/nas does not exist` before anything is archived.

### Common mistakes

- Forgetting the colon after an option that takes a value, so that `-d /mnt/nas` treats `/mnt/nas` as an ordinary argument.
- Forgetting `shift $((OPTIND - 1))`, so that `$1` is still the first option.
- Putting options after the file name. `getopts` stops at the first argument that is not an option.
- Expecting `--verbose` to work with `getopts`.
- Not validating a value after reading it, for example accepting a destination that does not exist.

### Key ideas
- `getopts` reads one short option per call, so it sits in a `while` loop.
- A colon after a letter means the option takes a value, which lands in `OPTARG`; a leading colon lets you print your own errors.
- After the loop, `shift $((OPTIND - 1))` leaves only the real arguments.
- Provide `-h`, print usage on mistakes and exit non-zero.
- Set defaults first, then options, then validate, then work.

### Key terms
- **getopts**: the Bash built-in that reads short command-line options.
- **OPTARG**: the value that belongs to the current option.
- **OPTIND**: the index of the next argument to be read.
- **Optstring**: the string that tells `getopts` which options exist and which take a value.
- **Usage message**: the help text printed when the options are missing or wrong.

## Lesson 5: Linting with ShellCheck

Everything so far asks you to remember rules: quote your variables, check your input, handle failures. People forget rules, and testing cannot try every path through a script. A linter reads the script for you and points at the places where it is likely wrong. By the end of this lesson you will be able to install ShellCheck, read its warnings, fix them properly and add it to your routine before a script goes into service.

### What a linter does

**Linting** means checking code for likely mistakes without running it, which is called **static analysis**. ShellCheck is the standard linter for shell scripts. It parses the script the way the shell would and then looks for patterns that are known to cause bugs: variables that are not quoted, commands that behave differently from how they look, syntax that one shell accepts and another does not, and variables that are set but never used. It cannot run your commands, so it will not tell you that the destination disk is full. It finds the mistakes that a test run on friendly data would miss.

Install it from your distribution. On Debian and Ubuntu the package is `shellcheck`. On RHEL-family systems it is available from the EPEL repository, so check the package name with your package manager before relying on it. After that, give it the script:

```bash
shellcheck backup.sh
```

### Reading a warning

Take a line from an early draft of the backup script:

```bash
rm -rf $workdir/old
```

ShellCheck reports something like this:

```text
In backup.sh line 12:
rm -rf $workdir/old
       ^---------^ SC2086 (info): Double quote to prevent globbing and word splitting.
```

Each message has four parts: the file and line, the offending text with markers under it, a code that starts with `SC`, and a short explanation. The code is the useful part, because the ShellCheck wiki has a page for every code with a bad example, a good example and the reason. The severity in brackets is one of `error`, `warning`, `info` or `style`, from most to least serious.

What does this warning mean? When a variable is not in double quotes, the shell splits its value at spaces and treats characters such as `*` as wildcards. If `workdir` contains `/tmp/my backups`, the command becomes two arguments, `/tmp/my` and `backups/old`, and removes the wrong things. If `workdir` is empty, the command becomes `rm -rf /old`. Quoting prevents both, and using `${workdir:?}` makes the script stop when the variable is empty:

```bash
rm -rf -- "${workdir:?}/old"
```

`SC2086` and its relative `SC2046`, which asks you to quote `$(...)` results, account for a large share of real shell incidents, so never wave them away.

### Choosing the shell and the strictness

ShellCheck decides which shell's rules to apply from the shebang line. If a script has no shebang, tell it with `-s bash`. This matters. A script that starts with `#!/bin/sh` but uses Bash-only syntax such as `[[ ... ]]` or arrays runs on a minimal `sh` on some systems, such as Debian's `dash`, and breaks there. ShellCheck flags that when it reads the right shebang.

Two options adjust the output. `-S warning` hides messages below the given severity, which is useful on an old script with hundreds of style notes where you want to fix the serious ones first. `-f gcc` prints each finding on one line, in the format that editors and build tools understand. When a script loads another file with `source`, `-x` makes ShellCheck follow it.

### When ShellCheck is wrong for your case

Sometimes a warning does not apply. A variable that is set in the script but only used by a file it sources gets `SC2034`, "appears unused". You can turn off a check for the next line with a directive comment that names the code, and you should add the reason:

```bash
# shellcheck disable=SC2034  # used by the sourced config
retention_days=14
```

Keep directives narrow and explained. Disabling checks across the whole file to make the output tidy removes exactly the protection you installed ShellCheck to get. Before you disable a warning, ask whether the code could be written so the warning no longer applies, as with `${workdir:?}` above.

### Making it part of the routine

A linter that is run once helps once. The checks are cheap, so run them every time a script changes: in the editor, which most editors support through a plug-in, as a pre-commit step, or in the continuous integration job that handles the repository holding your scripts. For a single script, the commands you already know combine into a short routine. `bash -n` catches syntax errors, ShellCheck catches likely bugs, and a test run with `bash -x` on sample data shows the real behaviour:

```bash
bash -n backup.sh && shellcheck backup.sh && echo "ready for review"
```

ShellCheck returns a non-zero status when it finds something, so the `&&` chain stops at the first problem.

### What ShellCheck does not do

A clean result does not prove the script is correct. ShellCheck checks how the script is written, not what it does. It will not notice that you archive the wrong directory, delete after a failed upload or skip a month of retention. Treat it as a reviewer who catches careless mistakes. Testing on realistic data, for instance a copy of `/srv/data` and an unwritable destination, remains your job. A good test run also forces the failure paths you wrote: stop the service, unmount the destination and start a second copy, then confirm the script exits non-zero and prints a message you could act on.

### In practice

- You inherit a 200-line script from a colleague who left. `shellcheck -S warning old-backup.sh` lists a handful of real problems, mostly unquoted variables, which you fix first. The long tail of `style` notes can wait.
- A pull request adds a `cron` helper that starts with `#!/bin/sh` and uses `[[ -f "$f" ]]`. ShellCheck says `SC3010` (in a POSIX `sh` script, `[[ ]]` is undefined). You change the shebang to `#!/bin/bash` because Bash really is required.
- `shellcheck -f gcc ./*.sh` checks every script in a directory and prints one line per finding, ready to paste into a ticket.

### Common mistakes

- Disabling warnings in bulk at the top of a file instead of fixing them.
- Ignoring `SC2086` and `SC2046` (unquoted variables and command substitutions), which are behind many real incidents.
- Treating a clean ShellCheck result as proof that the script is correct.
- Linting with the wrong shell, so Bash-only syntax in a `#!/bin/sh` script goes unnoticed.
- Running ShellCheck once and then editing the script without running it again.

### Key ideas
- A linter finds likely bugs without running the script; ShellCheck is the standard one for shell.
- Each finding has an `SC` code, a severity and a wiki page that explains it.
- The shebang (or `-s`) tells ShellCheck which shell to check for.
- Fix findings properly; disable one only for a reviewed reason, on one line, with a comment.
- Run `bash -n`, ShellCheck and a test run every time the script changes.

### Key terms
- **ShellCheck**: a static analysis tool for shell scripts.
- **Linter**: a program that finds likely mistakes without running the code.
- **SC code**: the identifier of a ShellCheck warning, such as `SC2086`.
- **Static analysis**: examining code without running it.
- **Directive**: a `# shellcheck` comment that changes how ShellCheck treats a line.
