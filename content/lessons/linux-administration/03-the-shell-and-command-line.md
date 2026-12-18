# Module 3: The Shell and Command Line

Almost every Linux server you will ever manage has no desktop. You work by typing commands, and the program that reads those commands is called the shell. In this module you learn what the shell is, how a command is built, the handful of commands that tell you who and where you are, the shortcuts that make typing fast, and how environment variables and the `PATH` decide which program runs. By the end you can collect a system fact sheet using nothing but the command line.

## Lesson 1: Terminals, shells and consoles

People say "terminal", "shell", "console" and "command line" as if they mean the same thing. They do not, and knowing the difference makes error messages and documentation much easier to read.

{{visual:shell-command-flow}}

### Key ideas
- A **terminal** (or terminal emulator) is the window or screen where you type and read text. On a desktop it is an application. On a server it can be the virtual machine's screen or an SSH connection.
- A **shell** is the program inside the terminal that reads what you type, runs it and shows the result. **Bash** (the Bourne Again Shell) is the default on Ubuntu, Debian and Red Hat family systems. Others exist, such as `zsh`, `fish` and `dash`.
- The **console** is the screen and keyboard attached directly to the machine. Linux also provides several **virtual consoles** (tty1, tty2 and so on) that you switch between with Ctrl+Alt+F1 to F6 on physical hardware or in many hypervisors.
- The **prompt** tells you where you are. In Bash's default Ubuntu style, `student@lab01:~$` means user `student`, on host `lab01`, in the home directory (`~`). The final `$` means an ordinary user. A `#` means the root user, so take extra care.
- A **login shell** starts when you log in. A **non-login shell** starts when you open a new terminal window or run `bash` from an existing shell. This matters later, when we look at which start-up files are read.
- Everything in Linux is **case sensitive**: `Documents` and `documents` are different names.

### In practice
- Find out which terminal device you are using and which shell is running:

```bash
tty
echo $0
```

- Show the shell recorded for your account, and the shells installed on the system:

```bash
echo $SHELL
cat /etc/shells
```

- On Ubuntu and Debian, `/bin/sh` is not Bash but `dash`, a smaller shell used for system scripts. You can see this with:

```bash
ls -l /bin/sh
```

- Log in remotely the way you will in most jobs:

```bash
ssh student@192.0.2.10
```

### Common mistakes
- Using "root shell" and "root user" casually. A prompt that ends in `#` is a warning; read it before you press Enter.
- Assuming every shell behaves like Bash. Scripts written for Bash may fail under `sh` or `dash`.
- Typing a password and thinking the terminal has frozen. Linux does not show any characters, not even dots, when you type a password.
- Ignoring capital letters when you type file names and commands.

### Key terms
- **Terminal**: the text window where you interact with the shell.
- **Shell**: the program that reads and runs your commands, such as Bash.
- **Console / tty**: the directly attached screen and keyboard, or a virtual version of it.
- **Prompt**: the text the shell shows when it is ready for a command.

## Lesson 2: Anatomy of a command: command, options, arguments

Every command line has the same shape. Once you can read that shape, you can understand almost any command in a manual or tutorial, even ones you have never seen.

### Key ideas
- A command line is split into **words** at spaces. The first word is the **command**. The words that follow are **options** and **arguments**.
- An **option** (also called a flag or switch) changes how the command behaves. A **short option** starts with one dash and one letter, such as `-l`. A **long option** starts with two dashes and a word, such as `--all`.
- Short options can usually be combined: `ls -l -a` is the same as `ls -la`.
- An **argument** is the thing the command works on, such as a file or a directory name. Some options take their own value, for example `head -n 3 file.txt`.
- The command is a name the shell finds for you. It may be a program on disk, a **shell builtin** such as `cd`, an **alias** (a shortcut the shell defines) or a function.
- Quoting controls how the shell splits words. A name with a space needs quotes or a backslash, or the shell sees two arguments.
- Most commands have built-in help: a `--help` option and a manual page opened with `man`.

### In practice
- Compare the same command with different options and arguments:

```bash
ls
ls -l
ls -la /etc
ls --all --human-readable -l /var/log
```

- Find out what a command is, and where it comes from:

```bash
type ls
type cd
type -a ping
```

- Read the quick help, then the full manual. In `man`, use the arrow keys or Space to scroll, `/word` to search and `q` to quit:

```bash
ls --help
man ls
```

