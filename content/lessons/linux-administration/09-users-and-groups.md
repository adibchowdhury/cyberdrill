# Module 9: Users and Groups

Every process on a Linux system runs as a user, and every file belongs to one. Controlling who can do what starts with managing accounts: creating them when people join, changing them when roles change, and locking them when people leave. In this module you learn how Linux identifies users and groups, where the account data is stored, and the commands administrators use every day to manage it. By the end you can onboard and offboard a staff member from the command line and verify the result.

## Lesson 1: How Linux identifies users: UIDs and GIDs

Imagine you are the new administrator at a small company, and a manager sends you a ticket: "Sam Lee starts Monday and needs access to the support team's files." To do that you must know what a Linux account actually is, how the system tells accounts apart and how it decides who owns a file. This lesson explains the numbers behind users and groups. By the end you can read the output of `id`, tell a system account from a person's account, and explain why a deleted user's files sometimes show a bare number.

### The kernel works with numbers, not names

When you log in as `alice`, it feels as if the system knows you by name. It does not. The kernel, the core of the operating system that module 1 introduced, identifies every user by a number called the **UID**, short for user ID. Every group has a number too, the **GID**, short for group ID. Names such as `alice` and `support` are labels for humans. Programs such as `ls` and `id` look the number up in a table and print the name next to it.

This matters because file ownership is stored on disk as numbers. When you create a file as `alice` (UID 1001), the file system records "owner 1001", not "owner alice". If you later rename the account, the file stays owned by 1001 and `ls` simply shows the new name. If you delete the account and 1001 no longer maps to any name, `ls -l` shows the bare number `1001` as the owner. That is the origin of the "files owned by a number" you will sometimes see.

### Regular accounts and system accounts

UID `0` is special. The account with UID 0 is **root**, the superuser, and the kernel lets it bypass nearly every permission check. The kernel looks at the number 0, not the name. If someone created another account with UID 0, it would be a second root, which is why you should never give an ordinary person UID 0.

Beyond root, accounts fall into two groups. **System accounts** exist to run programs. The web server nginx, the SSH server and the mail system each run as their own system account, so that if one of them is attacked, the attacker gets only that account's limited rights instead of everything. System accounts usually have no password and no interactive login. **Regular accounts** belong to people. The ranges are set in `/etc/login.defs`: on current Red Hat family and Debian family systems, regular users get UIDs from 1000 upward (`UID_MIN`), and system accounts use the numbers below that. Older Red Hat releases began regular users at 500, so you may meet that on an old server.

### Primary and supplementary groups

Every user has exactly one **primary group**. When the user creates a file, that group becomes the file's group owner. A user can also belong to any number of **supplementary groups**, which exist to grant shared access. If alice is in the group `support` and a directory is readable by `support`, she can read it without owning it. You will use this in the next module to share files safely.

Both Red Hat and Debian families use **user private groups** by default. When you create `alice`, the system also creates a group named `alice` with the same number and makes it her primary group. Her new files belong to a group that has only her in it, so a file is not shared with colleagues by accident. Sharing is then something you choose, by adding people to a shared group.

### Reading your identity with id

The command `id` prints who the system thinks you are. For our example user it might print `uid=1001(sam) gid=1001(sam) groups=1001(sam),2001(support)`. Read it from left to right: the user ID and name, the primary group ID and name, and then the full list of groups including the primary one. `id alice` shows another user's identity and `groups alice` prints just the group names. To see the numbers behind file ownership, `ls -ln` lists files with UIDs and GIDs instead of names.

Names and numbers can disagree between machines. If `sam` is UID 1001 on one server and UID 1005 on another, a file copied between them without translation is owned by a different person on the second server. Shared storage and backups are where this bites, which is why companies manage accounts centrally.

### In practice
- Show your own identity, including every group:

```bash
id
```

- Show another user's identity, and just their group names:

```bash
id alice
groups alice
```

- Check the UID range your system uses:

