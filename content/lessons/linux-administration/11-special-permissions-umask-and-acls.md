# Module 11: Special Permissions, umask and ACLs

The nine basic permission bits cover most situations, but real servers need more. Some programs must run with higher privileges than the person who starts them. Shared folders need to behave predictably. A single contractor may need access to one file without joining a group. In this module you learn the special bits (setuid, setgid and sticky), control the default mode of new files with `umask`, grant fine-grained access with POSIX ACLs, and audit a system for setuid files that should not be there. By the end you can explain why `passwd` works for ordinary users and find the files that could be abused.

## Lesson 1: setuid and setgid: what they do and risks

A user types `passwd` to change their own password. The program has to write the new password hash into `/etc/shadow`, a file that only root can modify, and yet the user is not root. How does the program manage it? The answer is a special permission bit, and it is also one of the most common routes attackers use to gain control of a Linux server. This lesson explains what setuid and setgid do, how to recognise them in a listing, and why every file that has them deserves attention. You should come away able to read `-rwsr-xr-x` and say what it allows.

### The problem: programs that need more than their user has

Module 10 taught that when you run a program, the process runs with your identity, so it can touch only what you could touch. That is a sound rule, but some jobs genuinely need more. Changing your password requires a write to `/etc/shadow`. Mounting a USB stick requires administrator rights. A rule that stops ordinary users doing these things would make the system unusable, and giving everyone root would make it unsafe.

Linux solves this with two permission bits on executable files. The **setuid** bit (set user ID) makes a program run with the identity of the file's owner instead of the person who started it. The **setgid** bit (set group ID) does the same for the file's group. The kernel keeps track of this using the process's **effective UID**, the user ID it checks when deciding whether an action is allowed. Normally it equals the real user's ID. With setuid, the effective UID becomes the owner's.

### How passwd uses it

Take `/usr/bin/passwd`. It is owned by root and has the setuid bit set. When the user `sam` runs it, the process starts with Sam as the real user but root as the effective user. So it can open `/etc/shadow` for writing. The program is written carefully to change only the line that belongs to the real user, and it refuses to do anything else. Sam gets one narrow piece of root's power, for a few seconds, through a program that was designed to limit what it does with it.

### Reading the bit in a listing

In a long listing, the setuid bit shows as an `s` where the owner's execute `x` would be: `-rwsr-xr-x`. Setgid shows as an `s` in the group's execute position: `-rwxr-sr-x`. A capital `S` means the special bit is set but the matching execute bit is not. The program cannot run as intended, which almost always means someone changed the mode carelessly.

In octal, the special bits form a fourth digit at the front: `4` is setuid, `2` is setgid and `1` is sticky (the next lesson). So `chmod 4755 file` sets setuid plus `rwxr-xr-x`. In symbolic form, `chmod u+s file` sets setuid and `chmod g+s file` sets setgid. `stat -c '%A %a %n' file` prints the symbolic and octal modes together.

### Why every setuid-root program is a risk

A setuid-root program is a door into root that anyone on the system can open. If the program has a bug, such as failing to check what it is given, an attacker may trick it into doing something it should not, and the damage happens as root. Attackers actively look for setuid programs for this reason. A server should therefore have a small, known set of them, such as `passwd`, `su`, `sudo` and `mount`, and each should come from a package you trust. Lesson 5 shows how to audit this.

Two rules protect you. First, Linux ignores setuid and setgid on interpreted scripts, such as shell scripts, because they are too easy to subvert. Do not try to use the bit on a script. If a script needs root for one job, use a narrow `sudo` rule, which module 12 teaches. Second, never set setuid root to make a permissions problem disappear. If a program fails with "permission denied", the right fix is the file's ownership or group, not a door into root.

### Switching setuid off where it is not needed

The `nosuid` mount option tells the system to ignore setuid and setgid bits on a whole file system. It is a good setting for places where users can put their own files, such as `/tmp`, removable media and upload areas. Even if an attacker manages to drop a setuid file there, it will run with no extra privileges. You set it per file system in `/etc/fstab`, for example by adding `nosuid` to the options of a separate `/tmp` mount, and it takes effect when the file system is mounted again. The setting costs nothing on a place that should never hold programs, so it is a cheap layer of defence that works even if you miss a file in an audit.

### Setgid on directories

The setgid bit has a second use that you will meet in practice. On a **directory**, it means that new files and subdirectories created inside get the directory's group instead of the creator's primary group. That keeps a team folder's files in the team's group. Without it, a file that Ana creates in `/srv/team` belongs to her private group, and her teammates cannot edit it however the folder is set up. On a directory, the bit shows as an `s` in the group execute position, for example `drwxrws---`, and you set it with `chmod g+s dir` or a leading `2` in the octal mode. Lesson 3 combines it with `umask` to build a shared folder.

