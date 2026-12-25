# Module 50: Functions and Robust Scripts

A script that works on your laptop is not yet a script you can trust at 2 a.m. from `cron`. Robust scripts split work into functions, stop on errors, clean up after themselves, write useful logs, accept options and pass a linter. This module covers each of these in turn, using a nightly backup script as the running example.

## Lesson 1: Functions

Sooner or later a script repeats itself. You print a timestamped message in twenty places, or you check the same service three times. Copying those lines is quick, but when you later change the timestamp format you must find and fix every copy, and you will miss one. A function solves this by giving a block of commands a name, so you write it once and call it as often as you like. By the end of this lesson you will be able to define functions, pass them arguments, get results out of them, keep their variables from leaking into the rest of the script, and lay out a script around a `main` function.

### Defining and calling a function

A **function** is a named block of shell commands. You define it by writing a name, a pair of parentheses and the commands inside braces. After that, the name behaves like any other command. The nightly backup script needs to report the time at several points, so we start with a function that prints it:

```bash
timestamp() {
    date '+%Y-%m-%d %H:%M:%S'
}

echo "Backup started at $(timestamp)"
```

Bash reads a script from top to bottom, and a function only exists once the line that defines it has been read. That is why you must define a function before the line that calls it runs. Putting every definition near the top of the file, before any other work, avoids the problem completely. Notice that nothing runs when the shell reads the definition. It only stores the commands under that name. They run each time you call the function.

### Arguments and the script's own arguments

You pass arguments to a function the same way you pass them to a command: you write them after the name, separated by spaces. Inside the function, `$1` is the first argument, `$2` the second, and `$#` is how many there are. This is the same notation a script uses for its own arguments, but the two are separate. Inside a function, `$1` means the function's first argument, not the script's. A common beginner mistake is writing `$1` in a function and expecting the file name the user gave the script. If the function needs it, pass it explicitly: `check_dir "$1"` in the main part of the script.

Always put quotes around the variables you pass and use. A file name with a space in it, such as `Q3 report.txt`, would otherwise be split into two arguments.

### Exit status versus output

Functions do not return values the way functions in Python or C do. A shell function gives back an **exit status**, a number from 0 to 255 where 0 means success and anything else means failure. You set it with `return`, for example `return 1`. If you do not write `return`, the status of the last command the function ran is used. This is exactly the status that `if`, `&&` and `||` look at, so a function that returns a status can be used directly as a condition:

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

check_service sshd || echo "sshd needs attention"
```

Here `systemctl is-active --quiet` prints nothing and only reports through its exit status, which is the pattern to look for in many Linux tools. The message for a failure goes to standard error (`>&2`), so it does not get mixed into output that another program might read.

What if you want the function to produce data, such as the timestamp above? `return` cannot do it, because it only carries a small number. Instead the function prints the data, and the caller captures what was printed with **command substitution**, which is the `$(...)` form. So `now=$(timestamp)` runs the function and stores its output in `now`. Remember the rule: status through `return`, data through printed output.

One confusion to avoid: `exit` inside a function ends the entire script, while `return` only ends the function. Use `exit` when the script must stop, and `return` when the caller should decide what to do.

### Keeping variables local

By default every variable in a Bash script is **global**: once it is set anywhere, every part of the script sees it. Suppose a function uses a loop counter called `i`, and the main part of your script is also in the middle of a loop that uses `i`. The function silently overwrites the caller's counter and the outer loop misbehaves in a way that is hard to trace. The cure is the `local` keyword, which limits a variable to the function it is declared in and to the functions that function calls. Writing `local svc="$1"` at the top of a function is a good habit: it also gives the argument a readable name instead of `$1`. Declare every variable you set inside a function as `local`, unless you deliberately want the caller to see it.

### Helper functions and a main function

Real scripts tend to follow a pattern. At the top come small helper functions that every part of the script uses, most often one for logging and one for fatal errors:

```bash
log() { echo "$(date '+%F %T') $*"; }
die() { log "ERROR: $*" >&2; exit 1; }
```

`$*` expands to all of the arguments joined together, so `log "Backup started"` prints a dated line. The `die` helper writes an error and stops the script with a failure status, which saves you from writing the same two lines after every check. Next come the functions that do the actual work, and last a function called `main` that calls them in order. The final line of the script is `main "$@"`, where `"$@"` passes along every argument the script received. This layout means a reader can open the script, jump to `main` and see the steps in order. It also means that all the work happens after every function has been defined, which removes the define-before-call problem.

Teams often keep their helpers in one shared file and load it into each script with `source /usr/local/lib/common.sh` (or `. /usr/local/lib/common.sh`). The `source` command runs the file in the current shell, so the functions it defines become available to the script. This keeps `log` and `die` identical across all your scripts.

### In practice

You are asked to make the nightly backup script readable before it is handed to a colleague. Wrap each step in a function, add the two helpers, and end with `main`:

```bash
#!/bin/bash
log() { echo "$(date '+%F %T') $*"; }
die() { log "ERROR: $*" >&2; exit 1; }