```bash
grep -E '^(UID_MIN|UID_MAX|SYS_UID_MIN|SYS_UID_MAX)' /etc/login.defs
```

- See the numbers behind file ownership by listing with `-n`:

```bash
ls -ln /etc/hostname
```

### Common mistakes
- Assuming the name is what matters. If a user is deleted but files remain, `ls -l` shows the bare number, and a new account that reuses that UID inherits those files.
- Giving an ordinary account UID 0. Any account with UID 0 is root, whatever its name.
- Forgetting that the same name can have different UIDs on different servers, which causes ownership problems on shared storage.

### Key ideas

- The kernel identifies users and groups by number: a **UID** for a user and a **GID** for a group. Names are labels. File ownership is stored as these numbers.
- UID `0` is root, whatever the account is called, so never give an ordinary account UID 0.
- **System accounts** run services, with low UIDs and no interactive login. **Regular accounts** belong to people, and start at UID 1000 on current systems (`UID_MIN` in `/etc/login.defs`).
- Every user has one **primary group**, which owns the files they create, and any number of **supplementary groups** for shared access.
- Both Red Hat and Debian families create a **user private group** with each new user.
- `id` shows a user's UID, GID and groups. `ls -ln` shows the numbers behind ownership.

### Key terms
- **UID**: the numeric ID of a user.
- **GID**: the numeric ID of a group.
- **Primary group**: the group that owns the files a user creates.
- **Supplementary group**: an extra group a user belongs to, used to grant shared access.
- **System account**: an account for a service rather than a person.

## Lesson 2: The account files: passwd, shadow, group

Your ticket says "alice cannot log in" and you suspect the account. Before you change anything, you need to look at the account and see what the system holds about it. Linux stores that data in a few plain text files under `/etc`. This lesson teaches the format of each one, so that you can read an account at a glance, tell a locked account from an active one and know why you must not edit these files carelessly. You will follow one account, `alice`, through all three files.

### Three files, one account

There are three main files. `/etc/passwd` lists accounts and their basic properties. `/etc/shadow` holds the password information. `/etc/group` lists groups and their members. Each has one line per entry, with fields separated by colons. Reading one is a matter of counting colons: the first field is always the name, and the position of each later field tells you what it means. The three files are linked by numbers and names, so a single account can be followed from one to the next, as the next sections do for alice.

### The passwd file

A line in `/etc/passwd` looks like this: `alice:x:1001:1001:Alice Moreno:/home/alice:/bin/bash`. It has seven fields, separated by colons. They are the login name, a password placeholder, the UID, the primary GID, a comment (usually the full name), the home directory and the login shell. The shell is the program that starts when alice logs in. For a service account it is often a program that refuses logins, as lesson 5 shows.

The `x` in the second field means "the password is not here, look in `/etc/shadow`". In early Unix the password hash was stored in this field. The trouble is that `/etc/passwd` has to be readable by every user, because programs such as `ls` read it to turn a UID into a name. Anyone could then copy the hashes and try to crack them. Moving the hashes into a separate file that only root can read removed that weakness.

### The shadow file

A line in `/etc/shadow` has nine fields: the name, the password hash, the date of the last password change, the minimum and maximum password age, the warning period, the inactivity period, the account expiry date and a reserved field. Dates are counted in days since 1 January 1970, so `20810` means a particular day in 2026 rather than a calendar date. The `chage -l` command, which you will use in lesson 3, translates them into readable dates.

The hash is a one-way scramble of the password. The system stores it instead of the password itself, and when you log in it scrambles what you typed and compares the results. The start of the hash names the algorithm: `$6$` means SHA-512, and `$y$` means yescrypt, a newer algorithm that the `crypt(5)` manual recommends for new hashes. If the field begins with `!` or `*`, no password can match, so password login is disabled. That is how locking works, and lesson 5 uses it.

Only root can read `/etc/shadow` (on some systems, also the `shadow` group). If it were world-readable, any user could copy the hashes and crack them offline at leisure.

### The group file

