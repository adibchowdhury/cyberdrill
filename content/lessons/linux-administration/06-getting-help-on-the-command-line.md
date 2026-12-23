# Module 6: Getting Help on the Command Line

No administrator remembers every option of every command. What separates a confident admin from a stuck one is knowing where the answer is stored on the machine itself. Linux ships with its own documentation: manual pages, built-in help text, searchable summaries and package documentation files. In this module you learn to read a man page, use quick help, search for a command when you only know what you want to do, find the extra documentation that packages install, and ask for outside help in a way that gets answers. By the end you can learn an unfamiliar tool using nothing but the server in front of you.

## Lesson 1: Reading a man page and its sections

Imagine you need to list files with sizes in a readable form, but you cannot remember the option. You could search the web, find three answers for three different Unix systems, and hope one fits your server. Or you could ask the server. Every Linux system carries a reference manual for its own commands, matching the exact version installed. By the end of this lesson you should be able to open a manual page, move around it, read the synopsis that shows how a command is called, and pick the right manual section when one name appears in several.

### What a man page is

The **manual**, opened with the `man` command, is the reference for commands, configuration files and programming functions. Each topic has one **man page**, a plain-text document shown in a **pager**, a program that displays long text one screen at a time. On most systems the pager is `less`, so the keys you know from `less` apply here too. Type `man ls` and the page for `ls` fills your terminal.

Inside a page you move with a handful of keys. `Space` goes down a screen, `b` goes back up, `/word` searches forward for "word", `n` jumps to the next match and `q` quits. Searching is the skill that matters most. A page for a large command can run to hundreds of lines, and nobody reads it from the top. You open it, search for the option or word you need, read that paragraph, and quit.

Follow the diagram to see how a lookup goes from a question to the right page and section.

{{visual:man-page-lookup}}

### The layout of a page

Man pages follow a standard layout, so once you can read one, you can read them all. **NAME** gives a one-line summary of what the page is about. **SYNOPSIS** shows how to call the command. **DESCRIPTION** explains what it does, and **OPTIONS** lists each option, usually with its short and long forms, such as `-a, --all`. Many pages also have **EXAMPLES**, **FILES** (the files the program uses), **EXIT STATUS** (what its return values mean) and **SEE ALSO** (related pages).

Beginners tend to read only the description and give up. The experienced habit is the opposite: look at the synopsis to see the shape of the command, jump to the options you need, and check EXAMPLES and SEE ALSO, where the most practical material often sits.

### Reading a synopsis

The synopsis is written in a compact notation that is worth learning once. Text in square brackets is optional. An ellipsis, written `...`, means the preceding item can be repeated. A vertical bar means "one or the other". Words shown in italics or underlined are placeholders that you replace with your own value. So `ls [OPTION]... [FILE]...` means: the command `ls`, then any number of options if you want them, then any number of files if you want them. You can run plain `ls`, `ls -l`, or `ls -l /etc /var`. All are valid.

The brackets and bars are part of the notation, not part of the command. Typing `ls [-l]` literally would make the shell treat the brackets as a pattern and give an error or the wrong result.

### Why there are numbered sections

The manual is divided into numbered **sections**, because the same name can mean different things. The sections you will use most are 1 (commands that users run), 5 (file formats and configuration files), 8 (commands for system administration) and 3 (functions for programmers). The classic example is `passwd`. There is a command called `passwd` that changes a password, and there is a file called `/etc/passwd` that stores user accounts. Both are documented under the name `passwd`, in different sections.

Plain `man passwd` shows the first match, normally the command in section 1. To read about the file, name the section: `man 5 passwd`. You will see the same notation throughout documentation: `passwd(5)` in a SEE ALSO list means "the `passwd` page in section 5". When you open the wrong page and it does not answer your question, the section is the first thing to check.

A worked example shows the routine. You want `ls` to print sizes such as 4.0K, so you run `man ls`, type `/human`, and the first match shows `-h, --human-readable` with the explanation "with -l and -s, print sizes like 1K 234M 2G". You press `q`, run `ls -lh`, and you are done in under a minute, with an answer that is guaranteed to match the version installed on this server.

### In practice

- Open a page and look at its structure. Scroll with Space and press `q` to leave:

```bash
man ls
```

- Inside the page, search for an option, jump to the next match, go to the end of the page, then quit. These are keys you press, not commands you type at the shell:

```text
/--human-readable
n
G
q
```

- Compare the same name in two sections. The first page describes the command, the second the file format:

```bash
man 1 passwd
man 5 passwd
```

- Print a page without a pager, which is useful when saving it to a file. `col -b` strips the formatting characters:

```bash
man ls | col -b > ~/ls-man.txt
```

### Common mistakes

- Reading only the DESCRIPTION and skipping EXAMPLES and SEE ALSO, where the useful part often is.
- Opening the wrong section and concluding the page does not answer the question. If `man passwd` shows the command, try `man 5 passwd` for the file.
- Typing the brackets from a synopsis. They show what is optional; they are not part of the command.
- Giving up when a page is long. Search with `/` instead of scrolling.

### Key ideas

- `man name` opens the page, and `/` searches, `n` repeats, `q` quits.
- Pages share a layout: NAME, SYNOPSIS, DESCRIPTION, OPTIONS, and often EXAMPLES and SEE ALSO.
- In a synopsis, brackets mean optional, an ellipsis means repeatable and a bar means a choice.
- Sections separate commands (1), file formats (5) and administration commands (8). Name the section when a word appears in more than one.

### Key terms

- **Man page**: the manual page for one command, file format or function.
- **Synopsis**: the summary of how a command is called and which parts are optional.
- **Manual section**: a numbered group of pages, such as 1 for commands and 5 for file formats.
- **Pager**: a program such as `less` that shows long text one screen at a time.

## Lesson 2: Quick help: --help, help and whatis

A man page is thorough, and that is sometimes the problem. When you only forgot whether the flag is `-r` or `-R`, opening a four-hundred-line page and searching it is slower than it needs to be. Linux offers lighter tools for lighter questions: a short usage message, a separate help command for the shell's own commands, and one-line descriptions. By the end of this lesson you should be able to pick the right level of help for the question, and to find out why `man` sometimes reports that a command has no page.

### Short usage with --help

Most commands from the GNU project, which includes the core tools on Linux, print a compact usage summary when given the option `--help`. For example `ls --help` lists the options with one line each. The output is plain text sent straight to the terminal, so you can pipe it into other tools, which is the useful part. `ls --help | grep -i human` shows only the lines that mention "human", so you find the right option in a second. For a long output, pipe it to `less`.

Treat `--help` as a convention, not a guarantee. Some programs use `-h`, some print usage only when you give them a wrong option, and some tools derived from BSD behave differently. If `--help` produces an error, that is not a failure of your system: fall back to `man`. Another sign of this is that `--help` usually tells you less than the man page, and that is by design. It is the memory jogger, not the reference.

### Why some commands have no man page

You may run `man cd` and be told there is no manual entry. The reason is that `cd` is not a separate program. It is a **shell built-in**, a command implemented inside Bash itself. This has to be true for `cd`, because only the shell can change its own working directory. Other built-ins include `export`, `alias` and, in Bash, a version of `echo`. They are documented inside Bash, and the way to read about them is the `help` command: `help cd`. The Bash man page also describes them, but it is huge, so `help` is the faster route.

This raises the question: how do you know whether a word is a built-in, a program, an alias or something else? The `type` command answers it. `type cd` says it is a shell builtin, and `type ls` may say that `ls` is aliased to `ls --color=auto`. Adding `-a` lists every match for a name, in the order the shell would pick them. When help for a command is not behaving as you expect, run `type` first, because it tells you which kind of thing you are dealing with and so where its documentation lives.

### One-line descriptions with whatis

If you meet an unfamiliar command and want to know in a few words what it is, `whatis` prints its one-line description, taken from the NAME section of its man page. `whatis rsync` answers "what is this?" without opening anything. The command `man -f rsync` does the same thing. It is a quick way to check a suggestion before you run it, or to remember what a command in someone's script does. If a colleague's script calls `awk`, `xargs` and `tee` and you know only one of them, three `whatis` lookups tell you in seconds what each step is for. If `whatis` answers `nothing appropriate`, the manual database may be missing, which the next lesson explains how to fix.

### Info manuals

Some GNU packages have a second, longer form of documentation called **Info**, read with the `info` command. For example `info coreutils` opens a manual that covers the basic file and text tools in more detail than their individual man pages. Info pages are organised as linked nodes that you navigate with keys, which takes getting used to. Many commands have only a man page, so treat Info as an extra to try when a man page leaves your question unanswered.

