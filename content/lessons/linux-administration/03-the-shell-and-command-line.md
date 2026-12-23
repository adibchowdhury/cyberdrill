# Module 3: The Shell and Command Line

Almost every Linux server you will ever manage has no desktop. You work by typing commands, and the program that reads those commands is called the shell. In this module you learn what the shell is, how a command is built, the handful of commands that tell you who and where you are, the shortcuts that make typing fast, and how environment variables and the `PATH` decide which program runs. By the end you can collect a system fact sheet using nothing but the command line.

## Lesson 1: Terminals, shells and consoles

People say "terminal", "shell", "console" and "command line" as if they all meant the same thing. They do not, and knowing the difference makes documentation and error messages much easier to read. This lesson explains what each word names, what you are actually looking at when a black window with a blinking cursor appears, and how to tell which shell you are in. By the end you should be able to read a prompt and know who you are, where you are and how careful to be.

### Why servers are run from a text window

Picture a server in a data centre two hundred miles away. It has no monitor, and installing a graphical desktop on it would waste memory and add software that could contain security flaws. Yet you must manage it. The answer is to send it typed instructions over the network and read typed answers. Text is tiny to transmit, easy to record, and can be repeated or written into a script exactly. A mouse click cannot be copied into an email to a colleague, but a command can. That is why this whole path is built on the command line.

### Terminal, shell and console

Three separate things take part when you type a command, and the diagram below shows how a line you type reaches the system and how the result comes back. Follow it from the keyboard to the output.

{{visual:shell-command-flow}}

The **terminal**, or terminal emulator, is the window where text appears and where your keystrokes go in. It only displays characters and collects typing. On a desktop it is an application, and on a server it may be the screen of a virtual machine or a remote connection made with SSH, which you will learn in module 31.

The **shell** is the program running inside the terminal that actually reads each line you type, works out what it means, starts the program you asked for and shows you the result. The most common shell on Linux is **Bash**, short for Bourne Again Shell, which is the default on Ubuntu, Debian and the Red Hat family. Others exist, such as `zsh`, `fish` and `dash`. The terminal is the window and the shell is the interpreter inside it, so you can run different shells in the same terminal.

The **console** is the screen and keyboard attached directly to the machine. Linux also provides several **virtual consoles**, called tty1, tty2 and so on, which are separate text screens you switch between with Ctrl+Alt+F1 to F6 on physical hardware or in many virtualisation tools. They are useful when a server's network is broken and you cannot connect remotely.

### What happens when you press Enter

Knowing the cycle removes much of the mystery. The shell prints the prompt and waits. You type a line and press Enter. The shell splits the line into words, works out what the first word means, and starts that program as a separate process. It then waits while the program runs, and whatever the program prints appears in your terminal. When the program finishes, the shell prints the prompt again and waits for the next line. If the shell cannot find a program of that name, it prints "command not found" and returns to the prompt, and nothing has changed on the machine. A command that seems to hang is simply a program that has not finished yet, and the prompt will not return until it does.

### Reading the prompt

When the shell is ready for a command it prints a **prompt**. On Ubuntu, the default prompt looks like this:

```text
student@lab01:~$
```

Read it from left to right. `student` is the user you are logged in as, `lab01` is the name of the machine, and `~` is your current location, where the tilde stands for your home directory. The last character tells you the kind of user. A `$` means an ordinary user, who can only change their own files. A `#` means the **root** user, the all-powerful administrator account, who can change or delete anything. When you see `#`, slow down: a mistyped command can damage the whole system, and there is no recycle bin.

### Login shells and case sensitivity

A **login shell** starts when you log in, for example over SSH or on a virtual console. A **non-login shell** starts when you open a new terminal window on a desktop or run `bash` from inside an existing shell. The difference decides which start-up files are read, as lesson 5 shows.

One habit to build immediately: Linux is **case sensitive**. `Documents` and `documents` are two different names, and `LS` is not the command `ls`. Many beginner errors come from a wrongly capitalised letter.

### In practice

You are given a new server and want to confirm what you are working with. Two commands answer the first questions. `tty` prints the name of the terminal device you are using, and `echo $0` prints the name of the running shell:

```bash
tty
echo $0
```

The shell your account is set up to start is stored in the `SHELL` variable, and the file `/etc/shells` lists the shells installed on the system:

```bash
echo $SHELL
cat /etc/shells
```

On Ubuntu and Debian, `/bin/sh` is not Bash but `dash`, a smaller and faster shell used for system scripts. You can see that `/bin/sh` is a link to it:

```bash
ls -l /bin/sh
```

To reach a server from your own computer, you normally log in over the network with SSH. Replace the user and address with your own:

```bash
ssh student@192.0.2.10
```

### Common mistakes

- Using "root shell" and "root user" casually. A prompt that ends in `#` is a warning; read it before you press Enter.
- Assuming every shell behaves like Bash. Scripts written for Bash may fail under `sh` or `dash`.
- Typing a password and thinking the terminal has frozen. Linux shows no characters, not even dots, while you type a password.
- Ignoring capital letters when you type file names and commands.

### Key ideas

- The terminal is the window, the shell is the program that reads and runs your commands, and the console is the directly attached screen and keyboard.
- Bash is the usual shell. `dash`, `zsh` and `fish` exist and differ in detail.
- The prompt shows user, host and location, and ends in `$` for an ordinary user or `#` for root.
- Names and commands are case sensitive.

### Key terms

- **Terminal**: the text window where you interact with the shell.
- **Shell**: the program that reads and runs your commands, such as Bash.
- **Console / tty**: the directly attached screen and keyboard, or a virtual version of it.
- **Prompt**: the text the shell shows when it is ready for a command.
- **Root**: the administrator account that can change anything on the system.

## Lesson 2: Anatomy of a command: command, options, arguments

Every command line has the same shape. Once you can read that shape, you can make sense of almost any command in a manual or tutorial, including ones you have never seen. This lesson takes a command apart into its pieces, explains where the shell finds the command, and shows how to get help without leaving the terminal. By the end you should be able to read an unfamiliar command line and say what each word does.

### Words, commands, options and arguments

The shell splits what you type into **words** at the spaces. The first word is the **command**, the name of what to run. Everything after it is passed to that command to tell it what to do, and it falls into two kinds.

An **option**, also called a flag or switch, changes how the command behaves. A **short option** is one dash and one letter, such as `-l`. A **long option** is two dashes and a word, such as `--all`. Short options can usually be combined, so `ls -l -a` means the same as `ls -la`. Some options need a value of their own; in `head -n 3 notes.txt` the option `-n` takes the number `3`.

An **argument** is the thing the command works on, usually a file or directory name. In `ls -l /etc`, the command is `ls`, the option is `-l` (use the long listing format), and `/etc` is the argument, the directory to list. Take away the argument and `ls` lists the current directory instead; a good command usually has a sensible default.

### Where does the command come from?

You type `ls` and something runs, but the shell has to decide what that name means. A command can be one of four things. It can be a **program** stored as a file on disk, such as `/usr/bin/ls`. It can be a **shell builtin**, a command that is part of the shell itself, such as `cd`, which must be built in because changing directory is something only the shell process can do for itself. It can be an **alias**, a shortcut that you or the system defined for a longer command. Or it can be a shell function. The command `type` reports which one applies, and `type -a` shows every match.

### Quoting and spaces

Because the shell splits words at spaces, a name that contains a space is dangerous. If you type `mkdir project notes`, the shell hands `mkdir` two arguments and creates two directories, `project` and `notes`. To keep a name together, put it in quotes, as in `mkdir "project notes"`, or put a backslash before the space. Single quotes keep every character literally, whereas double quotes still allow the shell to substitute variables, which lesson 5 uses. The same care applies to other characters that the shell treats specially, such as `*` and `$`: quoting tells the shell to pass them to the command untouched. A quick rule is to quote any argument that contains anything other than letters, digits, dots, dashes and slashes.

### Getting help from the system