check_source() {
    local dir="$1"
    [ -d "$dir" ] || die "$dir is missing"
}

main() {
    log "Backup started"
    check_source /srv/data
    tar -czf /backups/data.tar.gz /srv/data
    log "Backup finished"
}
main "$@"
```

If `/srv/data` does not exist, the output is a single dated `ERROR` line and the script ends with status 1, so `cron` and monitoring can see that it failed. To confirm, run `./backup.sh; echo "status: $?"`. A status of 0 means every step succeeded.

### Common mistakes

- Forgetting `local`, so a loop counter in a function overwrites a variable of the same name elsewhere.
- Using `return` to send back text or a number above 255. Use `echo` and command substitution for data.
- Calling a function before it is defined.
- Writing `exit` in a function when you meant `return`. `exit` ends the whole script.
- Using `$1` in a function and expecting the script's first argument. Pass it in: `my_function "$1"`.

### Key ideas

- A function is defined with `name() { commands; }` and called by its name.
- A function must be defined before the line that calls it runs.
- Inside a function, `$1`, `$2` and `$#` refer to the function's own arguments.
- A function returns an exit status, with 0 for success. Text comes out by printing it and capturing it with `$(...)`.
- Variables are global unless declared `local`.
- Helper functions such as `log` and `die`, and a `main` function called last, give scripts a clear layout.

### Key terms

- **Function**: a named, reusable block of shell commands.
- **local**: a keyword that limits a variable to its function.
- **Return status**: the exit number a function gives back to its caller.
- **Command substitution**: the `$(...)` form that runs a command and replaces itself with its output.
- **Helper function**: a small function such as `log` that the rest of the script uses.
- **main**: the conventional name of the function that runs the script's work.

## Lesson 2: Strict mode

Imagine the backup script runs `cd /srv/data`, the directory has been renamed, and the shell prints an error and carries on. The next line, `rm -rf ./old-copies`, now runs in whatever directory the script happened to start in. That is how one failed step turns into serious damage. By default the shell keeps going after errors, because it was designed for typing commands interactively, where you want to see an error and try again. A script has nobody watching it. In this lesson you will learn the three settings that make a script stop at the first problem, what each of them does and does not catch, and how to debug a script that behaves badly.

### Why the shell keeps going

Every command ends with an **exit status**, a number where 0 means success and anything else means failure. In an interactive shell you look at the error message and decide. In a script, the shell reads the next line regardless of the status of the previous one, unless you wrote a check yourself. Writing `|| exit 1` after every command works but is tedious and easy to forget. The shell therefore offers options that change its default behaviour, which you switch on with the `set` command. The three most useful are `-e`, `-u` and `-o pipefail`.

### set -e: stop when a command fails

With `set -e` (also called **errexit**), the shell exits as soon as a simple command returns a non-zero status. In the example above, the failed `cd` would end the script before `rm` ever ran. The Bash manual lists the situations where this does not apply, and you need to know them because they explain most "but it did not stop!" surprises. A failure is ignored when the command is part of the test after `if`, `while` or `until`, because there a failing command is an expected answer. It is also ignored when the command is part of an `&&` or `||` list, unless it is the last command of the list, and when its status is inverted with `!`. A failing command that is not the last one in a pipeline is ignored as well, which is the next topic.