- If you only remember what a command does, search the manual page summaries:

```bash
man -k "list directory"
whatis ls
```

- Handle a name that contains a space:

```bash
mkdir "project notes"
cd "project notes"
```

- Run several commands on one line with `;`, or run the second only if the first succeeds with `&&`:

```bash
cd /var/log && ls
```

### Common mistakes
- Putting a space after a dash or splitting a long option, such as `- l` or `-- all`. The shell passes those pieces on as separate words.
- Forgetting quotes around a name with spaces, and creating or deleting the wrong files.
- Copying a command from a web page without reading it. Understand each option before you press Enter.
- Not reading the `man` page. Options differ slightly between commands and between Linux and other Unix systems.

### Key terms
- **Option**: a modifier that starts with `-` or `--` and changes what a command does.
- **Argument**: the item a command acts on, such as a file name.
- **Builtin**: a command that is part of the shell itself, such as `cd`.
- **Man page**: the manual page for a command, opened with `man`.

## Lesson 3: Essential commands: whoami, pwd, date, uname, uptime

Before you change anything on a server, find out who you are, where you are and what machine you are on. A few short commands answer this, and they make up the first part of nearly every troubleshooting session and handover note.

### Key ideas
- **`whoami`** prints your username. **`id`** prints your user ID and the groups you belong to.
- **`hostname`** prints the machine's name. **`hostnamectl`** shows more, including the operating system and kernel.
- **`pwd`** prints the **working directory**, the folder you are in right now.
- **`date`** prints the system date and time. **`date -u`** shows it in UTC.
- **`uname`** prints system information from the kernel. **`uname -r`** is the kernel release, **`uname -m`** is the CPU architecture and **`uname -a`** shows everything on one line.
- **`uptime`** shows how long the system has been running, how many users are logged in and the **load average**: the average number of tasks wanting the CPU over the last 1, 5 and 15 minutes.
- The operating system release is not reported by `uname`. Read it from **`/etc/os-release`**, which is the same on most modern distributions.
- **`who`** lists who is logged in, and **`w`** adds what each person is doing.

### In practice
- Work out who and where you are:

```bash
whoami
id
hostname
pwd
```

- Collect time and kernel facts:

```bash
date
date -u
uname -r
uname -a
```

- Check how long the machine has been up in a readable form, and who else is on it:

```bash
uptime
uptime -p
who
```

- Read the operating system release:

```bash
cat /etc/os-release
hostnamectl
```

- Save output to a file. `>` replaces the file and `>>` adds to the end. Record the command next to its result so the next person can repeat it:

```bash
echo "Hostname: $(hostname)" > sysinfo.txt
echo "Kernel: $(uname -r)" >> sysinfo.txt
echo "Uptime: $(uptime -p)" >> sysinfo.txt
cat sysinfo.txt
```

### Common mistakes
- Using `>` when you meant `>>`, and replacing a file that held earlier results.
- Reading a high load average without knowing the number of CPUs. A load of 4 is heavy on one CPU and normal on eight. Check with `nproc`.
- Reporting the kernel version when you were asked for the operating system version. They are different facts.
- Assuming the date is correct. A wrong clock or time zone causes confusing log entries; `timedatectl` shows the time zone and whether the clock is synchronised.

### Key terms
- **Working directory**: the directory your shell is currently in.
- **Kernel**: the core of the operating system, which manages hardware and processes.
- **Uptime**: how long the system has been running since its last boot.
- **Load average**: a measure of how busy the CPU is, over 1, 5 and 15 minutes.
- **Redirection**: sending a command's output to a file with `>` or `>>`.

## Lesson 4: Command history, tab completion and shortcuts

Experienced administrators are fast because they type very little. Bash remembers what you did, completes names for you and has keyboard shortcuts for editing. Learn these early and you will work faster and make fewer typing mistakes.

### Key ideas
- **Tab completion**: press Tab to complete a command or file name. Press Tab twice to list the possibilities when more than one matches. Completion also prevents typos, since a name that does not complete may not exist. On Ubuntu the `bash-completion` package extends this to options and arguments of many commands.
- **History**: Bash keeps a list of the commands you have typed. The Up and Down arrows step through it. It is kept in memory and written to `~/.bash_history` when the shell exits.
- **Reverse search**: press Ctrl+R and type part of an earlier command to find it. Press Ctrl+R again for older matches, Enter to run it, or the arrow keys to edit it first.
- **History expansion**: `!!` repeats the last command. `!n` repeats history entry number n. A common use is `sudo !!` to rerun the last command with `sudo`.
- **Editing shortcuts** work on the line you are typing:
  - Ctrl+A moves to the start of the line and Ctrl+E to the end.
  - Ctrl+U deletes from the cursor to the start of the line and Ctrl+K to the end.
  - Ctrl+W deletes the word before the cursor.
  - Ctrl+L clears the screen.