A line in `/etc/group` has four fields: the group name, a password placeholder you can ignore, the GID and a comma-separated list of members. For example, `support:x:2001:alice,sam`. One detail catches many people out: the member list holds only supplementary members. A user whose primary group is `support` is not listed there, because their membership is recorded by the GID in `/etc/passwd`. A group can therefore have members that its line does not show. To get the full picture for one group, check both the member list and which users have that GID as their primary group, or let `id` do the work for a single user.

### Looking things up the right way

You can read these files with `grep`, but there is a better tool: `getent`. It asks the system's configured sources for an entry, in the same way programs do. On a machine that also takes accounts from a company directory such as LDAP, those users are not in `/etc/passwd`, so `grep` would miss them while `getent passwd alice` finds them. Use `getent passwd name` or `getent group name` whenever you simply want to know about an account, and read the files directly when you want to see how the local data is stored.

### Why you should not edit the files by hand

You can edit these files with an ordinary text editor, but a single typo, such as a missing colon, can make the system misread every account that follows, and in the worst case lock everyone out. The commands in the next lessons update the files safely. If you really must edit by hand, use `vipw` for `/etc/passwd` and `vigr` for `/etc/group`. They lock the file so two people cannot change it at once, and they open your editor in the way module 7 described. Afterwards, `pwck` and `grpck` check the files for errors.

### In practice
- Look at one account in each file (the hash is long, so cut it for display):

```bash
grep '^alice:' /etc/passwd
sudo grep '^alice:' /etc/shadow | cut -d: -f1-2 | cut -c1-30
grep '^support:' /etc/group
```

- Look up an account by name or by number, whatever its source:

```bash
getent passwd alice
getent group 1001
```

- List only the login names and their shells:

```bash
cut -d: -f1,7 /etc/passwd
```

- Check the account files for formatting errors:

```bash
sudo pwck -r
sudo grpck -r
```

### Common mistakes
- Editing `/etc/passwd` with a normal editor. A typo can lock everyone out. If you must edit by hand, use `vipw` and `vigr`, which lock the file while you work.
- Making `/etc/shadow` world-readable. Anyone could then copy the hashes and crack them offline.
- Expecting the member list in `/etc/group` to include everyone in the group. It leaves out users whose primary group it is.

### Key ideas

- `/etc/passwd` has seven colon-separated fields: `name:x:UID:GID:comment:home:shell`. The `x` means the hash is in `/etc/shadow`.
- `/etc/passwd` must be readable by all, which is why hashes live in `/etc/shadow`, readable only by root.
- A `/etc/shadow` line has nine fields: name, hash, last change, minimum age, maximum age, warning, inactivity, expiry and a reserved field. Dates count days since 1 January 1970.
- The hash prefix names the algorithm: `$6$` is SHA-512 and `$y$` is yescrypt. A hash starting with `!` or `*` disables password login.
- `/etc/group` has four fields: `name:x:GID:members`. The member list leaves out users whose primary group it is.
- Use `getent` to look up accounts, since it also finds directory accounts. Use `vipw`, `vigr`, `pwck` and `grpck` for hand edits and checks.

### Key terms
- **/etc/passwd**: the file listing accounts and their basic properties.
- **/etc/shadow**: the protected file holding password hashes and ageing data.
- **/etc/group**: the file listing groups and their supplementary members.
- **Hash**: a one-way transformation of a password. The system stores this, not the password.
- **getent**: a command that queries account databases by name or ID.

## Lesson 3: Creating and modifying users with useradd and usermod

Sam Lee starts on Monday. You need to create an account with a home directory, a shell, the right groups and a password that Sam must change at first login. Two commands do nearly all of this work: `useradd` creates an account, and `usermod` changes one that exists. This lesson explains what each does behind the scenes, which options matter, and the one difference between distributions that trips up beginners.

### What useradd does

When you run `useradd`, it reads default settings, picks the next free UID, adds a line to `/etc/passwd` and `/etc/shadow`, creates a private group in `/etc/group`, and optionally creates the home directory. It reads its defaults from `/etc/default/useradd` and `/etc/login.defs`, and these differ between distributions, so the same bare command does different things on different systems.