### Choosing the level of help

A practical order is this. If you remember the command and need one flag, use `--help` with `grep`. If it is a shell command like `cd`, use `help`. If you need to understand behaviour or options in depth, use `man`. If you meet an unknown name and need to know what it is, use `whatis`. If the man page is thin on a GNU tool, try `info`. Used in that order, the answer is usually a few seconds away. The point is to match the effort to the question: you do not read a whole man page to recall one flag, and you do not guess at a flag when the page is one command away.

### In practice

- Ask for quick usage, and filter it. The second command shows only the lines about human-readable sizes:

```bash
ls --help | less
ls --help | grep -i human
```

- Get help for a built-in. `type` confirms what kind of command `cd` is, and `help` explains it:

```bash
type cd
help cd
```

- See what a name really is and get its one-line description:

```bash
type -a echo
whatis ls
```

- Open a command's Info manual if one exists:

```bash
info coreutils
```

### Common mistakes

- Running `man cd` and being told there is no manual entry. `cd` is a shell built-in, so use `help cd`.
- Assuming `--help` exists everywhere. If it prints an error, try `man`.
- Trusting memory of flags from another distribution or another Unix. Options can differ, so check the page on the machine you are using.
- Using a command with an unknown flag on a production system "to see what happens". Read first.

### Key ideas

- `--help` prints a short usage summary that you can pipe into `grep` or `less`. It is a convention, not a rule.
- Shell built-ins such as `cd` have no man page of their own. Use `help`, and use `type` to find out what a name is.
- `whatis` and `man -f` give a one-line description.
- `info` offers longer GNU manuals for some tools.

### Key terms

- **`--help`**: a conventional option that prints brief usage.
- **Shell built-in**: a command implemented inside the shell itself, documented with `help`.
- **`whatis`**: prints the one-line description of a command from the manual.
- **Info**: the GNU documentation format opened with `info`.

## Lesson 3: Searching for commands: apropos and man -k

So far you have looked up commands whose names you already know. Real work often starts the other way round: a ticket says "check how much space is left on the disk", and you do not know, or cannot recall, which tool does that. You know the task and not the name. The manual can be searched by keyword for exactly this situation. By the end of this lesson you should be able to turn a task into a search, read the results, narrow them down, and repair the search when it returns nothing.

### Searching names and descriptions

The command `apropos keyword` searches the names and one-line descriptions of all the manual pages on the machine and prints each match. `man -k keyword` is the same search with a different spelling. The output looks like this:

```text
passwd (1)  - change user password
passwd (5)  - the password file
```

Each line gives the page name, its section number in brackets and the description. The number is what you pass to `man` to open that exact page, so `man 1 passwd` opens the first of these. Searching for a task word works because descriptions are written in plain words: `apropos disk` lists everything whose description mentions disks, and your answer, `df`, is among them with the description "report file system space usage".

### Choosing good search words

`apropos` treats each keyword you give it as a pattern and shows every page that matches any one of them. A keyword can match inside a longer word, so `disk` also finds descriptions that contain `diskless`. Short, plain words work best. A search for `disk` or `password` finds useful results. If you put a whole sentence in quotes, it is read as one pattern that must appear exactly as written, and nothing has that wording, so you get no results. If you leave the quotes off, every word counts as a separate keyword, and you get a flood of unrelated pages. When one word returns too much, there are several ways to narrow it. Use `-a` to require every word to match, as in `apropos -a disk usage`. Limit the search to one manual section with `-s`: `apropos -s 8 mount` shows only the administration commands. Or pipe the output into `grep` to filter further, for example `apropos password | grep -i change`.

Section numbers help you judge the results. An entry in section 1 is a command any user can run. An entry in section 8 is an administration command that often needs `sudo`. An entry in section 3 is a programming function, which is rarely what an administrator wants, and you can ignore it.

### The database behind the search

`apropos` does not read every page each time. It looks up keywords in a prebuilt database, which is why it is fast. The `mandb` program builds it. Depending on the installation, a periodic job runs `mandb` for you, or you have to run it by hand after new manual pages are installed. On a freshly installed minimal system the database may not exist yet, and `apropos` then answers `nothing appropriate`. The fix is to run `sudo mandb`.