### In practice
- Look at the setuid bit on a few common programs:

```bash
ls -l /usr/bin/passwd /usr/bin/sudo /usr/bin/mount
```

- Show the mode in octal and symbolic form:

```bash
stat -c '%A %a %U:%G %n' /usr/bin/passwd
```

- Set and remove setuid on a test copy, never on a system file:

```bash
cp /bin/true /tmp/testprog
chmod u+s /tmp/testprog && ls -l /tmp/testprog
chmod u-s /tmp/testprog
```

### Common mistakes
- Setting setuid on a script and expecting it to work. The kernel ignores it.
- Setting setuid root on a program to "make a permissions problem go away". Fix the ownership or group instead.
- Ignoring a capital `S`. It means the special bit has no effect and someone changed the mode carelessly.
- Running `chmod -R` with a numeric mode such as `755` and clearing special bits you needed. On regular files and on the sticky bit this happens silently; on directories GNU `chmod` keeps setuid and setgid unless you add a leading zero (`00755`).

### Key ideas

- On an executable, **setuid** makes the process run with the file owner's user ID, and **setgid** with the file's group ID.
- `/usr/bin/passwd` is owned by root with setuid set, so ordinary users can update `/etc/shadow` through a program designed to limit what it does.
- In `ls -l`, setuid is an `s` in the owner execute position, setgid an `s` in the group position. A capital `S` means the bit is set without execute.
- Octal: leading digit `4` setuid, `2` setgid, `1` sticky. `chmod u+s` and `chmod g+s` set them symbolically.
- Linux ignores setuid and setgid on interpreted scripts. Use a narrow `sudo` rule instead.
- Every setuid-root program is attack surface, so keep the set small and known.
- The `nosuid` mount option ignores the bits on a file system. On a directory, setgid makes new files inherit the directory's group.

### Key terms
- **setuid**: the bit that runs an executable as its owner.
- **setgid**: the bit that runs an executable as its group, or makes a directory pass its group to new files.
- **Effective UID**: the user ID the system uses to check a running process's permissions.
- **nosuid**: a mount option that disables setuid and setgid on a filesystem.
- **Attack surface**: the set of places where a flaw could be exploited.

## Lesson 2: The sticky bit and /tmp

A shared directory has a problem built into the permission model. Suppose a team of twenty people all need to drop files into one folder, so you give everyone write permission on it. Then one afternoon a colleague deletes another person's report. Nobody did anything unusual, because the permission model allowed it. The sticky bit is the fix, and it is the reason you can use `/tmp` on a busy server without other people removing your files. This lesson explains why the problem exists, what the sticky bit changes and how to set it up on a shared folder.

### Who can delete a file

Most people assume that the permissions on a file control whether it can be deleted. They do not. A directory is a list of names. To delete or rename a file you are changing that list, so the permissions that matter are the ones on the **directory**: you need `w` (write) and `x` (search) on it. If a directory is writable by a group and you are in that group, you may delete any file inside, including files owned by someone else and files you cannot even read. The file's own permissions, such as `r--------` on a colleague's private notes, make no difference.

That behaviour suits a team folder where everyone trusts everyone, but not a place where unrelated users store files, such as `/tmp`.

### What the sticky bit does

The **sticky bit**, set on a directory, adds a restriction: you may delete or rename an entry only if you own the entry, own the directory, or are root. Everybody can still create files in the directory, and everybody can still read or change a file they have permission for. They simply cannot remove files that belong to someone else. The name comes from old Unix, where the bit once meant "keep this program in memory". On directories, it has meant this restriction for a long time.

You can see it in `/tmp`. Run `ls -ld /tmp` and the mode is `drwxrwxrwt`. The final `t` in the position where `x` would be for others is the sticky bit. In octal the mode is `1777`: the leading `1` is the sticky bit and `777` gives everybody full access. A capital `T` would mean the sticky bit is set without execute permission for others. It is the same kind of warning as capital `S` for setuid.

### Setting it

You set the bit with `chmod +t dir` or `chmod 1777 dir`. For a drop box where all users may add files but not remove each other's, the commands are `sudo mkdir /srv/dropbox` and `sudo chmod 1777 /srv/dropbox`. Check the result with `ls -ld /srv/dropbox`, which should show `drwxrwxrwt`.

For a team folder, combine it with setgid: `sudo chmod 3770 /srv/team` gives the owner and group full access, nobody else any, new files in the team's group, and removal limited to owners. The leading `3` is `2` plus `1`.

### What the sticky bit does not do

