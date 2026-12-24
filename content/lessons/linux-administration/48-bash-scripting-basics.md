# Module 48: Bash Scripting Basics

Every task you repeat by hand is a script waiting to be written. A script is a text file of commands that the shell runs in order, so a morning checklist becomes one command that gives the same answer every day. This module covers writing and running a first script, using variables and quoting them correctly, taking arguments and returning exit codes, reading input, and running scripts by name from the right place. The examples use Bash, the default shell on most Linux distributions.

## Lesson 1: Your first script

Suppose that every morning you log in to a server called `web01` and type the same three commands to see its name, the date and how long it has been running. You could keep typing them, or you could save them in a file and run the file. That file is a **shell script**. This lesson shows how to write one, why its first line matters, and how to make it run like any other command. After it you will be able to create, run and troubleshoot a simple script.

### What a script is

When you type a command at the prompt, the shell reads it, runs it and shows the result. A script is exactly that, written down. It is a plain text file containing one command per line, and when the shell runs the file it executes the lines from top to bottom as if you had typed them yourself. There is nothing special about the file's contents. You write it in a text editor such as `nano` or `vim`, and by habit you give it a name ending in `.sh` so you can recognise it. The extension does not change how it runs.

Because it is the same as typing, a script has the same effect as the commands would: it can create files, change settings and delete things. The advantage is that it does the same thing each time, never forgets a step, and can be run by someone who does not know the individual commands.

### The first line: the shebang

Running a file raises a question: which program should read it? A file of Bash commands needs Bash, but a file written for Python needs Python. The answer is in the first line of the file, called the **shebang**: the two characters `#!` followed by the full path of the program to use. For Bash this is `#!/bin/bash`. When you run the file, the Linux kernel reads this line and starts that program, passing it the script as input.

A variant, `#!/usr/bin/env bash`, asks the `env` program to find `bash` by searching your `PATH` instead of using a fixed location. It is useful when Bash may be installed in a different place on different systems. The shebang must be the very first line, with no space or blank line before it. Anywhere else, the line is just a comment. The reason this matters is that an incorrect shebang produces confusing errors: if the path does not exist, the shell reports an error such as `bad interpreter: No such file or directory` or, in newer Bash versions, `cannot execute: required file not found`, even though the script file is plainly there.

### Comments

Any other line that starts with `#` is a **comment**, which the shell ignores. Use comments to explain why something is done, for example "the report must run after the backup finishes", not to repeat what a command plainly does. A short comment at the top saying what the script is for helps the next person, and that person is often you in six months. Comments are also useful for recording a decision that is not obvious from the code, for example why a delay is there or which ticket asked for the script, because the commands show what happens but never the reason.

### Making the script executable

Linux decides whether a file can be run as a program by its **execute permission**. A new file you create with an editor does not have it, so typing its name gives `Permission denied`. You add the permission with `chmod +x`, then start the script with a path, because the shell does not search the current directory for commands (Lesson 5 explains why). So you type `./healthcheck.sh`, where `./` means "in this directory".

You can also run a script without giving it execute permission by passing it to the interpreter yourself: `bash healthcheck.sh`. This ignores both the permission and the shebang, because you have named the interpreter explicitly. It is a handy way to test, but a script meant to be run by others should have the permission and a correct shebang. A related tip is to run a new script with `bash -x script.sh`, which prints each command as it runs, so you can watch what the shell actually does and find which line misbehaves.

### What happens when a command fails

The commands in a script run one after another, and by default the script carries on even if one fails. If the third command prints an error, the fourth still runs. That is often not what you want, and Module 50 shows how to make a script stop on errors. For now, remember that no output on the screen does not mean everything worked. A script that copies a file and then deletes the original would delete it even if the copy failed, so when you write your own scripts, read every command and ask what happens to the lines after it if it fails.

### In practice

Create a script that prints the host name, the date and the time since boot:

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

`echo` prints text. `$(hostname)` is replaced by the output of the `hostname` command, which Lesson 2 explains. `uptime -p` prints how long the system has been running in a short form.

Make it executable and run it:

```bash
chmod +x healthcheck.sh
./healthcheck.sh
```

