# Module 4: Navigating the Filesystem

A Linux server is a tree of directories, and almost every admin task starts with knowing where to look: where the configuration lives, where the logs are written, where users keep their files and where a web server serves its pages. In this module you learn the standard layout of the tree, how to describe a location with absolute and relative paths, how to move around and list what is there, how to find a file you cannot place, and how links let one file appear in two places. By the end you can map an unfamiliar server's directories without being told where anything is.

## Lesson 1: The Filesystem Hierarchy Standard: /etc, /var, /home, /usr

Suppose you are handed a server you have never seen and told, "The web site is slow and the disk is almost full." Where do you look for the logs? Where is the web server's configuration? Which directory is growing? On Windows you might start with the drive letters. Linux has no drive letters, but it does have something better for an administrator: a standard map. By the end of this lesson you should be able to name the main top-level directories, say what belongs in each, and know where to go first for configuration, logs and user files.

### One tree for everything

Windows gives each disk a letter such as `C:` or `D:`. Linux does not. Everything, on every disk, hangs from a single tree that starts at one point called the **root directory**, written `/`. If a second disk is added, it is attached to a directory somewhere in the tree, and its files simply appear inside that directory. You will learn how that attaching, called mounting, works in the storage phase. For now, the important point is that you never have to ask "which drive?" You only ask "which directory?"

The root directory is easy to confuse with another name that sounds the same. `/` is the top of the whole tree. `/root` is an ordinary directory below it, and it is the home directory of the administrator account named `root`. They are unrelated places.

### A standard map: the FHS

Because every distribution could arrange the tree differently, the Linux community wrote the **Filesystem Hierarchy Standard (FHS)**. It says what each top-level directory is for. It is why a Red Hat server and a Ubuntu server look familiar to the same administrator, and why documentation can say "edit the file under `/etc`" without naming a distribution. The standard is followed closely, though not perfectly: distributions differ in details such as where the web root sits. Treat it as a reliable first guess. When you meet a directory you do not recognise, `man hier` describes the layout your own system uses, which is better than relying on memory from another distribution.

### Where configuration, data and users live

Three directories answer most of the questions an administrator asks in a first hour on a server.

`/etc` holds **system-wide configuration**. Most of it is plain text that you can read and edit, for example `/etc/hostname` (the machine's name), `/etc/passwd` (the list of user accounts) and `/etc/ssh/sshd_config` (the SSH server's settings). If a service is behaving oddly because of a setting, the setting is almost always somewhere under `/etc`. Local changes you make as an administrator belong here.

`/var` holds **variable data**, files that change while the system runs. The logs are in `/var/log`. Print and mail queues are in `/var/spool`, caches in `/var/cache`, and the working data of many services, such as databases, in `/var/lib`. This is the directory that grows. When a server's disk fills up unexpectedly, `/var` is the first place to look, usually because a log file has grown very large.

`/home` holds one **home directory** for each ordinary user, such as `/home/student`. It is where people keep their documents and personal settings, and it is what you back up when you protect users' work. The root user is the exception: its home is `/root`.

### Where programs and the rest of the system live

Installed software lives mostly under `/usr`, which the standard describes as the place for shareable, read-only data: files that do not change while the system runs, except when software is installed. Inside it, programs are in `/usr/bin` (for everyone) and `/usr/sbin` (mainly for administrators), libraries are in `/usr/lib`, and documentation and shared data are in `/usr/share`. Older systems kept the essential programs in separate top-level directories `/bin`, `/sbin` and `/lib`. On current Debian, Ubuntu and Red Hat family releases those are **symbolic links** to the matching `/usr` directories, a layout called "merged /usr", so both paths reach the same files. A symbolic link is a small file that points to another location. You will make one yourself in the last lesson.

The remaining directories have specific jobs. `/tmp` is for temporary files that any user may create, and it may be emptied at reboot. `/opt` is for optional, self-contained software that a vendor installs in its own directory, such as `/opt/vendor-app`. `/boot` holds the kernel and the boot loader. `/dev` holds **device files**, which represent hardware such as disks. `/proc` and `/sys` are **virtual filesystems**: the kernel generates them on the fly to report information about processes and hardware, and nothing in them is stored on disk. Finally `/mnt` and `/media` are conventional places to attach other storage, and `/srv` is meant for data that a service serves to others.