It is worth remembering this because "nothing appropriate" looks like "no such command exists", and it nearly always means the database is empty. Rebuild it and search again before you conclude anything.

### From a result to an answer

A match shows that a page exists on this machine, which is not the same as the program being installed or being the right tool. Always read the one-line description and the section before you act on a result. Then open the page with `man`, read the synopsis and the options, and check EXAMPLES. The whole chain is: task, keyword, `apropos`, a result with its section, `man` on that page, a command you understand. Keep the word choice flexible. If `apropos copy` is too broad, try `apropos file | grep -i copy`, or think of a synonym such as `duplicate` or `transfer`. Descriptions are written by many authors, so the word you would use may not be the word they chose. If you want to search not just titles but the full text of every page, `man -K text` does that on many systems, but it is slow, so use it as a last resort.

A short worked example ties this together. A ticket says a user cannot remember how much disk space is free. You run `apropos disk`, see `df (1)` described as reporting file system space usage, open `man 1 df`, and find in the options that `-h` prints sizes in a readable form. You run `df -h`, and you have your answer, without a web search and without guessing.

One more habit saves time: when `apropos` gives you several candidates, compare their descriptions before opening any. For disk questions, `df` reports space per file system, `du` estimates space used by files and directories, and `lsblk` lists block devices. Each answers a different question, and the descriptions tell you which one fits. Choosing by description, not by familiarity, is how you learn new tools instead of repeating old ones.

### In practice

- Find tools related to disk space. The second form needs both words to match:

```bash
apropos disk
apropos -a disk usage
```

- Filter by administration commands only, which are in section 8:

```bash
apropos -s 8 mount
```

- Rebuild the search database if you get "nothing appropriate":

```bash
sudo mandb
```

- Follow a result to its page. This opens `df` from section 1:

```bash
man 1 df
```

### Common mistakes

- Searching for a long phrase. Use one or two plain words, like `disk` or `password`.
- Reading "nothing appropriate" as "no such tool" when the database is simply empty.
- Picking the first result without reading its description and section. Section 8 entries are administration commands and often need `sudo`.
- Running a command because `apropos` listed it. Open its page first.

### Key ideas

- `apropos keyword` and `man -k keyword` search page names and descriptions, and the number in brackets is the section.
- Use short plain words, and narrow results with `-a`, `-s` or `grep`.
- The search reads a database. `sudo mandb` builds it when you get "nothing appropriate".
- A result proves a page exists, not that the program is installed or suitable. Read its page before running it.

### Key terms

- **`apropos`**: searches manual page names and descriptions by keyword.
- **`man -k`**: another way to run the same keyword search.
- **`mandb`**: the tool that builds the manual page search database.
- **Section number**: the number in parentheses after a page name, such as `df (1)`.

## Lesson 4: Documentation in /usr/share/doc

Man pages explain how to run a command. They do not always explain how to set up a whole service, and they rarely include a full sample configuration. When you install a package such as a web server or a mail server, the package often ships extra files that fill that gap: a README, example configuration, a list of changes and licence text. These are stored on the machine, in a standard place, and they match the exact version you installed. By the end of this lesson you should be able to find them, read them even when they are compressed, and work out which package a file came from.

### Where the extra files go

Packages place their documentation in `/usr/share/doc`, with one directory for each installed package. The directory for Bash is `/usr/share/doc/bash`, and on some distributions the version number is part of the name. Inside you will typically find a `README`, a `NEWS` or `changelog` file listing changes between versions, a `copyright` or licence file, and sometimes a directory of example configuration. For a service, the example configuration is often the most valuable part, because it shows the settings the authors consider normal.

Not every package installs everything, and some split their documentation into a separate package so that servers do not carry files they do not need. On Debian and Ubuntu such packages usually end in `-doc`. If a package's directory is nearly empty, look for a matching documentation package and install it.

### Reading compressed files

Many files in `/usr/share/doc` end in `.gz`, which means they have been compressed with gzip to save space. If you open one in a text editor, you see unreadable binary characters. You do not need to unpack it first. `zcat file.gz` prints the uncompressed text to the terminal, and `zless file.gz` shows it in a pager that you can scroll and search, which is usually what you want for a long changelog. Both leave the original file untouched. The related tool `zgrep` searches inside compressed files for a word, so `zgrep -i security /usr/share/doc/bash/changelog.Debian.gz` finds the lines that mention security without extracting anything.