The bit is narrow. It does not protect the contents of a file: if the file is writable by others, anyone with write access can still change what is inside it. It only controls removal and renaming. It also has no effect on root, who can delete anything, and it has no useful meaning on ordinary files on modern Linux, so there is no reason to set it on one. It is also worth knowing that the bit is not a lock. A user who owns a file in a sticky directory can still delete it, and a user with write access to a file can empty it. If you need to stop people from altering each other's files, the answer is stricter ownership and permissions on each file, with the sticky bit added to stop removal of the files themselves.

### Finding unprotected shared directories

A world-writable directory without the sticky bit is a common mistake and a real risk. You can search for them with `find / -xdev -type d -perm -0002 ! -perm -1000`. Read it piece by piece: `-type d` means directories, `-perm -0002` means the other-write bit is set, and `! -perm -1000` means the sticky bit is not set. `-xdev` stays on one file system and `2>/dev/null` hides permission errors. Every directory the command lists is somewhere any user could delete anyone's files, and each one needs either the sticky bit or tighter permissions.

### Where you meet it

You will find the sticky bit on `/tmp`, on `/var/tmp` (which holds temporary files for an unspecified, usually longer, time than `/tmp`), and on upload spools and scratch folders. Whenever more than one user needs to add files to the same place, ask whether they should also be able to delete each other's, and if not, set it. Do the same check when you inherit a server: list the world-writable directories with the search above and look at each one. Old servers often have shared folders that someone made `777` years ago to fix a problem and never revisited. Adding the sticky bit costs one command and does not stop anyone from adding files, so it rarely breaks anything.

### In practice
- Check `/tmp` and `/var/tmp`:

```bash
ls -ld /tmp /var/tmp
```

- Create a shared drop box where users can add files but not delete each other's:

```bash
sudo mkdir /srv/dropbox
sudo chmod 1777 /srv/dropbox
ls -ld /srv/dropbox
```

- Find world-writable directories that are missing the sticky bit:

```bash
find / -xdev -type d -perm -0002 ! -perm -1000 2>/dev/null
```

### Common mistakes
- Making a directory `777` without sticky. Any user can then delete anyone else's files.
- Expecting sticky to protect a file's contents. It protects against deletion and renaming only.
- Setting sticky on a file. It has no useful effect on modern Linux.
- Forgetting that root ignores the sticky bit.

### Key ideas

- Deleting or renaming a file is controlled by `w` and `x` on the **directory**, not by the file's own permissions.
- On a directory, the **sticky bit** allows removal or renaming only to the entry's owner, the directory's owner or root.
- `/tmp` is mode `1777` and shows as `drwxrwxrwt`. A capital `T` means sticky without execute for others.
- Set it with `chmod +t dir` or `chmod 1777 dir`. Combine it with setgid in `chmod 3770 /srv/team`.
- It controls removal and renaming only, not who can change a file's contents, and root ignores it.
- Use it on `/var/tmp`, upload spools and any shared directory where several users add files.

### Key terms
- **Sticky bit**: the directory bit that restricts deletion to owners and root.
- **World-writable**: writable by other, meaning every user.
- **Drop box**: a directory where users can add files but cannot remove others' files.
- **/tmp**: the shared temporary directory, mode `1777`.
- **Rename**: moving or renaming a file, controlled by the directory.

## Lesson 3: umask and default permissions

You create a file called `notes.txt` and find it is readable by your colleagues. A minute later you create another file in a different account and find it is private. Nothing in the commands differed. The cause is a setting called the umask, which decides the starting permissions of every new file and directory. Understanding it explains why files get the permissions they do, and it lets you choose that on purpose, for example for a shared team folder. This lesson shows how the umask works, how to read it and where to set it permanently.

### The problem: who decides the mode of a new file

Module 10 taught you to change permissions after the fact with `chmod`. But every file starts with some mode, and you did not choose it. When a program creates a file, it asks the kernel for a starting mode. For ordinary files it asks for `666` (`rw-rw-rw-`), and for directories `777` (`rwxrwxrwx`). Files do not ask for execute because most files are not programs, which is why a new text file is never executable.

If the kernel gave these modes as requested, every new file would be writable by everybody. The **umask** prevents that. It is a mask of permission bits to remove from every new file and directory.

### How the umask works

The umask is a three-digit octal number, and every bit that is set in it is removed from the requested mode. With the common umask `022`, the write bit is removed for group and others, so a new file becomes `644` (`rw-r--r--`) and a new directory `755` (`rwxr-xr-x`). With `027`, group loses write and others lose everything: files become `640` and directories `750`. With `077`, only the owner keeps access: files `600` and directories `700`.

People often describe the umask as subtraction, "666 minus 022", and for these common values the sums work. But it is a bit-by-bit removal, not arithmetic, so the subtraction idea breaks for unusual values. Remember the rule: the umask is the permissions to **remove**, never the permissions to grant. A larger number means a more private system, which feels backwards at first.

