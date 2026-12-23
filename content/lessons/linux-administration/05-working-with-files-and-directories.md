# Module 5: Working with Files and Directories

Once you can find your way around the tree, the next job is changing it: creating folders, copying and moving files, deleting what is no longer needed and reading what is inside. These are the commands you will use on every server, every day, and they are also the commands that cause the most accidents, because Linux does exactly what you type and usually does not ask first. In this module you learn to create files and directories, copy and move them safely, delete with care, view files of any size, and select many files at once with wildcards and brace expansion. By the end you can reorganise a messy folder without losing anything.

## Lesson 1: Creating files and directories: touch, mkdir

Before you can copy, move or read anything, you need something to work on. Two small commands create almost everything you need: `touch` makes files and `mkdir` makes directories. This lesson explains what each does, why building a structure with them is better than clicking, and the small rules about names and permissions that decide whether your work behaves as you expect. By the end you should be able to build a project folder layout in a single command and explain what you created.

### A file system you build on purpose

Imagine a project manager asks you to set up a shared folder for a new project, with sub-folders for reports, data and archives. In a graphical file manager you would create each folder with a series of clicks. On a server you type one command, and you can put the same command in a ticket so a colleague can repeat it exactly. That repeatability is why administrators build structures at the command line. Everything in this module follows the same idea: a command you can read, check and repeat beats a series of clicks you cannot.

### Creating files with touch

`touch name` creates an empty file called `name` if no such file exists. If the file already exists, `touch` does not change its contents. It only sets the file's **access time** and **modification time** to the current time. The modification time is the timestamp that records when the file's contents were last changed, and `ls -l` shows it. So `touch` has two uses: making a placeholder file, and telling the system that a file has just been touched, which some tools use to decide whether work is out of date.

You can create several files in one command by listing the names with spaces between them, as in `touch a.txt b.txt c.txt`. Notice that the shell splits the line at the spaces and hands `touch` three arguments, exactly as module 3 described.

### Creating directories with mkdir

`mkdir name` creates a **directory**, which is a folder that holds files and other directories. It has one rule that surprises beginners: the parent of the new directory must already exist. Running `mkdir project/reports/2026` when `project` does not exist fails with "No such file or directory", because `mkdir` will not guess that you wanted the missing levels.

The `-p` option (parents) solves this. With `-p`, `mkdir` creates every missing parent along the way, and it does not complain if the directory is already there. That second part matters in scripts: a script that runs `mkdir -p backups/2026` can be run again and again without failing on the second run. The option `-v` (verbose) prints a line for each directory created, which gives you proof of what happened.

### Names and what they mean

Linux file names are **case sensitive**, so `Notes.txt` and `notes.txt` are two different files. A name may contain almost any character except the slash, which separates directories in a path, and the null character. That freedom is a trap. A name containing a space works, but you must quote it every time, as you saw in module 3, so choose names such as `my-reports` or `my_reports` instead.

Linux also does not use file extensions to decide what a file is. A name ending in `.txt` or `.sh` is only a convention that helps people and some programs. A file called `report.txt` could hold anything.

### Hidden files and special names

A name that begins with a dot, such as `.bashrc`, is a **hidden file**. It is an ordinary file, but `ls` leaves it out unless you add `-a` or `-A`, so settings files do not clutter every listing. Two names are special in every directory: `.` means the directory itself and `..` means its parent, which is why `cd ..` goes up one level. You can use hidden names for your own files, but remember that a file you cannot see is easy to forget, and a backup script that ignores dot files will not save them.

### Who can use what you create

New files and directories get default permissions, which are decided by a setting called the **umask**. A common default umask of `022` gives new directories the permissions `755` and new files `644`: the owner can read and write, and everyone else can only read. You will study permissions properly in module 10. For now it is enough to know that what you create is readable by others by default, so do not put secrets in a new file without checking.

### In practice

Create a practice directory in your home directory, move into it and make two empty files. The last command lists them in long format, so you can see their size (zero) and timestamp:

```bash
mkdir ~/practice
cd ~/practice
touch notes.txt todo.txt
ls -l
```

