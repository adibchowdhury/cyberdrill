# Module 5: Working with Files and Directories

Once you can find your way around the tree, the next job is changing it: creating folders, copying and moving files, deleting what is no longer needed and reading what is inside. These are the commands you will use on every server, every day, and they are also the commands that cause the most accidents, because Linux does exactly what you type and usually does not ask first. In this module you learn to create files and directories, copy and move them safely, delete with care, view files of any size, and select many files at once with wildcards and brace expansion. By the end you can reorganise a messy folder without losing anything.

## Lesson 1: Creating files and directories: touch, mkdir

Before you can copy or move anything, you need something to work on. Two small commands create almost everything you need: `touch` makes files and `mkdir` makes directories.

### Key ideas
- `touch name` creates an **empty file** if `name` does not exist. If it does exist, `touch` leaves the contents alone and only updates its **modification time**. This is why it is also used to refresh a timestamp.
- `touch a.txt b.txt c.txt` creates several files in one command. Separate the names with spaces.
- `mkdir name` creates a **directory**. `mkdir` fails if the parent directory does not exist.
- `mkdir -p` creates **parent directories** as needed and does not complain if the directory already exists. `mkdir -p project/reports/2026` builds the whole chain in one go.
- `mkdir -v` prints a message for every directory it creates, which is useful in scripts and when you want proof.
- Your **umask** decides the default permissions of new files and directories. A common default is `022`, which gives new directories `755` and new files `644`. You will study permissions in a later module.
- File names are case sensitive and can contain almost any character except `/` and the null byte. Avoid spaces and unusual characters: they work, but they need quoting every time.
- Linux does not use file extensions to decide what a file is. `.txt` or `.sh` is only a convention that helps people and some tools.

### In practice
- Create a practice directory and a few empty files inside it:

```bash
mkdir ~/practice
cd ~/practice
touch notes.txt todo.txt
ls -l
```

- Build a nested structure in one command, with `-p` and `-v`:

```bash
mkdir -pv project/reports/2026 project/data project/archive
```

- See `touch` update the modification time without changing the content:

```bash
ls -l --time-style=long-iso notes.txt
sleep 61
touch notes.txt
ls -l --time-style=long-iso notes.txt
```

- Show why `-p` matters. Without it, a missing parent is an error:

```bash
mkdir logs/archive/old
mkdir -p logs/archive/old
```

### Common mistakes
- Forgetting `-p` and getting `No such file or directory` because a parent directory is missing.
- Using `touch` on a file you wanted to keep untouched and then relying on its timestamp. `touch` changes the modification time, which can hide when the file really last changed.
- Naming files with spaces, for example `mkdir my reports`, which creates two directories called `my` and `reports`. Use `mkdir my-reports` or quote the name: `mkdir "my reports"`.
- Creating files in `/` or in `/etc` by habit. Work in your home directory or the directory the task names.

### Key terms
- **`touch`**: a command that creates an empty file or updates a file's timestamps.
- **`mkdir`**: a command that creates directories.
- **`-p` (parents)**: a `mkdir` option that creates missing parent directories and ignores existing ones.
- **umask**: a setting that removes permission bits from the default permissions of new files and directories.

## Lesson 2: Copying, moving and renaming: cp, mv

Sooner or later you need a second copy of a file, or a file in a different place. `cp` copies, and `mv` moves. There is no separate rename command in the basic toolset: renaming is just moving a file to a new name.

{{visual:copy-vs-move}}

### Key ideas
- `cp source destination` copies a file. The original is untouched and the copy gets new timestamps and, by default, your ownership.
- To copy a **directory** and everything inside it, use `cp -r` (recursive). Without `-r`, `cp` refuses and says it is omitting the directory.
- `cp -a` (archive) copies recursively and **preserves** permissions, ownership, timestamps and symbolic links as far as possible. It is the usual choice for backups of a directory tree. Preserving ownership needs root.
- `cp -p` preserves mode, ownership and timestamps for a single file or tree. `cp -v` shows what is copied.
- If the destination file already exists, `cp` **overwrites it silently**. Add `-i` to be asked first, or `-n` to never overwrite.
- `mv source destination` moves a file or directory. If the destination is a directory, the item goes inside it. If the destination is a new name, the item is **renamed**.
- Moving within one filesystem only changes the directory entry, so it is instant even for a huge file. Moving between filesystems copies the data and then removes the original.
- `mv -i` asks before overwriting and `mv -n` never overwrites. `mv` takes no `-r`, because it moves whole directories without it.
- A trailing slash on a directory name is harmless for `cp` and `mv` in normal use, but be consistent. A destination that must be a directory is safest written with a trailing slash, for example `cp file.txt backup/`: if `backup` is missing, the command fails instead of creating a file called `backup`.