You should see three lines, such as `Host: web01`, the date, and something like `up 3 days, 4 hours`.

Run it without changing its permission, to see the difference:

```bash
bash healthcheck.sh
```

Check that the file starts with the shebang and has no stray characters:

```bash
head -n 1 healthcheck.sh
file healthcheck.sh
```

`head -n 1` shows the first line. `file` reports the type, and mentions "CRLF line terminators" if the file has Windows line endings.

### Common mistakes

- Forgetting `chmod +x` and getting `Permission denied`.
- Typing `healthcheck.sh` instead of `./healthcheck.sh` and getting `command not found` (Lesson 5 explains why).
- Putting a space or a blank line before `#!`, so the shebang is not on the first line and is treated as a comment.
- Saving the file with Windows line endings. The shebang then names `/bin/bash` followed by a carriage return, and the error is `bad interpreter` or, in newer Bash versions, `cannot execute: required file not found`. Fix it with `dos2unix` or `sed -i 's/\r$//' file`.
- Writing a script for Bash features but starting it with `#!/bin/sh`. On some systems `sh` is a smaller shell that does not support them.

### Key ideas

- A script is a text file of commands that the shell runs top to bottom.
- The shebang on line one names the interpreter that runs the file.
- Comments start with `#` and explain why, not what.
- To run a script directly it needs the execute permission, and you start it with a path such as `./name.sh`.
- By default a script continues after a failed command.

### Key terms

- **Script**: a text file of commands run by an interpreter.
- **Shebang**: the `#!` first line that names the interpreter.
- **Interpreter**: the program that reads and runs the script, here Bash.
- **Comment**: text after `#` that the shell ignores.
- **Execute permission**: the permission bit that allows a file to be run as a program.

## Lesson 2: Variables and quoting

A script that only repeats fixed commands is useful, but most scripts need to remember something: a file name, today's date, a number a user typed. A **variable** is a named place to keep a value so the script can use it later, several times if needed. Alongside variables comes quoting, the rules for telling the shell where a value starts and stops. Quoting is the most common source of script bugs, some of them dangerous, so this lesson treats it carefully. You will learn to store and use values, and to protect them with quotes.

### Storing and reading a value

You create a variable by writing its name, an equals sign and the value, with **no spaces** around the `=`: `site="Head Office"`. You read it by putting a dollar sign in front of the name: `$site`. When the shell sees `$site` in a command, it replaces it with the stored value before running the command. This replacement is called **expansion**. If the name would run into following text, as in `${site}Backup`, wrap it in braces to mark where it ends.

Names may contain letters, digits and underscores, but cannot start with a digit. Names are case sensitive, so `Site` and `site` are two different variables. By convention, the variables you invent in scripts are lowercase, and **environment variables** that other programs read, such as `PATH` and `HOME`, are uppercase. Following this convention avoids overwriting a variable that something else depends on.

### Capturing the output of a command

Often the value you want comes from a command. **Command substitution**, written `$(command)`, runs the command and replaces itself with what it printed. So `today=$(date +%F)` stores a date such as `2026-12-23`. You will also see older scripts that use backticks, as in `` `date` ``. They do the same job but are harder to read and nest, so prefer `$(...)`. The substitution captures standard output only, with trailing newlines removed, so a multi-line result is kept but loses its last line break. You can use it inside a longer string too, as in `"Backup of $(hostname) on $(date +%F)"`, and it can be nested, such as `$(basename "$(pwd)")`, which gives the name of the current directory. If the command prints nothing, the variable is simply empty.

### Quotes decide what the shell does with spaces

The shell splits what you type into words at spaces. That is how `cp a b` knows there are two arguments. The same splitting is applied to the result of an expansion, which is where the trouble starts. Imagine `file="old report.txt"`. If you write `rm $file`, the shell expands the variable and then splits on the space, so `rm` receives two names, `old` and `report.txt`. It will delete nothing you intended, or worse, something with a matching name. Quoting prevents this: `rm "$file"` passes one argument.

There are two kinds of quotes. **Double quotes** (`"..."`) let variables and command substitutions expand but stop the result being split into words and stop `*` and `?` being expanded as file name patterns. **Single quotes** (`'...'`) keep everything literally, so `'$site'` prints the text `$site`. The working rule is to put double quotes around every variable expansion unless you have a specific reason not to. It costs nothing and removes a whole class of bugs.

