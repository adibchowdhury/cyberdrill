# Module 50: Functions and Robust Scripts

A script that works on your laptop is not yet a script you can trust at 2 a.m. from `cron`. Robust scripts split work into functions, stop on errors, clean up after themselves, write useful logs, accept options and pass a linter. This module covers each of these in turn, using the nightly backup script as the running example.

## Lesson 1: Functions

A function is a named block of commands that you can call many times. It makes a script shorter, easier to read and easier to fix in one place.

### Key ideas
- Define a function with `name() { commands; }`, then call it by writing its name like a command. A function must be defined before the line that calls it runs.
- Arguments to a function appear as `$1`, `$2` and `$#` inside it, exactly like script arguments. The script's own arguments are not visible there unless you pass them.
- A function **returns an exit status**, not a value. `return 0` means success and `return 1` (or another number up to 255) means failure. Without `return`, the status of its last command is used.
- To get text out of a function, print it and capture it with command substitution: `result=$(my_function arg)`.
- Variables are **global** by default. Declare variables inside a function with `local` so they do not change the script's other variables by accident.
- Put reusable messages in functions, such as `log` and `die`. Many production scripts start with a few small helper functions and end with a `main` function that is called last.
- Functions can be in a separate file that scripts load with `source`, which is how teams share common code.

### In practice
- A function with an argument and a status:

```bash
#!/bin/bash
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
check_service cron
```

- Return text from a function:

```bash
timestamp() {
    date '+%Y-%m-%d %H:%M:%S'
}
echo "Started at $(timestamp)"
```

- Add helper functions for messages and fatal errors:

```bash
log() { echo "$(date '+%F %T') $*"; }
die() { log "ERROR: $*" >&2; exit 1; }

[ -d /srv/data ] || die "/srv/data is missing"
```

- Use a `main` function so the script reads from the top down:

```bash
main() {
    log "Backup started"
    # steps go here
    log "Backup finished"
}
main "$@"
```

### Common mistakes
- Forgetting `local`, so a loop counter in a function overwrites a variable of the same name elsewhere.
- Using `return` to send back text or a number above 255. Use `echo` and command substitution for data.
- Calling a function before it is defined.
- Writing `exit` in a function when you meant `return`. `exit` ends the whole script.
- Using `$1` in a function and expecting the script's first argument. Pass it in: `my_function "$1"`.

### Key terms
- **Function**: a named, reusable block of shell commands.
- **local**: a keyword that limits a variable to its function.
- **Return status**: the exit number a function gives back to its caller.
- **Helper function**: a small function such as `log` that the rest of the script uses.
- **main**: the conventional name of the function that runs the script's work.

## Lesson 2: Strict mode

By default the shell keeps going after errors, which can turn one failed step into serious damage. Strict mode makes a script stop at the first problem.

### Key ideas
- `set -e` (errexit) ends the script when a simple command fails. It has exceptions: it is ignored in the condition of an `if`, in `while` and `until` conditions, and in commands joined by `&&` or `||` other than the last one. Because of these rules, treat it as a safety net and not as your only error handling.
- `set -u` (nounset) treats the use of an **unset variable** as an error. It catches typos such as `$BAKCUP_DIR`, and it prevents `rm -rf "$dir/"` running with an empty `dir`.
- `set -o pipefail` makes a pipeline fail if **any** command in it fails, not just the last one. Without it, `mysqldump db | gzip > backup.gz` reports success even when `mysqldump` failed.
- Together they are written `set -euo pipefail`, placed near the top of the script, after the shebang.
- With `set -u`, give optional values a default, for example `${1:-}` or `${LOGDIR:-/var/log}`.
- A command you expect to fail can be handled: `grep -q x file || true` ignores the failure, and `if ! command; then` tests it.
- `set -x` prints each command as it runs, with a `+` prefix. Use it to debug, and avoid it on commands that use passwords, since the values would be printed.
- Run a script with `bash -n script.sh` to check its syntax without running anything.

### In practice
- Start a script in strict mode:

```bash
#!/bin/bash
set -euo pipefail

backup_dir="${1:?usage: backup.sh <directory>}"
tar -czf "/backups/$(basename "$backup_dir").tar.gz" "$backup_dir"
```

`${1:?message}` stops the script with the message when the argument is missing.

- See what a missing `pipefail` hides:

```bash
false | true; echo "without pipefail: $?"     # 0
set -o pipefail
false | true; echo "with pipefail: $?"        # 1
```

- Allow an expected failure and keep going:

```bash
set -e
grep -q "^backup:" /etc/passwd || echo "backup user not found, continuing"
```

