# Module 43: Bash Scripting Basics

Every task you repeat by hand is a script waiting to be written. A script is a text file of commands that the shell runs in order, so a morning checklist becomes one command that gives the same answer every day. This module covers writing and running a first script, using variables and quoting them correctly, taking arguments and returning exit codes, reading input, and running scripts by name from the right place. The examples use Bash, the default shell on most Linux distributions.

## Lesson 1: Your first script

A shell script is a plain text file of commands. The first line tells the system which program should run it, and a file permission lets it be started like any other command.

### Key ideas
- The first line of a script is the **shebang**: `#!` followed by the path of the interpreter, such as `#!/bin/bash`. When you run the file, the kernel reads this line and starts that interpreter with the file as its input.
- `#!/usr/bin/env bash` finds `bash` using your `PATH` instead of a fixed location. It is useful when the interpreter may be installed in different places.
- A line starting with `#` (other than the shebang) is a **comment**. The shell ignores it. Use comments to say why something is done, not to repeat what the command does.
- A script must have the **execute permission** to run directly. Without it, you can still run it with `bash script.sh`, which ignores the permission.
- Commands in a script run one after another, exactly as if you had typed them. If a command fails, the script carries on with the next line unless you tell it not to (Module 45 covers this).
- Scripts are text. Edit them with an editor such as `nano` or `vim`, and give them a clear name, usually ending in `.sh`.

### In practice
- Create a script that prints the date, the host name and the time since boot:

```bash
nano healthcheck.sh
```

```bash
#!/bin/bash
# Print a short morning summary of this server.

echo "Host: $(hostname)"
echo "Date: $(date)"
uptime -p
```

- Make it executable and run it:

```bash
chmod +x healthcheck.sh
./healthcheck.sh
```

- Run it without changing its permission, to see the difference:

```bash
bash healthcheck.sh
```

- Check that the file starts with the shebang and has no stray characters:

```bash
head -n 1 healthcheck.sh
file healthcheck.sh
```

### Common mistakes
- Forgetting `chmod +x` and getting `Permission denied`.
- Typing `healthcheck.sh` instead of `./healthcheck.sh` and getting `command not found` (Lesson 5 explains why).
- Putting a space or a blank line before `#!`, so the shebang is not on the first line and is treated as a comment.
- Saving the file with Windows line endings. The shebang then names `/bin/bash` followed by a carriage return, and the error is `bad interpreter`. Fix it with `dos2unix` or `sed -i 's/\r$//' file`.
- Writing a script for Bash features but starting it with `#!/bin/sh`. On some systems `sh` is a smaller shell that does not support them.

### Key terms
- **Script**: a text file of commands run by an interpreter.
- **Shebang**: the `#!` first line that names the interpreter.
- **Interpreter**: the program that reads and runs the script, here Bash.
- **Comment**: text after `#` that the shell ignores.
- **Execute permission**: the permission bit that allows a file to be run as a program.

## Lesson 2: Variables and quoting

A variable stores a value under a name so that a script can use it several times. Quoting controls how the shell treats spaces and special characters, and it is the most common source of script bugs.

### Key ideas
- Assign a variable with `name=value`, with **no spaces** around the `=`. Read it with a dollar sign: `$name` or `${name}`.
- Variable names are case sensitive. By convention, ordinary variables in scripts are lowercase, and **environment variables** that other programs read, such as `PATH` and `HOME`, are uppercase.
- **Command substitution** puts the output of a command into a value: `today=$(date +%F)`. This is the modern form; you may also see backticks in older scripts.
- **Double quotes** (`"..."`) allow variables and command substitution to expand, but stop the shell from splitting the result into separate words.
- **Single quotes** (`'...'`) keep everything literally. `'$HOME'` prints the text `$HOME`.
- Without quotes, a value containing spaces is split into several words, and characters such as `*` are expanded as file name patterns. This is why you should **quote every variable expansion** unless you have a reason not to.
- A variable is available only in the shell that set it. To pass it to programs that the script starts, use `export name`.
- `readonly name=value` prevents a value from being changed later in the script.

### In practice
- Store values and use them:

```bash
#!/bin/bash
site="Head Office"
today=$(date +%F)
echo "Report for $site on $today"
echo 'Literal: $site'
```

- See what happens without quotes. Create a file with a space in its name, then try to remove it through a variable:

```bash
file="old report.txt"
touch "$file"
rm $file      # wrong: rm sees two names, "old" and "report.txt"
rm "$file"    # right
```

- Use the length of a value, a default and a part of a string with parameter expansion:

```bash
name="web01.example.com"
echo "${#name}"            # number of characters
echo "${name%%.*}"         # web01 (removes everything from the first dot)
echo "${LOGDIR:-/var/log}" # /var/log if LOGDIR is unset or empty
```