### Useful tricks with a value

The shell can modify a value as it expands it. `${#name}` gives its length. `${name%%.*}` removes the longest match of `.*` from the end, so for `web01.example.com` it leaves `web01`. `${LOGDIR:-/var/log}` gives the default `/var/log` when `LOGDIR` is unset or empty. These are called **parameter expansions**, and they save you from calling extra programs for simple jobs. Because the shell does the work itself without starting `cut`, `sed` or `basename`, they are also faster, which matters when a loop runs thousands of times. Learn the few that you use daily, and look up the rest in the Bash manual when you need them.

### Who can see a variable

A variable belongs to the shell that created it. A script runs in its own shell process, so a variable set inside it is gone when the script ends, and it is not visible to programs the script starts. To hand a variable on to those programs, you **export** it with `export name`, which makes it part of the environment that child programs inherit. If a value should never change after you set it, `readonly name=value` stops later lines from altering it.

### A warning about empty variables

Quoting protects against many accidents, but not against empty values. If `dir` is unset and the script runs `rm -rf $dir/*`, the shell expands it to `rm -rf /*`, which tries to delete everything under the root directory. (GNU `rm` refuses a bare `rm -rf /` by default, but it gives no such protection to `/*`, because the shell has already turned that into a list of top-level directories.) Quote the expansion, and check the variable is not empty before using it for anything destructive. Module 50 shows how to make Bash stop on unset variables. Until then, build the habit of testing before you destroy: `[ -n "$dir" ]` is true only when the variable has some text in it, so wrapping the dangerous command in an `if` that uses it means a missing value produces a harmless message and not a catastrophe. The more destructive the command, the more you should distrust the variable.

### In practice

Store values and use them:

```bash
#!/bin/bash
site="Head Office"
today=$(date +%F)
echo "Report for $site on $today"
echo 'Literal: $site'
```

The first `echo` prints `Report for Head Office on` followed by the date. The second prints `Literal: $site` exactly.

See what happens without quotes. Create a file with a space in its name, then try to remove it through a variable:

```bash
file="old report.txt"
touch "$file"
rm $file      # wrong: rm sees two names, "old" and "report.txt"
rm "$file"    # right
```

The unquoted `rm` fails with "cannot remove 'old'" and "cannot remove 'report.txt'", because neither name exists.

Use the length of a value, a part of it and a default with parameter expansion:

```bash
name="web01.example.com"
echo "${#name}"            # number of characters
echo "${name%%.*}"         # web01 (removes everything from the first dot)
echo "${LOGDIR:-/var/log}" # /var/log if LOGDIR is unset or empty
```

List the environment that child programs receive:

```bash
printenv | head
```

### Common mistakes

- Putting spaces around `=`. Writing `count = 1` makes the shell try to run a command called `count`.
- Leaving variables unquoted, so a file name with a space becomes two arguments, or an empty variable disappears and changes the meaning of the command.
- Using single quotes when you wanted the value to expand.
- Setting a variable in a script and expecting it to still exist in your terminal afterwards. Each script runs in its own shell process.
- Writing `rm -rf $dir/*` with an empty `dir`, which expands to `rm -rf /*`. Quote the value and check it is not empty before using it.

### Key ideas

- Assign with `name=value` (no spaces) and read with `$name`.
- `$(command)` stores a command's output in a value.
- Double quotes allow expansion but stop word splitting; single quotes keep text literal. Quote every expansion by default.
- Parameter expansion such as `${name%%.*}` and `${var:-default}` handles small jobs without extra programs.
- Variables stay in their own shell unless exported, and a script cannot change your terminal's variables.

### Key terms

- **Variable**: a named value stored by the shell.
- **Expansion**: the shell replacing `$name` or `$(command)` with its value.
- **Command substitution**: `$(command)`, which is replaced by the command's output.
- **Quoting**: using quote marks or a backslash to stop the shell treating characters specially.
- **Environment variable**: an exported variable that child programs inherit.

## Lesson 3: Arguments and exit codes

