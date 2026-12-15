# Module 10: File Permissions and Ownership

Permissions are the main way Linux protects data. Every file and directory has an owner, a group and a set of permission bits that say who may read, write or run it. Most "access denied" tickets, and most accidental data exposure, come down to getting these wrong. In this module you learn to read permissions, change them with `chmod`, change ownership with `chown` and `chgrp`, understand how directories differ from files, and design permissions for a shared team folder. By the end you can lock a folder down to one group and prove it works.

## Lesson 1: Reading permission strings

The long listing from `ls -l` shows permissions in a compact ten-character string. Learning to read it quickly is the first skill of Linux administration.

### Key ideas
- Every file has an **owner** (a user) and a **group**. Permissions are set separately for three classes: the owner (**u**ser), the group (**g**), and everyone else (**o**ther). **a** means all three.
- Three permissions exist: **r** (read), **w** (write) and **x** (execute). A dash means the permission is missing.
- The string `-rwxr-x---` breaks down as: the first character is the file type (`-` file, `d` directory, `l` symbolic link), then three characters for the owner (`rwx`), three for the group (`r-x`) and three for other (`---`).
- The system checks in order: if you are the owner, owner permissions apply and nothing else is considered. Otherwise, if you are in the file's group, group permissions apply. Otherwise, other applies.
- Root bypasses these checks for most purposes.
- `ls -l` shows owner and group names. `ls -ln` shows the numeric UID and GID, and `stat` shows everything including the octal mode.

### In practice
- List a directory in long format and read the first column:

```bash
ls -l /etc/passwd /etc/shadow /usr/bin/passwd
```

- Show a file's mode in both forms, plus owner and group:

```bash
stat -c '%A %a %U:%G %n' /etc/passwd
```

- Check what your own account can do with a path, using `id` and the listing together:

```bash
id
ls -ld /srv/finance
```

### Common mistakes
- Reading the owner and other columns the wrong way round. The order is always owner, group, other.
- Assuming that being in the group helps if you are also the owner. Owner permissions win, even when they are stricter.
- Forgetting that `ls -l` on a directory lists its contents. Use `ls -ld` to see the directory itself.

### Key terms
- **Owner**: the user who owns the file.
- **Group**: the group assigned to the file.
- **Other**: everyone who is neither the owner nor in the group.
- **Mode**: the set of permission bits on a file.
- **stat**: a command that shows detailed file information, including the mode.

## Lesson 2: Changing modes with chmod: symbolic and octal

`chmod` changes the mode of a file. It accepts two notations, and you will meet both in documentation and on the job.

### Key ideas
- **Symbolic mode** names who, the operator and the permission: `chmod g+w file` adds write for the group, `chmod o-rwx file` removes everything from other, `chmod u=rw,go=r file` sets exact values.
- Operators: `+` adds, `-` removes, `=` sets exactly.
- **Octal mode** uses one digit per class. Read is 4, write is 2, execute is 1, and you add them: `rwx` is 7, `rw-` is 6, `r-x` is 5, `r--` is 4, `---` is 0.
- So `chmod 750 file` means owner `rwx`, group `r-x`, other nothing. `chmod 644` is the usual for ordinary files and `chmod 755` for programs and directories.
- Symbolic mode changes only what you name. Octal sets all nine bits at once.
- `chmod -R` applies the change to a directory and everything below it. It sets files and directories alike, which is often not what you want.
- The capital `X` in symbolic mode sets execute only on directories (and files already executable): `chmod -R g+rX dir` is the safe way to open up a tree.
- Only the owner or root can change a file's mode.
- New files get their starting mode from the **umask**. A umask of `022` removes write from group and other, so new files are `644` and new directories `755`.

### In practice
- Make a script executable for its owner and read-only for others:

```bash
chmod u+x backup.sh
chmod 755 backup.sh
```

- Remove all access for other users, keeping everything else:

```bash
chmod o-rwx report.csv
```

- Give the group read access to a whole tree without making plain files executable:

```bash
chmod -R g+rX /srv/projects
```