There is one more subtlety. If you call a function from inside an `if` condition or from an `&&` list, `set -e` has no effect inside that function. Because of these exceptions, treat `set -e` as a safety net that catches the mistakes you did not think of, not as your only error handling. For commands that matter, still check the result and give a clear message.

### set -u: catch unset variables

Normally, using a variable that was never set quietly gives an empty string. Consider `rm -rf "$BACKUP_DIR/"` where a typo means `BACKUP_DIR` is unset. The command becomes `rm -rf "/"`. With `set -u` (**nounset**), expanding an unset variable is an error, and a non-interactive shell exits. The typo is caught the first time the line runs.

The consequence is that every variable you read must exist. For values that may legitimately be missing, give a default with `${name:-default}`, which means "use `default` if `name` is unset or empty". So `${LOGDIR:-/var/log}` gives the log directory or falls back to `/var/log`, and `${1:-}` reads the first argument as empty when none was given. The opposite form, `${1:?usage: backup.sh <directory>}`, stops the script with that message when the argument is missing. That is a neat way to check required arguments in one line.

### set -o pipefail: look at the whole pipeline

A **pipeline** joins commands with `|`, sending the output of one into the next. The status of a pipeline is normally the status of its last command only. So in `mysqldump db | gzip > backup.gz`, if `mysqldump` fails halfway, `gzip` still succeeds on whatever it received and the whole pipeline reports success. You now have a corrupt backup and nothing told you. With `set -o pipefail`, the pipeline's status is that of the rightmost command that failed, so the failure is visible and, together with `set -e`, stops the script.

You can see the difference in a terminal:

```bash
false | true; echo "without pipefail: $?"
set -o pipefail
false | true; echo "with pipefail: $?"
```

The first line prints 0 and the second prints 1, although the commands are identical.

### Putting the three together

Experienced script authors write `set -euo pipefail` near the top, directly after the shebang line. It is called **strict mode**. It is not magic and it has sharp edges. A command you expect to fail needs explicit handling: `grep -q pattern file || true` carries on whether or not grep finds a match, and `if ! command; then ...` lets you react to the failure. Beware of arithmetic such as `(( count++ ))` when `count` is 0: the value of the expression is 0, which the shell treats as a failing status, so `set -e` stops the script. Write `count=$((count + 1))` instead.

Do not put `set -e` into a file that you `source` from an interactive terminal. The setting would then apply to your own shell, and the next typo would close your session.

### Debugging with xtrace and a syntax check

When a script misbehaves, `set -x` (**xtrace**) prints each command, after its variables have been expanded, to standard error with a `+` at the start of the line. You can switch it on for the whole script by running `bash -x ./backup.sh /srv/data`, or around a few lines with `set -x` and `set +x`. Because it shows expanded values, do not leave it on near commands that use passwords. To check only the syntax, without running anything, use `bash -n ./backup.sh`.

### In practice

A script that should fail loudly when run without its argument:

```bash
#!/bin/bash
set -euo pipefail

backup_dir="${1:?usage: backup.sh <directory>}"
tar -czf "/backups/$(basename "$backup_dir").tar.gz" "$backup_dir"
```

Run `./backup.sh` with no argument and it prints `./backup.sh: line 3: 1: usage: backup.sh <directory>` and exits with a non-zero status. Without the `${1:?...}` form, `set -u` would still stop it, but with a less helpful message. To see what a colleague's script is really doing, run `bash -x ./script.sh 2>&1 | less` and read the `+` lines.

### Common mistakes

- Believing `set -e` catches every error. A failure inside `if`, `&&` or `||`, or in a function called from one of these, does not stop the script.
- Writing `(( count++ ))` under `set -e` when `count` is 0. The expression's value is 0, so its status is 1 and the script stops. Use `count=$((count + 1))`.
- Turning on `set -u` and then using `$1` without a default when the script is run with no arguments.
- Putting `set -e` in a script and then sourcing it from an interactive shell. A later typo then closes your terminal.
- Leaving `set -x` on in a script that handles secrets.