A script that always checks `/` is of limited use. If you could tell it which directory to check and how full is too full, the same script would serve every server. Arguments provide that flexibility. At the other end of a run, a script needs a way to say whether it worked, so that a person, or another script, can decide what to do next. That signal is the exit code. After this lesson you will be able to write scripts that accept input from the command line and report success or failure properly.

### Passing values to a script

Words you type after the script name are its **arguments**. Inside the script they appear as **positional parameters**: `$1` is the first argument, `$2` the second, and so on, while `$0` is the name the script was started with. If you run `./diskcheck.sh /var 90`, then `$1` is `/var` and `$2` is `90`. `$#` holds how many arguments were given, which lets the script notice when something is missing. `"$@"` expands to all the arguments, each kept as a separate word even if it contains spaces, and you use it to pass your arguments on to another command.

Arguments are optional unless you check them, because the shell does not complain if you leave one out; the variable is simply empty. A convenient pattern gives each one a default: `${1:-/}` means "the first argument, or `/` if there is none". For a value the script cannot work without, test `$#` at the top and print a short **usage message**, then stop. Doing so turns a confusing failure later on into a clear instruction at the start.

### What an exit status is

Every command, when it finishes, hands back an **exit status**: a number from 0 to 255. By convention **0 means success** and anything else means a failure or a special condition. You do not see the number, but the shell stores the status of the last command in `$?`, and it is what makes `&&`, `||` and `if` work. In `mkdir backup && cp file backup`, the copy runs only if `mkdir` returned 0.

This is the reverse of what you might expect from other languages, where zero is often false. In the shell, 0 means "no problem" and counts as true in an `if`. Different programs use other values to mean specific things. For example, `grep` returns 0 when it finds a match, 1 when it finds none, and 2 when something went wrong, such as an unreadable file. Read a tool's manual page before relying on its codes.

### Setting your script's exit code

A script ends with the status of its last command, which may not be what you meant. If the final line is a harmless `echo`, the script reports success even if an earlier step failed. Make the result explicit with `exit`: `exit 0` for success and a non-zero number such as `exit 1` for a general failure. Choose another number, for instance 2 for a usage error, when it helps whoever reads the result. Keep the numbers between 1 and 125, because the shell reserves higher values for special cases such as a command that was not found or a program killed by a signal. Monitoring tools, `cron` and other scripts read this number, so a script that always exits 0 hides its failures.

### Keeping errors apart from results

A script usually writes two kinds of text: its results, and its complaints. These travel on two separate streams. **Standard output** (stream 1) carries the results and **standard error** (stream 2) carries messages about problems. They both appear on the screen, but another program reading your output sees only the first. Send error messages to standard error by adding `>&2` to the command, as in `echo "disk full" >&2`. Then a command like `./report.sh > report.txt` puts the results in the file and still shows the warnings on screen.

### Reading the status correctly

`$?` holds only the status of the most recent command, and nearly every command resets it, including a test or an `echo`. If you need the value later, save it immediately with `rc=$?`. Often you do not need `$?` at all, because you can test the command directly: `if grep -q root /etc/passwd; then ...` runs the branch when `grep` exits with 0. The `-q` option makes `grep` print nothing and only report the answer through its exit status, which is exactly what a test wants. This style is shorter, avoids the mistake of reading `$?` too late, and reads like plain English.

### In practice

A script that takes a mount point and warns when it is nearly full:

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

`df --output=pcent` prints only the percentage column, `tail -n 1` keeps the last line (the value, not the header), and `tr -dc '0-9'` deletes everything except digits, removing the percent sign. `[ "$used" -ge "$limit" ]` tests whether the first number is greater than or equal to the second.

Run it and read the status:

```bash
./diskcheck.sh /var 90
echo "exit status: $?"
```

Chain commands on the status:

```bash
./diskcheck.sh && echo "disk ok"
./diskcheck.sh || echo "disk problem"
```

Check that a required argument was given, and stop with a usage message if not:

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

### Key ideas

