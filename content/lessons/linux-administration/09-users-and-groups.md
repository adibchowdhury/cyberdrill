# Module 9: Users and Groups

Every process on a Linux system runs as a user, and every file belongs to one. Controlling who can do what starts with managing accounts: creating them when people join, changing them when roles change, and locking them when people leave. In this module you learn how Linux identifies users and groups, where the account data is stored, and the commands administrators use every day to manage it. By the end you can onboard and offboard a staff member from the command line and verify the result.

## Lesson 1: How Linux identifies users: UIDs and GIDs

The kernel does not know names. It knows numbers. A name such as `alice` is a label that tools translate to and from a number.

### Key ideas
- A **UID** (user ID) is the number that identifies a user. A **GID** (group ID) is the number that identifies a group. File ownership is stored on disk as these numbers.
- UID `0` is `root`, the superuser. The kernel gives UID 0 full access, whatever the account is called.
- **System accounts** run services such as `sshd` or `nginx`. They normally have low UIDs and no interactive login. **Regular accounts** belong to people.
- The ranges are set in `/etc/login.defs`. On current Red Hat family and Debian family systems, regular users start at UID 1000 (`UID_MIN`) and system accounts use the range below that. Older Red Hat releases started regular users at 500.
- Every user has one **primary group**, which owns the files they create, and can belong to any number of **supplementary groups**.
- Both RHEL and Debian families use **user private groups** by default: creating `alice` also creates a group `alice` with the same number, so new files are not shared by accident.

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

### Key terms
- **UID**: the numeric ID of a user.
- **GID**: the numeric ID of a group.
- **Primary group**: the group that owns the files a user creates.
- **Supplementary group**: an extra group a user belongs to, used to grant shared access.
- **System account**: an account for a service rather than a person.

## Lesson 2: The account files: passwd, shadow, group

Account data lives in plain text files under `/etc`. Knowing their format lets you read an account at a glance and diagnose problems.

### Key ideas
- `/etc/passwd` has one line per user with seven colon-separated fields: `name:x:UID:GID:comment:home:shell`. The `x` means the password hash is stored in `/etc/shadow`.
- `/etc/passwd` must be readable by everyone, because programs need to turn UIDs into names. That is why password hashes were moved out of it.
- `/etc/shadow` holds the password hash and ageing data. It is readable only by root (and, on some systems, the `shadow` group).
- A `/etc/shadow` line has nine fields: name, hash, date of last change (days since 1 January 1970), minimum age, maximum age, warning period, inactivity period, account expiry date and a reserved field.
- The hash field shows the algorithm. `$6$` is SHA-512, and `$y$` is yescrypt, the default on recent Debian and Ubuntu releases. A hash starting with `!` or `*` means password login is disabled.
- `/etc/group` has four fields: `name:x:GID:member-list`. The member list shows only supplementary members, not users whose primary group it is.
- Use `getent` rather than reading the files directly. It asks the system's configured sources, so it also finds accounts from LDAP or similar directories.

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

### Key terms
- **/etc/passwd**: the file listing accounts and their basic properties.
- **/etc/shadow**: the protected file holding password hashes and ageing data.
- **/etc/group**: the file listing groups and their supplementary members.
- **Hash**: a one-way transformation of a password. The system stores this, not the password.
- **getent**: a command that queries account databases by name or ID.

## Lesson 3: Creating and modifying users with useradd and usermod

`useradd` creates accounts and `usermod` changes them. Both edit the account files and, when asked, the home directory.

### Key ideas
- `useradd` defaults come from `/etc/default/useradd` and `/etc/login.defs`. These differ between distributions. Red Hat family systems create a home directory by default. Debian and Ubuntu's `useradd` does not unless you pass `-m`, so always pass `-m` to be safe.
- Useful options: `-m` create the home directory, `-s` login shell, `-c` comment (usually the full name), `-g` primary group, `-G` supplementary groups, `-u` a specific UID, `-d` a home path.
- A new account has no usable password. Set one with `passwd`. To make the user choose their own at first login, expire it with `passwd -e` or `chage -d 0`.
- New home directories are filled from `/etc/skel`, so anything placed there appears in every new home.
- `usermod` changes an existing account: `-s` shell, `-c` comment, `-l` login name, `-L` lock, `-U` unlock, `-e` expiry date.
- Never change the login name or UID of someone who is logged in. Changing a UID does not automatically fix ownership of their files outside the home directory.
- Debian and Ubuntu also provide `adduser`, a friendlier interactive wrapper. Scripts should use `useradd`, which behaves the same on every distribution.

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

### Key terms
- **useradd**: the command that creates an account.
- **usermod**: the command that modifies an account.
- **/etc/skel**: the template directory copied into new home directories.
- **chage**: the command that shows and changes password ageing.
- **Login shell**: the program started when the user logs in, such as `/bin/bash`.

## Lesson 4: Groups and group membership

Groups let you grant access to many people at once. You give the group access to a resource and then manage who is in the group.

### Key ideas
- `groupadd` creates a group, `groupmod` changes it and `groupdel` deletes it. You cannot delete a group that is some user's primary group.
- `usermod -aG group user` **appends** a supplementary group. Without `-a`, `usermod -G` replaces the whole list and silently removes the user from every other group.
- `gpasswd -a user group` adds a user to a group and `gpasswd -d user group` removes one. These do not risk replacing the list.
- Group changes apply to **new** login sessions. A user who is already logged in must log out and in again to see the change.
- `newgrp group` starts a shell with a different primary group for that session.
- Administrator access is itself a group. On Red Hat family systems members of `wheel` can use `sudo`. On Debian and Ubuntu the group is `sudo`.
- `id` and `groups` show a user's groups. `getent group name` shows who is in a group.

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

### Key terms
- **Supplementary group**: an additional group membership beyond the primary group.
- **groupadd**: the command that creates a group.
- **gpasswd**: the command that adds and removes group members.
- **wheel / sudo**: the group whose members may use `sudo` on Red Hat and Debian families.
- **newgrp**: a command that starts a shell with another primary group.

## Lesson 5: Locking, expiring and removing accounts

When someone leaves or an account is compromised, you must cut off access quickly and in a way that can be undone. Deleting an account is not the first step.

### Key ideas
- `usermod -L user` (or `passwd -l user`) locks the account by putting `!` in front of the password hash. This blocks **password** login only.
- Other ways in may remain: SSH public keys, running processes, scheduled jobs. A leaver's access is not truly cut off until you deal with those too.
- To block all logins that go through the normal account checks, set an expiry date in the past: `usermod -e 1 user` or `chage -E 0 user`. SSH checks account expiry, even with a key.
- Setting the shell to `/usr/sbin/nologin` (path varies, `/sbin/nologin` on Red Hat family systems) refuses interactive logins and is used for service accounts.
- Kill the user's running sessions and processes with `pkill -u user`, or `loginctl terminate-user user` on systemd systems.
- `userdel user` removes the account, but keeps the home directory. `userdel -r user` also removes the home directory and mail spool. Deleting loses the data, so lock first, archive the files, and delete later according to policy.
- Find files left behind with `find / -xdev -nouser`, and files owned by the departed user with `find / -xdev -user name`.
- Unlock with `usermod -U` and clear expiry with `chage -E -1`.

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

### Key terms
- **Lock**: disabling password login by prefixing the hash with `!`.
- **Account expiry**: a date after which the account refuses logins.
- **nologin**: a shell that refuses interactive logins.
- **userdel**: the command that removes an account.
- **Orphaned file**: a file whose owner UID no longer matches any account.
