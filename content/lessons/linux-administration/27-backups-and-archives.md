# Module 27: Backups and Archives

A backup is only worth something if you can restore from it. This module follows one server, web01, and the machine that protects it, backup01. You learn how to plan backups, how to archive and compress files with `tar`, how to copy only what changed with `rsync`, how to send backups to another machine over SSH, and how to prove that a restore really works.

## Lesson 1: Backup strategy: full, incremental, 3-2-1

On Monday morning an employee deletes the folder holding the quarter's invoices, and on Tuesday a disk in web01 fails. Both are ordinary events, and both are survivable only if a copy of the data exists somewhere else and you can get it back quickly. A backup is that copy. The tool you pick matters less than the plan behind it, and a plan is a set of answers to a few questions: what must be protected, how much recent work you can afford to lose, how long you can wait for a restore, and where the copies live. By the end of this lesson you can describe the three kinds of backup, work out how often to run them, apply the 3-2-1 rule and decide what belongs in a backup at all.

{{visual:backup-copies-3-2-1}}

### Full, incremental and differential backups

A **full backup** copies everything you selected. It is the easiest to restore, because one backup holds all the data, but it takes the longest and uses the most space. If web01 holds 200 GB, every full backup moves 200 GB, even if only 1 GB changed that day.

An **incremental backup** copies only what changed since the previous backup of any kind. It is small and quick, which lets you run it often. The price is paid at restore time: you need the last full backup plus every incremental made after it, applied in order. If one of them is damaged or missing, everything after it is unusable.

A **differential backup** sits between the two. It copies what changed since the last full backup, so each one grows during the week but a restore needs only the full backup and the latest differential. A common pattern is a full backup on Sunday and incrementals on the other six days. Notice that the choice trades backup cost against restore effort.

### How often, and how fast: RPO and RTO

Two numbers turn a vague wish into a plan. The **recovery point objective**, **RPO**, is how much recent work you can afford to lose, measured in time. If the business says losing a day of invoices is acceptable, the RPO is 24 hours and a nightly backup meets it. If it says one hour, you must back up at least hourly. The **recovery time objective**, **RTO**, is how long a restore may take before the damage becomes serious. If the shop must be selling again within two hours, a backup that takes a day to restore is a failed plan, however carefully it was made.

Neither number is a technical decision. Ask the people who own the data, write the answers down, and let them drive the schedule and the choice of storage.

### The 3-2-1 rule

The best-known guideline for where to keep copies is the **3-2-1 rule**: keep three copies of your data, on two different kinds of storage, with one copy off site. The original counts as one copy, so you need two backups. Two kinds of storage guard against a failure that affects one kind, such as a bad batch of disks. One off-site copy survives a fire, theft or flood at the first location.

A backup stored on the same disk or even the same server as the original protects you only from a deleted file. It does not protect against disk failure, and it does not protect against ransomware, which encrypts everything the compromised machine can reach, including attached backup disks and mounted shares. Keep at least one copy that a compromised web01 cannot write to or delete.

### What to back up, and what not to

You do not need to copy the whole disk. Focus on what you cannot rebuild: users' files in `/home`, configuration in `/etc`, application data usually under `/var/lib` or `/srv`, and database dumps. Programs you can reinstall do not need backing up, but keep a list of what was installed so you can rebuild the same set.

Databases need special care. A running database keeps data in memory and changes its files constantly, so copying those files in the middle of a write can produce a backup that cannot be opened. Use the database's own dump tool, or take a filesystem snapshot, such as a logical volume snapshot, and back up the snapshot. Finally, set a **retention** period, for example seven daily copies and four weekly ones. Without it the backup disk fills up and backups quietly start failing.

### In practice

- You are asked to propose a backup plan for web01. Write the plan down before building anything: what is backed up, how often, where it goes, how long it is kept and who performs a restore.
- Save a list of installed packages alongside the data:

```bash
dpkg --get-selections > /backup/packages.txt   # Debian and Ubuntu
rpm -qa > /backup/packages.txt                 # RHEL family
```

- Check how much data you must protect and judge how fast it changes:

```bash
du -sh /home /etc /var/lib
```

If `/var/lib` is 150 GB, you know a nightly full copy of everything is expensive, and an incremental scheme is worth the extra complexity.

### Common mistakes

- Keeping the only backup on the same machine.
- Never defining how much data loss is acceptable.
- Backing up a running database by copying its files.
- No retention rule, so the backup disk fills and backups start failing.

### Key ideas

- A full backup copies everything, an incremental copies changes since the last backup, and a differential copies changes since the last full one. Incrementals are small but need a chain to restore.
- RPO is the acceptable data loss and sets the frequency. RTO is the acceptable restore time.
- The 3-2-1 rule means three copies, two kinds of storage, one off site, with one copy out of reach of a compromised server.
- Back up what you cannot rebuild, use dumps or snapshots for databases, and set a retention period.

### Key terms

- **Full backup**: a copy of all selected data.
- **Incremental backup**: a copy of changes since the last backup.
- **Differential backup**: a copy of changes since the last full backup.
- **RPO and RTO**: the acceptable data loss and recovery time.
- **3-2-1 rule**: three copies, two media types, one off site.
- **Retention**: how long backups are kept.

## Lesson 2: Archiving and compression: tar, gzip, xz

You have decided to back up `/home` on web01 every night. Copying thousands of small files one by one is slow and loses details such as who owned each file. A better unit is a single file that contains the whole set. The tool for that is `tar`, short for tape archive, a name that comes from the days when backups went to magnetic tape. By the end of this lesson you can create an archive, compress it, list its contents, restore all of it or one file, and avoid the mistakes that turn a backup command into a damaged system.

### What tar does

`tar` reads files and directories and writes them into one file called an **archive** or **tarball**. Inside, each file keeps its path, permissions, owner, group and modification time, which is the **metadata** you need to restore a system correctly. The archive itself is not smaller than the data; it just bundles it. Making it smaller is the job of a separate compressor.

You choose what `tar` does with a mode flag. `-c` creates an archive, `-x` extracts one and `-t` lists the contents without extracting. The flag `-f` names the archive file, and it must be directly followed by the filename, so `-czf backup.tar.gz` works but `-cfz backup.tar.gz` makes `tar` treat `z` as the filename. Add `-v` to print each file as it is processed.

### Compression: gzip, xz and bzip2

A compressor shrinks the archive by replacing repeated patterns with shorter codes. GNU `tar` can call one for you with a flag: `-z` for **gzip** (files named `.tar.gz`), `-J` for **xz** (`.tar.xz`) and `-j` for **bzip2** (`.tar.bz2`). They differ in a trade-off between speed and size. gzip is fast and compresses reasonably. xz compresses noticeably smaller but takes more time and memory, which suits an archive you write once and keep. When extracting, modern GNU `tar` detects the compression itself, so `tar -xf archive.tar.xz` works without a flag. For a nightly job on a busy server, gzip is usually the better choice because it finishes quickly and leaves the processor free for the website, while xz suits a monthly archive that will be kept for years.

The same compressors work on single files. `gzip report.odt` replaces the file with `report.odt.gz`, and `gunzip report.odt.gz` reverses it. Remember that compression is not protection. A `.gz` file can be opened by anyone who can read it, so encrypt backups that contain sensitive data with a separate tool.

### Creating, listing and extracting

Here is a nightly archive of web01's home directories. The `-C /` option tells `tar` to change to `/` first, so the stored paths start with `home/`:

```bash
sudo tar -czf /backup/home-$(date +%F).tar.gz --exclude='*/.cache' -C / home
```