### Finding what a package installed, and who owns a file

Two questions come up repeatedly: what files did this package put on my system, and which package does this file belong to? The package manager answers both, and the commands depend on the distribution family.

On Debian and Ubuntu, `dpkg -L package` lists every file the package installed, and `dpkg -S /path/to/file` names the package that owns a file. On Red Hat family systems such as RHEL and Fedora, `rpm -ql package` lists the files, `rpm -qd package` lists only the documentation files, and `rpm -qf /path/to/file` finds the owner. Piping the list into `grep` narrows it: `dpkg -L bash | grep /usr/share/doc` shows only that package's documentation.

These queries matter beyond documentation. If you find an unfamiliar file in `/etc` and wonder where it came from, the ownership query tells you whether a package installed it or someone created it by hand, which is useful when you are troubleshooting or checking a server for unexpected changes.

### Local files versus the web

You can also find documentation on the distribution's website and on the software project's own site. These are good sources, and the official ones are better than random forum posts. The advantage of the local copy is that it matches your version. A web page may describe a newer release with options your server does not have, while the files in `/usr/share/doc` describe what is really installed. When the two disagree, trust the local files for your server, and use the web for background and for newer features.

An example shows why this matters. You install the Apache web server and want to know which settings its authors consider typical. You look in `/usr/share/doc/apache2` and find the README and the sample files that describe how the packaging arranges the configuration. That is faster and safer than searching the web for a layout that might belong to a different distribution. You then compare the example with the real file under `/etc` using `diff`, which shows exactly what you or the distribution changed.

Package documentation is also where licence information lives, in the `copyright` file. If anyone asks under what terms a program may be used or redistributed, that file is the local, authoritative answer, and it is written by the package maintainers for exactly the version you have installed. It is a small point, but it is the kind that matters in a company with rules about software.

### In practice

- Browse what is installed for one package:

```bash
ls /usr/share/doc/bash
```

- Read a compressed changelog in a pager. The exact file name varies, so check with `ls` first:

```bash
zless /usr/share/doc/bash/changelog.Debian.gz
```

- List a package's documentation files on Debian or Ubuntu:

```bash
dpkg -L bash | grep /usr/share/doc
```

- The same on RHEL-family systems:

```bash
rpm -qd bash
```

- Find which package owns a file on Debian or Ubuntu. This example uses the SSH client's configuration file, so it needs `openssh-client` to be installed. On RHEL-family systems the equivalent is `rpm -qf /etc/ssh/ssh_config`:

```bash
dpkg -S /etc/ssh/ssh_config
```

### Common mistakes

- Looking in `/usr/share/doc` before the package is installed. The documentation comes with the package.
- Opening a `.gz` file in a text editor and seeing binary garbage. Use `zless` or `zcat`.
- Using a package name from one family on another. The tools (`dpkg`, `rpm`) and sometimes package names differ.
- Copying an example configuration over a working one without comparing the two.

### Key ideas

- Installed packages place README files, changelogs, licences and example configuration in `/usr/share/doc/<package>`.
- Files ending in `.gz` are compressed. Read them with `zless` or `zcat`.
- `dpkg -L`, `dpkg -S`, `rpm -ql`, `rpm -qd` and `rpm -qf` list a package's files and find the owner of a file.
- The local documentation matches your installed version, which the web may not.

### Key terms

- **`/usr/share/doc`**: the directory where installed packages place their documentation.
- **Changelog**: the file listing changes between package versions.
- **`zless` / `zcat`**: tools for reading gzip-compressed text.
- **Package manager query**: a command such as `dpkg -L` or `rpm -ql` that lists what a package installed.

## Lesson 5: Asking good questions and researching errors

The local documentation answers "what does this option do". Sooner or later you meet a problem it does not cover: a service that will not start, an error you have never seen, behaviour that does not match the manual. Then you need outside help, from a colleague, a forum, the distribution's support channels or the vendor. How you ask and how you research decide whether you get an answer in ten minutes or not at all, and whether the answer is safe to follow. By the end of this lesson you should be able to gather the facts about a problem, search for it efficiently, judge what you find, and write a question that others can answer.

### Start from the exact error

The most valuable thing you have is the exact text of the error. Copy it rather than paraphrasing it, because a small difference such as a different file name or error code can change the meaning, and note which command produced it. "SSH does not work" is a complaint. `ssh: connect to host 192.0.2.10 port 22: Connection refused` is a clue: it says the machine answered but nothing was listening on port 22, which points at the SSH service and not at the network.