- Arguments arrive as `$1`, `$2` and so on, with `$#` as the count and `"$@"` as all of them.
- Give optional arguments defaults with `${1:-value}` and check required ones with a usage message.
- Exit status 0 means success; any other value is a failure or special condition, held in `$?`.
- End a script with an explicit `exit` so the result reflects what happened.
- Send error text to standard error with `>&2`.

### Key terms

- **Positional parameter**: an argument available as `$1`, `$2` and so on.
- **Exit status**: the number a command returns when it ends; 0 means success.
- **`$?`**: the exit status of the last command.
- **Standard error**: the output stream for error messages, number 2.
- **Usage message**: a short text that tells the user how to run the script.

## Lesson 4: Reading input

So far a script has taken everything from its arguments. Some scripts need more: they should ask a question and wait for the answer, work through a list of servers stored in a file, or write a configuration file out. This lesson covers the shell's tools for input and output: the `read` command, redirection and here-documents. By the end you will be able to ask for confirmation, process a file line by line and write files from a script.

### Asking the user a question

The `read` command takes one line from standard input, which is normally the keyboard, and stores it in a variable. `read name` waits for the user to type and press Enter, and then `$name` holds what they typed. The `-p` option shows a prompt first, as in `read -p "Continue? " answer`. For secrets such as passwords, `read -s` stops the typed text being shown on screen (this option is specific to Bash).

Always add `-r`. Without it, `read` treats a backslash in the input as an escape character and quietly alters the text. With `-r`, what the user typed is what you get. If you give `read` several variable names, it splits the line into words and assigns one to each, with any leftover going into the last. It splits on the characters in `IFS`, the **internal field separator**, which by default is whitespace. Setting `IFS=:` for one command is how you split the colon-separated lines of `/etc/passwd`.

### Processing a file line by line

The standard way to handle a list is a loop that reads one line per turn:

`while read -r line; do ...; done < file`

The `< file` at the end redirects the file into the loop's standard input, so each `read` takes the next line, and the loop ends when the file runs out. Inside the loop, `$line` holds the current line. This handles lines containing spaces correctly, which is why it is better than `for line in $(cat file)`. That form first expands the whole file and then splits it at every space, so a line "web 01" becomes two items.

### Redirection

**Redirection** changes where a command's input comes from or its output goes. `> file` writes standard output to a file and replaces what was there. `>> file` appends instead, which is what you want for a log. `< file` reads input from a file. `2> file` sends standard error to a file, and `2>&1` sends errors to the same place as normal output, so `>> health.log 2>&1` collects both in one log. The order matters: the redirect to the file must come before `2>&1`.

### Here-documents

Sometimes a script has to write several lines of text, such as a notice or a configuration file. A **here-document** passes them to a command as input. You write `<<EOF` after the command, then the lines, then `EOF` on a line by itself. Variables and `$(...)` inside the text are expanded, unless you quote the marker as `<<'EOF'`. It is far more readable than a string of `echo` commands, and it keeps the text's own line breaks, so what you see in the script is what ends up in the file. Writing the closing marker in the first column with nothing after it is essential, or the shell keeps reading and the script appears to hang. Use a here-document whenever a script has to produce a configuration file, an email body or a message of more than a line or two.

### Scripts that run without a person

Think about where a script will run before adding a prompt. If `cron` or a systemd timer starts it, there is nobody at the keyboard, and a `read` waits forever or fails. Scripts that run unattended should take their values from arguments, environment variables or files. Keep interactive questions for scripts you run by hand, particularly before something hard to undo. A useful compromise is a script that takes a `--yes` argument to skip the question when it runs from automation, and that asks when run by a person. You can also test whether input comes from a terminal with `[ -t 0 ]`, and refuse to prompt when it does not, so an unattended run fails with a clear message instead of hanging for ever.

### Pipes and subshells

A pipeline such as `grep ... | while read -r line; do ... done` looks neat, but in Bash each part of a pipeline runs in a **subshell**, a child copy of the shell. Variables you change inside the loop are lost when it ends, so a counter that you add to appears to stay at zero. Feeding the loop with a redirect (`done < file`) or with process substitution (`< <(command)`) keeps the loop in the main shell, so its changes persist. This surprises many beginners, because the script runs without any error and some other shells, such as zsh, keep the last part of a pipeline in the main shell. If a counter or a list ends up empty after a loop that read from a pipe, this is the first thing to check.