The web root is a good example of where distributions differ. With Apache or Nginx on Debian and Ubuntu, the default pages are usually in `/var/www/html`, even though `/srv` is the standard's suggestion. When the map and the machine disagree, look at the service's own configuration.

### Following the map on a real server

Back to the slow web server with the nearly full disk. A map-driven approach goes like this. You check `/var/log` for logs that have grown, and look at the web server's configuration under `/etc` to see where it writes them and where its pages live. You check `/home` to see whether a user has stored large files, and `/tmp` for leftover files. Each step is a decision about which directory to look in, and that decision comes from knowing what each directory is for rather than searching blindly.

### In practice

- List the top level of the tree and read the types and link targets. A line starting with `l` is a symbolic link, and `->` shows where it points:

```bash
ls -l /
```

- Confirm the merged `/usr` layout on your system. The `-d` option shows the directory entry itself, not its contents:

```bash
ls -ld /bin /sbin /lib
```

- Look at one example in each key location:

```bash
ls /etc | head
ls /var/log
ls /home
ls /usr/bin | head
ls /opt
```

- Read the manual page that describes the standard on your system:

```bash
man hier
```

### Common mistakes

- Confusing `/` (the root of the whole tree) with `/root` (the root user's home directory).
- Putting your own files in `/etc` or `/usr`. Local administrator changes belong in `/etc`, but personal data belongs under `/home`.
- Assuming the layout is identical everywhere. The FHS is a standard, but distributions differ in details, such as the web root or where a package keeps its configuration.
- Treating `/tmp` as safe storage. It can be cleaned at any time, and other users can see what you put there unless you set permissions.

### Key ideas

- Everything on every disk hangs from one tree starting at `/`.
- `/etc` is configuration, `/var` is changing data such as logs, `/home` holds user files and `/usr` holds installed software.
- `/bin`, `/sbin` and `/lib` are usually links to the matching `/usr` directories on current releases.
- `/proc` and `/sys` are generated by the kernel, `/tmp` is temporary, and `/opt` is for self-contained vendor software.
- The FHS is a standard, but distributions differ in details.

### Key terms

- **Root directory (`/`)**: the top of the single filesystem tree.
- **FHS**: the Filesystem Hierarchy Standard, which says what each top-level directory is for.
- **Home directory**: the directory where a user keeps personal files, such as `/home/student`.
- **Virtual filesystem**: a filesystem such as `/proc` that is generated by the kernel and not stored on disk.

## Lesson 2: Absolute and relative paths

Every command that works with a file needs to be told which file, and the way you say so is a path. Choosing between the two kinds of path is something you do dozens of times a day, and choosing wrongly is behind many "No such file or directory" errors and a few real accidents. By the end of this lesson you should be able to write either kind of path for any file, read a path with dots in it, and know which kind to use in which situation.

### A path is an address

A **path** is the address of a file or directory in the tree. It is written as a series of directory names separated by slashes, ending with the name you want. The path `/var/log/syslog` means: start at the top, go into `var`, then into `log`, and find the file `syslog`. Names are case sensitive, so `Notes.txt` and `notes.txt` are two different files. A name that starts with a dot, such as `.bashrc`, is **hidden** from a plain directory listing, which is how programs keep their settings files out of the way.

The diagram shows the same file addressed two ways. Follow each path from its starting point and see where they meet.

{{visual:absolute-relative-paths}}

### Absolute paths

An **absolute path** starts at the root directory and so begins with `/`. It describes one place, and it means the same thing wherever you are and whatever your shell is doing. `/etc/hostname` is the same file whether you are in your home directory or in `/tmp`. That reliability makes absolute paths the right choice in scripts, in scheduled jobs and in instructions you write for other people. If a colleague writes in a ticket that the problem is in `/var/log/app/error.log`, you can open that file from any directory without first working out where they were standing. The cost is length: absolute paths are longer to type, which is why people use relative ones when working by hand.

### Relative paths and the working directory

A **relative path** does not start with `/`, and it is read from your **current working directory**: the directory your shell is in right now, which you can see with `pwd` ("print working directory"). If you are in `/var`, the path `log/syslog` reaches the same file as `/var/log/syslog`. If you move somewhere else, the same relative path means something different or nothing at all. Relative paths are shorter to type, which is why you use them interactively when you are already near the file.

Two special names exist in every directory to make relative paths flexible. A single dot, `.`, means the current directory. Two dots, `..`, mean the **parent directory**, the one above. So from `/usr/share/doc`, the path `..` is `/usr/share`, and `../..` is `/usr`. You can chain them to climb: from `/usr/share/doc`, the relative path `../../../etc/hostname` climbs three levels to `/` and then goes down to `etc/hostname`.

### Shortcuts for home and for going back

Because you return to your home directory constantly, the shell gives you a shorthand: `~` is expanded by the shell to your home directory. For the user `student`, `~/notes.txt` is `/home/student/notes.txt`. Running `cd` with no argument also takes you home, and `cd -` returns you to the directory you were in before the last move, which is handy when you hop between two places.

Spaces in names need care, because the shell uses spaces to separate the words of a command. To enter a directory called `My Documents`, quote it, as in `cd "My Documents"`, or put a backslash before the space, as in `cd My\ Documents`. Most administrators avoid spaces in names they create for exactly this reason.

### Reading a path with dots

Paths with dots are read one step at a time, from left to right, applying each part to the place you have reached so far. Take `/usr/share/../lib/./python3` as an example. You start at `/`, go into `usr`, into `share`, then `..` takes you back up to `usr`, then into `lib`, then `.` leaves you where you are, and finally into `python3`. The result is `/usr/lib/python3`. Nothing about that is unusual: tools build paths like this all the time, and `realpath` will simplify one for you.

### Which kind to use

A good rule: use relative paths when you are working interactively and the target is near, and use absolute paths whenever the command will run somewhere you do not control. A scheduled job, a service or a script may start with a different working directory from the one you assumed. A script that says `cat config.txt` works when you test it from the right directory and fails at 3 a.m. when the scheduler runs it from `/`. Writing `/opt/app/config.txt` removes the dependency on where it starts.

### In practice

- See where you are, then reach the same file two ways. The first `cat` uses an absolute path and the second a relative one, and both print the same lines:

```bash
pwd
cd /var
cat /var/log/dpkg.log | head -n 3
cat log/dpkg.log | head -n 3
```

(`dpkg.log` exists on Debian and Ubuntu. On Red Hat family systems use another file in `/var/log`.)

- Move up and down using `..`. After each `pwd`, check that you ended where you expected:

```bash
cd /usr/share/doc
pwd
cd ../..
pwd
cd ../../etc
pwd
```

- Use the home shortcuts. `cd -` returns you to the previous directory, which is your home directory here:

```bash
cd ~
cd /tmp
cd -
```

- Convert a relative path into an absolute one. `realpath` prints the full path with the dots resolved:

```bash
realpath ../log
```

### Common mistakes

- Using a relative path in a script or a scheduled job without thinking about the working directory. A job may start in a different directory than you expect, so use absolute paths there.
- Typing `cd /home` when you meant `cd ~`. The first goes to the directory that holds all home directories.
- Forgetting the leading `/`. `etc/hostname` fails in most places because there is no `etc` folder inside your current directory.
- Expecting `~` to work inside quotes. The shell does not expand `"~"` in double quotes, so use `"$HOME"` instead.

### Key ideas

- A path is an address. Absolute paths start at `/` and mean the same everywhere. Relative paths start from the working directory.
- `.` is the current directory and `..` is the parent, and they can be chained.
- `~` is your home directory, `cd` alone goes home and `cd -` goes back.
- Use absolute paths in scripts and scheduled jobs.
- Names are case sensitive, dot names are hidden, and spaces need quotes.

### Key terms

- **Absolute path**: a path starting at `/` that works from anywhere.
- **Relative path**: a path read from the current working directory.
- **Working directory**: the directory your shell is in now, shown by `pwd`.
- **`.` and `..`**: the current directory and its parent.

## Lesson 3: Listing and moving around: ls, cd, pwd, tree

Knowing the layout of the tree is only useful if you can walk it. Four commands cover almost all of your movement and looking around: `pwd`, `cd`, `ls` and `tree`. You will type them hundreds of times a week, so learning their useful options pays back quickly. By the end of this lesson you should be able to read a long listing line by line, find hidden files, draw a directory as a tree, and explain the messages the commands give when something is wrong.

### Where am I, and how do I move

`pwd` prints the **working directory**, the place your shell is currently "standing". `cd` (change directory) moves it. They work together: after every `cd` that you are not certain about, `pwd` confirms where you ended up. `cd` is a **shell builtin**, meaning it is part of the shell itself and not a separate program, which is necessary because only the shell can change its own working directory. It accepts any absolute or relative path, as the previous lesson showed.

Typing long paths is slow and error-prone, so the shell offers **tab completion**. Type the first few letters of a name and press Tab, and the shell fills in the rest if there is only one match. If several names match, a second Tab shows the choices. Besides saving time, it prevents typing mistakes, because if Tab completes a name, the name exists.

### Looking inside a directory with ls

`ls` lists the contents of a directory. Without options it prints names only, in columns, and it skips hidden ones. Options change that, and you can combine them, so `ls -lah` is really `-l`, `-a` and `-h` together.

`-l` selects the **long format**, one item per line with the details you need as an administrator. Reading a line from left to right, you see the type and permissions, the link count, the owner, the group, the size, the modification time and the name. A line such as `-rw-r--r-- 1 student student 220 Jan 5 09:12 .bash_logout` describes a regular file. The first character tells you the type: `-` is a regular file, `d` is a directory and `l` is a symbolic link. The permission characters that follow are the subject of a later module, so for now note only that they exist.

The most useful extra options are these. `-a` includes hidden files, and you need it whenever you look for a settings file in a home directory. `-h`, together with `-l`, prints sizes in a human-friendly form such as `4.0K` or `12M` instead of raw bytes. `-t` sorts by modification time with the newest first, which is the quickest way to see what changed recently. `-R` lists subdirectories as well. Finally, by default `ls /etc` lists what is inside `/etc`, so to ask about the directory itself, use `-d`, as in `ls -ld /etc`.

### Seeing the shape of a directory with tree

A plain listing shows one level at a time. `tree` draws a directory and what is below it as an indented tree, which makes the structure clear at a glance. It is not always installed. On Debian and Ubuntu, install it with `sudo apt install tree`, and on Red Hat family systems with `sudo dnf install tree`. A full tree of a large directory is overwhelming, so limit it: `-L 2` stops at two levels, and `-d` shows directories only.

### Reading the messages

Many commands print nothing at all when they succeed, which can be confusing at first. `cd /var/log` shows no confirmation. Silence usually means success, and an error means a message. `No such file or directory` means the path is wrong, so check for typos, a missing leading `/`, or a name that is case-sensitive. `Not a directory` means you used `cd` on a file. `Permission denied` means the path exists but your account is not allowed in, which is a topic for the permissions module.

Putting the options together is how you answer real questions. If a user says, "I saved a file in my home directory a few minutes ago and cannot find it," you run `ls -lt ~ | head`, and the newest items appear first with their sizes and times. If a program complains that its settings file is missing, `ls -la` in the right directory shows whether a hidden file with the expected name is there. You do not need to memorise every option. Learn these few well, and read `man ls` when you need another.

### In practice

- Long, human-readable listing including hidden files. Each line is one item, with its size and date:

```bash
ls -lah ~
```

- Show newest files first in the log directory. `head` keeps just the first ten lines so you see the most recently changed logs:

```bash
ls -lt /var/log | head
```

- Show a directory itself and not its contents, with its permissions and owner:

```bash
ls -ld /etc /tmp /home
```

- Draw two levels of a directory (after installing `tree`), then only the directories at the top of the whole system:

```bash
tree -L 2 /etc/ssh
tree -d -L 1 /
```

- A fast tour of the system. Plain `cd` at the end returns you home:

```bash
cd /etc && pwd
cd /var/log && ls
cd
pwd
```

### Common mistakes

- Using `ls` to tell if a file is a directory by its name alone. Use `ls -l` or `ls -ld` and read the first character.
- Running `ls -R /` or `tree /` and flooding your terminal. Limit the depth with `-L`, or pipe the output to `head` or `less`.
- Forgetting that `ls` hides names that start with a dot. Add `-a` when you are looking for configuration files in a home directory.
- Typing `cd` followed by a file name. `cd` only moves into directories and reports `Not a directory` for a file.

### Key ideas

- `pwd` shows where you are, `cd` moves, and `ls` lists.
- `ls -l` shows type, permissions, owner, size and date. The first character is `d` for a directory, `-` for a file and `l` for a link.
- `-a` shows hidden files, `-h` makes sizes readable, `-t` sorts newest first and `-d` describes the directory itself.
- `tree` draws the structure and needs installing. Limit it with `-L`.
- Silence means success, and the error messages tell you what is wrong with the path.

### Key terms

- **Working directory**: the location your commands start from; shown with `pwd`.
- **Long listing**: the output of `ls -l`, with permissions, owner, size and date.
- **Hidden file**: a file whose name starts with `.`.
- **Tab completion**: pressing Tab to let the shell finish a name.

## Lesson 4: Finding files with find and locate

Sooner or later someone asks about a file without saying where it is: "the web server's config", "that big file filling the disk", "the report I saved yesterday". Browsing the tree by hand does not scale. Linux has two search tools that work differently, and choosing the right one is part of the skill. By the end of this lesson you should be able to search by name, type, size and age, understand why `locate` sometimes misses a new file, and avoid the common ways `find` goes wrong.

### Two tools, two methods

`find` walks the directory tree **live**. When you run it, it opens each directory in turn and examines every file. Its answer is always current, but searching a large tree takes time. `locate` does not walk the tree at all. It looks up the name in a prebuilt index, a database of every file name on the system that is refreshed by a command called `updatedb`, usually once a day. A lookup is nearly instant, but the answer is only as fresh as the last update. A file created a minute ago is not in the index yet.

A good way to combine them is to start broad and then narrow. If someone asks for "the nginx config", `locate nginx.conf` answers at once. If it returns nothing, `find /etc -name "nginx*"` checks the live system, and a file created today shows up there even though the index has not seen it yet.

Use `locate` when you want a quick answer about a long-standing file and `find` when you need current results or need to search by anything other than the name, such as size or age.

### How find is built

A `find` command has three parts: where to look, which tests to apply, and what to do with matches.

```bash
find <where> <tests> <action>
```

The place is a directory, and `find` searches it and everything below. The tests narrow the matches. The common ones are: `-name` matches the file name, and is case sensitive, whereas `-iname` ignores case; `-type f` matches regular files, `-type d` directories and `-type l` symbolic links; `-size +10M` matches files larger than 10 mebibytes; `-mtime -1` matches files modified within the last day; and `-user` matches an owner. Several tests together must all be true.

If you give no action, `find` prints each match's path, which is usually what you want. With `-exec <command> {} \;` it runs a command on each match, where `{}` stands for the file found. That is powerful and dangerous, because a mistaken test affects every file it matches.

### Quoting patterns

When you write `-name "*.conf"` the quotes matter. The character `*` is a wildcard, and the shell expands unquoted wildcards before the command ever runs. If the current directory happens to contain a file ending in `.conf`, the shell replaces your pattern with that name and `find` searches for that one name instead of every `.conf` file. With quotes, the shell passes `*.conf` through untouched and `find` matches the pattern itself. Always quote the pattern. The same applies to `locate` patterns that include wildcards. The habit costs nothing, and it removes a whole class of confusing results where a search works in one directory and fails in another.

### Permission denied noise

When you search from `/`, `find` tries to open directories your account may not read, and prints `Permission denied` for each. The messages go to the error output, so you can discard them with `2>/dev/null`, which redirects error messages to a place that throws them away. Do this only when you are sure the errors are noise. Alternatively, run the search with `sudo` when you really must look everywhere. Be aware that `2>/dev/null` hides every error, including useful ones, so if a search returns nothing and you are not sure why, run it again without the redirect and read what it says.

### locate, and finding commands

On Debian and Ubuntu, the package named `locate` is the GNU version from the same project as `find`, and a separate package named `plocate` provides a faster alternative with the same command name. On Red Hat family systems the package is `mlocate` or `plocate`, depending on the release, and `dnf provides '*/bin/locate'` tells you which one your release offers. None of them may be installed on a minimal server. After installing it, run `sudo updatedb` to build the first index. From then on, `locate sshd_config` instantly lists every path containing that text.

A related but different question is "where is this command?". `which ls` shows which program in your `PATH` (the list of directories the shell searches for commands) would run, and `type` does the same including shell builtins. `whereis ssh` also shows the program's manual page. These look up commands, not arbitrary files, so use `find` or `locate` for those.

### In practice

- Find a configuration file by name. The second command finds every `.conf` file under `/etc` and shows only the first ten:

```bash
find /etc -name "sshd_config"
find /etc -name "*.conf" 2>/dev/null | head
```

- Find directories whose name contains `www`, to locate a web root. Searching the likely places `/var` and `/srv` is faster than searching `/`:

```bash
find / -type d -name "www" 2>/dev/null
find /var /srv -type d -name "html" 2>/dev/null
```

- Find large and recently changed files. The first lists files over 50 MiB under `/var`, the second files in your home changed in the last day:

```bash
sudo find /var -type f -size +50M
find ~ -type f -mtime -1
```

- Use the index. Refresh it first if the file is new:

```bash
sudo updatedb
locate sshd_config
```

- Show where a command and its manual live:

```bash
which ls
whereis ssh
```

### Common mistakes

- Running `find / ...` on a busy server without needing to. Start in the most likely directory instead.
- Forgetting to quote `*.conf`, which can make `find` fail or return the wrong results when files in the current directory happen to match.
- Trusting `locate` for a file created a minute ago. Update the database, or use `find`.
- Using `-exec rm {} \;` before running the same `find` without the action to check what it matches.

### Key ideas

- `find` searches the live tree and is always current. `locate` searches an index and is fast but may be out of date.
- `find` takes a place, tests (`-name`, `-type`, `-size`, `-mtime`, `-user`) and an optional action.
- Quote patterns so the shell does not expand them first.
- `2>/dev/null` hides `Permission denied` noise, and `sudo` lets you search everywhere.
- `which`, `type` and `whereis` find commands, not general files.

### Key terms

- **find**: a command that searches the live filesystem using tests such as name, type and size.
- **locate**: a command that searches a prebuilt index of file names.
- **updatedb**: the command that rebuilds the `locate` index.
- **Glob**: a wildcard pattern such as `*.conf`.

## Lesson 5: Hard links and symbolic links

Sometimes you want one file to appear in two places: a short name for a deep directory, or a stable name that always points at the current version of something. Linux solves this with links, and there are two kinds that behave quite differently. Mixing them up leads to broken shortcuts and surprises when a file is deleted. By the end of this lesson you should be able to explain what an inode is, create both kinds of link, and predict what happens to each when the original file is removed.

### How a file is really stored

To understand links you need one fact about how Linux stores files. The contents and details of a file, such as its size, owner, permissions and where its data sits on disk, are kept in a record called an **inode**, identified by a number. The name you see is not part of the file itself. A directory is just a list of names, each pointing to an inode number. When you open `report.txt`, the system looks up the name in the directory, finds the inode number and follows it to the data.

This separation of name and file is what makes links possible. Nothing says a file may have only one name.

### Hard links: more than one name

A **hard link** is another directory entry pointing to the same inode. After you create one, the two names are completely equal. There is no "original" and no "copy": the data exists once, and either name reaches it. Change the file through one name and the change shows through the other. The inode keeps a count of how many names refer to it, shown as the second column of `ls -l`. The data is removed only when that count reaches zero, that is, when the last name is deleted.

Hard links have two limits that follow from how they work. They cannot point to a directory: the system call that creates hard links fails with "Operation not permitted" when the target is a directory. And they cannot cross to a different filesystem, because inode numbers are only unique within one filesystem, so a name on one disk cannot refer to an inode on another.

### Symbolic links: a signpost

A **symbolic link**, also called a symlink or soft link, is a different thing: a small special file whose content is a path to another file or directory. When you open it, the system reads the path inside and follows it to the target. Because it only holds a path, it can point at a directory, can cross filesystems, and can even point at something that does not exist yet.

The price is that it depends on the target remaining where the path says. If the target is deleted or moved, the link becomes **dangling** (broken): it still exists but leads nowhere, and using it gives `No such file or directory`. A hard link has no such weakness, because it is the file. Removing a symlink with `rm` removes only the link, never the target.

Here is a concrete case for the difference. Suppose `notes.txt` has two hard-linked names, `notes.txt` and `backup-notes.txt`. Deleting `notes.txt` leaves `backup-notes.txt` fully intact, and the link count falls from 2 to 1. Now suppose instead that `shortcut.txt` is a symlink to `notes.txt`. Deleting `notes.txt` leaves the symlink pointing at nothing. In day-to-day work you rarely want the first behaviour on purpose, which is one reason symlinks are the usual choice.

### Creating and reading links

Both are made with `ln`. `ln target linkname` makes a hard link, and `ln -s target linkname` makes a symbolic link. In both, the target comes first and the new name second, which is the reverse of how some people expect it, and the most common error. In `ls -l`, a symlink shows an `l` as its first character and an arrow to its target, such as `logs -> /var/log`. `readlink` prints the stored path, and `realpath` prints the final absolute path after following every link.

When you choose between them, use a symlink for directories, for links across disks and for shortcuts that should be easy to spot and change. Use a hard link only where you want a second name for a file that survives deletion of the first, which is rarer. Symlinks are far more common in everyday administration, for example when an application's current version directory is a symlink you retarget at each upgrade.

### In practice

- Create a symlink in your home directory to the log directory, and use it. The listing shows the arrow to the target:

```bash
ln -s /var/log ~/logs
ls -l ~/logs
ls ~/logs | head
```

- Compare a hard link and a symlink to the same file. `-i` adds the inode number in the first column:

```bash
cd ~
echo "hello" > original.txt
ln original.txt hard.txt
ln -s original.txt soft.txt
ls -li original.txt hard.txt soft.txt
```

The first column shows inode numbers: `original.txt` and `hard.txt` share one, while `soft.txt` has its own.

- Break the symlink on purpose, and see the difference:

```bash
rm original.txt
cat hard.txt
cat soft.txt
```

The hard link still shows `hello`. The symlink reports `No such file or directory`.

- Find broken symlinks in a directory. `-xtype l` matches links whose target is missing:

```bash
find ~ -xtype l
```

- Clean up the exercise:

```bash
rm hard.txt soft.txt
```

### Common mistakes

- Reversing the arguments to `ln -s`. The target comes first, and the new link name comes second.
- Using a relative target in a symlink and then moving the link. A relative target is read from the link's own directory, so use an absolute path when the link may move.
- Running `rm ~/logs/` with a trailing slash thinking it removes the link. Use `rm ~/logs` for the link, and never recursively delete through it unless you mean to delete the target's contents.
- Expecting a hard link to a directory or across disks. Use a symbolic link for both.

### Key ideas

- A file's data and details live in an inode, and a directory entry is just a name pointing to it.
- A hard link is another name for the same inode. The data goes only when the last name goes. It cannot link directories or cross filesystems.
- A symbolic link stores a path. It can point to directories and across disks, but breaks if the target disappears.
- `ln target link` makes a hard link and `ln -s target link` a symbolic link. The target comes first.

### Key terms

- **Inode**: the record that stores a file's metadata and where its data lives.
- **Hard link**: an additional name for the same inode.
- **Symbolic link**: a special file that holds the path of another file or directory.
- **Dangling link**: a symbolic link whose target no longer exists.