### Reading and changing it

Type `umask` to see the current value, for example `0022`. `umask -S` shows the permissions that remain, in symbolic form: `u=rwx,g=rx,o=rx`. To change it for the current shell, run `umask 077`, and from then on that shell and the programs it starts create private files.

The umask belongs to the shell or process and is passed to its children. It does not change other terminals, and it does not change cron jobs or services, which start with their own. Many beginners set it in one window and are surprised when a scheduled job creates files with the old value. If a problem seems to depend on who or what created a file, compare the umask in each context, for example by running `umask` inside the job or by looking at the `UMask=` line of the service.

You can see the effect safely in a subshell, which keeps the change local. `( umask 077; touch private.txt; mkdir private.d; ls -ld private.txt private.d )` creates a private file and directory, and the parentheses restore your umask when they end.

### What the default is, and where it comes from

The default differs between systems. Many use `022`. Systems that give every user a private group, as module 9 described, often use `002`, because the group then contains only that user, so group write is harmless. Never assume, check with `umask`.

To make a change permanent, set it where the system sets it. For one user, add the `umask` line to `~/.bashrc`. For all users, add a file in `/etc/profile.d/`, or use `UMASK` in `/etc/login.defs`. For a service managed by systemd, the unit file takes `UMask=0027` in its `[Service]` section, which affects only that service.

### The recipe for a shared team folder

A team folder needs files that the whole team can edit. The usual recipe has three parts. First, give the folder to a group with `chgrp`. Second, set the setgid bit on the directory so that new files inherit the team's group: `chmod 2770 /srv/team`. Third, make the users' umask `002`, so that new files are group-writable. Missing any of the three gives a folder where files belong to the wrong group or the team cannot edit each other's work. If a team member reports "I cannot edit Ana's file", look at the group and the mode of that file first, and then at the umask of the person who created it.

### In practice
- Show the current umask in both forms:

```bash
umask
umask -S
```

- See how the umask changes new files in a throwaway shell:

```bash
( umask 077; touch private.txt; mkdir private.d; ls -ld private.txt private.d )
( umask 002; touch shared.txt; mkdir shared.d; ls -ld shared.txt shared.d )
```

- Set a stricter umask for one service in a systemd unit file:

```ini
[Service]
UMask=0027
```

### Common mistakes
- Treating the umask as the permissions to grant. It is the permissions to remove.
- Expecting a new file to be executable. Use `chmod` for that.
- Changing the umask in one session and expecting it to apply to a cron job or a service. They have their own.
- Setting `umask 000` on a shared server. New files become writable by everyone.

### Key ideas

- Programs ask for `666` for files and `777` for directories. The kernel removes the bits set in the umask. Files never get execute from the umask.
- The umask is a mask, not a subtraction, though it looks like one: `022` gives files `644` and directories `755`, `027` gives `640` and `750`, and `077` gives `600` and `700`.
- `umask` shows the value and `umask -S` the symbolic form. The setting belongs to the shell or process and its children.
- Defaults differ: many systems use `022`, and user-private-group systems often use `002`. Check, never assume.
- Make it permanent in `~/.bashrc`, `/etc/profile.d/`, `UMASK` in `/etc/login.defs`, or `UMask=` in a systemd unit.
- A shared team folder needs the right group, the setgid bit on the directory and a group-friendly umask.

### Key terms
- **umask**: the mask of permission bits removed from new files and directories.
- **Default mode**: the mode a program asks for before the umask is applied.
- **User private group**: a group with the same name as a user, containing only that user.
- **/etc/login.defs**: the file that holds login defaults, including `UMASK`.
- **UMask=**: the systemd setting for a service's umask.

## Lesson 4: POSIX ACLs with getfacl and setfacl

A contractor, Priya, needs to read the finance budget spreadsheet for two weeks. The file belongs to the owner `ana` and the group `finance`. The ordinary permission model gives you three ways to let Priya in, and none is good: add her to `finance`, which opens every finance file to her, make the file readable by everyone, which opens it to the whole company, or change the owner, which breaks things. The right answer is to grant her access to that one file alone, and to take it away again when the two weeks end. POSIX **access control lists**, or ACLs, are how Linux does that. This lesson teaches how to read and set them, and the traps to avoid.

### What an ACL adds

A normal file has three kinds of permission holders: the owner, one group and everyone else. An ACL adds extra entries for **named users** and **named groups**. After you add an entry for Priya, the file has its usual owner, group and others, plus a rule that says "Priya may read". Nobody else's access changes. ACLs work on common file systems such as ext4 and XFS. The commands come from the `acl` package, which a minimal installation may not include, so install it if `getfacl` is missing.

### Reading and setting entries