Now build a whole nested structure in one command. The `-p` option creates `project` and the folders inside it, and `-v` prints each one:

```bash
mkdir -pv project/reports/2026 project/data project/archive
```

To see that `touch` only updates the time and leaves the content alone, list the file's time, wait a minute, touch it and list it again. The `--time-style=long-iso` option prints the time in a fixed `year-month-day hour:minute` format:

```bash
ls -l --time-style=long-iso notes.txt
sleep 61
touch notes.txt
ls -l --time-style=long-iso notes.txt
```

Finally, see why `-p` matters. The first command fails because `logs` does not exist, and the second succeeds:

```bash
mkdir logs/archive/old
mkdir -p logs/archive/old
```

### Common mistakes

- Forgetting `-p` and getting `No such file or directory` because a parent directory is missing.
- Using `touch` on a file you wanted to leave untouched and then relying on its timestamp. `touch` resets the modification time (and the access time), which can hide when the file really last changed.
- Naming files with spaces, for example `mkdir my reports`, which creates two directories called `my` and `reports`. Use `mkdir my-reports` or quote the name.
- Creating files in `/` or in `/etc` by habit. Work in your home directory or the directory the task names.

### Key ideas

- `touch` creates an empty file, or only updates the access and modification times if the file exists.
- `mkdir` creates a directory, and fails if the parent is missing unless you add `-p`.
- `mkdir -p` is safe to repeat, and `-v` shows what was created.
- Names are case sensitive, extensions are only a convention, and spaces in names cause trouble.
- The umask sets the default permissions of what you create.

### Key terms

- **`touch`**: a command that creates an empty file or updates a file's timestamps.
- **`mkdir`**: a command that creates directories.
- **`-p` (parents)**: a `mkdir` option that creates missing parent directories and ignores existing ones.
- **Modification time**: the timestamp recording when a file's contents last changed.
- **umask**: a setting that removes permission bits from the default permissions of new files and directories.

## Lesson 2: Copying, moving and renaming: cp, mv

Sooner or later you need a second copy of a file, or a file in a different place. The command `cp` copies, and `mv` moves. There is no separate rename command in the basic toolset: renaming is just moving a file to a new name. This lesson explains how each command decides what you meant, which options protect you from overwriting something valuable, and how to make a safe backup before you change a folder. By the end you should be able to predict exactly what `cp` or `mv` will do before you press Enter.

### Copy and move are different operations

A copy makes a second file with the same content and leaves the original where it is, so afterwards you have two. A move relocates the file, so afterwards you still have one, in its new place. Look at the diagram and follow what happens to the original in each case.

{{visual:copy-vs-move}}

Both commands take the same shape: `cp source destination` and `mv source destination`. The destination decides the result. If it is an existing directory, the item goes inside it, keeping its name. If it does not exist, the destination is treated as the new name. And if it is an existing file, that file is replaced, which is where the danger lies.

### Copying with cp

`cp notes.txt notes.bak` makes a new file called `notes.bak` with the same contents. The copy gets new timestamps and, by default, belongs to whoever ran the command. To copy a directory and everything inside it you must add `-r` (recursive), which tells `cp` to go down into the directory. Without it, `cp` refuses and prints `cp: -r not specified; omitting directory`.

For backups use `-a` (archive). It copies recursively and also preserves permissions, timestamps and symbolic links as far as possible, and ownership too when you are root. A backup that loses its permissions or owners is much less useful when you need to restore it. The option `-p` preserves mode, ownership and timestamps without recursion, and `-v` prints each file as it is copied.

### The danger of silent overwriting

If the destination already exists, `cp` replaces it **without asking**. The old content is gone. Two options guard against this: `-i` asks before overwriting each file, and `-n` never overwrites. Some systems define aliases so that `cp`, `mv` and `rm` ask in your own shell, but a script or another user's shell does not have those aliases, so never depend on them. Build the habit of using `-i` when you are working by hand on files that matter. A single careless `cp new.conf /etc/app.conf` can replace a working configuration with a broken one, and the only recovery is a backup you made first. This is why the backup step in the practice below comes before any change.

### Moving and renaming with mv