- Debug a script by tracing it:

```bash
bash -x ./backup.sh /srv/data
bash -n ./backup.sh
```

### Common mistakes
- Believing `set -e` catches every error. A failure inside `if`, `&&` or `||`, or in a function called from one of these, does not stop the script.
- Writing `(( count++ ))` under `set -e` when `count` is 0. The expression's value is 0, so its status is 1 and the script stops. Use `count=$((count + 1))`.
- Turning on `set -u` and then using `$1` without a default when the script is run with no arguments.
- Putting `set -e` in a script and then sourcing it from an interactive shell. A later typo then closes your terminal.
- Leaving `set -x` on in a script that handles secrets.

### Key terms
- **errexit (`set -e`)**: exit when a command fails.
- **nounset (`set -u`)**: treat an unset variable as an error.
- **pipefail**: make a pipeline's status reflect any failing command.
- **Strict mode**: the common name for `set -euo pipefail`.
- **Trace**: the `set -x` output showing each command as it runs.

## Lesson 3: Error handling and trap

Stopping on errors is not enough. A script should say what went wrong, return the right exit code, and clean up temporary files and locks. The `trap` command runs your cleanup however the script ends.

### Key ideas
- `trap 'commands' SIGNAL` runs the commands when the script receives that signal or event. The most useful are `EXIT` (any exit, including errors), `ERR` (a command fails), `INT` (`Ctrl+C`) and `TERM` (a normal request to stop, sent by `kill` and by `systemd`).
- An `EXIT` trap is the standard place for cleanup. It runs when the script ends normally, with `exit`, or because `set -e` stopped it.
- `SIGKILL` (`kill -9`) cannot be trapped, so a script killed that way cannot clean up. For lock files, also check at start whether an old one is stale.
- Create temporary files safely with `mktemp`, which makes a unique name with safe permissions, and remove them in the trap. Do not use a fixed name such as `/tmp/work`.
- Use a lock to stop two copies of a script running at the same time. `flock` is the usual tool and releases the lock when the process ends.
- Save an exit code in the trap: `$?` at the start of the trap holds the code the script is exiting with.
- Write error messages to standard error, name the step that failed, and exit with a non-zero code so that `cron`, monitoring and other scripts can see the failure.

### In practice
- Clean up a temporary directory however the script ends:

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

- Report which line failed:

```bash
trap 'echo "backup failed at line $LINENO" >&2' ERR
```

- Make sure only one copy runs:

```bash
exec 9>/var/lock/backup.lock
if ! flock -n 9; then
    echo "backup is already running" >&2
    exit 1
fi
```

- Stop a child process and report a clean message on `Ctrl+C` or `kill`:

```bash
trap 'echo "interrupted"; exit 130' INT TERM
```

- Check what a trap would do by testing it:

```bash
bash -c 'trap "echo cleanup ran" EXIT; exit 3'; echo "status: $?"
```

### Common mistakes
- Using a fixed temporary file name, which can clash with another run or be pre-created by another user to redirect your output.
- Putting `rm -rf "$dir"` in a trap before `dir` is set. With `set -u` this stops the script; without it the command can remove the wrong path.
- Setting the trap after the risky work has begun, so an early failure leaves files behind. Set it right after creating the resource.
- Overwriting an existing trap by setting another one for the same signal.
- Ignoring the exit code in the trap and exiting 0, which hides the original failure.

### Key terms
- **trap**: a command that runs when the shell receives a signal or event.
- **EXIT trap**: a trap that runs whenever the script ends, for any reason.
- **mktemp**: a command that creates a uniquely named temporary file or directory.
- **flock**: a command that takes a lock so that only one copy of a script runs.
- **Signal**: a message to a process, such as `SIGTERM`, that asks it to stop.

## Lesson 4: Options with getopts

Scripts that others use need options, such as `-v` for more output or `-d /srv/data` to choose a directory. Bash's built-in `getopts` reads them the same way that standard Linux tools do.

### Key ideas
- `getopts "optstring" variable` reads one option each time it is called, so it is used in a `while` loop. The loop ends when there are no options left.
- In the option string, each letter is an option. A letter followed by a colon (`d:`) takes a value, which is placed in `OPTARG`. A leading colon (`:vd:`) turns on quiet error handling, so your script can print its own messages.
- With the leading colon, an unknown option sets the variable to `?`, and a missing value sets it to `:`, with the option letter in `OPTARG`.
- `OPTIND` is the index of the next argument to process. After the loop, `shift $((OPTIND - 1))` removes the options so that `$1` is the first remaining argument.
- `getopts` handles short options only (`-v`, `-d value`, `-vd value`). It does not read long options such as `--verbose`. For these, use a `case` loop over the arguments, or the external `getopt` command.
- Always give a `-h` option, and print a usage message when the options are wrong, with a non-zero exit code.
- Keep defaults at the top of the script, set the options into variables, and then check the values before doing any work.