### Key ideas

- By default the shell continues after a failed command.
- `set -e` exits on a failed simple command, with exceptions for conditions, `&&` and `||` lists, `!` and non-final pipeline members.
- `set -u` makes an unset variable an error. Use `${var:-default}` for optional values and `${var:?message}` for required ones.
- `set -o pipefail` makes a pipeline fail if any command in it fails.
- Together they are written `set -euo pipefail`, after the shebang.
- `bash -x` traces a script and `bash -n` checks its syntax without running it.

### Key terms

- **errexit (`set -e`)**: exit when a command fails.
- **nounset (`set -u`)**: treat an unset variable as an error.
- **pipefail**: make a pipeline's status reflect any failing command.
- **Strict mode**: the common name for `set -euo pipefail`.
- **xtrace (`set -x`)**: the trace output showing each command as it runs.

## Lesson 3: Error handling and trap

Stopping on errors is the first half of robustness. The second half is what the script leaves behind. Suppose the backup script copies `/etc` into a temporary directory, and `tar` then fails. Strict mode ends the script on the spot, and the temporary copy stays on disk. Run it every night for a month and the disk fills up. Worse, a lock file left behind by a crashed run can stop all later runs. This lesson teaches you how to clean up however a script ends, how to stop two copies running at once, and how to report failures so that other programs notice them.

### Signals and the trap command

A **signal** is a short message the operating system sends to a process. `SIGINT` is sent when you press `Ctrl+C`. `SIGTERM` is the polite "please stop" that the `kill` command and `systemd` send by default. `SIGKILL` (`kill -9`) cannot be caught: the kernel simply ends the process. The `trap` command lets a script say "when this signal arrives, run these commands first". Its form is `trap 'commands' SIGNAL`, and the `SIG` prefix on the signal name is optional, so `INT` and `SIGINT` mean the same.

Besides real signals, Bash offers pseudo-signals. `EXIT` fires whenever the script is about to end, no matter why: it reached the last line, called `exit`, was stopped by `set -e`, or received a signal that ended it. `ERR` fires when a command fails in a place where `set -e` would stop the script. Because `EXIT` covers every way out, it is the standard place for cleanup.

### Cleaning up with an EXIT trap

The pattern has three steps: create the resource, immediately register the trap, then do the work. Order matters, because a trap registered after the risky work cannot help if the work fails first. Here is the backup example:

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

The `mktemp -d` command creates a new directory with a unique, hard-to-guess name and safe permissions, and prints the name. Never use a fixed name such as `/tmp/work`: a second run would clash with the first, and another user could create that name in advance and trick your script into writing where they want. If `tar` fails, `set -e` ends the script, the `EXIT` trap runs `cleanup`, and the directory is removed. The `--` after `rm -rf` tells `rm` that what follows is a path, not an option, which is a cheap precaution.

A trap keeps the script's exit code unless you change it. Inside an `EXIT` trap, `$?` holds the status the script is exiting with, so you can log it: `trap 'echo "exiting with status $?"' EXIT`. Write the traps as small functions as above, because quoting a long command inside single quotes becomes hard to read and one function can do all the cleanup. You can see a trap in action without writing a script:

```bash
bash -c 'trap "echo cleanup ran" EXIT; exit 3'; echo "status: $?"
```

It prints `cleanup ran` and then `status: 3`: the trap ran, and the exit code was kept.

Each signal has only one trap. Setting `trap ... EXIT` a second time replaces the first, so put all cleanup into one function. Also remember that `SIGKILL` cannot be trapped. If someone runs `kill -9` on your script, no cleanup happens, which is why a script that uses a lock file should check at start-up whether an old lock is stale.

### Reporting where it failed

An `ERR` trap is useful for diagnosis. Bash keeps the current line number in `$LINENO`, so this line tells you which command failed:

```bash
trap 'echo "backup failed at line $LINENO" >&2' ERR
```

Note the single quotes: they delay the expansion of `$LINENO` until the trap runs, which is what you want. With double quotes the line number of the `trap` command itself would be baked in.

One limit matters for scripts built around functions, as in lesson 1. By default a function does not inherit the `ERR` trap, so a command that fails inside a function does not fire it. The trap fires once the function returns a failure to its caller, and `$LINENO` then names the line that called the function. Add `set -E` (also called errtrace) near the top, next to the other `set` options, and the trap also fires at the failing command inside the function, so the line number points at the real problem.

For interruption, trap `INT` and `TERM` to exit with a recognisable code. By convention a process ended by signal number N exits with 128 + N, so Ctrl+C gives 130:

```bash
trap 'echo "interrupted" >&2; exit 130' INT TERM
```

The `exit` inside the trap also triggers the `EXIT` trap, so cleanup still happens.

### Only one copy at a time

If the nightly job takes longer than expected, `cron` may start the next run while the first is still going, and both write to the same files. A lock prevents that. The tool for this is `flock`, which takes an advisory lock on a file. The lock belongs to an open file descriptor and is released automatically when the process ends, even after a crash, so there is no stale lock to clean up. One exception: a child process that your script starts inherits the open descriptor, so a background job that outlives the script keeps the lock until it ends. The script looks like this:

```bash
exec 9>/var/lock/backup.lock
if ! flock -n 9; then
    echo "backup is already running" >&2
    exit 1
fi
```

The `exec 9>file` line opens the file on descriptor 9 for the rest of the script. `flock -n 9` tries to lock it and, with `-n` (non-blocking), fails at once instead of waiting if another process holds the lock. The "advisory" part means the lock only works between programs that all ask for it, so every copy of your script must use the same lock file.

### Exit codes that others can read

Programs outside your script learn how it went only through its exit code and its error output. `cron` mails you the output, a monitoring tool treats a non-zero code as a failure, and another script may test `if ./backup.sh; then`. So write error messages to standard error, say which step failed, and exit with a non-zero code. If the `EXIT` trap itself calls `exit 0`, it would hide the real failure, so leave the exit code alone in cleanup code.

### In practice

You inherit a script that sometimes leaves hundreds of megabytes in `/tmp`. Add `workdir=$(mktemp -d)` and `trap cleanup EXIT` as the first lines after strict mode. Test it by making a step fail on purpose, for example by running `tar` on a path that does not exist, and check that `ls /tmp` shows no leftover directory afterwards. To test the lock, start the script in one terminal and run it again in a second: it should print `backup is already running` and exit with status 1.

### Common mistakes

- Using a fixed temporary file name, which can clash with another run or be pre-created by another user to redirect your output.
- Putting `rm -rf "$dir"` in a trap before `dir` is set. With `set -u` this stops the script; without it the command can remove the wrong path.
- Setting the trap after the risky work has begun, so an early failure leaves files behind. Set it right after creating the resource.
- Overwriting an existing trap by setting another one for the same signal.
- Ignoring the exit code in the trap and exiting 0, which hides the original failure.

### Key ideas

- `trap 'commands' SIGNAL` runs commands when the signal or event happens. `EXIT` covers every way the script can end, and `ERR` covers failed commands.
- Put cleanup into one function, register it with `trap cleanup EXIT` right after creating the resource.
- `SIGKILL` cannot be trapped.
- Create temporary files and directories with `mktemp`.
- Use `flock` so that only one copy of a script runs. The lock disappears when the process ends.
- Send errors to standard error and exit non-zero so `cron`, monitoring and other scripts can see the failure.

### Key terms

- **trap**: a command that runs when the shell receives a signal or event.
- **EXIT trap**: a trap that runs whenever the script ends, for any reason.
- **mktemp**: a command that creates a uniquely named temporary file or directory.
- **flock**: a command that takes a lock so that only one copy of a script runs.
- **Signal**: a message to a process, such as `SIGTERM`, that asks it to stop.

