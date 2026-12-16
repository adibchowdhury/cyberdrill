# Module 6: Getting Help on the Command Line

No administrator remembers every option of every command. What separates a confident admin from a stuck one is knowing where the answer is stored on the machine itself. Linux ships with its own documentation: manual pages, built-in help text, searchable summaries and package documentation files. In this module you learn to read a man page, use quick help, search for a command when you only know what you want to do, find the extra documentation that packages install, and ask for outside help in a way that gets answers. By the end you can learn an unfamiliar tool using nothing but the server in front of you.

## Lesson 1: Reading a man page and its sections

The **manual**, opened with `man`, is the reference for commands, configuration files and system calls. Each page is a plain-text document shown in a pager (usually `less`), so the keys you learned for `less` work here too.

{{visual:man-page-lookup}}

### Key ideas
- `man command` opens the page for a command. Press `q` to quit, `/word` to search forward, `n` for the next match and `Space` to page down.
- A page has standard sections: **NAME** (one-line summary), **SYNOPSIS** (how to call it), **DESCRIPTION**, **OPTIONS**, and often **EXAMPLES**, **FILES**, **EXIT STATUS** and **SEE ALSO**.
- Reading a **synopsis**: text in square brackets is optional, an ellipsis (`...`) means "repeatable", a vertical bar means "one or the other", and underlined or italic words are placeholders you replace. For example, `ls [OPTION]... [FILE]...` means options and files are both optional and may repeat.
- The manual is split into numbered **sections**. The common ones are 1 (user commands), 5 (file formats and configuration files), 8 (administration commands) and 3 (library functions). Section numbers matter because one name can exist in several sections.
- `man 5 passwd` opens the page describing the `/etc/passwd` file, while `man 1 passwd` or plain `man passwd` describes the `passwd` command. A reference like `passwd(5)` in a SEE ALSO list names the page and its section.
- Options are listed in the OPTIONS section with their short and long forms, such as `-a, --all`.

### In practice
- Open a page and look for the structure:

```bash
man ls
```

- Inside the page, search for an option, then jump to the end:

```text
/--human-readable
n
G
q
```

- Compare the same name in two sections:

```bash
man 1 passwd
man 5 passwd
```

- Print a page without a pager, useful when saving it to a file:

```bash
man ls | col -b > ~/ls-man.txt
```

### Common mistakes
- Reading only the DESCRIPTION and skipping EXAMPLES and SEE ALSO, where the useful part often is.
- Opening the wrong section and concluding the page does not answer the question. If `man passwd` shows the command, try `man 5 passwd` for the file.
- Typing the brackets from a synopsis. They show what is optional; they are not part of the command.
- Giving up when a page is long. Search with `/` instead of scrolling.

### Key terms
- **Man page**: the manual page for one command, file format or function.
- **Synopsis**: the summary of how a command is called and which parts are optional.
- **Manual section**: a numbered group of pages, such as 1 for commands and 5 for file formats.
- **Pager**: a program such as `less` that shows long text one screen at a time.

## Lesson 2: Quick help: --help, help and whatis

A man page can be more than you need when you only forgot one flag. Linux offers faster answers: a short usage message, help for shell built-ins and one-line descriptions.

### Key ideas
- Most GNU commands print a short usage summary with `--help`, for example `ls --help`. It is quick to read, and you can pipe it into `less` or `grep`.
- Some commands use `-h`, `-?` or print usage when run with a wrong option. `--help` is the common convention, not a guarantee, and some tools (for example some BSD-derived ones) behave differently.
- **Shell built-ins** such as `cd`, `echo` (the shell has its own version), `export` and `alias` are part of Bash, so they often have no man page of their own. Use `help cd` in Bash for these.
- `type command` shows whether a name is a built-in, an alias, a function or a file on disk, which tells you where to look for help. `type -a echo` lists every match.
- `whatis command` prints the one-line NAME description from the manual, and `man -f command` does the same.
- `info command` opens the GNU Info documentation for tools that have it. Info is more detailed for some GNU packages, but many commands only have a man page.

### In practice
- Ask for quick usage, and filter it:

```bash
ls --help | less
ls --help | grep -i human
```

- Get help for a built-in:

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

### Key terms
- **`--help`**: a conventional option that prints brief usage.
- **Shell built-in**: a command implemented inside the shell itself, documented with `help`.
- **`whatis`**: prints the one-line description of a command from the manual.
- **Info**: the GNU documentation format opened with `info`.

## Lesson 3: Searching for commands: apropos and man -k

Often you do not know the command name, only the task: "how do I show disk space" or "which tool changes a password". Manual page names and descriptions can be searched by keyword.