`$(date +%F)` inserts today's date, such as `2026-12-23`, so each night produces a new file. `--exclude` leaves out files that match a pattern, here caches that can be rebuilt, and `--one-file-system` stops `tar` from crossing into other mounted filesystems, which keeps a backup of `/` from swallowing `/proc` or a network share.

The command above names `home` relative to `-C /`, so the stored paths already start with `home/`. If you give `tar` an absolute path instead, as in `tar -cJf /backup/etc.tar.xz /etc`, it prints `Removing leading '/' from member names` and stores `etc/...`. This is deliberate: `-P` (`--absolute-names`) is the option that keeps leading slashes, and you rarely want it. Storing a path as `home/...` instead of `/home/...` means an archive extracts into whatever directory you choose and cannot silently overwrite the system's real files. List an archive with `tar -tzf`, and restore it into a scratch directory with `-C`:

```bash
tar -tzf /backup/home-2026-12-23.tar.gz | head
mkdir /tmp/restore && tar -xzf /backup/home-2026-12-23.tar.gz -C /tmp/restore
```

To restore a single file, name its stored path after the archive: `tar -xzf /backup/home-2026-12-23.tar.gz -C /tmp/restore home/hana/report.odt`. Run `tar -tzf` first to see the exact path as stored, because it must match.

### Restoring ownership correctly

When you extract as root, `tar` restores owners and permissions as stored. As an ordinary user it cannot give files to other users, and it applies your umask to permissions unless you pass `-p` (preserve permissions). For a full restore, run `tar` as root. Add `--numeric-owner` when restoring onto a system whose user names or ids differ, for example from a rescue disk, so that files go back to the numeric ids in the archive rather than being matched by name. Without it, `tar` looks up each stored user name in the local account list, and a file owned by `hana` on web01 could end up owned by a different person if the new system numbers its users differently.

### Checking an archive

Finding out that an archive is damaged only when you need it is the worst time. `tar -tf` reads the whole archive and fails on corruption, `gzip -t` and `xz -t` test the compressed stream, and the next lessons show checks that compare content. Make such a check part of the nightly job. A simple pattern is to run the check right after the archive is written and record the result in a log, so a failure appears the same night and not months later. Also compare the archive's size with yesterday's: a file that suddenly shrinks from 12 GB to 40 MB usually means something was excluded or unmounted, even though the archive itself is perfectly valid.

### In practice

- Create, list and extract an archive:

```bash
sudo tar -czf /backup/home-$(date +%F).tar.gz --exclude='*/.cache' -C / home
tar -tzf /backup/home-2026-12-23.tar.gz | head
mkdir /tmp/restore && tar -xzf /backup/home-2026-12-23.tar.gz -C /tmp/restore
```

- Extract one file only:

```bash
tar -xzf /backup/home-2026-12-23.tar.gz -C /tmp/restore home/hana/report.odt
```

- Use xz for a smaller archive of the configuration:

```bash
sudo tar -cJf /backup/etc.tar.xz /etc
```

### Common mistakes

- Putting `-f` in the middle of combined flags, so the next letter is taken as the filename.
- Extracting into the wrong directory and cluttering it.
- Archiving the backup folder inside itself.
- Believing a `.gz` file is protected. It is only compressed.

### Key ideas

- `tar` bundles files and their metadata into one archive. `-c` creates, `-x` extracts, `-t` lists, and `-f` must be followed directly by the archive name.
- `-z`, `-J` and `-j` select gzip, xz and bzip2. gzip is faster and xz compresses smaller.
- `tar` removes the leading `/` so an archive extracts where you choose with `-C`. Restore as root to keep ownership, and use `--numeric-owner` across systems.
- `--exclude` and `--one-file-system` limit what is stored. Compression is not encryption, and archives should be verified.

### Key terms

- **Archive**: one file that contains many files and their metadata.
- **Tarball**: a file made by `tar`.
- **gzip and xz**: compressors, with a speed against size trade-off.
- **Exclude pattern**: a rule that skips matching files.
- **Metadata**: permissions, owner and timestamps.