Then read the logs around the time of the failure. On a system that uses systemd, which includes all current mainstream distributions, `journalctl -u ssh` shows the messages of one service (the SSH service is called `ssh` on Debian and Ubuntu and `sshd` on Red Hat family systems), and `journalctl -xe` shows the most recent entries with extra explanation. More files are under `/var/log`. Often the real reason is a line or two above the error you saw on screen. When you read a log, find the first error in the sequence rather than the last one, because later messages are often only consequences of the first failure.

### Searching well

Search with the exact error text in quotes, plus the name of the program and your distribution and version. The error text finds other people who hit the same thing, and the version filters out answers for different releases. Leave out the parts of the message that are specific to you, such as your own host name or IP address, because those will not appear in anyone else's post.

Not every result deserves the same trust. Prefer official sources first: the manual pages, your distribution's documentation (Red Hat, Ubuntu, Debian) and the software project's own documentation. Forum and blog answers are leads. They may be right, wrong, outdated or written for a different distribution. Treat them as something to verify, and never as instructions to paste.

### Understand before you run

The most important rule in this lesson is not to run a command you do not understand, and above all not with `sudo`, because root rights remove the safety net. Suppose an answer tells you to run a long command line with `sudo`. Take it apart and look up each piece with the tools from this module: `whatis` for the command, `man` for its options, `type` for what the words mean. If you cannot explain what the command will do to your system, do not run it. A copied command can delete files, open your server to the internet or overwrite a working configuration, and the person who posted it will not be there when it does.

### Collecting facts before you ask

When you do need to ask, first collect the facts others will ask for anyway. `cat /etc/os-release` identifies the distribution and its version, `uname -r` shows the kernel version, and a package query shows the version of the software involved: `dpkg -s package` on Debian and Ubuntu, `rpm -q package` on Red Hat family systems. Add the exact error message and the log lines around it. Also say what changed recently, because most failures follow a change: a package update, an edited configuration file, a new firewall rule or a reboot. Writing it down often shows you the answer before you post the question. If it does not, the change is the first thing a helper will want to know.

### Writing the question

A good question states what you are trying to do, what you tried, what you expected, what actually happened, and the exact output. Written that way, an answer is often possible from the question alone. Compare "Nginx is broken, help" with "Ubuntu 24.04, nginx 1.24 from the distribution package. After editing `/etc/nginx/sites-enabled/app` the service will not start. `systemctl status nginx` shows `nginx: [emerg] unknown directive "servre_name"`. I expected it to reload." The second takes two minutes more to write and saves hours.

Before you share logs or screenshots, remove anything sensitive: passwords, tokens, keys, internal host names and private addresses. Once posted to a public forum, they cannot be recalled. Also write down what you find, because you will see the problem again.

### In practice

- Gather the environment details for a question. The first file identifies the distribution and the second command the kernel:

```bash
cat /etc/os-release
uname -r
```

- Capture recent service errors. `--since` limits the output to the last ten minutes and `--no-pager` prints it straight to the terminal so you can copy it:

```bash
journalctl -u ssh --since "10 minutes ago" --no-pager
```

- Check a package version on either family:

```bash
dpkg -s openssh-server | grep Version
rpm -q openssh-server
```

- Check what a suggested command does before running it:

```bash
man tar
whatis rsync
```

### Common mistakes

- Pasting a screenshot of part of an error, or writing "it does not work" with no output.
- Pasting a command from a web page straight into a root shell.
- Posting logs that contain passwords, tokens or private addresses.
- Following instructions written for another distribution or a much older version without checking they apply.

### Key ideas

- Start from the exact error message and read the logs around it, for example with `journalctl`.
- Search with the quoted error text, the program name and your distribution and version.
- Official documentation comes first. Forum answers are leads to verify.
- Never run a command you do not understand, and never with `sudo`.
- A good question gives your goal, what you tried, what you expected, what happened, the exact output and your versions, with secrets removed.

### Key terms

- **Exact error message**: the unedited text a program printed when it failed.
- **`journalctl`**: the command for reading logs kept by systemd's journal.
- **`/etc/os-release`**: the file that identifies the distribution and its version.
- **Primary source**: the official documentation written by the people who make the software.