### Key ideas
- `apropos keyword` searches the names and one-line descriptions of man pages and lists matches with their section numbers. `man -k keyword` is the same search.
- The search uses a prebuilt database. On most systems it is rebuilt automatically, but on a fresh minimal install it may be empty; running `sudo mandb` rebuilds it. (On older Red Hat family releases the tool was `makewhatis`.)
- Output looks like `passwd (1) - change user password`. The number in brackets is the manual section you pass to `man`.
- Narrow results with a section, as in `apropos -s 8 mount`, or by combining searches with `grep`, as in `apropos password | grep -i change`.
- `apropos -a word1 word2` requires all words to match, which is useful when a single word returns too much.
- Results include commands you may not have installed. A match only proves a page exists on this machine, not that the program is installed.
- Related options: `man -f name` (same as `whatis`) and, on many systems, `man -K text` for a full-text search of all pages, which is slow.

### In practice
- Find tools related to disk space:

```bash
apropos disk
apropos -a disk usage
```

- Filter by administration commands only:

```bash
apropos -s 8 mount
```

- Rebuild the search database if you get "nothing appropriate":

```bash
sudo mandb
```

- Follow a result to its page:

```bash
man 1 df
```

### Common mistakes
- Searching for a long phrase. Use one or two plain words, like `disk` or `password`.
- Reading "nothing appropriate" as "no such tool" when the database is simply empty.
- Picking the first result without reading its description and section. Section 8 entries are administration commands and often need `sudo`.
- Running a command because `apropos` listed it. Open its page first.

### Key terms
- **`apropos`**: searches manual page names and descriptions by keyword.
- **`man -k`**: another way to run the same keyword search.
- **`mandb`**: the tool that builds the manual page search database.
- **Section number**: the number in parentheses after a page name, such as `df (1)`.

## Lesson 4: Documentation in /usr/share/doc

Packages install more than programs. Many also install a README, example configuration files, a changelog and licence text. These live under `/usr/share/doc`, and they are often where a service's example settings are kept.

### Key ideas
- `/usr/share/doc` has one directory per installed package, such as `/usr/share/doc/bash`. Some distributions include the version in the name.
- Typical contents are `README`, `NEWS`, `changelog`, `copyright` or licence files and example configuration. Files ending in `.gz` are compressed.
- Read compressed text without extracting them using `zcat file.gz` or `zless file.gz`.
- To find which package owns a file or which files a package installed:
  - Debian and Ubuntu: `dpkg -L package` lists files, and `dpkg -S /path` finds the owning package.
  - RHEL, Fedora and relatives: `rpm -ql package` lists files, `rpm -qd package` lists only documentation files, and `rpm -qf /path` finds the owner.
- Some packages split documentation into a separate package, for example `-doc` on Debian and Ubuntu, so the directory may be empty until it is installed.
- Distribution documentation sites, release notes and upstream project documentation are also official sources, but the local copy matches the version you are running.

### In practice
- Browse what is installed for one package:

```bash
ls /usr/share/doc/bash
```

- Read a compressed changelog:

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

### Common mistakes
- Looking in `/usr/share/doc` before the package is installed. The documentation comes with the package.
- Opening a `.gz` file in a text editor and seeing binary garbage. Use `zless` or `zcat`.
- Using a package name from one family on another. The tools (`dpkg`, `rpm`) and sometimes package names differ.
- Copying an example configuration over a working one without comparing the two.

### Key terms
- **`/usr/share/doc`**: the directory where installed packages place their documentation.
- **Changelog**: the file listing changes between package versions.
- **`zless` / `zcat`**: tools for reading gzip-compressed text.
- **Package manager query**: a command such as `dpkg -L` or `rpm -ql` that lists what a package installed.

## Lesson 5: Asking good questions and researching errors

Local documentation answers "what does this option do". Errors and odd behaviour often need outside help from colleagues, forums or vendor support. A clear question gets a faster, safer answer, and a careful search saves time.

### Key ideas
- Start from the **exact error message**. Copy it, do not paraphrase it, and note which command produced it.
- Read the log around the failure. On a systemd system, `journalctl -xe` or `journalctl -u service` shows recent messages, and `/var/log` holds more.
- Search using the exact error text in quotes, plus the program name and your distribution and version.
- Prefer official sources first: man pages, the distribution documentation (Red Hat, Ubuntu, Debian) and the project's own documentation. Treat forum answers as leads to verify, not instructions to paste.
- Collect facts before you ask: `cat /etc/os-release` for the distribution, `uname -r` for the kernel and the package version (`dpkg -s package` or `rpm -q package`).
- A good question states what you tried, what you expected, what happened, and the exact output. Remove passwords, keys and internal hostnames before sharing logs.
- Never run a command you do not understand with `sudo`. Look up each part of it first, using the tools from this module.

### In practice
- Gather the environment details for a question:

```bash
cat /etc/os-release
uname -r
```

- Capture recent service errors:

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

### Key terms
- **Exact error message**: the unedited text a program printed when it failed.
- **`journalctl`**: the command for reading logs kept by systemd's journal.
- **`/etc/os-release`**: the file that identifies the distribution and its version.
- **Primary source**: the official documentation written by the people who make the software.