`mv todo.txt project/data/` moves the file into the directory. `mv notes.bak notes-2026-12-15.bak` gives the file a new name in the same place, because the destination is not a directory. So moving and renaming are one operation. `mv` needs no `-r` option because it moves whole directories as they are.

Moving is usually instant, even for a huge file, when the source and destination are on the same file system, because only the name entry is changed and no data moves. Between two different file systems `mv` has to copy the data and then remove the original, which takes time and, if it is interrupted, can leave you with partial files. `mv -i` and `mv -n` work like their `cp` equivalents.

### The trailing slash habit

One common accident happens when the destination directory does not exist. If you type `mv report.txt reports` and there is no `reports` directory, the file is renamed to `reports`, and now you have a file where you wanted a folder. Writing `mv report.txt reports/` with a trailing slash tells the command the destination must be a directory, so it fails with an error instead. The same applies to `cp file.txt backup/`: if `backup` is missing, you get a clear error and no stray file called `backup`. The cost of the slash is one keystroke, and the cost of leaving it out is a file with the wrong name that may sit unnoticed for weeks.

### Checking that a copy is good

A copy that you never check is a hope, not a backup. After a large copy, compare the result with the original. `ls -l` shows that the sizes match, and `diff -r` compares the contents of two directories and prints nothing when they are identical. For a backup you may need to restore, spending a few seconds on this check is cheap compared with discovering a missing folder after the original is gone. Count the files in both places too, because a copy that stopped halfway through a full disk can look fine at the top level and still be missing most of its contents.

### In practice

Copy one file and confirm both exist, with the long listing showing two files of the same size:

```bash
cd ~/practice
cp notes.txt notes.bak
ls -l notes.txt notes.bak
```

Back up a whole directory tree before you change anything, using `-a`, then check the copy exists:

```bash
cp -a project project-backup
ls project-backup
```

Move a file into a directory, and rename another file:

```bash
mv todo.txt project/data/
mv notes.bak notes-2026-12-15.bak
```

Be asked before overwriting. The `-i` option prompts and `-v` reports what is done:

```bash
cp -iv notes.txt project/data/todo.txt
```

Check that a copy is identical. `diff -r` compares two directories file by file and prints nothing when they match, so the `echo` runs only on success:

```bash
diff -r project project-backup && echo "identical"
```

### Common mistakes

- Copying a directory without `-r` or `-a` and getting `cp: -r not specified; omitting directory`.
- Overwriting a good file by copying onto it. Plain `cp` and `mv` do not ask.
- Typing `mv report.txt reports` when `reports` does not exist. The file is renamed to `reports` instead of being moved into a folder. Use a trailing slash.
- Assuming `mv` is a backup. After a move the original name no longer exists.
- Forgetting that a copy is owned by whoever made it, so a copy made with `sudo` belongs to root unless you use `-a` or `-p`.

### Key ideas

- `cp` leaves the original and makes a copy, while `mv` relocates or renames it.
- The destination decides the result: an existing directory receives the item, a new name renames it, and an existing file is replaced.
- Use `-r` for directories, `-a` for backups, and `-i` or `-n` to avoid overwriting.
- A move within one file system is instant, because only the name changes.
- Write a trailing slash on destination directories so a typo fails instead of renaming.

### Key terms

- **`cp`**: a command that copies files and directories.
- **`mv`**: a command that moves or renames files and directories.
- **Recursive (`-r`)**: applies an action to a directory and everything below it.
- **Archive (`-a`)**: a `cp` option that copies recursively and preserves attributes and links.

## Lesson 3: Deleting safely: rm, rmdir and the risks

Deleting is where Linux is least forgiving. At the command line there is no Recycle Bin: when `rm` removes a file, the name is gone and recovering the data is difficult and often impossible. This lesson teaches the deletion commands, the options that make them safer, and the habits that stop one wrong keystroke from becoming a lost weekend. By the end you should be able to remove files and directories deliberately, check what you are about to delete first, and explain why deleting a log does not always free disk space.

### What deleting really does

