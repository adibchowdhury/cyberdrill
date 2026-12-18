# Module 75: Backup, Disaster Recovery and High Availability

Backups are only useful if you can restore from them in the time the business can afford. This module covers recovery targets (RPO and RTO), the tiers of backup you can combine, restore drills that prove the backups work, simple failover with keepalived, and the runbooks that let someone else carry out a recovery at 3 a.m. File-level backup tools such as `rsync` and `tar` are assumed from earlier modules.

## Lesson 1: RPO and RTO

Before choosing tools, decide what "recovered" means. Two numbers drive every design.

### Key ideas
- **RPO** (recovery point objective) is how much data you can afford to lose, measured in time. An RPO of 24 hours means a nightly backup is enough. An RPO of 5 minutes needs continuous replication or frequent log shipping.
- **RTO** (recovery time objective) is how long the service can be down. An RTO of 2 hours means the whole restore, including provisioning, must fit in 2 hours.
- Tighter targets cost more. The business sets them by weighing the cost of downtime against the cost of protection; the administrator makes sure they are achievable and tested.
- Not every system needs the same targets. Classify systems (for example critical, important, routine) and give each class its own RPO and RTO.
- **Disaster recovery** (DR) is recovering after a major loss, such as a failed site. **High availability** (HA) avoids the outage in the first place by running redundant components.
- A backup that has never been restored is an assumption, not a backup.

### In practice
- Write the targets down per service:

```text
Service        RPO        RTO       Backup method
web01          24 hours   2 hours   nightly file backup + config in Git
db01           15 minutes 1 hour    nightly dump + WAL archiving
file01         24 hours   8 hours   nightly snapshot copy offsite
```

- Check what a backup schedule really gives you: `systemctl list-timers` and `crontab -l` show when jobs run, and the backup logs show whether they succeeded.

### Common mistakes
- Treating RPO and RTO as the same thing.
- Promising an RTO without counting provisioning, restore and verification time.
- Setting one target for every system, so the file server is protected like the payroll database or the reverse.

### Key terms
- **RPO**: the maximum acceptable data loss, as a time.
- **RTO**: the maximum acceptable downtime.
- **Disaster recovery**: restoring service after a major failure.
- **High availability**: designing so a single failure does not cause an outage.

## Lesson 2: Backup tiers

Different backups answer different failures. Most real designs combine several.

### Key ideas
- **File-level backup** copies files and directories. It is simple and good for configuration and data, using `rsync`, `tar` or tools such as restic and BorgBackup, which add encryption, deduplication and snapshots.
- **Application-aware backup** captures consistent data from databases and similar services, for example `pg_dump` or `mysqldump` instead of copying live database files.
- **Image or bare-metal backup** captures the whole disk or system so you can rebuild a machine exactly. It restores fast but is large.
- **Snapshots** (LVM, Btrfs, ZFS or virtual machine and cloud snapshots) freeze a point in time quickly. They live on the same storage, so on their own they are not a backup against disk or site loss.
- **Full, incremental and differential** backups trade size against restore effort. A full copy is simplest to restore. Incrementals are smallest but need the chain.
- The **3-2-1 rule**: three copies, on two kinds of media, with one copy offsite. Add an **offline or immutable** copy so ransomware cannot encrypt your backups.
- **Rebuild instead of restore**: if servers are built by automation, you may only need to back up data and re-create the machine from code.

### In practice
- A file backup with a dated hard-linked snapshot using `rsync`:

```bash
rsync -a --delete --link-dest=/backup/latest /srv/data/ /backup/$(date +%F)/
ln -sfn /backup/$(date +%F) /backup/latest
```

- An encrypted, deduplicated offsite backup with restic (repository location is an example):

```bash
restic -r sftp:backup@offsite:/srv/restic init
restic -r sftp:backup@offsite:/srv/restic backup /etc /srv/data
restic -r sftp:backup@offsite:/srv/restic snapshots
```

- A consistent database dump and a quick sanity check of it:

```bash
sudo -u postgres pg_dump appdb | gzip > /backup/appdb-$(date +%F).sql.gz
gzip -t /backup/appdb-$(date +%F).sql.gz
```

### Common mistakes
- Keeping backups on the same disk or server as the data.
- Copying live database files and getting an unusable backup.
- Forgetting the backup encryption key, or storing it only on the server being backed up.
- Never deleting old backups, then running the backup disk out of space so new ones fail.

### Key terms
- **3-2-1 rule**: three copies, two media types, one offsite.
- **Incremental backup**: copies only what changed since the last backup of any kind.
- **Snapshot**: a point-in-time view of a volume, usually on the same storage.
- **Immutable backup**: a copy that cannot be altered or deleted for a set period.

## Lesson 3: Restore drills

The only test of a backup is a restore. Practise it before you need it, on a different machine, and time it.