### In practice
- Copy one file and confirm both exist:

```bash
cd ~/practice
cp notes.txt notes.bak
ls -l notes.txt notes.bak
```

- Back up a whole directory tree, preserving attributes, before changing anything:

```bash
cp -a project project-backup
ls project-backup
```

- Move a file into a directory, and rename one file:

```bash
mv todo.txt project/data/
mv notes.bak notes-2026-12-15.bak
```

- Be asked before overwriting, and see what happens:

```bash
cp -iv notes.txt project/data/todo.txt
```

- Check that a copy is identical:

```bash
diff -r project project-backup && echo "identical"
```

### Common mistakes
- Copying a directory without `-r` or `-a` and getting `cp: -r not specified; omitting directory`.
- Overwriting a good file by copying onto it. Plain `cp` and `mv` do not ask. On many systems `cp`, `mv` and `rm` are aliased to ask in your own shell, but scripts and other users' shells do not have those aliases, so never rely on them.
- Typing `mv report.txt reports` when `reports` does not exist. The file is silently **renamed** to `reports`, instead of being moved into a folder. Add a trailing slash, `mv report.txt reports/`, so the command fails instead.
- Assuming `mv` is a backup. After a move the original name no longer exists.
- Forgetting that `cp` makes a new file owned by whoever ran it, so a copy made with `sudo` is owned by root unless you use `-a` or `-p` and know what you are doing.

### Key terms
- **`cp`**: a command that copies files and directories.
- **`mv`**: a command that moves or renames files and directories.
- **Recursive (`-r`)**: applies an action to a directory and everything below it.
- **Archive (`-a`)**: a `cp` option that copies recursively and preserves attributes and links.

## Lesson 3: Deleting safely: rm, rmdir and the risks

Deleting is where Linux is least forgiving. There is **no Recycle Bin** at the command line. When `rm` removes a file, the name is gone and recovering the data is difficult and often impossible. Treat every delete as final.

### Key ideas
- `rm file` removes a file. It asks nothing and prints nothing when it works.
- `rmdir dir` removes a directory only if it is **empty**. That makes it a safe way to remove a folder: if anything is inside, it refuses.
- `rm -r dir` (recursive) removes a directory and everything in it. `rm -f` (force) ignores missing files and never prompts. `rm -rf dir` combines them and is the most dangerous everyday command.
- `rm -i` asks before each removal. `rm -I` asks once if you are removing more than three files or removing recursively, which is a good balance. `rm -v` lists what is removed.
- The shell expands wildcards **before** `rm` runs. `rm *.log` becomes `rm a.log b.log ...`, so check what the pattern matches first. A stray space turns `rm ./old/*` into `rm ./old/ *`, which would also try to remove everything in the current directory.
- A safe habit is to run `ls` with the exact pattern first, then replace `ls` with `rm`. Use **command history** (the up arrow) so the pattern is identical.
- GNU `rm` refuses to remove `/` itself by default (`--preserve-root`), but it will happily remove your home directory or a production data directory.
- Removing a file deletes its **directory entry**. The data is freed once no name and no open program still refers to it. Deleting a large log that a service still has open does **not** free disk space until the service closes it or restarts.
- For files that must be recoverable, move them to a holding directory with `mv`, wait, then delete later. The separate `shred` command overwrites a file before deleting it, but on modern storage such as SSDs and journaling or copy-on-write filesystems it does not guarantee the old data is gone.

### In practice
- Remove a single file, with confirmation:

```bash
cd ~/practice
touch scratch.txt
rm -i scratch.txt
```

- See what a pattern matches before deleting it, then delete:

```bash
touch a.tmp b.tmp c.tmp
ls *.tmp
rm -v *.tmp
```

- Remove an empty directory, and watch `rmdir` refuse a non-empty one:

```bash
mkdir empty-dir
rmdir empty-dir
rmdir project
```

- Remove a practice tree you created, after checking where you are:

```bash
pwd
ls project-backup
rm -rI project-backup
```

- Quarantine instead of deleting when you are unsure:

```bash
mkdir -p ~/trash-holding
mv notes-2026-12-15.bak ~/trash-holding/
```

### Common mistakes
- Running `rm -rf` as root without reading the path twice. A variable that expands to nothing, as in `rm -rf "$DIR"/*` with `DIR` empty, becomes `rm -rf /*` and can wipe far more than you meant. GNU `rm` refuses a bare `/` by default (`--preserve-root`), but it does not stop `/*`.
- Putting a space in the wrong place in a pattern, which changes what is deleted.
- Deleting a log file to free space while a service still has it open, then wondering why `df` shows no change. Check with `lsof +L1` and restart the service, or truncate the file instead with `: > file` or `truncate -s 0 file`.
- Assuming you can undo a delete. Without a backup or snapshot you usually cannot.
- Using `sudo rm` to get past a permission error without understanding why it failed.

### Key terms
- **`rm`**: a command that removes files, and directories with `-r`.
- **`rmdir`**: a command that removes only empty directories.
- **Force (`-f`)**: an option that suppresses errors and prompts.
- **Directory entry**: the name that points to a file's data. Removing the last name frees the data.

## Lesson 4: Viewing files: cat, less, head, tail

Most of Linux administration is reading text: configuration files, logs, scripts and command output. Four tools cover nearly every case, and the right choice depends on the size of the file.

### Key ideas
- `cat file` prints the whole file to the screen. The name comes from "concatenate", because `cat a b` prints `a` then `b`. It suits short files.
- `cat -n file` numbers every line. This helps when someone says "look at line 42".
- `less file` opens a file in a **pager** that lets you scroll. It does not load the whole file first, so it opens a multi-gigabyte log immediately. Press `q` to quit.
- Inside `less`: **Space** or `f` goes forward a page, `b` goes back, `g` goes to the top and `G` to the end, `/word` searches forward, `n` repeats the search, and `?word` searches backward. `less +F file` follows a file like `tail -f` and **Ctrl+C** stops following.
- `head file` shows the **first 10 lines** and `tail file` the **last 10 lines**. Use `-n 20` to choose another number: `head -n 20 file`, `tail -n 20 file`.
- `tail -f file` **follows** a file and prints new lines as they are added, which is the standard way to watch a log live. Press **Ctrl+C** to stop. `tail -F` also keeps following if the file is rotated or recreated.
- `wc -l file` counts lines, which is a quick way to see how large a file is before you open it.
- `file name` tells you what kind of data a file holds, based on its contents and not its name. Run it before you `cat` something unknown, because printing a binary file can scramble your terminal. If that happens, type `reset`.
- Logs from systemd services are in the journal as well as in files. Read them with `journalctl`, for example `journalctl -u ssh -n 20`. On Red Hat family systems the service is `sshd`. You will study this in a later module.

### In practice
- Read a short configuration file:

```bash
cat /etc/hostname
cat -n /etc/os-release
```

- Page through a long file, and search inside it:

```bash
less /etc/services
```

Then press `/ssh`, then `Enter`, then `n` for the next match, and `q` to quit.

- Look at the start and end of a file, and count its lines:

```bash
head -n 5 /etc/passwd
tail -n 5 /etc/passwd
wc -l /etc/passwd
```

- Watch a log grow while you generate an entry (open a second terminal, or stop with Ctrl+C):

```bash
touch ~/practice/app.log
tail -f ~/practice/app.log &
echo "service started" >> ~/practice/app.log
echo "user login ok" >> ~/practice/app.log
kill %1
```

- Check what a file is before reading it:

```bash
file /bin/ls /etc/hostname
```