- List the environment that child programs receive:

```bash
printenv | head
```

### Common mistakes
- Putting spaces around `=`. Writing `count = 1` makes the shell try to run a command called `count`.
- Leaving variables unquoted, so a file name with a space becomes two arguments, or an empty variable disappears and changes the meaning of the command.
- Using single quotes when you wanted the value to expand.
- Setting a variable in a script and expecting it to still exist in your terminal afterwards. Each script runs in its own shell process.
- Writing `rm -rf $dir/` with an empty `dir`, which can expand to `rm -rf /`. Quote the value and check it is not empty before using it.

### Key terms
- **Variable**: a named value stored by the shell.
- **Expansion**: the shell replacing `$name` or `$(command)` with its value.
- **Command substitution**: `$(command)`, which is replaced by the command's output.
- **Quoting**: using quote marks or a backslash to stop the shell treating characters specially.
- **Environment variable**: an exported variable that child programs inherit.

## Lesson 3: Arguments and exit codes

Arguments let one script do different work each time it runs. Exit codes let a script report whether it worked, so that people and other scripts can act on the result.

### Key ideas
- Arguments given on the command line appear as **positional parameters**: `$1` is the first, `$2` the second, and so on. `$0` is the name of the script.
- `$#` is the number of arguments. `"$@"` expands to all the arguments, each one kept as a separate word. Use it when you pass arguments on to another command.
- `${1:-default}` gives a default value when the first argument is missing.
- Every command finishes with an **exit status**, a number from 0 to 255. **0 means success**; any other value means a failure or a special condition. The shell stores the last status in `$?`.
- A script ends with the status of its last command, or the number you give to `exit`. `exit 0` reports success and `exit 1` reports a general failure.
- Exit codes are how `&&`, `||`, `if` and other tools decide what to do next. Many programs use particular values, for example `grep` returns 1 when it finds nothing, and 2 on an error.
- Print error messages to **standard error** with `>&2`, so that they do not mix with the normal output that another command may be reading.

### In practice
- A script that takes a mount point and warns when it is nearly full:

```bash
#!/bin/bash
# usage: diskcheck.sh [mount-point] [threshold-percent]
mount="${1:-/}"
limit="${2:-80}"

used=$(df --output=pcent "$mount" | tail -n 1 | tr -dc '0-9')

echo "$mount is ${used}% full (limit ${limit}%)"
if [ "$used" -ge "$limit" ]; then
    echo "WARNING: $mount is over the limit" >&2
    exit 1
fi
exit 0
```

- Run it and read the status:

```bash
./diskcheck.sh /var 90
echo "exit status: $?"
```

- Chain commands on the status:

```bash
./diskcheck.sh && echo "disk ok"
./diskcheck.sh || echo "disk problem"
```

- Check that a required argument was given, and stop with a usage message if not:

```bash
if [ "$#" -lt 1 ]; then
    echo "usage: $0 hostname" >&2
    exit 2
fi
```

### Common mistakes
- Using `$@` or `$*` without quotes, which splits arguments that contain spaces.
- Reading `$?` after another command has run. It holds only the status of the most recent command, so save it straight away: `rc=$?`.
- Ending a failing script with `exit 0`, or with no `exit` after a harmless final command, so that monitoring thinks it succeeded.
- Printing errors to standard output, where they are mixed with the data.
- Treating exit code 0 as "false". In a shell, 0 means success and counts as true in an `if`.

### Key terms
- **Positional parameter**: an argument available as `$1`, `$2` and so on.
- **Exit status**: the number a command returns when it ends; 0 means success.
- **`$?`**: the exit status of the last command.
- **Standard error**: the output stream for error messages, number 2.
- **Usage message**: a short text that tells the user how to run the script.

## Lesson 4: Reading input

Scripts often need to ask a question or read data from a file or another command. Bash reads input with `read`, and a script can also work with redirection and here-documents.

### Key ideas
- `read name` reads one line from standard input and stores it in `name`. `read -p "Prompt: " name` shows a prompt first. In Bash, `read -s` hides what the user types, which is useful for passwords.
- `read -r` stops the shell treating a backslash as an escape character. Use it by default.
- With several names, `read a b c` splits the line into words using the characters in `IFS`, the internal field separator.
- `while read -r line; do ...; done < file` reads a file one line at a time. It is the standard way to process a list.
- **Redirection** sends input and output elsewhere: `> file` writes (and replaces), `>> file` appends, `< file` reads, `2> file` redirects errors, and `2>&1` sends errors to the same place as output.
- A **here-document** (`<<EOF ... EOF`) feeds several lines of text to a command, useful for writing a config file or a message from a script.
- If a script may run without a person (for example from `cron`), do not rely on prompts. Take values from arguments, environment variables or files instead.