## Lesson 4: Options with getopts

The backup script so far takes one argument. Soon a colleague wants verbose output, another wants a different destination, and a third wants to see help. If each person edits the script, you end up with several versions. Command-line options let one script serve everyone: `-v` for more output, `-d /mnt/nas` to choose the destination, `-h` for help. In this lesson you will learn how options work, how the Bash built-in `getopts` reads them, and how to build a script that checks its input and explains itself when it is used wrongly.

### How options reach your script

When a user types `./backup.sh -v -d /mnt/nas /srv/data`, the shell splits the line into words and hands them to the script as the arguments `$1`, `$2` and so on. The script is responsible for understanding them. By long-standing Unix convention, a word that starts with a dash is an **option**, some options take a value (`-d /mnt/nas`), and the remaining words are ordinary arguments, here the directory to back up. Options can be combined: `-vd /mnt/nas` means the same as `-v -d /mnt/nas`.

You could parse these words yourself with a loop and `case`, but the rules for combined options and missing values are fiddly. The built-in `getopts` command already implements them, in the same way standard Linux tools behave, so your script feels familiar to its users.

### The getopts loop

Each call of `getopts "optstring" variable` reads the next option and stores its letter in the variable. When it runs out of options it returns a failure status, which is why it is used as the condition of a `while` loop. The **optstring** describes the options you accept: every letter is an option, and a letter followed by a colon takes a value. So `":vd:h"` accepts `-v`, `-d value` and `-h`. For an option with a value, `getopts` puts the value into the variable `OPTARG`.

The colon at the very start of the optstring has a separate meaning: it turns on **silent** error reporting. Without it, `getopts` prints its own messages for bad options. With it, `getopts` stays quiet and signals the problem through the variable so that your script can print a clearer message. An unknown option sets the variable to `?` and puts the offending letter in `OPTARG`. An option that is missing its value sets the variable to `:`, again with the letter in `OPTARG`.

A `case` statement then handles each possibility:

```bash
while getopts ":vd:h" opt; do
    case "$opt" in
        v) verbose=1 ;;
        d) dest="$OPTARG" ;;
        h) usage ;;
        :) echo "option -$OPTARG needs a value" >&2; usage ;;
        \?) echo "unknown option -$OPTARG" >&2; usage ;;
    esac
done
```

The backslash in `\?` stops the shell treating `?` as a wildcard in the pattern.

### Getting at the remaining arguments

`getopts` keeps count of its position in the variable `OPTIND`, which is the index of the next argument to look at. When the loop ends, the options have been processed but they are still in `$1`, `$2` and so on. The line `shift $((OPTIND - 1))` removes them, so that `$1` is the first ordinary argument. Forget it, and your script will treat `-v` as the directory to back up. `getopts` stops at the first word that is not an option, so options must come before file names: `./backup.sh /srv/data -v` will not set verbose mode.

`getopts` understands short, single-letter options only. It does not read long options such as `--verbose`. If you want those, loop over the arguments with `case` yourself, or use the external `getopt` command, accepting that it is a separate program with its own behaviour.

There is one more convention worth knowing. A double dash on its own (`--`) marks the end of the options, and `getopts` stops there. It exists for the awkward case where an ordinary argument begins with a dash, such as a file named `-old`: `./backup.sh -- -old` tells the script that `-old` is the directory and not an option. Users of standard tools expect this, so a script built on `getopts` gets it for free, and the `shift` after the loop correctly leaves `-old` as `$1`.

### Defaults, usage and validation

A user-friendly script has three habits. First, set defaults before parsing, so that the script works with no options: `verbose=0` and `dest=/backups` at the top. Second, provide a usage function that says how to call the script, and run it on `-h` and whenever the input is wrong. Print it to standard error for errors and exit with a non-zero code (2 is customary for incorrect usage). Third, check the values after parsing and before doing any work: is there exactly one source argument, does it exist, is the destination a directory? Failing early with a clear message is far better than failing in the middle of a `tar` command with a cryptic one.

### In practice