### In practice
- A backup script with three options:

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

[ "$verbose" -eq 1 ] && echo "Backing up $src to $dest"
tar -czf "$dest/$(basename "$src").tar.gz" "$src"
```

- Run it in different ways:

```bash
./backup.sh /srv/data
./backup.sh -v -d /mnt/nas /srv/data
./backup.sh -vd /mnt/nas /srv/data
./backup.sh -x          # unknown option, usage and exit 2
```

- Check the usage message and status:

```bash
./backup.sh -h; echo "status: $?"
```

### Common mistakes
- Forgetting the colon after an option that takes a value, so that `-d /mnt/nas` treats `/mnt/nas` as an ordinary argument.
- Forgetting `shift $((OPTIND - 1))`, so that `$1` is still the first option.
- Putting options after the file name. `getopts` stops at the first argument that is not an option.
- Expecting `--verbose` to work with `getopts`.
- Not validating a value after reading it, for example accepting a destination that does not exist.

### Key terms
- **getopts**: the Bash built-in that reads short command-line options.
- **OPTARG**: the value that belongs to the current option.
- **OPTIND**: the index of the next argument to be read.
- **Optstring**: the string that tells `getopts` which options exist and which take a value.
- **Usage message**: the help text printed when the options are missing or wrong.

## Lesson 5: Linting with ShellCheck

ShellCheck is a static analysis tool that reads your script without running it and warns about quoting mistakes, unsafe constructs and common bugs. Running it before you deploy a script finds problems that testing may not.

### Key ideas
- **Linting** is checking code for likely errors without running it. ShellCheck is the standard linter for shell scripts and is packaged for most distributions (`shellcheck`).
- Each warning has a code starting with `SC` and a number, such as `SC2086` ("double quote to prevent globbing and word splitting"). The ShellCheck wiki has a page for each code with a bad and a good example.
- Severity levels are `error`, `warning`, `info` and `style`. Fix errors and warnings; read the others and decide.
- ShellCheck reads the shebang to know the shell. If the script has none, tell it the shell with `-s bash`.
- Some warnings are wrong for your case. Disable one on the line below the comment with `# shellcheck disable=SC2034`, and add the reason beside it. Do not disable a check just to make the output clean.
- ShellCheck cannot see runtime behaviour, so it does not replace testing. Run the script with test data and with `bash -x` too.
- Put ShellCheck in your routine: in an editor plug-in, in a pre-commit step, or in the CI job that handles the repository's scripts.

### In practice
- Install it and check a script:

```bash
sudo apt install shellcheck        # Debian and Ubuntu
sudo dnf install ShellCheck        # RHEL family, from EPEL
shellcheck backup.sh
```

- Read a typical warning and its fix:

```bash
# Warning: SC2086 Double quote to prevent globbing and word splitting.
rm -rf $workdir/old

# Fixed:
rm -rf -- "${workdir:?}/old"
```

`${workdir:?}` makes the script stop if `workdir` is empty.

- Choose the output style and the minimum severity:

```bash
shellcheck -f gcc backup.sh
shellcheck -S warning backup.sh
```

- Check every script in a directory:

```bash
shellcheck ./*.sh
```

- Suppress one reviewed warning with its reason:

```bash
# shellcheck disable=SC2034  # used by the sourced config
retention_days=14
```

- Combine the checks as a final routine before you hand over a script:

```bash
bash -n backup.sh && shellcheck backup.sh && echo "ready for review"
```

### Common mistakes
- Disabling warnings in bulk at the top of a file instead of fixing them.
- Ignoring `SC2086` and `SC2046` (unquoted variables and command substitutions), which are behind many real incidents.
- Treating a clean ShellCheck result as proof that the script is correct. It does not check what the commands do.
- Linting with the wrong shell, so Bash-only syntax in a `#!/bin/sh` script goes unnoticed.
- Running ShellCheck once and then editing the script without running it again.

### Key terms
- **ShellCheck**: a static analysis tool for shell scripts.
- **Linter**: a program that finds likely mistakes without running the code.
- **SC code**: the identifier of a ShellCheck warning, such as `SC2086`.
- **Static analysis**: examining code without running it.
- **Directive**: a `# shellcheck` comment that changes how ShellCheck treats a line.