### In practice
- Ask for confirmation before a risky step:

```bash
read -r -p "Delete the old logs? [y/N] " answer
if [ "$answer" = "y" ]; then
    echo "Deleting..."
fi
```

- Read a file of host names line by line:

```bash
#!/bin/bash
while read -r host; do
    echo "Checking $host"
    ping -c 1 -W 1 "$host" >/dev/null && echo "  up" || echo "  down"
done < hosts.txt
```

- Split fields from a line:

```bash
IFS=: read -r user _ uid _ < <(grep '^root:' /etc/passwd)
echo "$user has UID $uid"
```

- Write a file with a here-document:

```bash
cat > /tmp/motd.txt <<EOF
Welcome to $(hostname).
Authorised use only.
EOF
```

- Save output and errors together in a log:

```bash
./healthcheck.sh >> health.log 2>&1
```

### Common mistakes
- Using `read` without `-r`, so that backslashes in the input are changed.
- Reading a file with `for line in $(cat file)`, which splits on every space instead of every line. Use `while read -r`.
- Piping into a `while` loop and expecting variables set inside to survive. In Bash, each part of a pipeline runs in a subshell. Redirect the file into the loop instead.
- Asking the user questions in a script that runs from `cron`, where it will wait forever or fail.
- Using `>` where `>>` was meant and overwriting a log.

### Key terms
- **read**: the Bash command that reads a line from input into variables.
- **IFS**: the characters that separate words when the shell splits input.
- **Redirection**: sending a command's input or output to or from a file.
- **Here-document**: several lines of text passed as input to a command.
- **Subshell**: a child copy of the shell whose variable changes are lost on exit.

## Lesson 5: Running scripts and PATH

You can run a script by its path, or by name if it is in a directory the shell searches. The environment decides which directories those are, and knowing this explains most "command not found" errors.

### Key ideas
- **`PATH`** is a list of directories, separated by colons. When you type a command with no `/` in it, the shell looks for it in each directory in order and runs the first match.
- The current directory is not in `PATH` on purpose. Running `./script.sh` uses an explicit path, so nothing is searched.
- A script run with an absolute or relative path (`/opt/tools/check.sh`, `./check.sh`) runs from that location.
- Good places to keep scripts: `~/bin` or `~/.local/bin` for your own use, and `/usr/local/bin` for scripts shared by every user on the server. Installing there needs `root` and the right permissions.
- Running a script starts a new process with its own copy of the environment. `source script.sh` (or `. script.sh`) instead runs it in your current shell, so variables and `cd` commands stay in effect. It is how shell startup files such as `~/.bashrc` are loaded.
- Use `type` and `command -v` to see how the shell will find a name.
- Inside a script, use full paths or set `PATH` explicitly if the script runs from `cron` or `systemd`, which start programs with a very small environment.

### In practice
- Look at the current search path, one directory per line:

```bash
echo "$PATH" | tr ':' '\n'
```

- Install the script for all users and run it by name:

```bash
sudo install -m 755 healthcheck.sh /usr/local/bin/healthcheck
healthcheck
```

- Add a personal directory to the path for this session, and make it permanent:

```bash
mkdir -p ~/bin
export PATH="$HOME/bin:$PATH"
echo 'export PATH="$HOME/bin:$PATH"' >> ~/.bashrc
```

- Find out what a name means:

```bash
type healthcheck
command -v ls
```

- See the difference between running and sourcing a script that sets `greeting="hello"`:

```bash
bash setvar.sh; echo "[$greeting]"    # empty: the variable stayed in the child
source setvar.sh; echo "[$greeting]"  # hello
```

- Test a script with a minimal environment, as `cron` would give it:

```bash
env -i /bin/bash ./healthcheck.sh
```

### Common mistakes
- Adding `.` to `PATH` so that scripts in the current directory run by name. This lets an attacker place a program named like a common command in a directory you visit.
- Naming a script `test`. The shell has a built-in `test`, so your script may never run.
- Using commands in `cron` jobs that depend on the `PATH` from your login shell, then seeing `command not found` only when the job runs.
- Editing `PATH` in a script and expecting your terminal to change.
- Leaving a script in `/usr/local/bin` writable by other users. Anyone could change what other users, or `root`, run.

### Key terms
- **PATH**: the list of directories searched for commands.
- **source**: run a script in the current shell instead of a child process.
- **`/usr/local/bin`**: the conventional place for locally installed programs.
- **`type`**: a built-in that shows how a name will be interpreted.
- **Environment**: the variables a process starts with.