### In practice

Ask for confirmation before a risky step:

```bash
read -r -p "Delete the old logs? [y/N] " answer
if [ "$answer" = "y" ]; then
    echo "Deleting..."
fi
```

Read a file of host names line by line:

```bash
#!/bin/bash
while read -r host; do
    echo "Checking $host"
    ping -c 1 -W 1 "$host" >/dev/null && echo "  up" || echo "  down"
done < hosts.txt
```

`ping -c 1 -W 1` sends one probe and waits one second. Its output is discarded to `/dev/null`, and only its exit status decides which word is printed.

Split fields from a line:

```bash
IFS=: read -r user _ uid _ < <(grep '^root:' /etc/passwd)
echo "$user has UID $uid"
```

`IFS=:` applies only to this `read`. The underscore is a throwaway name for fields you do not need. This prints `root has UID 0`.

Write a file with a here-document:

```bash
cat > /tmp/motd.txt <<EOF
Welcome to $(hostname).
Authorised use only.
EOF
```

The text between `<<EOF` and the closing `EOF` is written to `/tmp/motd.txt`, with `$(hostname)` replaced by the machine's name.

Save output and errors together in a log:

```bash
./healthcheck.sh >> health.log 2>&1
```

### Common mistakes

- Using `read` without `-r`, so that backslashes in the input are changed.
- Reading a file with `for line in $(cat file)`, which splits on every space instead of every line. Use `while read -r`.
- Piping into a `while` loop and expecting variables set inside to survive. In Bash, each part of a pipeline runs in a subshell. Redirect the file into the loop instead.
- Asking the user questions in a script that runs from `cron`, where it will wait forever or fail.
- Using `>` where `>>` was meant and overwriting a log.

### Key ideas

- `read -r` takes a line from standard input into variables; `-p` adds a prompt and `-s` hides input.
- `while read -r line; do ...; done < file` is the reliable way to process a file line by line.
- Redirection controls where input and output go; `>>` appends and `2>&1` merges errors with output.
- A here-document writes several lines of text from within a script.
- Unattended scripts must not prompt; pipelines run their parts in subshells.

### Key terms

- **read**: the Bash command that reads a line from input into variables.
- **IFS**: the characters that separate words when the shell splits input.
- **Redirection**: sending a command's input or output to or from a file.
- **Here-document**: several lines of text passed as input to a command.
- **Subshell**: a child copy of the shell whose variable changes are lost on exit.

## Lesson 5: Running scripts and PATH

You have written `healthcheck.sh`, and you have to type `./healthcheck.sh` to run it, while `ls` or `df` needs no path at all. Why the difference? And why does a script that works in your terminal fail when `cron` runs it? Both answers lie in how the shell finds programs, and in the **environment** a program starts with. By the end of this lesson you will be able to install a script so everyone can run it by name, and to explain most "command not found" errors.

### How the shell finds a command

When you type a command that contains no slash, the shell has to decide which file to run. It consults the variable **`PATH`**, a list of directories separated by colons, such as `/usr/local/bin:/usr/bin:/bin`. It looks in each directory in order and runs the first file with that name that is executable. If no directory has it, you get `command not found`. So `ls` works because `/usr/bin` is in `PATH` and has a file called `ls`.

A command that contains a slash is not searched for at all. `./healthcheck.sh` and `/opt/tools/check.sh` name an exact location, and the shell runs that file directly. This is why a bare `healthcheck.sh` fails: the shell searches `PATH`, and your current directory is not in it.

### Why the current directory is not in PATH

Leaving the current directory out of `PATH` is deliberate. Suppose it were included and an attacker left a program named `ls` in a shared folder. The next time an administrator ran `ls` there, the attacker's program would run with the administrator's rights. Requiring an explicit `./` keeps you in control of what runs. Do not add `.` to `PATH` to avoid typing it. The same danger applies if a `PATH` entry is empty, because an empty entry, for example from a stray colon at the end, also means the current directory. When you edit `PATH`, put your own directory at the front only if you want it to override system programs, and at the end if you do not.

### Where to keep scripts

