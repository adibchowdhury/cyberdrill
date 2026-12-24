# Module 10: File Permissions and Ownership

Permissions are the main way Linux protects data. Every file and directory has an owner, a group and a set of permission bits that say who may read, write or run it. Most "access denied" tickets, and most accidental data exposure, come down to getting these wrong. In this module you learn to read permissions, change them with `chmod`, change ownership with `chown` and `chgrp`, understand how directories differ from files, and design permissions for a shared team folder. By the end you can lock a folder down to one group and prove it works.

## Lesson 1: Reading permission strings

A Linux server is shared by many accounts: people, web servers, backup jobs and database programs. Something has to decide which of them may open the payroll spreadsheet and which may only run the backup script. That something is the permission system, and every other lesson in this module builds on reading it correctly. This lesson teaches you to look at the ten-character string that `ls -l` prints and say exactly who can do what. By the end you can read a permission string at a glance and work out whether a given user can access a file.

### Owner, group and other

Every file and directory carries two pieces of identity. The **owner** is one user account, normally the account that created the file. The **group** is one group of accounts. A group is simply a named list of users, such as `finance`, that lets you treat several people as one. Alongside that identity, the file stores a set of permission bits that are handed out to three **classes** of people: the **user** class (the owner), the **group** class (members of the file's group) and the **other** class (everyone else on the system).

These three classes are usually written with the letters `u`, `g` and `o`, and `a` stands for all three together. Keep the order in mind, because everything in this module repeats it: owner, group, other.

Each class can be given three permissions. **r** is read, **w** is write and **x** is execute. A dash in the place of a letter means that permission is not granted. What those letters allow depends on whether the item is a file or a directory, and Lesson 4 covers directories. For a regular file, `r` lets you read the contents, `w` lets you change them and `x` lets you run the file as a program.

### Reading the ten characters

Run a long listing of a file that belongs to a finance team on a shared server:

```bash
ls -l /srv/finance/budget.xlsx
```

The line it prints looks like this:

```
-rw-rw---- 1 alice finance 48213 Dec 14 09:30 /srv/finance/budget.xlsx
```

The first column is the permission string. Split it into four parts. The first character is the file type: `-` for a regular file, `d` for a directory and `l` for a symbolic link. The next three characters, `rw-`, are the owner's permissions. The three after those, `rw-`, belong to the group. The last three, `---`, belong to other. After the string come the link count, the owner (`alice`), the group (`finance`), the size in bytes, the date and the name.

Read it aloud: Alice can read and write the file, members of `finance` can read and write it, and nobody else can do anything with it. Now compare `-rwxr-x---` on a program: the owner can read, write and run it, the group can read and run it, and other has nothing. The pattern of dashes tells you the whole story once you know the positions.

### How Linux decides which class applies

When a process tries to open a file, the kernel checks the classes in a fixed order and stops at the first match. If the user running the process is the file's owner, the owner permissions apply and nothing else is looked at. If not, but the user belongs to the file's group, the group permissions apply. Only if neither is true do the other permissions apply.

This order has a consequence that surprises people. Suppose Alice owns a file with mode `---rw-rw-`. The group and other have access, but Alice, the owner, has none. Alice is refused, because the system matches her as the owner first and the owner permissions are empty. Being in the group does not rescue her.

The superuser account, `root`, is the exception. It bypasses read and write checks on almost everything. The one limit is that even root cannot run a regular file as a program unless at least one `x` bit is set. That is why testing as root proves nothing about whether an ordinary user can reach a file, a point you will see again in Lesson 5.

### Finding the numbers behind the names

`ls -l` prints names, but the system stores numbers: a **UID** for each user and a **GID** for each group. `ls -ln` prints the numbers, which helps when a file belongs to an account that no longer exists and so shows only a number. `stat` prints everything the system knows about a file, including the mode in octal form, which you meet in the next lesson. The option `-c` lets you choose the fields:

```bash
stat -c '%A %a %U:%G %n' /etc/passwd
```

This prints the permission string, the octal mode, the owner and group, and the name, for example `-rw-r--r-- 644 root:root /etc/passwd`. The command `id` shows which groups your own account belongs to, and you need that to decide which class applies to you.

### In practice

- A user reports they cannot open a file. Start by listing it, and then check who they are:

```bash
ls -l /etc/passwd /etc/shadow /usr/bin/passwd
```

Comparing the three lines is instructive. `/etc/passwd` is readable by everyone because programs need user names. `/etc/shadow`, which holds password hashes, is not. `/usr/bin/passwd` shows an `s` where the owner's `x` would be, a special bit covered in Lesson 4.
- Show a file's mode in both forms plus its owner and group:

```bash
stat -c '%A %a %U:%G %n' /etc/passwd
```

- Check what your own account can do with a path. `id` lists your groups, and `ls -ld` shows the directory itself rather than its contents:

```bash
id
ls -ld /srv/finance
```

If `finance` appears in your groups and the directory's group column says `finance`, the group permissions apply to you.

### Common mistakes

- Reading the owner and other columns the wrong way round. The order is always owner, group, other.
- Assuming that being in the group helps if you are also the owner. Owner permissions win, even when they are stricter.
- Forgetting that `ls -l` on a directory lists its contents. Use `ls -ld` to see the directory itself.

### Key ideas

- Every file has an owner and a group, and permissions are set for three classes: user (owner), group and other.
- The three permissions are read (`r`), write (`w`) and execute (`x`), and a dash means not granted.
- In a string like `-rwxr-x---`, the first character is the type, followed by owner, group and other triplets.
- The kernel applies only the first class that matches: owner, then group, then other.
- Root bypasses most checks, so testing as root proves nothing.
- `ls -ln` shows numeric IDs and `stat` shows the octal mode.

### Key terms

- **Owner**: the user who owns the file.
- **Group**: the group assigned to the file.
- **Other**: everyone who is neither the owner nor in the group.
- **Mode**: the set of permission bits on a file.
- **stat**: a command that shows detailed file information, including the mode.

## Lesson 2: Changing modes with chmod: symbolic and octal

Knowing how to read a permission string is half the job. The other half is changing it, because most tickets end with "make this readable by the team" or "stop everyone else seeing this". The command for that is `chmod`, short for change mode. It accepts two different notations, and you will meet both in documentation and on the job. This lesson teaches both, explains the arithmetic behind the octal form, and shows the safe way to change a whole tree. By the end you can set any permission you want and predict the result before you press Enter.

### Symbolic mode: say what you want to change

Symbolic mode reads almost like a sentence. It has three parts: who, an operator and which permissions. The "who" is any of `u`, `g`, `o` or `a`. The operator is `+` to add, `-` to remove or `=` to set exactly. The permissions are the letters `r`, `w` and `x`. So `chmod g+w report.csv` means "for the group, add write". `chmod o-rwx report.csv` means "for other, remove everything". `chmod u=rw,go=r report.csv` means "owner gets exactly read and write, group and other get exactly read", with commas separating several changes.

The key property of symbolic mode is that it changes only what you name. If the file is `rwxr-x---` and you run `chmod g+w`, the owner and other bits stay exactly as they were. That makes symbolic mode the right choice for small adjustments, and it is hard to damage a file by mistake.

### Octal mode: one number for everything

Octal mode sets all nine bits at once using three digits, one per class in the order owner, group, other. Each digit is the sum of the permissions it grants: read counts 4, write counts 2 and execute counts 1. So `rwx` is 4+2+1 = 7, `rw-` is 4+2 = 6, `r-x` is 4+1 = 5, `r--` is 4, and `---` is 0.

Put the digits side by side and `750` reads as owner `rwx`, group `r-x`, other `---`. Two values cover most of what you do day to day. `644` means the owner can read and write, and everyone else can only read. That is the usual mode for ordinary files. `755` means the owner has full control and everyone else can read and run, which suits programs and directories. A mode for private files is `600`, and a team file that the group may edit is `660`.

Because octal replaces all nine bits, it is exact but blunt. If you only meant to add write for the group and type `chmod 660`, you also remove any execute bits the file had. Choose symbolic mode to nudge a mode and octal when you know the whole result you want.

### Changing a whole tree safely

The option `-R` makes `chmod` work recursively, on a directory and everything below it. It applies the same change to files and directories alike, and that is usually a mistake, because directories need an execute bit to be entered while plain files usually should not have one. Running `chmod -R 644` on a project tree removes `x` from every directory, and nobody can enter them any more.

The capital `X` solves this. In symbolic mode, `X` means "execute, but only for directories and for files that already have an execute bit for someone". So

```bash
chmod -R g+rX /srv/projects
```

gives the group read access to everything and lets it enter directories, without turning plain documents into programs. Double-check the path before you press Enter with `-R`, because a stray space or a lone `/` makes it act on far more than you intended.

### A worked example

Take a file `budget.xlsx` with mode `640`, which is `rw-r-----`. Your manager asks that the group be able to edit it. In symbolic mode you run `chmod g+w budget.xlsx`, and the mode becomes `660`, `rw-rw----`, because only the group triplet changed. In octal you would have to restate every digit, `chmod 660 budget.xlsx`. Both reach the same result, but if the file had also carried an execute bit for the owner, the octal command would have removed it, while the symbolic one would have left it alone. Whenever you are unsure what a file currently has, run `ls -l` or `stat` first, make the smallest change that does the job and run `ls -l` again to confirm it.

### Who may run chmod, and the umask

Only the file's owner and root can change its mode. A user cannot `chmod` somebody else's file, even if that file is readable.

New files do not appear with arbitrary modes. They start from a default controlled by the **umask**, a mask that removes permissions from the starting point. A new file starts from `666` and a new directory from `777`, and the umask subtracts bits. With the common umask `022`, write is removed for group and other, so new files come out as `644` and new directories as `755`. With `002`, only write for other is removed, giving `664` and `775`, which suits teams. Type `umask` to see yours.

### In practice

- You wrote a backup script and must be able to run it. Add execute for yourself only, or set the whole mode:

```bash
chmod u+x backup.sh
chmod 755 backup.sh
```

The first changes only the owner's execute bit. The second sets the mode to `rwxr-xr-x` and lets other users run it too.
- A spreadsheet has leaked read access to everybody. Remove all access for other users and keep everything else:

```bash
chmod o-rwx report.csv
```

- Open up a project tree to the group without making documents executable:

```bash
chmod -R g+rX /srv/projects
```

- Check your umask and see its effect on a new file. If the umask is `022`, the listing shows `-rw-r--r--`:

```bash
umask
touch newfile && ls -l newfile
```

### Common mistakes

- Running `chmod 777` to fix a permissions error. It gives everyone full access and hides the real problem.
- Using `chmod -R 644` on a directory tree. Directories lose their execute bit and become impossible to enter.
- Mixing up octal digits, such as typing `chmod 077` and locking out the owner.
- Using `chmod -R` on the wrong path, for example a path with a stray space or a lone `/`.

### Key ideas

- `chmod` changes a file's mode. Only the owner or root may run it on a file.
- Symbolic mode names who (`u`, `g`, `o`, `a`), an operator (`+`, `-`, `=`) and permissions, and changes only what you name.
- Octal mode adds read 4, write 2 and execute 1 per class and sets all nine bits at once. `644` and `755` are the common values.
- `chmod -R g+rX dir` opens a tree safely, because `X` sets execute only on directories and already executable files.
- The umask removes bits from `666` for files and `777` for directories, so `022` gives `644` and `755`.

### Key terms

- **chmod**: the command that changes a file's mode.
- **Symbolic mode**: notation such as `u+x` or `go-w`.
- **Octal mode**: notation using digits such as `750`.
- **umask**: the setting that determines the default mode of new files.
- **Execute bit**: the permission that allows running a file or entering a directory.

## Lesson 3: Ownership with chown and chgrp

Permissions describe what each class may do. Ownership decides who is in each class, and when you move a file between people or teams you change ownership, not just permissions. Think of a department folder that was created by an employee who has since left, or a website whose files were unpacked by an administrator and now cannot be written by the web server. This lesson teaches `chown` and `chgrp`, the rules about who may use them, and the habits that keep ownership manageable. By the end you can give a file or tree to the right user and group and find files whose ownership is wrong.

### Changing owner and group

`chown` changes the owner of a file, and optionally its group. The notation uses a colon between the two names. Using the finance folder as the example:

```bash
sudo chown alice:finance /srv/finance/budget.xlsx
```

sets the owner to `alice` and the group to `finance`. If you give only a user, as in `chown alice file`, only the owner changes. If you write a colon and a group with nothing before it, as in `chown :finance file`, only the group changes. You may see an older form with a dot, `alice.finance`, in old scripts. The current documentation describes only the colon, so use the colon and do not rely on the dot.

`chgrp` is the simpler command that changes only the group:

```bash
sudo chgrp finance /srv/finance/budget.xlsx
```

Two options are worth knowing. `-R` applies the change to a directory and everything inside it. By default `chown -R` does not follow symbolic links into other places, which is a sensible protection. `--reference=otherfile` copies the owner and group of another file, useful when you want a new file to match an existing one without remembering the names.

### Who is allowed to change ownership

The rules are strict, and knowing them explains many "operation not permitted" messages. Only root can change a file's owner. A normal user cannot give a file away, even one they own. This stops people from dodging disk quotas or planting files that look as if another user made them. A file's owner may change the group, but only to a group the owner is a member of. Everything else needs `sudo` or a root shell. When the owner or group of an executable file is changed, Linux also clears its setuid and setgid bits (the special bits Lesson 4 explains), so an ownership change cannot be used to pass privileges along. If you see "Operation not permitted", the first thing to ask is whether the command needed root.

### Use groups to manage people, not files

The best habit in permission design is to put people into a group and give the group, not individual users, access to the resource. Suppose three accountants need the finance share. If you set each file's owner to a particular accountant, then a new hire means editing every file. If instead the folder belongs to the `finance` group, a new hire is added to the group with one command and every file is covered at once. When someone leaves, you remove them from the group, not from hundreds of files.

For this to work, a file's group must be the right one, and that is where mistakes begin. Files created by root belong to root. Copying a site into place as root, or unpacking an archive that records `root` as the owner, leaves the web site's files owned by `root`, so the web server, running as another account, cannot write to them. (GNU `tar` run as root restores the owners stored in the archive, so check the result rather than assuming either way.) The fix is a recursive `chown` to the account the service uses.

### Finding files with wrong ownership

When ownership has drifted, `find` locates the problem files. To list files in a tree belonging to a user who has left:

```bash
sudo find /srv -user olduser
```

To list files in the finance tree that do not belong to the finance group, use `!` to negate the test:

```bash
sudo find /srv/finance ! -group finance
```

If a deleted account's files show only a number as the owner, that number is the UID of an account that no longer exists. `find -nouser` lists such orphaned files. Decide who should own them before you change anything.

### Ownership and the people who use it

Ownership interacts with the three classes from Lesson 1. When you change a file's owner from Alice to Ravi, the owner permissions follow the file: Ravi now gets what the owner triplet grants, and Alice drops into the group or other class and gets whatever those classes grant, which may be nothing. Always check the mode after a `chown`, because a file that was `600` and now belongs to someone else has just locked its previous owner out.

For the same reason, think about both halves when you restore a backup or move data between servers. The numbers stored on disk are UIDs and GIDs, not names. If the new server numbers its users differently, `alice` may be UID 1001 on one machine and UID 1002 on another, and files arrive owned by the wrong person. The `ls -ln` listing shows the numbers so you can see this, and a recursive `chown` by name puts it right.

### In practice

- A budget file was copied in by an administrator. Set owner and group together, then check:

```bash
sudo chown alice:finance /srv/finance/budget.xlsx
ls -l /srv/finance/budget.xlsx
```

- A team folder has the wrong group on everything inside it. Change only the group, recursively:

```bash
sudo chgrp -R finance /srv/finance
```

- Audit a tree for files that are not in the intended group:

```bash
sudo find /srv/finance ! -group finance
```

- A site was unpacked as root and the web server cannot write to it. The user name depends on the distribution: `www-data` on Debian and Ubuntu, `apache` or `nginx` on Red Hat family systems. Check with `ps` which account your web server uses before you run this:

```bash
sudo chown -R www-data:www-data /var/www/site
```

### Common mistakes

- Using a dot instead of a colon between user and group in scripts. Only the colon form is documented. Use a colon.
- Running `chown -R` with a path that is too high, such as `/` or `/home`, and changing ownership of everything.
- Trying to give away a file as a normal user. Only root can change the owner.
- Naming the web server user wrongly. It is `www-data` on Debian and Ubuntu, `apache` or `nginx` on Red Hat family systems.

### Key ideas

- `chown user:group file` sets both owner and group. A bare user sets only the owner, and `:group` sets only the group. `chgrp` changes the group alone.
- Only root can change an owner. A file's owner can change its group only to a group the owner belongs to.
- `-R` applies a change recursively, and `--reference` copies ownership from another file.
- Give access to a group and put people in the group, so joining and leaving is one change.
- Files copied in as root belong to root, so check and fix the owner after copying or unpacking.
- `find -user`, `find ! -group` and `find -nouser` locate files with wrong ownership.

### Key terms

- **chown**: the command that changes owner and group.
- **chgrp**: the command that changes the group.
- **Recursive**: applied to a directory and everything inside it.
- **Reference file**: a file whose ownership or mode is copied with `--reference`.
- **root**: the superuser, the only account that can give files to other users.

## Lesson 4: How permissions differ for files and directories

The letters `r`, `w` and `x` mean different things on a directory than on a file, and the difference explains a large share of real tickets: "I can see the file name but I cannot open it", "I cannot delete my own file", "the new files in our shared folder belong to the wrong group". A directory is just a list of names, and permissions on it control who may see that list, change it and pass through it. This lesson covers those meanings and then three special bits, setgid, sticky and setuid, that change how permissions behave. By the end you can predict what a user can do in a directory and fix a path that blocks access.

### What r, w and x mean on a directory

Think of a directory as a notice board with the names of the files pinned to it. The permissions apply to the board, not to the files.

On a directory, `r` lets you read the board: you may list the names inside. `x` lets you pass through the directory, which Linux calls traversing it. Without `x` you cannot reach anything inside, even if you know its exact name and have full permission on the file. `w` lets you change the board: create new files, delete files and rename them. To make changes, `w` is not enough on its own: you need `w` and `x` together.

Combinations behave in ways worth remembering. A directory with `r` but no `x` lets you see the names, but any attempt to open or inspect the files fails, so `ls` complains about each entry. A directory with `x` but no `r` lets you open a file whose name you already know but not list the contents. That second case is a deliberate trick for giving someone access to one named file only.

### The whole path matters

To open `/srv/finance/reports/q4.xlsx` you need `x` on `/`, on `/srv`, on `/srv/finance` and on `/srv/finance/reports`, and `r` on the file itself. A single missing `x` anywhere in the chain gives "Permission denied", and the file's own permissions look fine, which confuses people. The same logic applies to your home directory: if it is mode `700`, nobody else can reach anything below it, however open the files inside are. The command `namei -l` prints the permissions of every component of a path in one go:

```bash
namei -l /srv/finance/reports/q4.xlsx
```

The first line where your account lacks `x` is the culprit.

### Deleting a file is a directory permission

A common surprise follows from the notice board picture. Removing a file means removing its name from the directory, so it is controlled by `w` and `x` on the directory, and not by the file's own permissions. Someone with `w` and `x` on a directory can delete any file in it, even a file they cannot read, and can also rename it. The reverse holds too: a file you own and could write to cannot be deleted by you if the directory it sits in does not give you `w`. In a shared directory this is dangerous, and the sticky bit below addresses it.

### The three special bits

Beyond `rwx`, each file has three special bits. They appear in the permission string by replacing an `x`.

The **setgid** bit on a directory (`chmod g+s dir`) makes every new file and subdirectory created inside it inherit the directory's group instead of the creator's own primary group. It shows as an `s` in the group execute position. This is what makes shared team folders work, because everything created there belongs to the team's group, and Lesson 5 uses it.

The **sticky bit** on a directory (`chmod +t dir`) lets users create files freely but only delete or rename their own files, along with the directory's owner and root. It shows as a `t` in the other execute position. The `/tmp` directory is the usual example: everybody writes there and nobody can remove a stranger's files.

The **setuid** bit on a program makes it run with the identity of the file's owner and not of the user who started it. It shows as an `s` in the owner execute position. `/usr/bin/passwd` uses it: it is owned by root, so an ordinary user running it can update their own entry in the root-only password database. Setuid programs are powerful, so administrators audit them. Linux ignores the bit on shell scripts, and you should never try to use it that way.

In octal the special bits form a fourth digit at the front: setuid is 4, setgid is 2 and sticky is 1. So `chmod 2770 dir` means setgid plus `rwxrwx---`. If the underlying `x` is missing, the letter appears in capitals, such as `S` or `T`, a hint that the bit is set without the permission it normally goes with.

### In practice

- See the sticky bit on `/tmp` and the setuid bit on `passwd`. In the first listing look for a `t` at the end, in the second for an `s` in the owner column:

```bash
ls -ld /tmp
ls -l /usr/bin/passwd
```

- Users complain that they cannot open a report in a deep folder. Show the permissions along the path:

```bash
namei -l /srv/finance/reports/q4.xlsx
```

- Make files created in the finance share belong to its group, and check for the `s`:

```bash
sudo chmod g+s /srv/finance
ls -ld /srv/finance
```

- Prove for yourself that `x` controls entry. With mode `600` on the directory, `ls` lists the name but `cat` fails, and with `700` both work:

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

### Key ideas

- On a file, `r` reads, `w` changes and `x` runs. On a directory, `r` lists names, `x` allows entry, and `w` with `x` creates, deletes and renames entries.
- You need `x` on every directory in a path, and `namei -l` shows where it is missing.
- Deleting a file depends on the directory's permissions, not the file's.
- Setgid on a directory makes new files inherit its group, which is the key to shared folders.
- The sticky bit stops users deleting each other's files, and `/tmp` uses it.
- Setuid runs a program as its owner, as `passwd` does, and is ignored on shell scripts.
- Octal special bits are a leading digit: 4 setuid, 2 setgid, 1 sticky.

### Key terms

- **Setgid**: on a directory, makes new files inherit the directory's group.
- **Sticky bit**: restricts deleting files in a directory to their owners.
- **Setuid**: makes a program run with its owner's privileges.
- **Traverse**: enter a directory, which needs the `x` permission.
- **namei**: a command that shows permissions along every part of a path.

## Lesson 5: Designing permissions for a shared team directory

Imagine this ticket: "Create a folder for the finance team. Only finance may read or edit it. New hires should get access without us touching every file." Everything from the earlier lessons comes together here. A good shared folder gives one team full access, nobody else any, and keeps working as people join and leave. In this lesson you build one step by step, look at the design choices behind each step and learn how to test it properly. By the end you can create a team directory, fix an existing one and prove that it behaves correctly.

### The four-part recipe

The design has four parts. First, a group that represents the team. Second, a directory whose group is that group. Third, the mode `2770` on the directory: the leading `2` is setgid so that new files inherit the group, then `rwx` for the owner, `rwx` for the group and nothing for other. Fourth, the team's members added to the group.

Choose the owner with care. If the directory is owned by a person, their departure leaves it owned by an account that is disabled or deleted. An administrator account or `root` is steadier, with the team getting its access through the group. The commands below create the group and directory with `root` as owner:

```bash
sudo groupadd finance
sudo mkdir -p /srv/finance
sudo chown root:finance /srv/finance
sudo chmod 2770 /srv/finance
sudo usermod -aG finance ravi
```

`groupadd` creates the group. `usermod -aG finance ravi` appends Ravi to it, and the `-a` is essential: without it, `-G` replaces all of the user's supplementary groups. A user's group list is read at login, so Ravi must log out and in again, or start a new session, before the change takes effect.

### What the mode of new files will be

Setgid makes new files belong to `finance`, but it does not make them writable by the group. Their mode still comes from the creator's umask. With `022`, Ravi's new spreadsheet is `644`, the group can read but not edit it, and teammates complain. There are two ways to fix this. One is a team-friendly umask of `002` for the people who work in the folder, set in their shell profile. The other is a default ACL on the directory, covered below. Many teams do neither, then wonder why only the creator can edit a file. Decide deliberately which you want.

### Least privilege and readers

The principle of **least privilege** says to give people the smallest access that lets them do their work. If some people only need to read the finance folder, such as auditors, a second group for readers is cleaner than adding them to the editors' group. Standard mode bits have a single group slot, so a second group needs an **access control list**, or ACL. An ACL adds extra entries to a file or directory, each naming a user or group with its own permissions. `setfacl -m g:auditors:rx /srv/finance` gives the group `auditors` read and enter rights, and `getfacl /srv/finance` shows the result. If `ls -l` shows a `+` after the permission string, an ACL is present, a detail worth noticing when something behaves unexpectedly.

### Fixing a folder that already has files

If the directory already holds files, setting the mode on the top folder is not enough, because everything inside keeps its old group and mode. Fix them in a deliberate order: set the group on everything, then set modes separately for directories and files, since directories need `x` and `setgid` and files usually do not:

```bash
sudo chgrp -R finance /srv/finance
sudo find /srv/finance -type d -exec chmod 2770 {} +
sudo find /srv/finance -type f -exec chmod 660 {} +
```

`find -type d` selects directories only, and `-exec chmod ... {} +` runs `chmod` on batches of the results. Doing it in two passes matters because the mode that suits a directory, `2770`, would make every document executable if applied to files, and the mode that suits files, `660`, would remove the execute bit that directories need. Run the group change first so that nothing is left owned by the wrong team halfway through, and check a sample with `ls -l` before you tell the requester it is done.

### Test as the people it is meant for

A permissions design is not finished until you have proved it. Testing as root proves nothing, because root passes nearly every check. Test as one real member and as one outsider who must be refused. `sudo -u <name> <command>` runs a single command as another user:

```bash
sudo -u ravi touch /srv/finance/test.txt
sudo -u guest ls /srv/finance
```

The first should succeed and create a file owned by Ravi with group `finance`. The second should fail with "Permission denied". Check the group of the new file with `ls -l`: if it shows Ravi's private group, setgid is missing. A second test is worth doing: ask Ravi to create a file, then confirm a teammate in `finance` can edit it. That exercises the umask problem described earlier, which a single-user test never shows. Finally remove the test file and write down in the ticket what you changed and why, so the next administrator understands it.

### In practice

- Build the folder from scratch with the recipe above, then confirm its mode shows as `drwxrws---`:

```bash
ls -ld /srv/finance
```

- Retrofit an existing tree with the three commands above, then spot-check a file deep inside the tree with `namei -l`.
- Verify as a member and as an outsider, and look for ACL entries before you close the ticket:

```bash
getfacl /srv/finance
sudo rm /srv/finance/test.txt
```

### Common mistakes

- Testing only as root. Root can read almost everything, so the test proves nothing.
- Fixing the directory but not the files already inside, so old files stay readable by everyone.
- Adding a user to the group and expecting immediate access. They must log in again.
- Using `chmod -R 770` and making every file executable.

### Key ideas

- The recipe is a team group, that group on the directory, mode `2770` and the members added to the group.
- Own the directory with a stable account, not a person who may leave.
- Setgid gives new files the right group, but the umask decides whether the group can write them.
- Use least privilege, and use an ACL when a second group needs different access.
- Fix existing trees in order: group, then directory modes, then file modes.
- Test as a real member and as a refused outsider, never only as root.

### Key terms

- **Least privilege**: giving only the access needed.
- **2770**: setgid plus full access for owner and group, none for other.
- **ACL**: an access control list that adds extra per-user or per-group entries.
- **setfacl / getfacl**: the commands that set and show ACLs.
- **Verification**: testing access as the real users it is meant for.