A directory is really a list of names, and each name points to a file's data. Removing a file deletes that **directory entry**. The data is freed once no name points to it and no running program still has it open. This explains a puzzling situation administrators meet often: a disk is full, you delete a huge log file, and `df` shows no change. A service that still has the log open keeps the data alive until it closes the file or restarts. You will see how to deal with that below.

### The deletion commands

`rm file` removes a file. It asks nothing and prints nothing when it works, so silence means it is gone. `rmdir dir` removes a directory only if it is **empty**, and refuses otherwise, which makes it the safe way to remove a folder you believe is empty: if you are wrong, nothing is lost.

To remove a directory and everything inside it you need `rm -r` (recursive). `rm -f` (force) ignores files that do not exist and never asks questions. Together, `rm -rf dir` deletes a whole tree without a single prompt, and it is the most dangerous everyday command on Linux. Safer options exist. `rm -i` asks before every removal, which is tedious for many files, while `rm -I` asks only once when you remove more than three files or remove recursively. It is a good balance for hand-typed commands. `rm -v` lists each file as it is removed.

### The shell expands the pattern, not rm

When you type `rm *.log`, the shell replaces `*.log` with the list of matching names before `rm` starts, so `rm` receives `rm a.log b.log c.log`. You will study this in lesson 5. The danger is that a small typing slip changes the list. A stray space turns `rm ./old/*` into `rm ./old/ *`, and the second word, the bare `*`, now matches everything in the current directory.

The safe habit is to run `ls` with the exact pattern first, read the list, and only then replace `ls` with `rm`. Use the up arrow to bring back the previous line so the pattern is identical.

### Guardrails and their limits

GNU `rm` refuses to remove the root directory `/` by default (`--preserve-root`), but it will happily remove your home directory or a production data directory. The guard does not stop `rm -rf /*`, because the shell expands that into a list of top-level directories before `rm` sees it. A variable is the usual source of this mistake. In `rm -rf "$DIR"/*`, if `DIR` is empty, the command becomes `rm -rf /*`.

If a file might be needed again, do not delete it. Move it into a holding directory with `mv`, wait a few days, and delete it later when nobody has complained. The `shred` command overwrites a file before deleting it, but on SSDs and on journaling or copy-on-write file systems it does not guarantee the old data is gone.

### Freeing space the right way

Back to the full disk. If a service still has a deleted log open, `lsof +L1` lists open files that have been deleted, along with the program that holds each one, and restarting that service releases them. Often a better way to empty a live log, when you cannot restart the service, is to **truncate** it, cutting it to zero length without removing the name, so the service keeps writing to the same file. Both `truncate -s 0 file` and the shell trick `: > file` do that. Truncating a log destroys its history just as deleting it would, so keep a copy first if anyone might need the old entries. Whichever method you choose, run `df -h` afterwards to confirm the space came back, because that is the number that tells you whether the problem is solved.

### In practice

Remove a single file, with confirmation. Type `y` when asked:

```bash
cd ~/practice
touch scratch.txt
rm -i scratch.txt
```

Look at what a pattern matches before you delete it, then delete with a listing of what was removed:

```bash
touch a.tmp b.tmp c.tmp
ls *.tmp
rm -v *.tmp
```

Remove an empty directory, and watch `rmdir` refuse a directory that has files in it:

```bash
mkdir empty-dir
rmdir empty-dir
rmdir project
```

Remove a practice tree you made, after confirming where you are and what is inside:

```bash
pwd
ls project-backup
rm -rI project-backup
```

When you are unsure, quarantine instead of deleting:

```bash
mkdir -p ~/trash-holding
mv notes-2026-12-15.bak ~/trash-holding/
```

### Common mistakes

- Running `rm -rf` as root without reading the path twice. An empty variable in `rm -rf "$DIR"/*` becomes `rm -rf /*`.
- Putting a space in the wrong place in a pattern, which changes what is deleted.
- Deleting a log file to free space while a service still has it open, then wondering why `df` shows no change. Truncate it or restart the service.
- Assuming you can undo a delete. Without a backup or snapshot you usually cannot.
- Using `sudo rm` to get past a permission error without understanding why it failed.

### Key ideas