`getfacl file` shows the full ACL. `setfacl -m u:priya:r /srv/finance/budget.xlsx` modifies the ACL, adding an entry for the user `priya` with read permission. The pattern is `-m` (modify), then a type letter, a name and the permissions. Use `u:` for a user and `g:` for a group, so `setfacl -m g:auditors:r file` gives a whole group read access. To remove one entry, run `setfacl -x u:priya file`, and `setfacl -b file` removes all the extended entries and returns the file to ordinary permissions.

A file with an ACL shows a `+` at the end of its mode in `ls -l`, as in `-rw-rw-r--+`. If you see it, the mode is not the whole story. Run `getfacl` before you decide a file is private.

### The mask

The trap that catches people is the **mask**. It sets the maximum permissions that named users, named groups and the owning group can have. Once a file has an ACL, the group digit shown by `ls -l` is the mask, not the group's permissions. Suppose Priya has `rw` but someone later runs `chmod g-w file`. That command lowers the mask, and Priya silently loses write access, even though her own entry still says `rw`. `getfacl` reveals this with a comment such as `#effective:r--`. Whenever an ACL does not behave as written, read the effective permissions.

### Default ACLs

Granting access to existing files does nothing for files created tomorrow. A **default ACL** is set on a directory and copied to everything created inside it. `setfacl -m d:g:auditors:rX /srv/finance` means that new files and subdirectories will give the group `auditors` read access. The capital `X` gives execute only to directories and to files that already have execute, which is what you want for read access to a tree. To change existing items as well, add `-R`, which applies the change recursively. A complete job therefore has two commands: one with `-R` for what exists and one with `d:` for what will exist.

### Keeping ACLs alive

ACLs are stored in extended attributes, and not every tool copies them. A backup or copy made with a tool that ignores ACLs silently drops them. Use `cp -a`, `rsync -A` or `tar --acls` when you move data. To record the ACLs of a tree before a risky change, use `getfacl -R`, and restore with `setfacl --restore`. This is also how you find out later what an ACL looked like before someone changed it, so keep the saved file with the ticket. If a restored backup does not have the `+` in its listings, the tool that made it has dropped the ACLs, and you should test your restore procedure before you need it.

### When to use them, and when not

ACLs are powerful, and they are easy to forget. An administrator who looks at the mode and the group sees nothing unusual, and the extra access stays for years. Many teams therefore prefer ordinary groups wherever a group will do, and keep ACLs for real exceptions such as Priya's file. When you do add one, write it in the ticket and set a date to remove it. Periodically list files that carry ACLs with `getfacl -R -s /srv | head`, or search for the `+` in listings, so that exceptions are visible. The `-s` option makes `getfacl` skip files that have only the basic permissions, so what is left is exactly the files that someone changed on purpose.

### In practice
- Give one user read and write access to one file, then confirm:

```bash
sudo setfacl -m u:alice:rw /srv/finance/budget.xlsx
getfacl /srv/finance/budget.xlsx
ls -l /srv/finance/budget.xlsx
```

- Give a group access to a directory and make new files inherit it:

```bash
sudo setfacl -R -m g:auditors:rX /srv/finance
sudo setfacl -m d:g:auditors:rX /srv/finance
getfacl /srv/finance
```

- Remove one entry, then all of them:

```bash
sudo setfacl -x u:alice /srv/finance/budget.xlsx
sudo setfacl -b /srv/finance/budget.xlsx
```

- Save ACLs before a change and restore them if needed:

```bash
cd /
sudo getfacl -R srv/finance > ~/finance-acl.txt
sudo setfacl --restore=$HOME/finance-acl.txt
```

`getfacl` strips the leading `/` from paths and saves them as `srv/finance/...`, so run both commands from `/`. The backup file lands in your home directory.

### Common mistakes
- Forgetting the default ACL, so new files do not get the access you granted to existing ones.
- Not noticing the mask limiting an entry. Check the `#effective:` comment.
- Missing the `+` in `ls -l` and thinking a file is private when an ACL grants access.
- Copying files with a tool that drops ACLs.
- Using ACLs where one group would do.

### Key ideas

- A POSIX ACL adds named user and named group entries, a **mask** and optional defaults to a file or directory.
- `getfacl file` shows the ACL. `setfacl -m u:name:perms file` or `-m g:name:perms` adds or changes an entry. `-x` removes one and `-b` removes all.
- A trailing `+` in `ls -l` means an ACL exists.
- The **mask** limits named users, named groups and the owning group. Once an ACL exists, the group digit in `ls -l` is the mask, and `getfacl` shows `#effective:`.
- **Default ACLs** (`d:`) on a directory apply to new items inside it. `-R` applies a change to existing items.
- Backups must keep ACLs: `cp -a`, `rsync -A`, `tar --acls`. Prefer groups over ACLs where a group will do.