## Lesson 3: Synchronising with rsync

A nightly `tar` of web01's home directories copies all 80 GB every time, though perhaps 2 GB changed. That wastes hours and network bandwidth. `rsync` is the tool for exactly this: it compares the source and the destination and transfers only the differences. By the end of this lesson you can run a safe first copy, keep a mirror up to date, understand the trailing slash, use `--delete` carefully and build dated snapshots that share unchanged files.

### How rsync decides what to copy

When you run `rsync`, it lists the files on both sides and compares them, by default using size and modification time. Files that match are skipped. For files that differ, `rsync` can send only the changed parts of the file using its delta-transfer algorithm, which is why a second run of the same command is much faster than the first. That saving matters most between two machines over SSH, which the next lesson uses. When both the source and the destination are local paths, `rsync` copies each changed file whole by default (`--whole-file`), because reading a local disk is usually faster than comparing blocks; it still skips files that did not change.

The option you will use almost every time is `-a`, **archive mode**. It is shorthand for a set of flags: recurse into directories and preserve symbolic links, permissions, modification times, owner and group, and device files. Root is needed to preserve other owners. Hard links, ACLs and extended attributes are not part of `-a`; add `-H`, `-A` and `-X` when your data uses them.

### The trailing slash

This is the detail that catches every beginner. A trailing slash on the source changes what is copied. `rsync -a /home/ /backup/home/` copies the contents of `/home` into `/backup/home`. `rsync -a /home /backup/home/` copies the directory itself, creating `/backup/home/home`. The slash on the destination makes no difference to which files are copied, only the one on the source does. When in doubt, run with `-n` first. A way to remember it: the source slash means "the contents of this directory", so `/home/` is read as "everything inside home", and no slash means "home itself". Getting this wrong is not dangerous the first time, since the data is only nested one level too deep, but it becomes dangerous when combined with `--delete`, because `rsync` then compares the wrong levels and may remove most of what is in the destination.

### Dry runs, mirrors and --delete

`-n` (`--dry-run`) with `-v` shows what `rsync` would do without changing anything. Make it a habit for every new command, because a mistyped path with the wrong flag can destroy data.

By default `rsync` only adds and updates files. Add `--delete` and it also removes files from the destination that no longer exist at the source, making the copy an exact **mirror**. That keeps the backup from growing forever, but it is dangerous. If the source is empty, unmounted or wrong, `--delete` faithfully empties the backup as well. Always dry-run it and consider a safety check in scripts, such as refusing to run when the source directory looks empty.

A mirror also has a weakness as a backup: it holds only the latest state. When someone deletes a file on Monday, Tuesday's run removes it from the backup too. Mirrors are copies, not history.

### Keeping history with snapshots

To keep history without storing the whole dataset every day, use `--link-dest`. Each run creates a new dated directory, and for any file that has not changed since the previous snapshot, `rsync` makes a **hard link** to the old copy instead of storing a new one. Hard links are extra names for the same data on disk, so unchanged files cost almost no space, yet every dated directory looks like a complete copy that you can browse and restore from. After each run a `latest` link is moved to point at the newest snapshot. The alternative is `--backup --backup-dir=<dir>`, which moves replaced or deleted files into a separate directory instead of discarding them. A weekly cleanup then simply removes the dated directories older than your retention period. Compare the cost with a full copy: if 80 GB of home directories change by 2 GB a day, thirty daily snapshots take roughly 80 GB plus 60 GB, not 2.4 TB.

### Other useful options

`--exclude` skips files that match a pattern, and `--info=progress2` shows overall progress. `rsync` does not encrypt anything itself, but when it runs over SSH, the transfer is encrypted. On a slow link, `-z` compresses data while it travels, which helps with text but wastes processor time on files that are already compressed, such as images and archives. For a large first copy, `--partial` keeps half-transferred files so an interrupted run can continue without starting that file again. Also remember that an ordinary user cannot read files only root can read, so run backups as root, or the backup silently misses them. Look at the end of a run as well: `rsync` prints warnings such as `some files/attrs were not transferred` and returns exit code 23 when this happens, which your scheduled job should treat as a failure and not as success.