- Check your umask and see its effect on a new file:

```bash
umask
touch newfile && ls -l newfile
```

### Common mistakes
- Running `chmod 777` to fix a permissions error. It gives everyone full access and hides the real problem.
- Using `chmod -R 644` on a directory tree. Directories lose their execute bit and become impossible to enter.
- Mixing up octal digits, such as typing `chmod 077` and locking out the owner.
- Using `chmod -R` on the wrong path, for example a path with a stray space or a lone `/`.

### Key terms
- **chmod**: the command that changes a file's mode.
- **Symbolic mode**: notation such as `u+x` or `go-w`.
- **Octal mode**: notation using digits such as `750`.
- **umask**: the setting that determines the default mode of new files.
- **Execute bit**: the permission that allows running a file or entering a directory.

## Lesson 3: Ownership with chown and chgrp

Permissions describe what each class may do. Ownership decides who is in each class. Changing ownership is how you move a file between people and teams.

### Key ideas
- `chown user file` changes the owner. `chown user:group file` changes both. `chown :group file` changes only the group.
- `chgrp group file` changes only the group.
- Only root can change a file's owner. The owner can change the group, but only to a group they belong to.
- `-R` applies the change recursively. Use `-h` to change a symbolic link itself instead of its target.
- Use `--reference=otherfile` to copy ownership from another file.
- Put people in a group, then set the group on the resource. Adding or removing a person is then a group change, not a change to every file.
- Files copied or created by root belong to root. Restoring a backup or extracting an archive as root often leaves wrong owners that you must fix.
- `find` helps you locate problems: `find /srv -user olduser` and `find /srv ! -group finance`.

### In practice
- Set owner and group together, and check the result:

```bash
sudo chown alice:finance /srv/finance/budget.xlsx
ls -l /srv/finance/budget.xlsx
```

- Change only the group on a whole directory tree:

```bash
sudo chgrp -R finance /srv/finance
```

- Find files in a tree that do not belong to the intended group:

```bash
sudo find /srv/finance ! -group finance
```

- Fix a web directory after unpacking an archive as root:

```bash
sudo chown -R www-data:www-data /var/www/site
```

### Common mistakes
- Using a dot instead of a colon between user and group in scripts. The dot form is deprecated and fails when a user name contains a dot. Use a colon.
- Running `chown -R` with a path that is too high, such as `/` or `/home`, and changing ownership of everything.
- Trying to give away a file as a normal user. Only root can change the owner.
- Naming the web server user wrongly. It is `www-data` on Debian and Ubuntu, `apache` or `nginx` on Red Hat family systems.

### Key terms
- **chown**: the command that changes owner and group.
- **chgrp**: the command that changes the group.
- **Recursive**: applied to a directory and everything inside it.
- **Reference file**: a file whose ownership or mode is copied with `--reference`.
- **root**: the superuser, the only account that can give files to other users.

## Lesson 4: How permissions differ for files and directories

The same letters mean different things on a directory. Getting this wrong is behind many of the "I can see it but cannot open it" tickets.

### Key ideas
- On a **file**: `r` reads the contents, `w` changes the contents, `x` runs it as a program.
- On a **directory**: `r` lists the names inside, `w` creates, deletes and renames entries, and `x` allows you to enter the directory and reach what is inside it.
- Without `x` on a directory, you cannot open files inside even if you have permission on the files. You also need `x` on every directory in the path.
- Deleting a file is controlled by `w` and `x` on the **directory**, not by permissions on the file.
- The **setgid** bit on a directory (`chmod g+s dir`, shown as `s` in the group execute position) makes new files inherit the directory's group instead of the creator's primary group. This is the key to shared team folders.
- The **sticky** bit (`chmod +t dir`, shown as `t` at the end) lets only a file's owner, the directory's owner or root delete files in it. `/tmp` uses it.
- The **setuid** bit on a program makes it run as the file's owner. `passwd` uses it to change your entry in `/etc/shadow`. Be careful with it, and do not set it on scripts.
- In octal, these special bits are a leading digit: `2` setgid, `1` sticky, `4` setuid. For example `chmod 2770 dir`.
- `namei -l /path` shows the permissions of every directory along a path, which finds the missing `x` quickly.