Nobody remembers every option, and administrators look things up constantly. Most commands accept `--help`, which prints a short summary. The full manual for a command is its **man page**, opened with `man`. Inside `man`, use the arrow keys or Space to scroll, type `/word` to search, press `n` for the next match and `q` to quit. If you only remember what a command does and not its name, `man -k` searches the one-line descriptions of all manual pages. Module 6 returns to this in more depth.

### Combining commands on one line

You can put several commands on one line. A semicolon runs them one after the other whatever happens. Two ampersands, `&&`, run the second command only if the first one succeeded. That is safer when the second step depends on the first: `cd /var/log && ls` lists `/var/log` only if you really got there, so a typing mistake does not make you list the wrong directory. Module 8 adds the pipe, `|`, which feeds one command's output into another, and that is how small commands are combined into powerful ones.

### Did the command work?

Every command finishes with a number called its **exit status**. By convention `0` means success and any other number means some kind of failure. The shell keeps the status of the last command in the variable `$?`, so `echo $?` prints it. You rarely look at it by hand, but `&&` depends on it: the second command runs only if the first one's status was `0`. Knowing this explains why a script stops where a command fails, and why "it printed nothing" does not mean "it succeeded" or "it failed".

### In practice

You want to see the same directory in different ways, and each change below adds one option or argument:

```bash
ls
ls -l
ls -la /etc
ls --all --human-readable -l /var/log
```

The first lists names in the current directory. The second adds the long format, with permissions, owner, size and date. The third also shows hidden entries (names starting with a dot) and lists `/etc` instead. The fourth uses long options and reports sizes such as `4.0K` instead of raw bytes.

Next, find out what a command is and where it comes from:

```bash
type ls
type cd
type -a ping
```

On a typical Ubuntu system `type ls` reports that `ls` is an alias for `ls --color=auto`, `type cd` says it is a shell builtin, and `type -a ping` lists each file called `ping` in order of search.

Read the quick help, then the full manual, and search for a command by purpose:

```bash
ls --help
man ls
man -k "list directory"
whatis ls
```

### Common mistakes

- Putting a space after a dash or splitting a long option, such as `- l` or `-- all`. The shell passes the pieces as separate words.
- Forgetting quotes around a name with spaces, and creating or deleting the wrong files.
- Copying a command from a web page without reading it. Understand each option before you press Enter.
- Not reading the man page. Options differ slightly between commands and between Linux and other Unix systems.

### Key ideas

- A command line is a command followed by options and arguments, split into words at spaces.
- Short options use one dash, long options use two, and short ones can be combined.
- A command may be a program, a builtin, an alias or a function, and `type` tells you which.
- Quote names that contain spaces, and use `--help` and `man` for help.
- `;` runs commands in turn and `&&` runs the next only after success.

### Key terms

- **Option**: a modifier that starts with `-` or `--` and changes what a command does.
- **Argument**: the item a command acts on, such as a file name.
- **Builtin**: a command that is part of the shell itself, such as `cd`.
- **Alias**: a short name that stands for a longer command.
- **Man page**: the manual page for a command, opened with `man`.

## Lesson 3: Essential commands: whoami, pwd, date, uname, uptime

Before you change anything on a server, find out who you are, where you are and what machine you are on. A few short commands answer those questions, and they open nearly every troubleshooting session and handover note. By the end of this lesson you should be able to collect the core facts about a machine from the command line, understand what each one tells you, and save them to a file for someone else.

### Who am I, and what machine is this?

Imagine a colleague phones and says, "The server is slow, can you look?" Your first problem is whether you are even on the right machine, and as the right user. Three commands settle it. `whoami` prints your username. `id` prints your numeric user ID and the groups you belong to, which matters because groups decide what files you may open (module 9 covers them). `hostname` prints the machine's name, and `hostnamectl` prints more: the name, the operating system, the kernel and whether it is a virtual machine.

Why check at all? Administrators often have several terminal windows open to several servers. Running a command on the wrong one is a classic, costly error, and the habit of checking the prompt and `hostname` first prevents it.

### Where am I?