### In practice

- Preview a mirror of `/home`, then run it:

```bash
rsync -avn --delete /home/ /backup/home/
rsync -av --delete /home/ /backup/home/
```

The first command lists what would change and touches nothing. Read it before running the second.

- Keep daily snapshots that share unchanged files:

```bash
today=$(date +%F)
rsync -a --delete --link-dest=/backup/latest /home/ /backup/$today/
ln -sfn /backup/$today /backup/latest
```

- Exclude caches:

```bash
rsync -a --exclude='.cache/' /home/ /backup/home/
```

### Common mistakes

- Forgetting the trailing slash and nesting folders.
- Using `--delete` without a dry run first.
- Mirroring to a single copy and calling it history.
- Backing up as an ordinary user and missing files that only root can read.

### Key ideas

- `rsync` compares source and destination and transfers only the differences, locally or over SSH.
- `-a` keeps permissions, times, owners, groups and symbolic links. Add `-H`, `-A` and `-X` for hard links, ACLs and extended attributes.
- A trailing slash on the source copies its contents. Without it, the directory itself is copied.
- `--delete` makes a mirror but also copies mistakes. Test with `-n`, and use `--link-dest` or `--backup-dir` to keep history.

### Key terms

- **rsync**: a tool that copies only the changed parts of files.
- **Archive mode (-a)**: recursive copy that keeps metadata.
- **Dry run**: a test that changes nothing.
- **Mirror**: a destination kept identical to the source.
- **Hard-linked snapshot**: a dated copy where unchanged files share disk space.

## Lesson 4: Remote backups over SSH

web01 now has a good local backup, but it sits in the same server room as web01. A fire, a stolen rack or ransomware on web01 would take both. The off-site copy in the 3-2-1 rule must live on another machine, here backup01, and the connection must be secure and run without anyone typing a password. By the end of this lesson you can send a backup over SSH, set up a key for it, limit what that key can do, choose between a push and a pull design and schedule the job with a lock so runs never overlap.

### Sending data over SSH

SSH, the secure shell, gives you an encrypted connection to another machine. `rsync` uses it by default for remote paths, written as `user@host:/path`, so copying web01's home directories to the backup server is the same command as a local one with a remote destination. The remote machine must have `rsync` installed too, because a second copy of the program runs there and the two exchange file lists.

`scp` and `sftp` also copy over SSH, but they transfer whole files every time and have no equivalent of `--delete` or `--link-dest`. They suit one-off copies. For backups, use `rsync`. Be aware that the speed of the first copy depends on the link between the two sites, so for a large initial dataset it is common to seed the backup server once locally, then let the nightly job send only the changes.

### A key for the job

A scheduled job runs at 01:30 with nobody present, so it cannot type a password. The standard solution is **key-based authentication**: you create a pair of keys, keep the private key on web01 and put the public key in the `~/.ssh/authorized_keys` file of the account on backup01. When web01 connects, it proves it holds the private key without sending a secret over the network. Create a dedicated key for the backup job rather than reusing a personal one, so you can revoke it independently, and keep its permissions strict, since SSH refuses a private key that others can read. The first time web01 connects to backup01, SSH asks you to confirm the server's fingerprint and stores it in `known_hosts`. Check that fingerprint properly, and never turn host key checking off to make an error disappear, because the check is what protects the job from sending your data to an impostor.

The key should be able to do only one thing. On backup01 create a dedicated account that owns only the backup directory. In `authorized_keys`, the options before the key restrict it: `restrict` turns off port forwarding, agent forwarding and terminal allocation, and `command="..."` forces one specific command, whatever the client asks for. A stolen key that can only run a backup is far less dangerous than one with a full shell.