### In practice
- Look at the sticky bit on `/tmp` and the setuid bit on `passwd`:

```bash
ls -ld /tmp
ls -l /usr/bin/passwd
```

- Show the permissions of every component of a path:

```bash
namei -l /srv/finance/reports/q4.xlsx
```

- Make new files in a directory inherit its group:

```bash
sudo chmod g+s /srv/finance
ls -ld /srv/finance
```

- Prove that removing `x` blocks entry, then restore it:

```bash
mkdir demo && touch demo/a && chmod 600 demo
ls demo; cat demo/a
chmod 700 demo
```

### Common mistakes
- Setting `r` but not `x` on a directory and wondering why users cannot open files inside it. They can list names, nothing more.
- Believing a file's permissions protect it from deletion. Anyone with `w` and `x` on the directory can delete it unless the sticky bit is set.
- Leaving off setgid on a shared directory, so each person's new files belong to their own private group and teammates cannot use them.
- Setting setuid on a shell script. Linux ignores it for scripts, and elsewhere it creates a security risk.

### Key terms
- **Setgid**: on a directory, makes new files inherit the directory's group.
- **Sticky bit**: restricts deleting files in a directory to their owners.
- **Setuid**: makes a program run with its owner's privileges.
- **Traverse**: enter a directory, which needs the `x` permission.
- **namei**: a command that shows permissions along every part of a path.

## Lesson 5: Designing permissions for a shared team directory

A good shared folder gives one team full access, nobody else any, and keeps working as people join and leave. You now have every piece you need.

### Key ideas
- The standard recipe has four parts: a group for the team, that group as the directory's group, mode `2770` (setgid plus `rwx` for owner and group, nothing for other), and team members added to the group.
- Pick an owner that will not leave. A service or administrator account is better than a person, who may leave the company.
- Use the principle of **least privilege**: give the smallest access that does the job. Read-only groups are common, so consider a second group for readers.
- New files take their mode from the umask, so a umask of `002` lets new files be group-writable. Many organisations set a team-friendly umask, but only where the team folder needs it.
- Test as a real user, not as root. `sudo -u username` or `su - username` runs commands as that user. Test one member of the group, and one outsider who must be refused.
- Existing files may have the wrong group or mode. Fix them in a deliberate order: group first, then directories, then files.
- Access control lists (`setfacl` and `getfacl`) add per-user and per-group entries when one owner and one group are not enough. If `ls -l` shows a `+` after the permissions, an ACL is present.
- Write down what you changed, and why, in the ticket.

### In practice
- Create the group, the directory and apply the recipe:

```bash
sudo groupadd finance
sudo mkdir -p /srv/finance
sudo chown root:finance /srv/finance
sudo chmod 2770 /srv/finance
```

- Fix an existing tree: group on everything, directories get setgid, nobody else gets access:

```bash
sudo chgrp -R finance /srv/finance
sudo find /srv/finance -type d -exec chmod 2770 {} +
sudo find /srv/finance -type f -exec chmod 660 {} +
```

- Verify as a member and as an outsider:

```bash
sudo -u ravi touch /srv/finance/test.txt
sudo -u guest ls /srv/finance
```

- Look for ACL entries and remove test files:

```bash
getfacl /srv/finance
sudo rm /srv/finance/test.txt
```

### Common mistakes
- Testing only as root. Root can read almost everything, so the test proves nothing.
- Fixing the directory but not the files already inside, so old files stay readable by everyone.
- Adding a user to the group and expecting immediate access. They must log in again.
- Using `chmod -R 770` and making every file executable.

### Key terms
- **Least privilege**: giving only the access needed.
- **2770**: setgid plus full access for owner and group, none for other.
- **ACL**: an access control list that adds extra per-user or per-group entries.
- **setfacl / getfacl**: the commands that set and show ACLs.
- **Verification**: testing access as the real users it is meant for.