- **Control shortcuts**: Ctrl+C stops the running command. Ctrl+D at an empty prompt ends the shell or SSH session. Ctrl+Z suspends a command.
- History is stored in plain text and kept for each user. Anything you type, including a password you typed by mistake as a command, may end up in it.

### In practice
- Show recent history and search it:

```bash
history
history 20
history | grep ssh
```

- Rerun things without retyping:

```bash
!!
!42
sudo !!
```

- Practise completion: type `cd /va` then press Tab to get `/var/`, then type `l` and Tab to get `log/`.
- Create a short name for a long command. An alias only lasts for the current shell unless you add it to `~/.bashrc`:

```bash
alias ll='ls -alF'
alias
```

- Control how much is remembered. The default Ubuntu `~/.bashrc` sets these values; check them:

```bash
echo $HISTSIZE
echo $HISTFILESIZE
echo $HISTCONTROL
```

### Common mistakes
- Using `!n` without checking the number first. Bash shows the expanded command and runs it straight away, so look it up with `history` before you rely on it.
- Pressing Ctrl+C to leave a pager such as `man` or `less`. Press `q`.
- Pressing Ctrl+S by accident, which pauses the output and looks like a freeze. Press Ctrl+Q to continue.
- Putting passwords or tokens in commands, where they are saved in history. Use prompts or protected files instead.

### Key terms
- **Tab completion**: filling in a command or file name from the first few letters.
- **History**: the list of earlier commands Bash remembers.
- **Alias**: a short name that stands for a longer command.
- **Ctrl+C**: the key combination that interrupts the running command.

## Lesson 5: Environment variables and the PATH

When you type `ls`, the shell has to find a program called `ls` somewhere on disk. When a program wants your home directory or your preferred editor, it needs to look that up too. Both jobs are done by variables.

### Key ideas
- A **variable** is a named value. You set one with `NAME=value` with no spaces around `=`, and read it with `$NAME`.
- A **shell variable** exists only in the current shell. An **environment variable** has been exported, so every program the shell starts also receives it. Use `export NAME=value` to create one.
- Common environment variables are `HOME` (your home directory), `USER` (your username), `SHELL`, `PWD` (the current directory), `LANG` (language and locale) and `EDITOR` (the editor programs should start).
- **`PATH`** is a list of directories separated by colons. When you type a command with no slash in it, the shell searches these directories in order and runs the first match.
- Because the search stops at the first match, the **order** in `PATH` matters. A directory earlier in the list wins.
- To run a program that is not in `PATH`, give its path, for example `./backup.sh` for a file in the current directory. The shell does not search the current directory unless `.` is in `PATH`, and that is deliberately not the default.
- Variables set at the prompt are lost when you close the shell. To keep one, add the line to a start-up file such as `~/.bashrc` (read by interactive non-login shells) or `~/.profile` (read by login shells).

### In practice
- Read and list variables:

```bash
echo $HOME
echo $USER
printenv HOME
printenv
```

- Display `PATH` one directory per line, and find which file will run for a command:

```bash
echo $PATH | tr ':' '\n'
which ls
type -a python3
command -v ls
```

- Create a shell variable, then an environment variable, and prove the difference with a child shell:

```bash
site=example.com
export REGION=lab
bash -c 'echo "site=$site region=$REGION"'
```

- Add your own scripts directory to `PATH` for this session:

```bash
mkdir -p ~/bin
export PATH="$PATH:$HOME/bin"
```

- Make the change permanent by adding the `export` line to `~/.bashrc`, then reload the file in the current shell:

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

### Key terms
- **Environment variable**: a named value passed on to the programs a shell starts.
- **`export`**: the builtin that turns a shell variable into an environment variable.
- **`PATH`**: the ordered list of directories searched for commands.
- **`~/.bashrc`**: the file Bash reads at the start of an interactive shell, used for aliases and variables.