- There is no Recycle Bin: `rm` removes the name, and recovery is hard.
- `rmdir` removes only empty directories, `rm -r` removes trees, and `rm -rf` does it without asking.
- The shell expands wildcards before `rm` runs, so preview with `ls` first.
- Space is freed only when no name and no open program still refer to the data.
- When unsure, move the file to a holding directory instead of deleting it.

### Key terms

- **`rm`**: a command that removes files, and directories with `-r`.
- **`rmdir`**: a command that removes only empty directories.
- **Force (`-f`)**: an option that suppresses errors and prompts.
- **Directory entry**: the name that points to a file's data. Removing the last name frees the data.
- **Truncate**: cut a file down to zero length while keeping its name.

## Lesson 4: Viewing files: cat, less, head, tail

Most of Linux administration is reading text: configuration files, logs, scripts and the output of commands. Four tools cover nearly every case, and the right choice depends on how big the file is and what you are looking for. This lesson explains each tool, when to use which, and how to watch a log while a problem is happening. By the end you should be able to look at the start, the end or the whole of a file of any size without flooding your terminal.

### Choosing a tool by the size of the file

A file of ten lines and a log of ten million lines need different treatment. The simplest tool is `cat`. It prints the whole file to the screen at once. Its name comes from "concatenate", because `cat a b` prints `a` and then `b`. That makes `cat` right for short files such as `/etc/hostname`, and wrong for long ones, because the text scrolls past and you can only see the end. `cat -n` numbers every line, which helps when someone says "look at line 42".

For anything longer, use a **pager**, a program that shows text one screen at a time. The standard one is `less`. It does not read the whole file first, so it opens a multi-gigabyte log at once. Press Space to go forward a page, `b` to go back, `g` to jump to the top and `G` to the end. Type `/word` to search forward, press `n` for the next match, and type `?word` to search backward. Press `q` to quit.

### Looking at the beginning or the end

Often you do not need the whole file. `head file` shows the **first 10 lines** and `tail file` the **last 10 lines**. Add `-n 20` to choose another number, as in `tail -n 20 file`. Logs grow at the bottom, with the newest entry last, so for a log the useful end is almost always the tail. A common mistake is to read the head of a log, see events from last month and conclude that nothing has happened since.

The most useful option here is `tail -f`, which **follows** a file: it prints the last lines and then keeps printing new lines as they are added. This is the standard way to watch a log while you try something, for example reproducing an error and seeing what it writes. It never finishes by itself, so press Ctrl+C to get your prompt back. If the log is **rotated**, meaning renamed and replaced by a fresh file on a schedule, plain `-f` keeps watching the old renamed file. Use `tail -F`, which follows the name and picks up the new file.

### Reading carefully

Reading a file is also a skill. When you open a configuration file, read it from the top, and note which lines are comments, usually starting with `#`, and which are active settings. When you read a log, find a line that shows the problem and then read the lines just before it, because the cause is usually earlier than the symptom. Keep the line numbers from `cat -n` or `less -N` so that you can point a colleague to the exact line. Reading is harmless, since none of these commands changes the file, so open files freely while you learn.

### Measuring before you open

`wc -l file` counts the lines in a file, a quick way to learn how large it is before you decide how to read it. `file name` reports what kind of data a file holds by looking at its contents rather than its name. Run it on anything unfamiliar before using `cat`, because printing a binary file, such as a compiled program, sends control characters to your terminal and can scramble the display. If that happens, type `reset` and press Enter to restore it.

### Logs that are not in a file

Many services on modern distributions write to the systemd **journal** instead of, or as well as, a text file. You read it with `journalctl`. For example, `journalctl -u ssh -n 20` shows the last 20 entries for the SSH service, which is called `sshd` on Red Hat family systems. A later module teaches the journal in full; for now, know that "look at the log" may mean a file in `/var/log` or the journal. If one place has nothing, try the other. When a service fails to start, its last few journal lines usually name the cause, such as a missing file or a mistyped setting, so reading them is the first step of almost every troubleshooting session.

### In practice

Read a short configuration file, numbering the lines of one:

```bash
cat /etc/hostname
cat -n /etc/os-release
```

Page through a long file, and search it:

```bash
less /etc/services
```