The most important difference is the home directory. On Red Hat family systems, `useradd` creates one by default. On Debian and Ubuntu it does not unless you pass `-m`. A user with no home directory logs in and lands in `/` with nowhere to save files. The safe habit is to always pass `-m`, so the command behaves the same everywhere.

### The options you will use

A realistic command for Sam is `sudo useradd -m -s /bin/bash -c "Sam Lee" -G support sam`. Read it option by option. `-m` creates the home directory, `/home/sam`. `-s /bin/bash` sets the login shell, the program that starts when Sam logs in. `-c "Sam Lee"` stores a comment, normally the full name, which tools such as `getent passwd` show. `-G support` makes Sam a member of the supplementary group `support`. The final word, `sam`, is the login name.

Other options include `-g` to set a different primary group, `-u` to choose a specific UID (useful for matching IDs across servers) and `-d` to set a home path other than the default.

When a home directory is created, it is filled with copies of the files in `/etc/skel`, the **skeleton directory**. Anything you place in `/etc/skel` appears in every new user's home, which is a convenient way to give every new account the same starter settings, such as a standard `.bashrc`.

### Giving the account a password

A new account has no usable password, so nobody can log in to it with a password. Set one with `sudo passwd sam`, which asks you to type the password twice. You should not choose a password for another person and send it by email or chat. The better approach is to set a temporary one and force Sam to replace it at first login. `sudo passwd -e sam` expires the password immediately, so the system demands a new one at the next login. `chage -d 0 sam` has the same effect.

You can see an account's password ageing settings with `sudo chage -l sam`, which prints the dates of the last change and the expiry in readable form. The `chage` command also changes them, for instance setting a maximum age of 90 days with `-M 90`.

### Changing an account with usermod

People change roles, so accounts change too. `usermod` modifies an account that already exists, and its options mirror those of `useradd`. `-s` changes the shell, `-c` changes the comment, `-L` locks the account, `-U` unlocks it, and `-e` sets an expiry date. `-l` changes the login name, but think before using it. It renames the account, yet the home directory and the private group keep their old names unless you change those too. Never change the login name or UID of someone who is logged in. Changing a UID does not automatically update ownership of their files outside the home directory, so those files end up owned by a bare number.

The most dangerous option is `-G` on `usermod`, which replaces the whole list of supplementary groups. Lesson 4 explains the safe form, `-aG`.

### adduser on Debian and Ubuntu

Debian and Ubuntu also provide `adduser`, a friendlier command that asks questions, creates the home directory and sets the password in one go. It is good for typing by hand, but it is a Debian-family tool with its own behaviour and prompts, so do not assume it works the same on a Red Hat family server. Use `useradd` in scripts and instructions you share, since it is the same everywhere. A runbook that relies on `adduser` may behave differently or fail on a Red Hat server, and one that says bare `useradd` will leave Debian users without a home, so write the full command with `-m` in every procedure your team follows.

### In practice
- Create a user with a home directory, a Bash shell, a full name and membership of the `support` group:

```bash
sudo useradd -m -s /bin/bash -c "Sam Lee" -G support sam
```

- Set an initial password, then force a change at first login:

```bash
sudo passwd sam
sudo passwd -e sam
```

- Change the login shell, then confirm the result:

```bash
sudo usermod -s /bin/zsh sam
getent passwd sam
```

- See the password ageing settings for the account:

```bash
sudo chage -l sam
```

### Common mistakes
- Forgetting `-m` on Debian-family systems, leaving the user with no home directory.
- Using `-G` on `usermod` without `-a`. That replaces all supplementary groups instead of adding one. Lesson 4 covers this.
- Sending initial passwords by email or chat, and never forcing a change.
- Renaming a user with `usermod -l` and forgetting that the home directory and primary group keep their old names.

### Key ideas