### Common mistakes
- Using `cat` on a very large file. It floods the terminal and you cannot scroll back easily. Use `less`, `head` or `tail` instead.
- Running `cat` on a binary file and corrupting the terminal display. Use `file` first, and `reset` to recover.
- Forgetting that `tail -f` never ends. Press Ctrl+C to get your prompt back.
- Following a rotated log with `tail -f`, which keeps watching the old, renamed file. Use `tail -F`.
- Reading a log and drawing a conclusion from `head` when the recent events are at the end. Logs grow at the bottom, so start with `tail`.

### Key terms
- **Pager**: a program such as `less` that shows text one screen at a time.
- **`head` / `tail`**: commands that show the start or end of a file.
- **Follow (`-f`)**: a `tail` option that keeps printing lines as they are added.
- **Binary file**: a file that is not plain text, such as a compiled program.

## Lesson 5: Wildcards and brace expansion

Typing every file name does not scale. The shell can expand short patterns into long lists of names, and this is how you move hundreds of files with one command. The key fact is that **the shell does the expansion, not the command**. By the time `mv` runs, it only sees the final list of names.

### Key ideas
- `*` matches **any number of characters**, including none. `*.log` matches every name ending in `.log`.
- `?` matches **exactly one character**. `file?.txt` matches `file1.txt` and `fileA.txt`, but not `file10.txt`.
- `[abc]` matches **one character from a set** and `[a-z]` one from a range. `[!0-9]` or `[^0-9]` matches one character that is not a digit.
- These patterns are called **globs**. They are matched against **file names**, and they are not the same as the regular expressions used by `grep`.
- Hidden files, whose names start with `.`, are **not matched** by `*` by default. Use `.[!.]*` to match them, or `ls -A` to see them.
- **Brace expansion** generates text and does not look at the file system. `{a,b,c}` becomes three words, and `{1..5}` becomes `1 2 3 4 5`. So `touch report-{jan,feb,mar}.txt` creates three files, and `mkdir -p project/{reports,data,archive}` creates three directories at once.
- If a glob matches nothing, Bash passes the pattern through **unchanged**, so `rm *.xyz` tries to remove a file literally called `*.xyz` and reports an error. Brace expansion always produces its words even when no such file exists.
- Quoting turns expansion off. `'*.log'` and `"*.log"` are passed as the literal text. Use quotes when you want to hand a pattern to a command such as `find -name '*.log'`.
- A very long glob can exceed the system's argument limit and give `Argument list too long`. Use `find` with `-exec` or `xargs` for that case.

### In practice
- Create sample files with brace expansion, then list them with globs:

```bash
cd ~/practice
touch report-{jan,feb,mar}.txt data-{01..05}.csv photo.jpg photo.png
ls *.txt
ls data-0?.csv
ls report-[jf]*.txt
ls *.{jpg,png}
```

- Build the folder structure for a project in one command:

```bash
mkdir -p ~/practice/team/{reports,data,archive}
```

- Preview first, then move files by extension into the folders:

```bash
ls *.txt *.csv
mv -v report-*.txt team/reports/
mv -v data-*.csv team/data/
```

- Prove nothing was lost by comparing counts before and after:

```bash
ls team/reports | wc -l
ls team/data | wc -l
```

- See exactly what the shell will run, with `echo`:

```bash
echo rm *.jpg
echo mkdir {a,b,c}
```

### Common mistakes
- Not previewing a pattern before using it with `mv` or `rm`. Run `ls pattern` or `echo command pattern` first.
- Mixing up globs and regular expressions. In a glob `*` means "anything", while in a regular expression it means "repeat the previous item".
- Expecting `*` to match hidden files or to cross into subdirectories. `*` stays in one directory and skips names starting with a dot. Use `find` to search a whole tree.
- Putting a space inside braces, as in `{a, b}`, which stops brace expansion from working.
- Quoting a pattern you wanted the shell to expand, such as `mv "*.txt" dir/`, which looks for a file named `*.txt`.

### Key terms
- **Glob / wildcard**: a pattern such as `*` or `?` that the shell expands into matching file names.
- **Brace expansion**: a shell feature that turns `{a,b,c}` into separate words, without checking the file system.
- **Expansion**: the step where the shell replaces patterns with the words they stand for before running a command.
- **Quoting**: wrapping text in single or double quotes so that the shell does not expand it.