Then press `/ssh`, then Enter, then `n` for the next match, and `q` to quit.

Look at the start and end of a file, and count its lines, which tells you how the two views relate to the whole:

```bash
head -n 5 /etc/passwd
tail -n 5 /etc/passwd
wc -l /etc/passwd
```

Watch a log grow while you add entries to it. The `&` runs `tail -f` in the background, the two `echo` lines append entries that appear on the screen, and `kill %1` stops the background job:

```bash
touch ~/practice/app.log
tail -f ~/practice/app.log &
echo "service started" >> ~/practice/app.log
echo "user login ok" >> ~/practice/app.log
kill %1
```

Check what a file is before you read it:

```bash
file /bin/ls /etc/hostname
```

### Common mistakes

- Using `cat` on a very large file. It floods the terminal and you cannot scroll back easily. Use `less`, `head` or `tail`.
- Running `cat` on a binary file and corrupting the terminal display. Use `file` first, and `reset` to recover.
- Forgetting that `tail -f` never ends. Press Ctrl+C to get your prompt back.
- Following a rotated log with `tail -f`, which keeps watching the old, renamed file. Use `tail -F`.
- Reading `head` of a log when the recent events are at the end.

### Key ideas

- `cat` prints a whole file and suits short ones; `less` pages through long ones without loading them; `head` and `tail` show the ends.
- Logs grow at the bottom, so start with `tail`.
- `tail -f` follows a file as it grows, and `tail -F` also follows it through rotation.
- `wc -l` counts lines and `file` identifies a file by its contents.
- Service logs may be in the journal, read with `journalctl`.

### Key terms

- **Pager**: a program such as `less` that shows text one screen at a time.
- **`head` / `tail`**: commands that show the start or end of a file.
- **Follow (`-f`)**: a `tail` option that keeps printing lines as they are added.
- **Log rotation**: renaming a full log and starting a fresh one on a schedule.
- **Binary file**: a file that is not plain text, such as a compiled program.

## Lesson 5: Wildcards and brace expansion

Typing every file name does not scale. When a folder holds hundreds of loose files, you need to say "all the reports" or "every file ending in .csv" in a few characters. The shell can expand short patterns into long lists of names, and this is how you move hundreds of files with one command. By the end you should be able to select files with wildcards, generate names with braces, and check what a pattern will do before it does it.

### The shell does the expansion, not the command

The key fact is that the shell does the expansion, not the command. When you type `mv *.txt reports/`, the shell looks in the current directory, finds every name ending in `.txt`, and replaces the pattern with that list. By the time `mv` starts, it sees something like `mv a.txt b.txt c.txt reports/` and has no idea you ever typed a star. This explains many surprises: a command cannot "see" your pattern, and if the pattern matches the wrong files, the command faithfully works on the wrong files.

### Wildcards: matching existing names

A pattern that matches file names is called a **glob**, or wildcard. The three building blocks are these.

`*` matches any number of characters, including none, so `*.log` matches every name ending in `.log`. `?` matches exactly one character, so `file?.txt` matches `file1.txt` and `fileA.txt` but not `file10.txt`. And `[abc]` matches one character from a set, with `[a-z]` for a range; putting `!` or `^` first, as in `[!0-9]`, matches one character that is not in the set.

Remember that a glob is matched against file names and is not a **regular expression** of the kind `grep` uses. In a glob `*` means "anything", whereas in a regular expression it means "repeat the previous item". Mixing them up is a common source of confusion.

Two behaviours matter. Names that begin with a dot, the hidden files, are not matched by `*`, so `rm *` leaves them behind. And if a glob matches nothing, Bash passes the pattern through unchanged, so `rm *.xyz` makes `rm` look for a file literally named `*.xyz` and report an error.

### Brace expansion: generating names