Every shell has a **working directory**, the folder it is currently in, and relative file names are looked up from there. `pwd`, which stands for "print working directory", shows it. When a command says "No such file or directory" even though you can see the file in a tutorial, the cause is often that you are standing somewhere else. You will use `pwd` constantly in the next module. Paths come in two forms. An **absolute path** starts at the root of the file system with a slash, such as `/home/student/reports`, and means the same thing wherever you are. A **relative path**, such as `reports`, is worked out from the working directory, so it means different things in different places. That is why `pwd` is the first thing to check when a relative path fails.

### What time is it, and what system is this?

`date` prints the system's date and time, and `date -u` prints the time in UTC, the universal time standard that servers and logs usually use so that people in different time zones compare like with like. A wrong clock makes logs misleading, so when something looks odd, check the time first. The command `timedatectl` shows the time zone and whether the clock is being synchronised with a time server.

`uname` prints information that comes from the kernel. `uname -r` is the kernel release, `uname -m` is the processor architecture such as `x86_64`, and `uname -a` shows everything on one line. Note what `uname` does not tell you: the operating system release. For that, read the file `/etc/os-release`, which exists on nearly all modern distributions. Keep the two facts apart. If someone asks "which Ubuntu is it?", the answer is in `/etc/os-release`, not in the kernel version.

### How long has it been running, and how busy is it?

`uptime` prints one line with the current time, how long the system has been running since its last boot, how many users are logged in, and three numbers called the **load average**. These are the average number of processes that were runnable (running or waiting for a processor) or in an uninterruptible state, usually waiting for disk, over the last 1, 5 and 15 minutes. To judge whether a number is high, compare it with the number of processor cores: a load of 4 means a one-core machine has four times as much work as it can do, but is normal on an eight-core machine. `nproc` prints the number of cores. If the three numbers rise from left to right, the load is falling, and if they fall from left to right, it is rising.

A long uptime is not always good news. It can mean the machine has missed several reboots needed to load a new kernel. `uptime -p` prints the same information in plain words such as "up 3 weeks, 2 days".

### Who else is on the machine?

`who` lists the users who are logged in and where they connected from, and `w` adds what each of them is doing. Before you restart a service or reboot, check these, because you may be about to interrupt a colleague. The output has one line per login session, with the user name, the terminal they are using, the time they logged in and the address they connected from. Seeing your own username twice is normal if you have two windows open, but a user you do not recognise, or a login from an unexpected address, is worth reporting. It is also how you confirm that a maintenance window really is quiet before you begin work.

### Writing a fact sheet

A handover note should record the facts and also the command that produced each one, so that the next person can repeat it. You can send a command's output into a file with **redirection**: `>` writes the output to a file, replacing anything there, and `>>` adds it to the end. The syntax `$(command)` runs a command and puts its output in place, which lets you label each result. Without a label, a file that holds only the word `lab01` and a version number would tell the reader nothing about what each line means.

### In practice

Collect the identity facts at the start of a session:

```bash
whoami
id
hostname
pwd
```

Then the time and kernel facts:

```bash
date
date -u
uname -r
uname -a
```

Then uptime and the operating system release:

```bash
uptime
uptime -p
who
cat /etc/os-release
hostnamectl
```

Finally, write a fact sheet that records each result. Notice that the first line uses `>` so the file starts empty, and the others use `>>` to add:

```bash
echo "Hostname: $(hostname)" > sysinfo.txt
echo "Kernel: $(uname -r)" >> sysinfo.txt
echo "Uptime: $(uptime -p)" >> sysinfo.txt
cat sysinfo.txt
```

The last command prints the file so you can check it. In a real ticket you would add the command beside each answer, for example "Kernel: 6.8.0-45-generic (uname -r)".

### Common mistakes

- Using `>` when you meant `>>`, and replacing a file that held earlier results.
- Reading a high load average without knowing the number of CPUs. Check with `nproc`.
- Reporting the kernel version when you were asked for the operating system version. They are different facts.
- Assuming the date is correct. A wrong clock or time zone causes confusing log entries; `timedatectl` shows the time zone and whether the clock is synchronised.

### Key ideas