The finished backup script with three options:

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
[ -d "$dest" ] || { echo "$dest is not a directory" >&2; exit 1; }

if [ "$verbose" -eq 1 ]; then echo "Backing up $src to $dest"; fi
tar -czf "$dest/$(basename "$src").tar.gz" "$src"
```

Try it in several ways and read the result each time:

```bash
./backup.sh /srv/data
./backup.sh -v -d /mnt/nas /srv/data
./backup.sh -vd /mnt/nas /srv/data
./backup.sh -x; echo "status: $?"
```

The first uses the defaults. The second and third are equivalent. The last prints `unknown option -x`, then the usage line, and the status is 2. Note the `if` for the verbose message: writing `[ "$verbose" -eq 1 ] && echo ...` as the last command of a script under `set -e` can make the script exit with failure when verbose is off, since the test fails.

### Common mistakes

- Forgetting the colon after an option that takes a value, so that `-d /mnt/nas` treats `/mnt/nas` as an ordinary argument.
- Forgetting `shift $((OPTIND - 1))`, so that `$1` is still the first option.
- Putting options after the file name. `getopts` stops at the first argument that is not an option.
- Expecting `--verbose` to work with `getopts`.
- Not validating a value after reading it, for example accepting a destination that does not exist.

### Key ideas

- Options start with a dash and may take a value. Options come before ordinary arguments.
- `getopts "optstring" variable` reads one option per call and is used in a `while` loop.
- A colon after a letter means it takes a value, found in `OPTARG`. A leading colon switches to silent mode, with `?` for an unknown option and `:` for a missing value.
- `shift $((OPTIND - 1))` removes processed options.
- `getopts` handles short options only.
- Set defaults first, provide `-h` and a usage message, exit non-zero on bad input and validate values before working.

### Key terms

- **getopts**: the Bash built-in that reads short command-line options.
- **OPTARG**: the value that belongs to the current option.
- **OPTIND**: the index of the next argument to be read.
- **Optstring**: the string that tells `getopts` which options exist and which take a value.
- **Usage message**: the help text printed when the options are missing or wrong.

## Lesson 5: Linting with ShellCheck

You can write a script that passes your own test and still contains a bug that appears only when a file name has a space in it, or a variable is empty on one particular server. Reading code carefully helps, but a program can read it more patiently than you. ShellCheck is such a program: a **static analysis** tool, which means it examines the script without running it and warns about quoting mistakes, unsafe constructs and common bugs. This lesson shows how to install it, read its warnings, deal with the ones that do not apply and make it part of your routine, so that you find problems before the script runs on a production server.

### What a linter does and does not do

A **linter** reads code and flags patterns that are probably mistakes. ShellCheck understands shell syntax and knows hundreds of traps that catch people out: unquoted variables, `cd` without a check, `[ ]` comparisons that break on empty values, useless uses of `cat`, and Bash-only syntax in a script that claims to be plain `sh`. It will often tell you what is wrong and how to fix it. What it cannot do is understand what your script is supposed to do. If you back up the wrong directory, ShellCheck will not notice. It also cannot see run-time behaviour, such as what happens on a server where a tool is missing. So linting adds to testing and does not replace it.

### Installing and running it

ShellCheck is packaged for the main distributions. On Debian and Ubuntu you install it with `sudo apt install shellcheck`. On the Red Hat family the package is called `ShellCheck` and, depending on the release, it comes from the EPEL repository, so check that it is available on your version. Once installed, you pass it one or more files:

```bash
shellcheck backup.sh
shellcheck ./*.sh
```

ShellCheck decides which shell syntax to apply from the shebang line, so a script that starts with `#!/bin/bash` is checked as Bash and one starting with `#!/bin/sh` is checked as plain POSIX shell. If a file has no shebang, tell it with `-s bash`. Linting with the wrong shell is a real problem: Bash-only syntax in a `#!/bin/sh` script will work on a server where `sh` is Bash and fail on one where `sh` is a simpler shell, and ShellCheck warns you only if it knows which one you meant.

### Reading a warning

Each finding has a location, a severity, a code and a message. The code starts with `SC` and a number, for example `SC2086`. The severities are `error`, `warning`, `info` and `style`. Fix errors and warnings. Read the others and decide, because they are suggestions. The ShellCheck wiki has a page for every code, at an address ending in the code, with a bad example, a good example and a discussion of when the warning does not apply. Looking up an unfamiliar code is part of the routine and teaches you something each time.

The most frequent finding is `SC2086`, which says "Double quote to prevent globbing and word splitting". Here is the cause. When you write `rm -rf $workdir/old`, the shell takes the value of `workdir` and splits it at spaces and expands wildcard characters before running `rm`. If `workdir` is `/srv/my data`, `rm` receives two paths. If `workdir` is empty, the path becomes `/old`. Quoting fixes the first problem, and the `${var:?}` form fixes the second:

```bash
rm -rf -- "${workdir:?}/old"
```

If `workdir` is unset or empty, the shell stops with an error instead of deleting from the root. The related `SC2046` warns about the same trouble with unquoted command substitutions. These two codes lie behind many real incidents, so never ignore them.

### When ShellCheck is wrong for your case

Occasionally a warning does not apply. For example, a variable that your script sets and a sourced file uses will be reported as unused (`SC2034`). You can silence one finding with a **directive**, which is a comment placed on the line before the command it concerns:

```bash
# shellcheck disable=SC2034  # used by the sourced config
retention_days=14
```

Write the reason beside it so that the next reader knows it was a decision. Do not disable checks in bulk at the top of a file to make the output clean: you lose the very protection you installed the tool for. `shellcheck -S warning backup.sh` limits the output to warnings and errors, and `-f gcc` prints in the compact format used by compilers, which some editors understand.

### Making it routine

A tool you must remember to run is a tool you will forget. Put ShellCheck where it runs on its own: an editor plug-in that underlines problems as you type, a pre-commit step that refuses a commit with errors, or the CI job that processes the repository's scripts. Before handing a script to someone else, a short final routine catches most problems:

```bash
bash -n backup.sh && shellcheck backup.sh && echo "ready for review"
```

The first command checks the syntax, the second lints, and the message appears only if both succeed. Remember to run it again after every edit.

### In practice

A colleague sends you a clean-up script that has run for a year. Running `shellcheck cleanup.sh` shows `SC2086` on a line `rm -rf $LOGDIR/*.tmp`. Reading the wiki page, you see that if `LOGDIR` had been empty, the pattern would have expanded to `/*.tmp`, and if it contained a space, it would have deleted something else. You change it to `rm -f -- "${LOGDIR:?}"/*.tmp`, run ShellCheck again to confirm the finding is gone, and test the script with a path that contains a space before putting it back in `cron`.

### Common mistakes

- Disabling warnings in bulk at the top of a file instead of fixing them.
- Ignoring `SC2086` and `SC2046` (unquoted variables and command substitutions), which are behind many real incidents.
- Treating a clean ShellCheck result as proof that the script is correct. It does not check what the commands do.
- Linting with the wrong shell, so Bash-only syntax in a `#!/bin/sh` script goes unnoticed.
- Running ShellCheck once and then editing the script without running it again.

### Key ideas

- Linting means checking code for likely errors without running it. ShellCheck is the standard linter for shell scripts.
- Each warning has an `SC` code and a severity: `error`, `warning`, `info` or `style`. The wiki explains every code.
- ShellCheck takes the shell from the shebang. Use `-s bash` when there is none.
- Suppress a single reviewed warning with a `# shellcheck disable=SCnnnn` directive and a reason.
- ShellCheck does not replace testing.
- Run it automatically in the editor, in a pre-commit hook or in CI.

### Key terms

- **ShellCheck**: a static analysis tool for shell scripts.
- **Linter**: a program that finds likely mistakes without running the code.
- **SC code**: the identifier of a ShellCheck warning, such as `SC2086`.
- **Static analysis**: examining code without running it.
- **Directive**: a `# shellcheck` comment that changes how ShellCheck treats a line.