- `useradd` creates an account from defaults in `/etc/default/useradd` and `/etc/login.defs`. Red Hat family systems create a home directory by default; Debian and Ubuntu need `-m`. Always pass `-m`.
- Key options: `-m` home, `-s` shell, `-c` comment, `-g` primary group, `-G` supplementary groups, `-u` UID, `-d` home path.
- A new account has no usable password. Set one with `passwd` and make the user change it with `passwd -e` or `chage -d 0`.
- New homes are filled from `/etc/skel`.
- `usermod` changes an account: `-s` shell, `-c` comment, `-l` name, `-L` lock, `-U` unlock, `-e` expiry.
- Do not change the name or UID of someone logged in. `useradd` suits scripts, while `adduser` is a Debian-family convenience.

### Key terms
- **useradd**: the command that creates an account.
- **usermod**: the command that modifies an account.
- **/etc/skel**: the template directory copied into new home directories.
- **chage**: the command that shows and changes password ageing.
- **Login shell**: the program started when the user logs in, such as `/bin/bash`.

## Lesson 4: Groups and group membership

Sam is in `support`, and now the manager asks you to add Sam to the `finance` group as well, without removing anything else. Groups are how you grant access to many people at once: you give the group access to a folder, and from then on you only manage who is in the group. This lesson covers creating groups, changing membership and the one option that can silently remove a user from every other group.

### Why groups are worth the trouble

Suppose the finance team of ten people needs a shared folder. You could give each person access one by one, and repeat that for every new folder and every new hire. Or you can create a group `finance`, give the group access to the folder once and add ten people to it. When someone joins or leaves, you change one membership instead of every folder. This pattern, access for groups and people in groups, is the foundation of permission management on Linux, and module 10 shows how to apply it to files.

### Creating and removing groups

`groupadd` creates a group: `sudo groupadd -g 2001 support` makes a group called `support` with GID 2001. Choosing the GID is optional, but it keeps the same number on different servers. `groupmod` changes a group, for example renaming it with `-n`. `groupdel` deletes one, but it refuses to delete a group that is some user's primary group, since that would leave the user with no valid group. Think before deleting a group even when it is allowed: files whose group is that GID will show a bare number afterwards.

### Adding a user to a group

The command you will use most is `usermod -aG`. `sudo usermod -aG support sam` appends the group `support` to Sam's supplementary groups. The `-a` (append) flag is essential. Without it, `usermod -G support sam` does not add the group, it replaces Sam's whole list with just `support`. If Sam was also in `wheel` or `sudo`, that access disappears without a warning. Many administrators have removed a colleague's administrator rights with this exact slip. The safe habit is to type `-aG` as one unit every time, never `-G` alone. After any membership change, run `id sam` and read the list; it takes two seconds and shows at once whether anything went missing. Whenever you use `-G` with `usermod`, check that `-a` is there.

`gpasswd` is an alternative that cannot make that mistake: `sudo gpasswd -a sam support` adds Sam, and `sudo gpasswd -d sam support` removes Sam from the group. To confirm a change, run `id sam`, which lists all of Sam's groups, or `getent group support`, which lists the members of the group.

### When the change takes effect

A group change does not reach sessions that are already running. The list of groups is read when a user logs in, and the processes of that login keep it until they end. If you add Sam to `finance` while Sam is logged in and Sam still cannot open the folder, the change is probably fine and Sam needs to log out and back in. This is the most common false alarm in group work. `newgrp group` starts a new shell with that group as the primary group, which is useful occasionally, but logging in again is the cleaner solution. For a remote user connected over SSH, ending the session and connecting again is enough. For a desktop user, the whole graphical session must end, which in practice often means logging out completely. It also helps to tell the user in advance, so that they do not report a fault that is only waiting for a new login.

### Administrator rights are a group, too

On most systems, the right to use `sudo` is controlled by membership of a particular group. On Red Hat family systems it is `wheel`. On Debian and Ubuntu it is `sudo`. Adding someone to that group, with `sudo usermod -aG sudo sam` on Debian, gives them full administrative power, so treat the command as seriously as handing over a key to the building. Check that the person has a real need for it, make sure the request is recorded in a ticket, and review the group's members from time to time with `getent group sudo` so that rights granted for one job do not stay forever. Module 12 explains how sudo uses these groups and how to give narrower rights.