- `whoami`, `id` and `hostname` tell you who you are and which machine you are on; `pwd` tells you where you are.
- `date -u` shows UTC, and `uname -r` shows the kernel release, but the operating system release lives in `/etc/os-release`.
- `uptime` shows time since boot and the load average, which only makes sense next to the number of processor cores.
- `>` replaces a file and `>>` appends to it. `$(command)` inserts a command's output.

### Key terms

- **Working directory**: the directory your shell is currently in.
- **Kernel**: the core of the operating system, which manages hardware and processes.
- **Uptime**: how long the system has been running since its last boot.
- **Load average**: a measure of how busy the CPU is, over 1, 5 and 15 minutes.
- **Redirection**: sending a command's output to a file with `>` or `>>`.

## Lesson 4: Command history, tab completion and shortcuts

Experienced administrators look fast because they type very little. Bash remembers what you did, completes names for you and has keyboard shortcuts for editing the line. This lesson explains how these features work and when each is useful. By the end you should be able to recall an earlier command, complete a long path in a few keystrokes and fix a typo without retyping the whole line.

### Tab completion: let the shell type for you

Suppose you want to change into `/var/log/apache2`. Typing every letter is slow and every letter is a chance for a typo. Instead, type `cd /va` and press the Tab key. Bash looks at the names that begin with `va` in `/`, finds only `var`, and fills in `/var/`. Type `l` and press Tab again and it completes `log/`. When more than one name matches, the first Tab does nothing visible, and pressing Tab twice prints the list of possibilities so you can type a few more letters.

Completion is more than convenience. If a name will not complete, it may not exist, or you may be in the wrong directory, so completion doubles as a quick check. On Ubuntu the `bash-completion` package extends this to the options and arguments of many commands, so `systemctl sta` followed by Tab can offer `start` and `status`.

### History: your earlier commands

Bash keeps a **history** of the commands you type. The Up arrow brings back the previous command and Down moves forward again, so repeating or slightly changing a command is quick. The list is held in memory while the shell runs and is written to the file `~/.bash_history` when the shell exits. The command `history` prints it with a number beside each entry. Because the file is written only when the shell exits, a window that is killed or a connection that drops can lose the commands typed in it. When two windows are open at once, what happens depends on the Bash option `histappend`: if it is off, the last window to close overwrites the file with its own list, and if it is on, each window appends its entries. Many distributions switch it on in the default `~/.bashrc`; check yours with `shopt histappend`.

When the command you want is many entries back, use **reverse search**. Press Ctrl+R and start typing a part of the old command, and Bash shows the most recent match. Press Ctrl+R again to move to older matches, press Enter to run the one displayed, or use the arrow keys to edit it first. This is the shortcut administrators use most.

### Repeating commands with history expansion

Bash also understands a few special forms that start with `!`. `!!` stands for the previous command, so `sudo !!` reruns it with administrator rights, which is the usual cure for "Permission denied" after you forgot `sudo`. `!42` repeats history entry number 42. Be careful with these: Bash prints the expanded command and then runs it straight away, so look up the number with `history` before you use it, or you may rerun something destructive. A safer habit is to press Ctrl+R, find the command and read it before you run it. Bash can also be set to show the expansion and wait for you to press Enter, but you should not rely on that being switched on.

### Editing the line you are typing

You do not need to hold the arrow key to fix a mistake at the start of a long line. These shortcuts move and delete quickly:

| Keys | What they do |
| --- | --- |
| Ctrl+A / Ctrl+E | Move to the start / end of the line |
| Ctrl+U / Ctrl+K | Delete from the cursor to the start / end of the line |
| Ctrl+W | Delete the word before the cursor |
| Ctrl+L | Clear the screen |

Three more control keys are worth knowing. Ctrl+C stops the command that is running and returns you to the prompt, which is the way out of a command that hangs. Ctrl+D at an empty prompt ends the shell, or logs you out of an SSH session. Ctrl+Z suspends the running command and puts it in the background, which you can bring back later.

### Aliases and what history remembers

An **alias** gives a short name to a longer command. After `alias ll='ls -alF'`, typing `ll` runs `ls -alF`. An alias lasts only for the current shell unless you put it in `~/.bashrc`, the file Bash reads when an interactive shell starts.