### Push or pull

In a **push** model, web01 starts the connection and sends its data to backup01. It is simple, but web01 must hold credentials that can write to the backup server, so an attacker who controls web01 can delete or encrypt the backups. In a **pull** model, backup01 starts the connection and fetches the files from web01. The clients hold no credentials for the backup server, and a compromised client cannot reach the backups. Pull needs a little more setup, such as a read-only account on web01, but it fits the rule that backups must survive the loss of the machine they protect.

### Scheduling and checking

Run the job with `cron` or a systemd timer, which you met in the scheduling module, and send its output to a log file. Two things make scheduled backups dependable. The first is `flock -n`, which takes a lock file and refuses to start if another run holds it, so a slow night does not result in two `rsync` processes writing over each other. The second is checking the **exit code**, the number a command returns when it ends, where 0 means success. A cron line that does not record failures lets a broken backup go unnoticed for months, so log the result and alert on a non-zero status. A small wrapper script can run `rsync`, write the exit code and the time to a log, and send a message when the code is not 0. Also record the time of the last success somewhere your monitoring can read, because a job that silently stops running produces no error to catch, and only the absence of a recent success reveals it. During working hours, `--bwlimit=5000` caps `rsync` at about 5,000 KiB per second so that a backup does not use the whole network link.

### In practice

