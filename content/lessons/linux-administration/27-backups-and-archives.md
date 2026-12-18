# Module 27: Backups and Archives

A backup is only worth something if you can restore from it. This module covers how to plan backups, how to archive and compress files with `tar`, how to copy changes efficiently with `rsync`, how to send backups to another machine over SSH, and how to prove a restore works.

## Lesson 1: Backup strategy: full, incremental, 3-2-1

Before you pick a tool, decide what you must protect, how much loss is acceptable and how fast you must recover.

{{visual:backup-copies-3-2-1}}

### Key ideas
- A **full backup** copies everything. An **incremental** backup copies what changed since the last backup of any kind. A **differential** backup copies what changed since the last full one.
- Full backups are simple to restore but slow and large. Incrementals are small but a restore needs the full backup plus every incremental after it.
- **RPO** (recovery point objective) is how much recent data you can afford to lose, which sets how often you back up. **RTO** (recovery time objective) is how long a restore may take.
- The **3-2-1 rule**: keep three copies of the data, on two different kinds of storage, with one copy off site.
- A backup on the same disk or server as the original does not protect against hardware failure, theft, fire or ransomware. Keep at least one copy where a compromised server cannot reach it.
- Decide what to back up: `/home`, `/etc`, application data and database dumps. Do not back up what you can rebuild, such as installed packages, but do keep a list of them.
- A live database needs a consistent copy. Copying its files while it runs can give a broken backup, so use the database's own dump tool or a filesystem snapshot.
- Set a **retention** period, such as seven daily and four weekly copies, so old backups do not fill the disk.

### In practice
- Write the plan down before building anything: what, how often, where, how long kept, who restores.
- Save a list of installed packages with your backup:

```bash
dpkg --get-selections > /backup/packages.txt   # Debian and Ubuntu
rpm -qa > /backup/packages.txt                 # RHEL family
```

- Check how much data you must protect and how fast it changes:

```bash
du -sh /home /etc /var/lib
```

### Common mistakes
- Keeping the only backup on the same machine.
- Never defining how much data loss is acceptable.
- Backing up a running database by copying its files.
- No retention rule, so the backup disk fills and backups start failing.

### Key terms
- **Full backup**: a copy of all selected data.
- **Incremental backup**: a copy of changes since the last backup.
- **RPO and RTO**: the acceptable data loss and recovery time.
- **3-2-1 rule**: three copies, two media types, one off site.
- **Retention**: how long backups are kept.

## Lesson 2: Archiving and compression: tar, gzip, xz

`tar` bundles many files into one archive. A compressor makes that archive smaller.

### Key ideas
- `tar` stands for tape archive. It stores files with their paths, permissions, ownership and timestamps in one file, called a **tarball**.
- The main modes: `-c` create, `-x` extract, `-t` list. `-f` names the archive file and must be followed directly by it. `-v` prints files as it goes.
- Compression flags: `-z` gzip (`.tar.gz`), `-J` xz (`.tar.xz`), `-j` bzip2 (`.tar.bz2`). gzip is fast, xz compresses smaller but is slower. GNU tar can also detect the type when you extract.
- `tar` removes the leading `/` from stored paths by default, so an archive extracts into the current directory and does not overwrite system files. Use `-C <dir>` to choose the destination.
- To keep ownership and permissions when restoring as root, extract with `-p` (root does this by default). Use `--numeric-owner` when restoring to a system with different user ids.
- `--exclude=PATTERN` leaves files out. `--one-file-system` stops tar crossing into other mounts.
- `gzip`, `xz` and `bzip2` also work on single files. `gzip file` replaces `file` with `file.gz`, and `gunzip` reverses it. Compression is not encryption.
- Check a compressed archive with `gzip -t` or `xz -t`, or list it with `tar -tf`.

### In practice
- Create, list and extract an archive:

```bash
sudo tar -czf /backup/home-$(date +%F).tar.gz --exclude='*/.cache' -C / home
tar -tzf /backup/home-2026-12-16.tar.gz | head
mkdir /tmp/restore && tar -xzf /backup/home-2026-12-16.tar.gz -C /tmp/restore
```

- Extract one file only:

```bash
tar -xzf /backup/home-2026-12-16.tar.gz -C /tmp/restore home/hana/report.odt
```

- Use xz for a smaller archive:

```bash
sudo tar -cJf /backup/etc.tar.xz /etc
```

### Common mistakes
- Putting `-f` in the middle of combined flags, so the next letter is taken as the filename.
- Extracting into the wrong directory and cluttering it.
- Archiving the backup folder inside itself.
- Believing a `.gz` file is protected. It is only compressed.

### Key terms
- **Archive**: one file that contains many files and their metadata.
- **tarball**: a file made by `tar`.
- **gzip and xz**: compressors, with a speed against size trade-off.
- **Exclude pattern**: a rule that skips matching files.
- **Metadata**: permissions, owner and timestamps.

## Lesson 3: Synchronising with rsync

`rsync` copies only what changed, which makes repeated backups fast.