Remember that history is stored as plain text, separately for each user. Anything you type is saved, including a password you typed at the prompt by mistake, or a secret placed on a command line. Never put passwords in commands. The sizes are controlled by the variables `HISTSIZE` (entries kept in memory) and `HISTFILESIZE` (entries kept in the file). A third variable, `HISTCONTROL`, can be set to ignore duplicate commands and commands that begin with a space, which is a convenient way to keep a one-off command out of the history. Treat that as a convenience, not as protection for a real secret.

### In practice

You ran a long `ssh` command yesterday and need it again. Instead of retyping, search your history:

```bash
history | grep ssh
```

The `|` sends the output of `history` to `grep`, which prints only the lines containing `ssh`. Better still, press Ctrl+R and type `ssh`. To rerun the last command with administrator rights:

```bash
sudo !!
```

To define and list aliases:

```bash
alias ll='ls -alF'
alias
```

And to check how much history Bash keeps on this system:

```bash
echo $HISTSIZE
echo $HISTFILESIZE
echo $HISTCONTROL
```

### Common mistakes

- Using `!n` without checking the number first, then running the wrong command. Look it up with `history`.
- Pressing Ctrl+C to leave a pager such as `man` or `less`. Press `q`.
- Pressing Ctrl+S by accident, which pauses the output and looks like a freeze. Press Ctrl+Q to continue.
- Putting passwords or tokens in commands, where they are saved in history.

### Key ideas

- Tab completes names, and double Tab lists the matches.
- History is saved in `~/.bash_history`. Up arrow and Ctrl+R find earlier commands, `!!` repeats the last one and `sudo !!` repeats it with `sudo`.
- Ctrl+A, Ctrl+E, Ctrl+U, Ctrl+K and Ctrl+W edit the line; Ctrl+C interrupts a command and Ctrl+D ends the shell.
- An alias is a short name for a longer command, kept across sessions only if it is in `~/.bashrc`.
- History is plain text, so never type secrets into commands.

### Key terms

- **Tab completion**: filling in a command or file name from the first few letters.
- **History**: the list of earlier commands Bash remembers.
- **Reverse search**: finding an earlier command by typing part of it after Ctrl+R.
- **Alias**: a short name that stands for a longer command.
- **Ctrl+C**: the key combination that interrupts the running command.

## Lesson 5: Environment variables and the PATH

When you type `ls`, the shell has to find a program called `ls` somewhere on disk. When a program wants your home directory or your preferred editor, it needs to look those up too. Both jobs are done with variables. This lesson explains what variables and environment variables are, how the `PATH` variable decides which program runs, and how to change either one temporarily or permanently. By the end you should be able to explain why a command works for one user and not another, and add a directory to `PATH` safely.

### Variables: named values

A **variable** is a name that stands for a value. In Bash you create one with `NAME=value`, with no spaces around the equals sign, and read it by putting a dollar sign in front of the name: `$NAME`. After `site=example.com`, the command `echo $site` prints `example.com`. If you write `NAME = value` with spaces, Bash thinks `NAME` is a command and complains.

A variable made this way is a **shell variable**: it exists only inside the current shell. Programs that the shell starts, which are called child processes, do not receive it. To pass a variable on, you **export** it with `export NAME=value`, which turns it into an **environment variable**. Every program started afterwards gets a copy.

### The variables you will see everywhere

Several environment variables are set for you at login and read by many programs. `HOME` is your home directory, `USER` is your username, `SHELL` is your login shell, `PWD` is the current directory, `LANG` selects the language and locale, and `EDITOR` names the editor that programs such as `crontab` should open. A program that needs to write a settings file in your home directory does not guess where that is. It reads `HOME`. That is why variables exist: they let one system serve many users with different values.

### How the shell finds a command

The most important environment variable for an administrator is `PATH`. It is a list of directories separated by colons, for example `/usr/local/bin:/usr/bin:/bin`. When you type a command without a slash in it, such as `ls`, the shell does not search the whole disk, which would be slow and dangerous. It looks in each directory of `PATH` from left to right and runs the first file with that name that it finds.