To run a script by name, place it in a directory that is in `PATH`. For your own use, `~/bin` or `~/.local/bin` is the traditional choice, and many distributions add it to `PATH` automatically if it exists. For scripts every user on the server should have, use `/usr/local/bin`, the conventional place for locally installed programs; writing there needs `root`. When you install a script into it, make sure that only `root` can modify it, because everything in that directory runs on behalf of whoever calls it, sometimes `root`. The `install` command copies a file and sets its permissions in one step.

### Running a script versus sourcing it

When you run a script, the shell starts a new process for it, with its own copy of the environment. Anything it changes, a variable or the current directory, disappears when it exits. If you want the changes to stay in your session, you **source** the script with `source script.sh` or `. script.sh`. This runs the commands in your current shell. It is how startup files such as `~/.bashrc` are loaded and how you can keep helper functions available. Use it deliberately: a sourced script that calls `exit` will close your terminal.

### Why scripts behave differently under cron

A program run by `cron` or a systemd timer starts with a very small environment and no login shell. `PATH` is short, and variables from your `~/.bashrc` are absent. So a command that works for you, such as one installed in `/opt/tools/bin`, fails there with `command not found`. Inside any script that will run unattended, use full paths to programs, or set `PATH` explicitly at the top. You can reproduce the problem by hand: `env -i` starts a program with an empty environment.

### Finding out what a name means

`type name` tells you how the shell would interpret a word: an alias, a function, a shell built-in, or a file and which one. `command -v name` prints the path or name it would run and is the version to use inside scripts, because it is portable and quiet. When two programs share a name, the order of directories in `PATH` decides which wins, and `type -a name` lists them all. Use this when a command behaves differently than you expect: an older copy in an earlier directory, an alias, or a function of the same name can all hide the program you meant, and `type` shows which one the shell picks. It also reveals when a name such as `test` is a built-in and your script is never reached.

### In practice

Look at the current search path, one directory per line:

```bash
echo "$PATH" | tr ':' '\n'
```

`tr ':' '\n'` replaces each colon with a newline so the directories are listed one per line.

Install the script for all users and run it by name:

```bash
sudo install -m 755 healthcheck.sh /usr/local/bin/healthcheck
healthcheck
```

`install -m 755` copies the file and sets mode 755: the owner may write, everyone may read and run.

Add a personal directory to the path for this session, and make it permanent:

```bash
mkdir -p ~/bin
export PATH="$HOME/bin:$PATH"
echo 'export PATH="$HOME/bin:$PATH"' >> ~/.bashrc
```

Find out what a name means:

```bash
type healthcheck
command -v ls
```

See the difference between running and sourcing a script that sets `greeting="hello"`:

```bash
bash setvar.sh; echo "[$greeting]"    # empty: the variable stayed in the child
source setvar.sh; echo "[$greeting]"  # hello
```

Test a script with a minimal environment, as `cron` would give it:

```bash
env -i /bin/bash ./healthcheck.sh
```

### Common mistakes

- Adding `.` to `PATH` so that scripts in the current directory run by name. This lets an attacker place a program named like a common command in a directory you visit.
- Naming a script `test`. The shell has a built-in `test`, so your script may never run.
- Using commands in `cron` jobs that depend on the `PATH` from your login shell, then seeing `command not found` only when the job runs.
- Editing `PATH` in a script and expecting your terminal to change.
- Leaving a script in `/usr/local/bin` writable by other users. Anyone could change what other users, or `root`, run.

### Key ideas

- A command with no slash is searched for in the `PATH` directories in order; a command with a slash runs that exact file.
- The current directory is left out of `PATH` on purpose for security.
- Put personal scripts in `~/bin` and shared ones in `/usr/local/bin`, owned by `root` and not writable by others.
- Running a script uses a child process; sourcing it changes your current shell.
- Unattended jobs have a minimal environment, so use full paths or set `PATH`.

### Key terms

- **PATH**: the list of directories searched for commands.
- **source**: run a script in the current shell instead of a child process.
- **`/usr/local/bin`**: the conventional place for locally installed programs.
- **`type`**: a built-in that shows how a name will be interpreted.
- **Environment**: the variables a process starts with.