### Key terms
- **ACL**: an access control list, extra permission entries on a file or directory.
- **getfacl / setfacl**: the commands that show and change ACLs.
- **Mask**: the entry that limits the effective permissions of named entries.
- **Default ACL**: the ACL a directory hands to new items inside it.
- **Effective permissions**: the permissions that actually apply after the mask.

## Lesson 5: Auditing for unexpected setuid files

You are asked to check whether a web server has been tampered with. An attacker who gains a foothold often wants to keep it, and one reliable way is to leave a copy of a shell with the setuid bit set and owned by root. Anyone who later runs it becomes root. The attacker needs only to hide it among thousands of files. Your defence is a routine audit that lists every file with the special bits and asks whether each one belongs there. This lesson teaches you how to search, how to judge what you find and how to repeat the check so that changes stand out.

### Finding files by their mode

The `find` command can match files by permission bits with its `-perm` test. `-perm -4000` matches files that have the setuid bit set, and any other bits besides. `-perm -2000` matches setgid. To match files with either, use `-perm /6000`, where the slash means "any of these bits". Combine these tests with others to keep the output useful: `-type f` limits the search to regular files, `-xdev` keeps `find` on one file system so it does not wander into network drives, and `2>/dev/null` hides permission errors. Run as root with `sudo`, so that every directory can be read.

A complete command is `sudo find / -xdev -type f \( -perm -4000 -o -perm -2000 \) -ls 2>/dev/null`. The backslashed parentheses group the two tests and `-o` means "or". The `-ls` action prints each match like `ls -l` would.

### Knowing what is normal

On a typical server, the list is short. You will see programs such as `passwd`, `su`, `sudo`, `mount`, `umount`, `chsh` and `newgrp`. The exact list differs between distributions and depends on the packages installed, so the first run teaches you what is normal for that server. Read each entry and ask what it does and whether you expected it. If a name is unfamiliar, `man name` or `dpkg -S` will tell you what it is for. Keep a copy of this first list, because it becomes your baseline later in the lesson. A server that has been in service for years will have more entries than a fresh install, so do not judge the number alone. What matters is that you can account for each one, and that you notice when a new name appears.

### Asking who owns a file

Every file that the package manager installed belongs to a package. On Debian and Ubuntu, `dpkg -S /usr/bin/passwd` names the package. On the Red Hat family, `rpm -qf /usr/bin/passwd` does. A setuid file that belongs to no package, or one that sits in `/tmp`, `/home` or `/var/www`, deserves close attention, because legitimate setuid programs live in system directories and arrive through packages. Search those places directly with `sudo find /tmp /home /var/www -type f -perm /6000`.

To confirm that a packaged file has not been modified, use `rpm -V package` on Red Hat family systems. On Debian and Ubuntu, the `debsums` tool does the same where it is installed. A changed checksum on a setuid program is a serious sign.

### Comparing with a baseline

A single audit tells you what exists today. What you really want to know is what changed. So save the list when the server is first built, a **baseline**, and compare against it later. The command `sudo find / -xdev -type f -perm /6000 2>/dev/null | sort > /root/suid-baseline.txt` makes the baseline, and running the same search piped through `diff` against that file shows new or missing entries. Anything new needs an explanation, such as a package update. Run the comparison on a schedule, and the check works without your attention.

### Related risks to check in the same pass

Setuid files are not the only dangerous modes. Files that anyone can write, listed with `find / -xdev -type f -perm -0002`, let any user alter a program or a configuration. Files without a valid owner, found with `-nouser -o -nogroup`, can result from deleted accounts, as module 9 showed. And file capabilities, the topic of the next lesson, can give a program root-like powers without any setuid bit. Check them with `getcap -r /`. Put together, these searches form a short routine you can run in a few minutes: setuid and setgid files, world-writable files and directories, orphaned files and capabilities. Run it on a schedule and keep the output, and a change that matters will stand out in the differences.

### Responding to a finding

If you find something that should not be there, do not rush. A harmless explanation, such as a package you forgot about, is common, and removing the setuid bit from a standard program such as `sudo` breaks logins. Check the package owner and the path first. If the file really is unneeded, remove the package. If you think it is malicious, preserve it as evidence, tell the security team and treat the machine as possibly compromised. Do not delete the file first, because the file, its timestamps and its owner are what an investigator needs. Record the output of `ls -l --time=ctime` and `stat` for it, and write down when you found it and where. Changing the file's contents, or even running it to see what it does, can destroy the evidence and may do real harm.

### In practice
- List setuid and setgid files on the root filesystem:

```bash
sudo find / -xdev -type f \( -perm -4000 -o -perm -2000 \) -ls 2>/dev/null
```

- Save a baseline and compare it later:

```bash
sudo find / -xdev -type f -perm /6000 2>/dev/null | sort > /root/suid-baseline.txt
sudo find / -xdev -type f -perm /6000 2>/dev/null | sort | diff /root/suid-baseline.txt -
```

- Ask which package owns a suspicious file:

```bash
dpkg -S /usr/bin/passwd      # Debian, Ubuntu
rpm -qf /usr/bin/passwd      # RHEL, Fedora
```

- Check for setuid files in places they should never be:

```bash
sudo find /tmp /home /var/www -type f -perm /6000 2>/dev/null
```

### Common mistakes
- Running the audit once and never again. The value is in the comparison over time.
- Removing setuid from a standard program such as `sudo` without checking, and breaking logins.
- Forgetting `-xdev` and scanning network mounts for hours.
- Treating every unknown file as malware, or every known name as safe. Check the package owner and the path.

### Key ideas

- `find -perm -4000` matches setuid, `-perm -2000` setgid and `-perm /6000` either. Add `-type f`, `-xdev`, and `2>/dev/null`, and run as root.
- Expect a short, known list: `passwd`, `su`, `sudo`, `mount`, `umount`, `chsh`, `newgrp`. It varies by system.
- Check ownership with `dpkg -S` or `rpm -qf`. A file in no package, or in `/tmp`, `/home` or `/var/www`, deserves attention.
- Verify packaged files with `rpm -V` or `debsums`.
- Save a **baseline** list and `diff` it later, so new entries stand out.
- Also look for world-writable files, files with no owner and file capabilities (`getcap -r /`).
- Remove a bit only if you know what depends on it; remove an unneeded package instead.

### Key terms
- **Baseline**: a saved known-good list to compare against later.
- **find -perm**: the test that matches files by permission bits.
- **Capabilities**: fine-grained privileges that can be given to a program instead of full root.
- **Package owner**: the package that installed a file, found with `dpkg -S` or `rpm -qf`.
- **Audit**: a planned check that the system matches what you expect.

## Lesson 6: File capabilities with getcap and setcap

A custom web service must listen on port 443. On Linux, only root may open ports below 1024. The quick fix is to run the whole service as root, but then a flaw in the service hands an attacker the whole machine. Setuid root is no better. What you want is to give the program exactly one of root's powers: the right to bind a low port. Linux capabilities make this possible. This lesson explains what capabilities are, how to give one to a program, how to audit them and why they are easy to lose.

### Root is a bundle of separate powers

For a long time Unix thought of power as all or nothing: you were root, or you were not. Linux splits root's power into around forty named pieces called **capabilities**. `CAP_NET_BIND_SERVICE` lets a process listen on a port below 1024. `CAP_NET_RAW` allows raw network sockets, which `ping` historically needed. `CAP_CHOWN` lets it change any file's owner. `CAP_DAC_OVERRIDE` lets it ignore file permission checks. The manual page `man 7 capabilities` lists them all. A process that has only `CAP_NET_BIND_SERVICE` can open port 443 and can do nothing else that root can.

### File capabilities

A **file capability** is stored on the executable itself, in an extended attribute called `security.capability`. When anyone starts that program, the new process receives those capabilities and no others. The bit setuid is not involved and the process does not become root. If the program is later hijacked, the attacker gets one narrow power instead of everything.

The commands are `setcap` and `getcap`. They come from the `libcap2-bin` package on Debian and Ubuntu, and `libcap` on the Red Hat family, and a minimal install may need it added. To let the service from our example listen on port 443, run `sudo setcap 'cap_net_bind_service=+ep' /usr/local/bin/inventory-api`, and check it with `getcap /usr/local/bin/inventory-api`.

### Reading the flags

The `+ep` part states how the capability applies. The letter `p` means **permitted**: the program is allowed to use the capability. The letter `e` means **effective**: it is switched on when the program starts. Without `e`, a program that does not know how to switch the capability on will still fail with "permission denied", which is a common confusion. A third flag, `i` for inheritable, is rarely needed. For a server that must bind a low port, `cap_net_bind_service=ep` is the usual form. Depending on the version of libcap, the output is written `=ep` or `+ep`, and both mean the same thing.

### What capabilities cannot do

They attach to compiled programs. A shell script or a Python script is run through an interpreter, and a capability on the script file has no effect, so do not use `setcap` on scripts. A file system mounted `nosuid` also ignores file capabilities, in the same way it ignores setuid. Programs written in a compiled language such as C, Go or Rust work well, since the kernel starts them directly and applies the capability when it does. A Go service binary is a typical case: it is a single static file, and one `setcap` command is enough to let it listen on port 443 without being run as root.

### Choosing the smallest one