### In practice
- Create a group with a fixed GID, then add a user to it without disturbing other groups:

```bash
sudo groupadd -g 2001 support
sudo usermod -aG support sam
```

- Do the same with `gpasswd`, and remove a member:

```bash
sudo gpasswd -a sam support
sudo gpasswd -d sam support
```

- Confirm the membership:

```bash
id sam
getent group support
```

- Give a user administrator rights on a Debian-family system:

```bash
sudo usermod -aG sudo sam
```

### Common mistakes
- Typing `usermod -G support sam` and wiping the user's other groups, including `wheel` or `sudo`.
- Testing a group change in the user's existing session and concluding it failed. Ask them to log in again.
- Granting `wheel` or `sudo` membership casually. It is full administrative access.
- Deleting a group while files still use its GID, leaving them owned by a bare number.

### Key ideas

- `groupadd` creates a group, `groupmod` changes it and `groupdel` deletes it. A group that is some user's primary group cannot be deleted.
- `usermod -aG group user` **appends** a supplementary group. Without `-a`, `-G` replaces the whole list and removes the user from every other group.
- `gpasswd -a user group` adds and `gpasswd -d user group` removes, with no risk of replacing the list.
- Group changes reach **new** login sessions only. The user must log out and in again.
- `newgrp group` starts a shell with another primary group.
- The group that grants `sudo` is `wheel` on Red Hat family systems and `sudo` on Debian and Ubuntu.
- `id` and `groups` show a user's groups; `getent group name` shows a group's members.

### Key terms
- **Supplementary group**: an additional group membership beyond the primary group.
- **groupadd**: the command that creates a group.
- **gpasswd**: the command that adds and removes group members.
- **wheel / sudo**: the group whose members may use `sudo` on Red Hat and Debian families.
- **newgrp**: a command that starts a shell with another primary group.

## Lesson 5: Locking, expiring and removing accounts

Sam's contract ends on Friday, or worse, Sam's password has been found in a data leak. Either way you must cut off access, quickly, and ideally in a way you can undo if the decision turns out to be wrong. The obvious command, `userdel`, is usually not the first step: it destroys data, and it does not undo anything. This lesson teaches the steps to take in order: lock, end, archive and only then delete.

### Locking blocks the password, and only the password

`sudo usermod -L sam`, or `sudo passwd -l sam`, locks the account by putting a `!` in front of the password hash in `/etc/shadow`. No typed password can match the changed hash, so password logins fail. Unlocking with `usermod -U` removes the `!` and restores the old password, so the lock is fully reversible.

But the lock only stops the password. Linux has other ways in. If Sam has an SSH public key in `~/.ssh/authorized_keys`, SSH can authenticate by that key and never look at the password. A scheduled job or service already running under Sam's name carries on working. A locked account that still has an SSH key is still open, and many administrators learn this the hard way.

### Expiring the account closes the other doors

To block logins that go through the normal account checks, set an expiry date in the past: `sudo chage -E 0 sam`, or equivalently `usermod -e 1 sam`. The account is then expired, and SSH honours that even when the user presents a key, as long as `sshd` has PAM enabled (`UsePAM yes`, which the default configuration on Ubuntu sets), because PAM performs the account checks for every kind of login. Combine the two steps, lock plus expiry, for a departing user. You can also remove the key lines from `authorized_keys` as an extra measure. To bring the account back, `usermod -U sam` and `chage -E -1 sam` (which means "never expires") undo both.

Another option is the login shell. Setting it to `nologin` (found at `/usr/sbin/nologin` on Debian and Ubuntu, and `/sbin/nologin` on Red Hat family systems) means interactive logins are refused with a polite message. That is what service accounts use. It stops a login but, unlike expiry, it does not stop other uses of the account.

### Ending what is already running