Braces work differently. **Brace expansion** generates text and never looks at the file system. `{a,b,c}` becomes three separate words, and `{1..5}` becomes `1 2 3 4 5`. So `touch report-{jan,feb,mar}.txt` creates three files at once, and `mkdir -p project/{reports,data,archive}` creates three directories. The braces produce their words even if no such file exists, which is exactly what you want when creating things. There must be no spaces inside the braces, or the expansion does not happen. Braces can be combined with each other and with wildcards: `report-{jan,feb}-{a,b}.txt` produces four names, one for each pairing. A number range can be padded to a fixed width, so `{01..12}` produces `01 02 ... 12`, which is handy for names that must sort correctly. Because braces only generate text, they are ideal for creating and for naming, and a poor choice for selecting files that already exist, where a glob is the right tool.

### Quoting turns expansion off

Sometimes you want the pattern to reach a command untouched. Single or double quotes switch the expansion off, so `'*.log'` is passed as the literal text `*.log`. This is what you want with `find -name '*.log'`, where `find` itself does the matching through a whole tree. It is also the source of the opposite mistake: `mv "*.txt" dir/` looks for a file whose name really is `*.txt`. A simple rule helps: if you want the shell to turn the pattern into file names, leave it unquoted, and if you want a command such as `find` or `grep` to interpret it, quote it. When a file name genuinely contains a star or a space, quoting is also how you refer to it.

### When the list is too long

A glob that matches tens of thousands of files can exceed the system's limit on the length of a command line, and you get `Argument list too long`. That is the signal to use `find` with `-exec`, or `xargs`, which feed the names to a command in manageable batches. For example, `find . -name '*.log' -exec ls -l {} +` lists every log in a tree without building one enormous command line. You will meet `find` properly in a later module, but it helps to know now that wildcards have a size limit and a better tool exists beyond it.

### Preview before you act

Because the pattern decides what is changed, always see the expansion first. Run `ls` with the pattern, or put `echo` in front of the command. `echo` prints what it receives, so `echo rm *.jpg` shows exactly the list of files the real command would get, and nothing is deleted. It costs a few seconds and removes most of the risk. For anything that deletes or overwrites, the sequence is the same every time: preview with `ls` or `echo`, read the list, then run the real command. The pattern is easy to fix while it is only a preview, and impossible to fix afterwards.

### In practice

Create sample files with brace expansion, then list them with globs. After the `touch`, each `ls` selects a different subset:

```bash
cd ~/practice
touch report-{jan,feb,mar}.txt data-{01..05}.csv photo.jpg photo.png
ls *.txt
ls data-0?.csv
ls report-[jf]*.txt
ls *.{jpg,png}
```

Build a project's folder structure in one command:

```bash
mkdir -p ~/practice/team/{reports,data,archive}
```

Preview first, then move files by extension into the folders:

```bash
ls *.txt *.csv
mv -v report-*.txt team/reports/
mv -v data-*.csv team/data/
```

Prove nothing was lost by comparing counts. Each of these prints the number of files in a folder, and together with the files that remain they should add up to what you started with:

```bash
ls team/reports | wc -l
ls team/data | wc -l
```

See exactly what the shell will run, using `echo`:

```bash
echo rm *.jpg
echo mkdir {a,b,c}
```

### Common mistakes

- Not previewing a pattern before using it with `mv` or `rm`. Run `ls pattern` or `echo command pattern` first.
- Mixing up globs and regular expressions.
- Expecting `*` to match hidden files or to cross into subdirectories. `*` stays in one directory and skips names starting with a dot. Use `find` to search a whole tree.
- Putting a space inside braces, as in `{a, b}`, which stops brace expansion from working.
- Quoting a pattern you wanted the shell to expand, such as `mv "*.txt" dir/`.

### Key ideas

- The shell expands patterns before the command runs, so the command only sees the final list of names.
- `*`, `?` and `[...]` match existing file names; hidden files are skipped by `*`.
- Braces generate words without checking the file system, which is how you create many files or folders at once.
- Quotes switch expansion off, and `echo` or `ls` shows what a pattern will do.

### Key terms

- **Glob / wildcard**: a pattern such as `*` or `?` that the shell expands into matching file names.
- **Brace expansion**: a shell feature that turns `{a,b,c}` into separate words, without checking the file system.
- **Expansion**: the step where the shell replaces patterns with the words they stand for before running a command.
- **Quoting**: wrapping text in single or double quotes so that the shell does not expand it.