Pick the narrowest capability that does the job. `CAP_SYS_ADMIN` is a catch-all that covers a huge range of operations, and giving it to a program is close to giving it root. Treat any request for it as a red flag. A long list of capabilities added "to make it work" is the same problem in smaller pieces.

For a service that systemd starts, a better place for the setting is the unit file, where `AmbientCapabilities=` grants capabilities and `CapabilityBoundingSet=` limits the ones the service can ever have. That keeps the decision in a configuration file that can be reviewed, instead of hidden on one binary.

### Capabilities are easy to lose

The attribute lives on the file. Writing to the file clears it. A plain `cp` makes a copy without it, and backups and archives drop it unless they keep extended attributes (`cp --preserve=xattr`, `rsync -X`, `tar --xattrs`). A package upgrade replaces the file and normally sets its capabilities again from the package, but a binary you built yourself loses its setting at every rebuild. Write down where each capability is set, or the service will break after the next deployment, and nobody will remember why it used to work.

### Auditing capabilities

Capabilities are the companion to the setuid audit in the previous lesson, because a file that quietly holds `cap_setuid` or `cap_dac_override` can be as dangerous as a setuid-root program. `getcap -r / 2>/dev/null` lists every file with a capability. Save it as a baseline and compare it later, as you did for setuid files. To see what a running process holds, `getpcaps` takes a process ID, and `/proc/<pid>/status` has a `CapEff` line, which `capsh --decode=<mask>` turns into names. This tells you what the process really has, which can differ from what the file says, for instance when systemd granted capabilities in the unit file. Checking both the file and the running process is how you answer the question "why can this program do that?" with evidence.

### In practice
- Let a custom web service listen on port 443 without running it as root:

```bash
sudo setcap 'cap_net_bind_service=+ep' /usr/local/bin/inventory-api
getcap /usr/local/bin/inventory-api
```

The output looks like `/usr/local/bin/inventory-api cap_net_bind_service=ep`. Depending on the version of libcap, it may print `cap_net_bind_service+ep` instead; both mean the same thing.

- Remove the capability when it is no longer needed:

```bash
sudo setcap -r /usr/local/bin/inventory-api
```

- Audit the whole system and save the result as a baseline, as you did for setuid files:

```bash
sudo getcap -r / 2>/dev/null | sort > /root/caps-baseline.txt
sudo getcap -r / 2>/dev/null | sort | diff /root/caps-baseline.txt -
```

- See what a running process actually holds:

```bash
getpcaps $(pidof inventory-api)
grep Cap /proc/$(pidof inventory-api)/status
```

`CapEff` in `/proc/<pid>/status` is the effective set, shown as a hexadecimal mask. `capsh --decode=<mask>` turns it into names.

- Check whether a capability survived a copy:

```bash
cp /usr/local/bin/inventory-api /tmp/inventory-api.copy
getcap /tmp/inventory-api.copy       # prints nothing: the capability was not copied
sudo cp --preserve=xattr /usr/local/bin/inventory-api /tmp/inventory-api.copy
```

### Common mistakes
- Giving a program `cap_sys_admin` or a long list of capabilities "to make it work" instead of finding the one it needs.
- Using `setcap` on a script and wondering why nothing changes.
- Forgetting the `e` flag, so the capability is permitted but never switched on and the program still fails with "permission denied".
- Losing the capability after a rebuild, restore or copy, and not having it written down anywhere.
- Auditing only setuid files and never looking at `getcap -r`.

### Key ideas

- The kernel splits root's powers into named **capabilities**, such as `CAP_NET_BIND_SERVICE`, `CAP_NET_RAW`, `CAP_CHOWN` and `CAP_DAC_OVERRIDE`. `man 7 capabilities` lists them.
- A **file capability** is stored in the `security.capability` attribute. The process gets those capabilities and nothing else, with no setuid bit and no full root.
- `setcap` sets them and `getcap` reads them, from `libcap2-bin` on Debian and Ubuntu and `libcap` on the Red Hat family.
- Flags: `p` permitted, `e` effective, `i` inheritable. `cap_net_bind_service=ep` suits a server on port 80 or 443.
- They work on compiled programs, not scripts, and `nosuid` mounts ignore them.
- Choose the narrowest capability. `CAP_SYS_ADMIN` is a red flag. For systemd services prefer `AmbientCapabilities=` and `CapabilityBoundingSet=`.
- Writing, copying or restoring a file can lose the attribute. Audit with `getcap -r /`.

### Key terms
- **Capability**: one named piece of root's power, such as `CAP_NET_BIND_SERVICE`.
- **File capability**: a capability stored on an executable file that its process receives when it runs.
- **Permitted / effective**: the capabilities a process may use, and the ones switched on now.
- **getcap / setcap**: the commands that read and set file capabilities.
- **security.capability**: the extended attribute that holds a file's capabilities.