### Key ideas
- `rsync` compares source and destination and transfers only the differences. It works locally and over SSH.
- `-a` (archive) is the usual choice. It recurses and keeps permissions, times, owners, groups and symbolic links. Add `-H` for hard links, `-A` for ACLs and `-X` for extended attributes if you need them.
- **A trailing slash on the source matters.** `rsync -a /data/ /backup/data/` copies the contents of `/data`. `rsync -a /data /backup/` creates `/backup/data`.
- `--delete` removes files from the destination that no longer exist in the source. It makes the copy a mirror, and it is dangerous if the source is wrong or empty.
- `-n` (`--dry-run`) with `-v` shows what would happen without changing anything. Always test a new command this way.
- `--exclude` skips patterns, and `--progress` or `--info=progress2` shows progress.
- A plain mirror keeps only the latest state, so an accidental deletion is copied across at the next run. To keep history use `--backup --backup-dir=<dir>`, or hard-linked snapshots with `--link-dest=<previous snapshot>`.
- Rsync does not encrypt data on its own. Over SSH the transfer is encrypted.

### In practice
- Preview, then run, a local backup:

```bash
rsync -avn --delete /home/ /backup/home/
rsync -av --delete /home/ /backup/home/
```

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

### Key terms
- **rsync**: a tool that copies only the changed parts of files.
- **Archive mode (-a)**: recursive copy that keeps metadata.
- **Dry run**: a test that changes nothing.
- **Mirror**: a destination kept identical to the source.
- **Hard-linked snapshot**: a dated copy where unchanged files share disk space.

## Lesson 4: Remote backups over SSH

A copy on another machine is the off-site part of 3-2-1. SSH carries it safely.

### Key ideas
- `rsync -e ssh` is the default over SSH. The format is `user@host:/path`. The remote host needs `rsync` installed.
- Use **key-based authentication** for automated jobs, so no password is typed. Create a dedicated key for the backup job, and protect it with correct permissions.
- On the backup server, use a dedicated account with access only to the backup folder. In `authorized_keys` you can restrict what a key may do, for example with `restrict` and `command=` options.
- `scp` and `sftp` also copy over SSH, but they do not skip unchanged data the way rsync does.
- A **pull** model, where the backup server connects to the client and fetches files, means a compromised client cannot delete its own backups. A **push** model is simpler but gives the client write access to the backups.
- Schedule the job with `cron` or a systemd timer, and write output to a log. Use `flock` to stop two runs overlapping.
- Check the exit code. A non-zero status means a failure, and the job should report it.
- `--bwlimit` caps the bandwidth so a backup does not saturate the network in working hours.

### In practice
- Create a key and install it on the backup server:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/backup_key -N ''
ssh-copy-id -i ~/.ssh/backup_key.pub backup@backup01
```

- Push the home directories:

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

### Key terms
- **Key-based authentication**: logging in with a key pair instead of a password.
- **Push and pull backup**: the client sends, or the server fetches.
- **authorized_keys**: the file of public keys allowed to log in.
- **flock**: a tool that stops a job running twice at once.
- **Exit code**: the number a command returns, with 0 meaning success.

## Lesson 5: Testing restores

A backup you have never restored is an assumption. Test it on a schedule.

### Key ideas
- A restore test proves three things: the data is there, it is readable, and you know the steps.
- Restore into a **separate location** such as `/tmp/restore`. Never test by overwriting live data.
- Compare the restored files with the source. `diff -r` compares folders, and `sha256sum` or `rsync -avnc` (checksum dry run) compares content.
- Test the complete path: the right file, the right date, permissions and ownership as well as contents.
- Check the archive itself. `tar -tf` lists it and fails on a damaged file. `gzip -t` and `xz -t` test the compression.
- Time the restore and compare with the RTO. A recovery that takes a day when the business needs an hour is a failed plan.
- Write the restore steps in a runbook that someone else could follow, and keep a copy outside the server being backed up.
- Repeat the test on a schedule, and after any change to the backup setup.

### In practice
- Restore a deleted file as proof:

```bash
rm /home/hana/report.odt
rsync -av backup@backup01:/srv/backups/web01/home/hana/report.odt /home/hana/
ls -l /home/hana/report.odt
```

- Compare a restored directory with the original:

```bash
diff -r /home/hana /tmp/restore/home/hana && echo identical
```

- Verify an archive and log the result:

```bash
tar -tzf /backup/home-2026-12-16.tar.gz > /dev/null && echo "archive OK" >> /var/log/backup-verify.log
```

### Common mistakes
- Never testing, and finding out at the moment of need that the backup is empty.
- Restoring over live data to test.
- Checking that files exist but not that they open.
- Keeping the restore instructions only on the server that has failed.

### Key terms
- **Restore test**: recovering data to prove a backup works.
- **Runbook**: written steps for a task such as a restore.
- **Checksum**: a value computed from file contents to detect change.
- **RTO**: the time allowed to recover.
- **Verification**: checking a backup is complete and readable.