### Key ideas
- A **restore drill** rebuilds a service from backup in a safe place, such as a new virtual machine, and checks it works.
- Restore to a **new host**, not over the original. That proves you do not depend on anything that only exists on the old server.
- **Time every step.** The total is your real RTO, and the slowest step is where to improve.
- Check the data, not just the exit code: file counts, a checksum, a database query, and a test login to the application.
- **Verify regularly.** Automated checks (does the backup exist, is it recent, is it the right size, can it be listed) catch silent failures between drills.
- Record what was missing: a package not in the notes, a secret stored only on the old server, a DNS record to update.

### In practice
- Restore files from the rsync snapshot to a new host and compare:

```bash
rsync -a backup@backup01:/backup/latest/ /srv/data/
find /srv/data -type f | wc -l
sha256sum -c /srv/data/CHECKSUMS.sha256
```

- Restore a database dump into a scratch database and query it:

```bash
sudo -u postgres createdb appdb_test
gunzip -c /backup/appdb-2026-12-16.sql.gz | sudo -u postgres psql appdb_test
sudo -u postgres psql appdb_test -c 'SELECT count(*) FROM orders;'
```

- Time the whole drill with `time` or by writing timestamps in your notes, and compare the total with the RTO from lesson 1.

### Common mistakes
- Testing only that a backup file exists.
- Restoring over production "to see if it works".
- Drilling once and never again. Systems change, and so do backups.
- Not testing from the point of view of a stranger following your instructions.

### Key terms
- **Restore drill**: a planned rehearsal of recovering from backup.
- **Verification**: checking that restored data is complete and usable.
- **Checksum**: a value computed from data to detect changes or corruption.
- **Scratch database**: a throwaway database used for testing a restore.

## Lesson 4: Failover with keepalived

High availability aims to keep a service answering when one server fails. A common simple design is two servers sharing one **virtual IP** address.

{{visual:vrrp-virtual-ip-failover}}

### Key ideas
- **VRRP** (Virtual Router Redundancy Protocol) lets two or more servers share a virtual IP. One is **MASTER** and holds the address; if it stops sending advertisements, a **BACKUP** takes over.
- **keepalived** is the Linux daemon that implements VRRP and can run **health check scripts**. If a check fails, the node lowers its priority and the other node takes the address.
- Clients connect to the virtual IP, so a failover is invisible except for a brief pause.
- Both nodes need the same data and configuration. keepalived moves the address; it does not copy files or databases.
- Avoid **split brain**, where both nodes believe they are master. Use the same `virtual_router_id` and authentication, and make sure the network between them is reliable.
- HA is not a backup. A deleted file or a corrupted database is replicated to the standby just as fast.

### In practice
- Install and enable it on both nodes (`dnf install keepalived` or `apt install keepalived`), then create `/etc/keepalived/keepalived.conf`. This is the primary node, using documentation addresses:

```text
vrrp_script chk_nginx {
    script "/usr/bin/systemctl is-active --quiet nginx"
    interval 2
    fall 2
    rise 2
}

vrrp_instance VI_1 {
    state MASTER
    interface eth0
    virtual_router_id 51
    priority 150
    advert_int 1
    virtual_ipaddress {
        192.0.2.100/24
    }
    track_script {
        chk_nginx
    }
}
```

- The second node uses `state BACKUP` and a lower `priority`, such as 100.
- Start it with `sudo systemctl enable --now keepalived`, then check which node holds the address with `ip -brief address show eth0`.
- Test the failover: stop nginx or the keepalived service on the master and watch the address appear on the other node. Read `journalctl -u keepalived` for the transitions.

### Common mistakes
- Forgetting the firewall rule that allows VRRP (IP protocol 112) between the nodes.
- Different `virtual_router_id` values on the two nodes, so they never see each other.
- Testing only by shutting down the whole server and never by failing the service.
- Assuming failover also protects the data.

### Key terms
- **VRRP**: a protocol that shares a virtual IP between servers.
- **Virtual IP**: an address that moves between nodes.
- **Health check**: a test that decides whether a node is fit to serve.
- **Split brain**: both nodes acting as master at the same time.

## Lesson 5: Runbooks

A runbook is the written procedure for a task or recovery that someone else can follow under pressure.

### Key ideas
- A good runbook lists **who it is for, when to use it, what you need** (access, tools, credentials location), the **numbered steps** with exact commands, and **how to confirm** each step worked.
- Write for a tired colleague who has never done this. Do not rely on memory.
- Include **decision points** ("if the restore fails with a checksum error, go to step 9") and **who to call**.
- Keep it **where the team can reach it when the primary systems are down**: not only on the server that is broken.
- **Test the runbook** by having someone else follow it in a drill, then fix every place they got stuck.
- Version it, date it, and review it after every incident and every infrastructure change.

### In practice
- A skeleton to start from:

```text
Runbook: Rebuild web01 from backup
Owner: Platform team    Last tested: 2026-12-10    RTO: 2 hours
Use when: web01 is lost or corrupted

Before you start
- Access to hypervisor, backup server and password manager
- Backup repository: backup01 (path in the password manager note)

Steps
1. Create VM web01-new from the base image.
2. Run the build playbook: ansible-playbook web.yml -l web01-new
3. Restore data: rsync -a backup01:/backup/latest/ /srv/data/
4. Start the service and confirm: curl -I http://localhost
5. Move the DNS record (or virtual IP) to web01-new.

Verify: site loads, login works, last order is present
Rollback: point DNS back; keep the old VM until sign-off
```

- Store runbooks as plain text or Markdown in version control and print or copy the critical ones offline.

### Common mistakes
- Writing it once and never testing or updating it.
- Steps like "restore the database" with no command or location.
- Putting the only copy on the server that is down.
- Storing passwords in the runbook. Say where the secret is kept instead.

### Key terms
- **Runbook**: step-by-step instructions for a routine or recovery task.
- **Decision point**: a step where the next action depends on a result.
- **Rollback**: the steps that undo a change.
- **Drill**: a rehearsal of a procedure to test it.

## Lesson 6: Backup immutability and database-consistent snapshots

Two questions decide whether a backup survives a bad day: can an attacker who has taken over the server delete it, and will the data inside it open when you restore it? This lesson covers both.

### Key ideas
- Ransomware and intruders look for backups first. If the server can delete its own backups, so can anyone who controls the server.
- **Immutable** means a copy cannot be changed or deleted until a retention period ends. It can come from object storage with **Object Lock** (a write-once-read-many, or WORM, feature), from **append-only** backup repositories, or from offline media that is not connected.
- **Pull** backups, where the backup server fetches data, keep credentials for the backup system off the machine being protected. Use separate accounts and keys, and give the backed-up server permission to add data but not to delete it.
- `chattr +i` on a backup file stops accidental deletion, but root can undo it. Treat it as a guard against mistakes, not against an attacker.
- A **crash-consistent** copy is what the disk would hold if the power failed at that instant. Databases usually recover from that state, but it is not guaranteed for every application.
- An **application-consistent** copy is taken after the application has flushed its data and paused writes, or by using the application's own backup tool.
- A snapshot protects against a bad change, not against losing the storage. Copy the data to a different system as well.

### In practice
- Make a restic repository append-only by serving it with the REST server. Clients can add snapshots but cannot delete them, and pruning is done from the backup side with separate credentials:

```bash
rest-server --path /srv/restic --append-only
restic -r rest:http://backup01:8000/web01 backup /etc /srv/data
```

- Restrict a BorgBackup key so the client can only append to its own repository. In `~/.ssh/authorized_keys` on the backup server:

```text
command="borg serve --append-only --restrict-to-path /srv/borg/web01",restrict ssh-ed25519 AAAA... web01-backup
```

- Take a snapshot of a database volume with LVM, copy it out, then remove it. A snapshot has a fixed size and becomes invalid if it fills, so check it with `lvs`:

```bash
sudo lvcreate --size 5G --snapshot --name dbsnap /dev/vg0/dbdata
sudo mount -o ro,nouuid /dev/vg0/dbsnap /mnt/dbsnap   # nouuid is needed for XFS only
sudo rsync -a /mnt/dbsnap/ backup@backup01:/backup/db01/
sudo umount /mnt/dbsnap
sudo lvremove -y /dev/vg0/dbsnap
```

- LVM freezes the file system briefly when it makes the snapshot, so the copy is crash-consistent. For PostgreSQL, where data and write-ahead log (WAL) files are on the same volume, it recovers like a restart after a crash. For stronger guarantees, use the database's own tools instead: `pg_dump`, `pg_basebackup` for PostgreSQL, `mysqldump --single-transaction` for MySQL InnoDB tables, or `mariadb-backup`.
- To freeze a file system yourself around a snapshot taken elsewhere (for example in a hypervisor), use `sudo fsfreeze -f /srv/db`, take the snapshot, then `sudo fsfreeze -u /srv/db`. Keep the freeze short, because writes block.
- Check backups from the backup side. `restic check` verifies the repository structure, and `restic check --read-data-subset=10%` also reads a sample of the data. Then do a real restore into a scratch database, as in lesson 3.

### Common mistakes
- Giving the backed-up server an account that can delete or overwrite its own backups.
- Believing `chattr +i` or a read-only mount stops an attacker who has root.
- Copying live database files with `cp` or `rsync` and no snapshot, freeze or database tool.
- Letting an LVM snapshot fill up, which invalidates it, or leaving it in place for days so it slows writes.
- Setting an immutability period shorter than the time it takes to notice a compromise.

### Key terms
- **Immutable backup**: a copy that cannot be changed or deleted before its retention period ends.
- **Append-only**: a repository mode that accepts new data but refuses deletes and overwrites.
- **Crash-consistent**: matches the state of a disk after sudden power loss.
- **Application-consistent**: taken after the application has flushed and paused writes, or with its own backup tool.