- Create a dedicated key and install its public half on backup01:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/backup_key -N ''
ssh-copy-id -i ~/.ssh/backup_key.pub backup@backup01
```

- Push the home directories to a folder on backup01:

```bash
rsync -a --delete -e 'ssh -i ~/.ssh/backup_key' /home/ backup@backup01:/srv/backups/web01/home/
```

- Run it every night at 01:30 with a lock and a log (edit with `crontab -e`):

```bash
30 1 * * * /usr/bin/flock -n /run/backup.lock rsync -a --delete -e 'ssh -i /root/.ssh/backup_key' /home/ backup@backup01:/srv/backups/web01/home/ >> /var/log/backup.log 2>&1
```

### Common mistakes

- Using a key with no passphrase that also has full shell access on the server.
- Not checking that the job actually ran. Silent failures are common.
- Leaving host key checking off, which removes protection against a fake server.
- Letting the client delete its backups with a mirror that follows an empty source.

### Key ideas

- `rsync` runs over SSH using `user@host:/path`, and both machines need `rsync` installed.
- Automated jobs use a dedicated key, and `authorized_keys` options such as `restrict` and `command=` limit what it can do.
- A pull backup keeps backup credentials off the client, so a compromised client cannot delete its own backups.
- Schedule with `cron` or a timer, prevent overlap with `flock`, log the output and check exit codes.

### Key terms

- **Key-based authentication**: logging in with a key pair instead of a password.
- **Push and pull backup**: the client sends, or the server fetches.
- **authorized_keys**: the file of public keys allowed to log in.
- **flock**: a tool that stops a job running twice at once.
- **Exit code**: the number a command returns, with 0 meaning success.

## Lesson 5: Testing restores

Eight months after the nightly job began, web01's disk fails and the team reaches for backup01. The job has reported nothing wrong, yet the directory contains empty folders, because someone changed a path in March. A backup that has never been restored is an assumption. Only a restore proves the copy exists, can be read and can be put back by someone who is under pressure. By the end of this lesson you can run a restore test safely, verify what you restored, measure the time it takes and write the procedure down for someone else to follow.

### What a restore test must prove

A useful test answers three questions. Is the data actually in the backup? Is it readable and complete, not truncated or corrupt? And do you, or whoever is on call, know the steps to get it back? The last question is as important as the first two. A restore in a real incident happens with a manager waiting and no time to read manuals.

Restore into a **separate location**, such as `/tmp/restore` on web01 or a spare machine, and never test by overwriting live data. If the test goes wrong, you would turn a practice into an outage. When you need to prove that a lost file can be brought back, copy it to a temporary name and compare it, or run the test on a copy of the system.

### Checking the archive and the content

Start with the container. `tar -tf` lists an archive and fails on damage, and `gzip -t` and `xz -t` verify a compressed file. This shows the archive is intact but not that it holds the right data. For that, compare the restored files with the source. `diff -r original restored` compares two directory trees file by file and prints nothing when they match. For large trees, `sha256sum` produces a **checksum**, a short value calculated from the contents that changes if any byte changes. Compare checksums of the source and the restored files, or run `rsync -avnc` with a dry run and `-c`, which compares file contents by checksum and lists any differences without changing anything.

Content is not everything. Check that permissions and ownership came back too, because a restored web root owned by the wrong user will fail in a different way. Compare `ls -l` output or use `stat`, and open a few files in the way an application would. A file that exists but cannot be opened is a failed restore.

### Time it and write it down

Measure how long the restore takes, from the decision to restore to a working system, and compare it with the RTO from the first lesson. If the business needs web01 back within two hours and a restore takes a day, you have learned something valuable in a calm moment. The fix may be faster storage, a more recent local copy, or a different design. Include the steps that happen before the first command, such as finding the credentials for backup01 and getting a replacement machine, since people forget them when they estimate the time. A restore of 200 GB over a 100 Mbit/s link takes roughly four and a half hours of transfer alone, which is worth knowing before an incident and not during one.

Then write the steps as a **runbook**: a short, ordered document that says where the backups are, how to get access, the exact commands and how to check the result. Someone who did not build the system should be able to follow it. Keep a copy somewhere other than web01, because a runbook stored only on the failed server is no use. Finally, repeat the test on a schedule, such as every quarter, and after any change to the backup scripts, paths or servers. Vary what you restore. One quarter restore a single user's file from last week, the next a whole directory from last month, and once a year rebuild an entire server on spare hardware or a virtual machine from nothing but the backups and the runbook. Each type finds different problems: a single file proves the process, while a full rebuild finds the missing pieces, such as a package list, a configuration file under `/etc` or a database dump nobody remembered to include. Many backup failures begin as a change nobody retested. Keep a short record of each test with the date, what was restored, how long it took and who did it. Auditors and managers often ask for exactly this evidence, and the record shows you at a glance whether restores are getting slower as the data grows.

### In practice

- Prove that a deleted file can be restored. Use a copy of a non-critical file when you practise:

```bash
rm /home/hana/report.odt
rsync -av backup@backup01:/srv/backups/web01/home/hana/report.odt /home/hana/
ls -l /home/hana/report.odt
```

`ls -l` shows the size, owner and date, which you compare with what you expect.

- Compare a restored directory with the original:

```bash
diff -r /home/hana /tmp/restore/home/hana && echo identical
```

- Verify an archive and log the result:

```bash
tar -tzf /backup/home-2026-12-23.tar.gz > /dev/null && echo "archive OK" >> /var/log/backup-verify.log
```

### Common mistakes

- Never testing, and finding out at the moment of need that the backup is empty.
- Restoring over live data to test.
- Checking that files exist but not that they open.
- Keeping the restore instructions only on the server that has failed.

### Key ideas

- A restore test proves that the data is present, that it is readable and that people know the steps.
- Restore to a separate location, never over live data.
- Check the archive with `tar -t`, `gzip -t` or `xz -t`, and compare content with `diff -r` or checksums, including permissions and ownership.
- Time the restore against the RTO, keep a runbook outside the server, and repeat the test on a schedule and after changes.

### Key terms

- **Restore test**: recovering data to prove a backup works.
- **Runbook**: written steps for a task such as a restore.
- **Checksum**: a value computed from file contents to detect change.
- **RTO**: the time allowed to recover.
- **Verification**: checking a backup is complete and readable.