Locking does not log anyone out. If Sam is connected now, the session continues. `sudo pkill -u sam` ends all processes owned by that user, and on a systemd system `loginctl terminate-user sam` ends the user's sessions cleanly. Check cron jobs and services too, because a task scheduled under Sam's name will keep running after the account is locked and could keep touching company data. `sudo crontab -l -u sam` lists the user's scheduled jobs, and `ps -u sam` lists any processes still running under the name, so that you know what remains to stop or hand over to someone else. Make this a standard step in every leaver checklist, so it is not forgotten when you are in a hurry.

### Check state, then archive

`sudo passwd -S sam` prints a one-line summary, where the second field tells you whether the password is usable (`P`), locked (`L`) or empty (`NP`). Those are the letters on Debian and Ubuntu; other distributions may print different ones, so check `man passwd` on your system. `sudo chage -l sam` shows the expiry. Use both to confirm that your changes took effect, rather than assuming.

Before deleting anything, decide what the company needs from the account. A manager may need the files, and many organisations must keep records for a set time. Archive the home directory first, for example with `sudo tar -czf /root/sam-home.tar.gz /home/sam`.

### Deleting the account

`sudo userdel sam` removes the account from the files but leaves the home directory in place. `sudo userdel -r sam` also removes the home directory and the mail spool. Deletion is permanent. Do it last, and according to your company's retention policy rather than the day the person leaves.

After deleting, look for files that no longer have an owner: `sudo find / -xdev -nouser`. The `-xdev` option stays on one file system, so the search does not wander into mounted network drives, and `-nouser` finds files whose UID matches no account. To find files still owned by an account you plan to remove, use `find / -xdev -user sam`. Never give a new employee the old UID, because they would silently inherit every file the old account left behind. `useradd` normally picks a number higher than every existing user's, which avoids most reuse. But if you delete the account with the highest UID, the next new account can receive that same number, and a script that sets `-u` by hand can reuse any old one. So deal with the leftover files before you create the next account. If files must stay, change their owner to a manager or a shared account, and record who received them.

### In practice
- Lock a leaver completely: lock the password, expire the account and end their sessions:

```bash
sudo usermod -L sam
sudo chage -E 0 sam
sudo pkill -u sam
```

- Check the state of the account:

```bash
sudo passwd -S sam
sudo chage -l sam
```

- Archive the home directory before removal, then delete the account and its home:

```bash
sudo tar -czf /root/sam-home.tar.gz /home/sam
sudo userdel -r sam
```

- Look for orphaned files after a deletion:

```bash
sudo find / -xdev -nouser 2>/dev/null
```

### Common mistakes
- Believing `usermod -L` stops SSH key logins. It does not. Combine it with an expiry date or remove the key from `~/.ssh/authorized_keys`.
- Running `userdel -r` straight away and destroying data the company needed.
- Leaving a leaver's cron jobs or services running under their name.
- Deleting an account and reusing its UID for a new person, who then owns the old person's files.

### Key ideas

- `usermod -L user` (or `passwd -l`) puts `!` before the hash and blocks **password** login only. `usermod -U` undoes it.
- SSH keys, running processes and scheduled jobs still work for a locked account. Deal with each of them.
- An expiry date in the past (`chage -E 0 user` or `usermod -e 1 user`) blocks logins by every normal route, including SSH keys. `chage -E -1` removes it.
- A `nologin` shell refuses interactive logins and suits service accounts.
- End running sessions with `pkill -u user` or `loginctl terminate-user user`.
- `userdel user` keeps the home directory and `userdel -r user` deletes it. Lock first, archive, and delete later.
- `find / -xdev -nouser` finds orphaned files and `find / -xdev -user name` finds a user's files.

### Key terms
- **Lock**: disabling password login by prefixing the hash with `!`.
- **Account expiry**: a date after which the account refuses logins.
- **nologin**: a shell that refuses interactive logins.
- **userdel**: the command that removes an account.
- **Orphaned file**: a file whose owner UID no longer matches any account.