Two consequences follow. First, **order matters**. If two directories each hold a program called `python3`, the one in the earlier directory runs. Second, a program that is not in any `PATH` directory is not found, even if the file exists. Typing `backup.sh` in a directory that holds a script of that name gives "command not found". To run it you give its path, as in `./backup.sh`, where `./` means "in the current directory". The current directory is deliberately not in `PATH`. If it were, a file named `ls` planted in a shared directory could run in place of the real command, and that is a classic attack.

### Setting a variable for one command only

Sometimes you want a variable to apply to a single command and nothing else. Put the assignment directly before the command, on the same line: `LANG=C date` runs `date` with the language set to the plain `C` locale, and the variable is not set afterwards. This is handy for testing how a program behaves under different settings, because nothing is left to clean up. If you have set a variable and want it gone, `unset NAME` removes it from the current shell.

### Quotes around variables

When the shell sees `$NAME` it replaces it with the value before it splits the line into words. If the value contains a space and you did not quote it, the shell treats it as two words. Suppose `dir="project notes"`. Then `ls $dir` becomes `ls project notes`, which asks for two names, while `ls "$dir"` passes one. Writing double quotes around variable expansions is a habit that prevents a whole class of mistakes, and it is especially important when the command deletes files.

### Making a change last

Variables you set at the prompt disappear when the shell closes. To keep one, put the line in a start-up file. Bash reads `~/.bashrc` when an interactive non-login shell starts, and a login shell reads the first of `~/.bash_profile`, `~/.bash_login` and `~/.profile` that exists. On Ubuntu the default `~/.profile` also loads `~/.bashrc`, so a line in `~/.bashrc` is usually enough. After editing the file, the running shell does not know. Either start a new shell or load the file into the current one with `source ~/.bashrc`.

### In practice

Show the main variables, then every variable in the environment:

```bash
echo $HOME
echo $USER
printenv HOME
printenv
```

A `PATH` on one line is hard to read. This command replaces each colon with a newline, using `tr`, so each directory sits on its own line:

```bash
echo $PATH | tr ':' '\n'
```

Then ask which file will actually run for a command name:

```bash
which ls
type -a python3
command -v ls
```

Now prove the difference between a shell variable and an environment variable. Both variables are set in the current shell, and then `bash -c` starts a child shell to print them:

```bash
site=example.com
export REGION=lab
bash -c 'echo "site=$site region=$REGION"'
```

The child prints `region=lab` but nothing for `site`, because only the exported variable was passed on.

To use scripts from your own `~/bin` directory, add it to the end of `PATH`. Always include the old value with `$PATH`, so you add to the list and do not replace it:

```bash
mkdir -p ~/bin
export PATH="$PATH:$HOME/bin"
```

Make it permanent by appending the line to `~/.bashrc` and reloading it:

```bash
echo 'export PATH="$PATH:$HOME/bin"' >> ~/.bashrc
source ~/.bashrc
```

### Common mistakes

- Writing `NAME = value` with spaces. Bash then tries to run a command called `NAME`.
- Overwriting `PATH` instead of adding to it, for example `export PATH=$HOME/bin`. Standard commands then stop working until you start a new shell.
- Putting `.` or an empty entry in `PATH`. This lets a file in the current directory run in place of a real command, and is a classic security mistake.
- Editing `~/.bashrc` and expecting the current shell to change. Reload it with `source ~/.bashrc` or start a new shell.
- Forgetting the double quotes around a variable that may contain spaces.

### Key ideas

- A variable is a named value, set with `NAME=value` and read with `$NAME`.
- Only exported variables become environment variables and reach the programs the shell starts.
- `PATH` is an ordered, colon-separated list of directories searched for commands, and the first match wins.
- The current directory is not in `PATH`, so run local scripts with `./name`.
- Put permanent settings in `~/.bashrc` and reload them with `source`.

### Key terms

- **Environment variable**: a named value passed on to the programs a shell starts.
- **`export`**: the builtin that turns a shell variable into an environment variable.
- **`PATH`**: the ordered list of directories searched for commands.
- **`~/.bashrc`**: the file Bash reads at the start of an interactive shell, used for aliases and variables.
