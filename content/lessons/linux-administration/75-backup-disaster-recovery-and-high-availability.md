# Module 75: Backup, Disaster Recovery and High Availability

Backups are only useful if you can restore from them in the time the business can afford. This module covers recovery targets (RPO and RTO), the tiers of backup you can combine, restore drills that prove the backups work, simple failover with keepalived, and the runbooks that let someone else carry out a recovery at 3 a.m. File-level backup tools such as `rsync` and `tar` are assumed from earlier modules.

## Lesson 1: RPO and RTO

Every server you look after will eventually fail: a disk dies, an update breaks the application, someone deletes the wrong directory, or a whole site loses power. The question is not whether you can prevent every failure, but how much damage the business can tolerate when one happens. This lesson gives you two numbers that answer that question, and shows how they decide every backup and recovery choice that follows. By the end you will be able to ask a manager the right questions, write the answers down per service, and tell whether your current backups can actually meet them.

### The question behind every backup

Imagine a small online shop with a web server, `web01`, and a database server, `db01`. On a Tuesday afternoon the database disk fails. You have a backup. Two questions immediately matter to the owner of the shop. First, how many orders were taken since the backup was made, and are those orders now gone? Second, how long will the shop be unable to take orders while you rebuild?

Those are two different questions with two different answers, and mixing them up is the most common mistake in this area. The first is about **data**. The second is about **time**. Each has its own name and its own number.

### RPO: how much data you can lose

The **recovery point objective**, or **RPO**, is the maximum amount of data loss the business accepts, measured as a length of time. It is called a recovery *point* because it describes the point in the past you are able to return to. If the last good copy of the database was made at 02:00 and the disk fails at 14:00, you can only recover to 02:00, and twelve hours of orders are lost. The loss is twelve hours.

So an RPO of 24 hours says the business can live with losing up to a day of changes. A nightly backup meets that. An RPO of 15 minutes says that no more than fifteen minutes of orders may be lost, and a nightly backup does not come close. You would need something that captures changes continuously, such as shipping the database's transaction log somewhere else every few minutes, or replicating the data live to a second server.

The RPO therefore sets how often you must copy data, and it is the number that tells you which technique is even eligible.

### RTO: how long you can be down

The **recovery time objective**, or **RTO**, is the maximum time the service may stay unavailable after a failure. It is measured from the moment of the failure until users can work again, not until you have started typing the first restore command.

This is where people undercount. A two-hour RTO is not two hours of copying data. The clock includes noticing the failure, finding the right person, creating a replacement server, installing software, copying the backup back, starting the service and checking that it works. A backup that takes ninety minutes to copy over the network cannot meet a one-hour RTO however well it is made, because the copy alone is longer than the target.

### Setting targets service by service

Tighter targets cost more. Copying data every five minutes to a second site needs more storage, more bandwidth and more careful operation than copying once a night. A server that must be back in ten minutes needs a standby machine already running, which means paying for a machine that does nothing most of the time.

For that reason the business, not the administrator, sets the targets, by weighing the cost of downtime against the cost of protection. Your job is to ask the questions, explain the price of each answer, and then make sure the numbers are achievable and tested. A useful way to ask is: "If this system were unavailable for an hour, what would happen? For a day? If we lost yesterday's data, what would we have to redo by hand?"

Not every system deserves the same targets. The payroll database and the break-room display do not matter equally. A sensible approach is to group systems into a few classes, such as critical, important and routine, and give each class its own RPO and RTO. Protecting everything as if it were critical is expensive and usually means nothing is protected well; protecting everything as if it were routine means the important system fails under your watch.

### Disaster recovery and high availability

Two terms often appear next to RPO and RTO, and they are easy to confuse. **Disaster recovery**, or DR, is the plan for getting back to work after a major loss, such as a failed server room, a fire or a ransomware infection. It assumes the service *has* stopped and describes how you bring it back, which is where backups and runbooks come in.

**High availability**, or HA, is the opposite approach: you run redundant parts, such as two web servers, so that when one fails the other keeps answering and users barely notice. HA tries to avoid the outage; DR deals with the outage when it happens. HA does not replace backups, because a deleted file or a corrupted database is copied to the standby just as quickly as good data. You will build a simple HA setup in lesson 4.

### In practice

Write the targets down per service so nobody has to guess. A small table in the team wiki is enough:

```text
Service        RPO        RTO       Backup method
web01          24 hours   2 hours   nightly file backup + config in Git
db01           15 minutes 1 hour    nightly dump + WAL archiving
file01         24 hours   8 hours   nightly snapshot copy offsite
```

Read it as a contract. `db01` can lose at most 15 minutes of data, so a nightly dump alone is not enough; the table adds WAL archiving (PostgreSQL's write-ahead log, which records every change) to close the gap. `web01` holds little that changes during the day, so a nightly copy is fine.

Then check what your schedule really delivers. `systemctl list-timers` and `crontab -l` show when backup jobs are set to run, and the backup logs show whether the last runs succeeded. If the table promises 24 hours but the log says the job has failed for four days, the real RPO is four days.

### Common mistakes

- Treating RPO and RTO as the same thing. One counts lost data, the other counts lost time.
- Promising an RTO without counting provisioning, restore and verification time. Time the whole procedure, as lesson 3 shows.
- Setting one target for every system, so the file server is protected like the payroll database, or the reverse.
- Letting the administrator guess the targets. The business owns them.

### Key ideas

- The RPO is the most data loss the business accepts, measured in time, and it decides how often you must copy data.
- The RTO is the longest acceptable outage, from the failure until users can work, and it decides how fast your recovery must be.
- Tighter targets cost more, so the business sets them by weighing downtime cost against protection cost.
- Classify systems and give each class its own targets.
- Disaster recovery restores service after a major loss; high availability avoids the outage with redundant components.
- A backup that has never been restored is an assumption, not a backup.

### Key terms

- **RPO**: the maximum acceptable data loss, as a time.
- **RTO**: the maximum acceptable downtime.
- **Disaster recovery**: restoring service after a major failure.
- **High availability**: designing so a single failure does not cause an outage.

## Lesson 2: Backup tiers

Once you know the RPO and RTO for a service, you have to choose how to copy its data. There is no single best method, because different backups protect against different failures. A copy of your files helps when someone deletes a document, but not when the whole disk is gone and you need the operating system back too. This lesson walks through the main kinds of backup, how full, incremental and differential copies differ, and the rule of thumb that tells you how many copies to keep and where.

### Different failures need different backups

Think of the kinds of loss you might face. A user deletes a file. A database is left half-written after a crash. A disk dies and the machine will not boot. A software update corrupts a configuration. The building floods. Ransomware encrypts everything it can reach. A single tool rarely answers all of these. A file copy helps with the deleted file but not with the machine that will not boot, and a whole-disk image helps with the dead disk but is clumsy for getting back one document from last week. So real designs combine several layers, each covering a failure the others handle badly. The sections below describe the layers from the smallest to the largest.

### File-level and application-aware backups

A **file-level backup** copies files and directories: `/etc`, `/home`, `/srv/data`. It is the simplest kind and the best place to start for configuration and ordinary data. You can do it with `rsync` (which copies only what has changed) or `tar` (which packs files into an archive), or with tools built for backup, such as restic and BorgBackup. The dedicated tools add useful features: they **encrypt** the copy so a stolen backup is unreadable, they **deduplicate** it so identical data is stored once, and they keep several dated **snapshots** you can browse and restore from.

File copying has a trap, though. A database such as PostgreSQL or MySQL keeps its data in files that are constantly being changed. If you copy those files while the database is running, you may capture half of one change and none of the next, and the result may not open. An **application-aware backup** avoids this by asking the application itself for a consistent copy. For PostgreSQL that is `pg_dump`, which produces a clean export of the data, and for MySQL it is `mysqldump`. The rule is simple: for anything that holds a live database, use the database's own tool, not a plain file copy.

### Image backups and snapshots

An **image** or **bare-metal backup** captures the entire disk or machine: partitions, operating system, packages, settings and data. Its great strength is speed of rebuild, because you restore one image and the machine comes back exactly as it was. The cost is size, since you store the whole disk each time.

A **snapshot** freezes the state of a volume at a point in time, usually in seconds. Logical Volume Manager (LVM), Btrfs and ZFS can all do this on a Linux server, and virtual machine platforms and cloud providers offer it too. Snapshots are fast and cheap to make, which makes them excellent for protecting against a bad upgrade: take one, run the update, and roll back if it goes wrong. But a snapshot normally lives on the *same storage* as the original. If the storage fails, or the site is lost, the snapshot goes with it. So a snapshot on its own is not a backup. It becomes part of a backup when its contents are copied somewhere else.

### Full, incremental and differential

Whatever tool you choose, each backup run copies either everything or only part of it.

| Type | What it copies | Size | Restore effort |
| --- | --- | --- | --- |
| Full | Everything, every time | Largest | Simplest: one set |
| Incremental | Only what changed since the last backup of any kind | Smallest | Needs the last full plus every incremental in the chain |
| Differential | Everything changed since the last full backup | Medium | Needs the last full plus the latest differential |

The trade-off is between backup cost and restore effort. Incrementals are quick and small, but if one link in the chain is damaged, later ones cannot be used. A worked example makes the difference concrete. Say a full backup runs on Sunday and a copy runs every night after it. On Thursday the disk fails. With nightly incrementals you restore Sunday's full copy and then Monday's, Tuesday's and Wednesday's increments in order, four steps in total. With nightly differentials you restore Sunday's full copy and only Wednesday's differential, two steps, but each differential has grown larger than the night before. Modern tools such as restic and Borg hide much of this: they store data in a way that each snapshot behaves like a full copy while only new data takes space.

### How many copies, and where: the 3-2-1 rule

The classic guideline is the **3-2-1 rule**: keep **three** copies of your data, on **two** different kinds of storage, with **one** copy offsite. The live data counts as the first copy. The reasoning is that independent failures are unlikely to happen together: a disk can die, but it is far less likely that the disk, the backup disk and the offsite copy all fail on the same day.

Modern threats added a fourth idea. Ransomware looks for backups and encrypts or deletes them. So keep at least one copy that is **offline** or **immutable**, meaning it cannot be changed or deleted from the machines an attacker might control. Lesson 6 shows how.

Finally, consider whether you need to restore at all. If your servers are built from automation, such as Ansible playbooks stored in Git, you may only need to back up the *data* and rebuild the machine from code. That shortens the RTO and avoids backing up thousands of files that a package manager can reinstall.

### In practice

A file backup that keeps dated snapshots without storing unchanged files twice, using `rsync`'s hard-link feature. `--link-dest` tells rsync to hard-link files that are identical to the previous snapshot instead of copying them again, so each dated folder looks like a full copy but only changed files use space:

```bash
rsync -a --delete --link-dest=/backup/latest /srv/data/ /backup/$(date +%F)/
ln -sfn /backup/$(date +%F) /backup/latest
```

The second line moves the `latest` link to the new folder so tomorrow's run compares against it.

An encrypted, deduplicated offsite backup with restic. `init` creates the repository (it asks for a password, which you must store safely), `backup` takes a snapshot, and `snapshots` lists what exists. The server name is an example:

```bash
restic -r sftp:backup@offsite:/srv/restic init
restic -r sftp:backup@offsite:/srv/restic backup /etc /srv/data
restic -r sftp:backup@offsite:/srv/restic snapshots
```

A consistent database dump and a quick check that the compressed file is not damaged. `gzip -t` tests the archive without unpacking it; it proves the file is readable, not that the data inside is right, which is what lesson 3 is for:

```bash
sudo -u postgres pg_dump appdb | gzip > /backup/appdb-$(date +%F).sql.gz
gzip -t /backup/appdb-$(date +%F).sql.gz
```

### Common mistakes

- Keeping backups on the same disk or server as the data, so one failure takes both.
- Copying live database files and ending up with a backup that will not open.
- Forgetting the backup encryption password, or storing it only on the server being backed up. Without it the backup is unreadable.
- Never deleting old backups, so the backup disk fills and new backups quietly fail.
- Treating a snapshot on the same storage as the backup.

### Key ideas

- File-level backups copy files; application-aware backups use the database's own tool to get consistent data; image backups capture the whole machine.
- Snapshots are quick and ideal before changes, but they live on the same storage and are not a backup by themselves.
- Full copies restore most simply, incrementals are smallest but need a chain, and differentials sit between them.
- The 3-2-1 rule means three copies, two media types and one offsite, plus an offline or immutable copy against ransomware.
- If machines are built from code, you may only need to back up the data.

### Key terms

- **3-2-1 rule**: three copies, two media types, one offsite.
- **Incremental backup**: copies only what changed since the last backup of any kind.
- **Differential backup**: copies everything changed since the last full backup.
- **Snapshot**: a point-in-time view of a volume, usually on the same storage.
- **Deduplication**: storing identical data only once.
- **Immutable backup**: a copy that cannot be altered or deleted for a set period.

## Lesson 3: Restore drills

A backup job that finishes without errors tells you only that a program ran. It does not tell you that the data is complete, that the encryption key still works, that the restore steps are documented, or that recovery fits inside the RTO. The only real test is to restore. This lesson explains how to run a restore drill, what to measure and check, and how to catch silent failures between drills.

### Why a backup you have not restored is a guess

Backups fail quietly. A directory was added to the server but never added to the backup list. The disk filled halfway through and the tool stopped, leaving a truncated file. A password changed and the job now fails every night, but nobody reads the log. A database dump was taken while the database was mid-write. In every one of these cases the first sign of trouble is the day you need the backup, which is the worst day to learn about it.

A **restore drill** is a planned rehearsal of recovery. You pick a service, rebuild it from backup in a safe place, and check that it works. Because it is planned, nobody is under pressure, so you can write down everything that went wrong and fix it.

### Where to restore, and why never over the original

Restore to a **new host**, such as a freshly created virtual machine, not over the original server. There are two reasons. The first is safety: if the restore goes wrong you have not damaged the live system. The second is that it proves something. A restore onto the original machine can succeed simply because the machine still has a package, a configuration file or a secret that was never in the backup. On a clean machine those gaps show up immediately. That is exactly what you will meet in a real disaster, when the original is gone.

### Timing the drill

Start a clock and note the time of each step: creating the machine, installing software, copying the data back, starting the service, checking it. The total is your **real RTO**, which you can now compare with the target from lesson 1. If the target is two hours and the drill took four, you have learned something valuable before it cost anything. The longest step shows where to improve. Maybe copying 400 GB over a slow link takes three of the four hours; then a faster link, a local copy of the backup or a smaller data set is the fix.

### Checking the data, not just the exit code

A restore command that exits without an error has only shown that bytes were copied. A command can succeed while restoring an empty directory, a truncated file or last month's version, so verify that the result is *right*. There are four checks, from simplest to strongest.

The simplest is to count the files and compare with the source, or compare the total size. A big difference means something was skipped. The next is to compare checksums. A **checksum** is a short value computed from the contents of a file; if even one byte changes, the checksum changes. If you stored a list of checksums when the backup was made, `sha256sum -c` re-computes each one and reports any file that no longer matches. For a database, go further and run a real query, such as counting the rows in the `orders` table, and compare the number with what you expect. Finally, use the application like a user: log in, open a record, place a test order. A service can start without errors and still be broken, and only using it shows that.

### Catching silent failures between drills

You cannot rehearse a full recovery every night, so add small automatic checks that run after each backup. Does a new backup exist? Is it recent? Is it roughly the size you expect, since a backup that is suddenly 2 KB is almost certainly broken? Can the backup tool list its contents? Tools such as restic have a built-in `check` command for the repository structure. Make these checks send a message when they fail, because a check nobody sees is the same as no check. The same idea applies to the schedule itself: a timer that stopped firing after an upgrade produces no errors at all, only an absence, so alert on a backup that has *not* appeared as well as on one that failed.

### Writing down what was missing

Every drill finds gaps: a package that was installed by hand and never written down, a secret stored only on the old server, a DNS record that has to be updated, a service account that must be recreated. Record each gap and fix it, either by adding it to the backup or by adding a step to the runbook (lesson 5). Repeat the drill after major changes and on a regular schedule, such as every quarter for critical systems, because servers and backups both change over time. A drill that passed last year says little about a server that has since gained a new database, a new disk layout and a new backup tool. Treat the drill results as a short report: what was restored, how long it took, what failed, and who will fix it by when. That report is also what you show the business when they ask, "Can we really recover?", which is the question the project for this module asks you to answer.

### In practice

Restore files from the rsync snapshot onto a new host and compare. The first command pulls the data, the second counts files so you can compare with the source, and the third checks every file against a checksum list made at backup time. It reports `OK` or `FAILED` per file:

```bash
rsync -a backup@backup01:/backup/latest/ /srv/data/
find /srv/data -type f | wc -l
sha256sum -c /srv/data/CHECKSUMS.sha256
```

Restore a database dump into a scratch database and query it. `createdb` makes an empty database, `gunzip -c` writes the unpacked dump to standard output, `psql` replays it, and the last command proves the data is there. The file name and table are examples:

```bash
sudo -u postgres createdb appdb_test
gunzip -c /backup/appdb-2026-12-16.sql.gz | sudo -u postgres psql appdb_test
sudo -u postgres psql appdb_test -c 'SELECT count(*) FROM orders;'
```

Time the whole drill with `time` or by writing timestamps in your notes, and compare the total with the RTO from lesson 1. If the number is bigger than the target, either change the design or ask the business to accept a longer RTO. Do not just leave the mismatch unreported.

### Common mistakes

- Testing only that a backup file exists, without opening it.
- Restoring over production "to see if it works".
- Drilling once and never again. Systems and backups both change.
- Letting the person who built the backup run every drill. Test from the point of view of a stranger following the instructions.

### Key ideas

- A restore drill rebuilds a service from backup in a safe place and proves it works.
- Restore to a new host, so missing dependencies show up.
- Time every step; the total is your real RTO and the slowest step is where to improve.
- Verify the data with counts, checksums, a database query and a real login, not only the exit code.
- Automatic checks after each backup catch silent failures between drills.
- Record every gap you find and fix it.

### Key terms

- **Restore drill**: a planned rehearsal of recovering from backup.
- **Verification**: checking that restored data is complete and usable.
- **Checksum**: a value computed from data to detect changes or corruption.
- **Scratch database**: a throwaway database used for testing a restore.

## Lesson 4: Failover with keepalived

Backups bring a service back after it fails. Sometimes the business cannot wait for even a fast restore, and wants a second server to take over in seconds. That is high availability. This lesson explains the problem a **virtual IP address** solves, how the VRRP protocol decides which server holds it, how the keepalived program implements this on Linux, and how to build and test a two-server setup. You will also see what failover does *not* protect.

### The problem: clients know one address

Suppose users reach your web application at `192.0.2.100`, an address from a range reserved for documentation, which we use as an example. Behind it, a single server `web01` runs nginx. When `web01` fails, the address no longer answers, and every user is stuck until someone repairs it or changes DNS, and DNS changes can take minutes to spread.

The fix is to add a second server, `web02`, and let the *address* move between them. Clients keep using `192.0.2.100`. Whichever server currently holds it answers. This movable address is called a **virtual IP** because it does not belong permanently to either machine's network card. When the new holder takes the address, it announces on the local network that `192.0.2.100` now belongs to its network card, so switches and neighbouring machines update their records and traffic starts flowing to it. Both servers also keep their own permanent addresses, such as `192.0.2.11` and `192.0.2.12`, which you use for administration and for the nodes to talk to each other.

### VRRP: how two servers agree who holds the address

The two servers need a way to decide who is in charge and to notice when the other has failed. **VRRP**, the Virtual Router Redundancy Protocol, does this. One server is the **MASTER** and holds the virtual IP. It sends a small advertisement message to the network, typically every second, saying "I am alive". The other server, the **BACKUP**, listens. If the advertisements stop for a few intervals, the backup concludes the master has failed, takes the virtual IP and becomes master. Follow the sequence in the diagram: the master advertises, the failure stops the advertisements, and the address moves.

{{visual:vrrp-virtual-ip-failover}}

If several servers could take over, **priority** decides who wins. The node with the highest priority number becomes master. Both nodes must use the same **virtual router ID**, a number that identifies this group, which is how they know they are talking about the same address.

### keepalived: VRRP plus health checks

On Linux, the program that implements VRRP is **keepalived**. It runs as a service on each node and reads `/etc/keepalived/keepalived.conf`. It does one more important job. VRRP alone only notices when the *server* stops sending advertisements. But what if the machine is perfectly healthy while nginx has crashed? The virtual IP would stay on a server that cannot serve anything.

keepalived solves this with **health check scripts**. You tell it to run a command every few seconds, such as "is nginx running?". If the check fails repeatedly, keepalived either takes that node out of service or, when you give the check a negative `weight`, subtracts that amount from the node's priority. Either way the other node now outranks it and the address moves. This is why a failover test must stop the *service* and not just the machine. With the check in place, the sequence becomes: nginx crashes on the master, the script fails twice in a row, keepalived subtracts the check's weight and the master's priority drops below the backup's, the backup notices it now outranks the master and claims the address, and users are served by the second server within a few seconds. Without the check, users would see errors until someone logged in and noticed.

### What failover does not do

Two limits matter. First, keepalived moves an address; it does **not** copy files or databases. Both nodes need the same configuration and the same data. For a stateless web front end you can deploy the same code to both. For a database you need replication, which is a separate topic. Second, failover is not a backup. If someone deletes a table, that deletion is replicated to the standby as fast as any good change. High availability protects against hardware and service failure, not against mistakes or corruption.

### The danger of split brain

If the two nodes cannot hear each other because of a network fault between them, *both* may decide the other has failed, and both claim the virtual IP. This is **split brain**. Two machines answer for one address, clients reach different servers, and data can diverge. To reduce the risk, use the same `virtual_router_id` and an authentication or firewall setup that keeps strangers from sending VRRP messages, and run the nodes over a reliable network. Make sure your firewall allows VRRP, which is IP protocol 112, between them.

### In practice

Install keepalived on both nodes (`sudo dnf install keepalived` on Red Hat family systems, `sudo apt install keepalived` on Debian and Ubuntu). Then create `/etc/keepalived/keepalived.conf` on the primary node. The interface name and addresses are examples:

```text
vrrp_script chk_nginx {
    script "/usr/bin/systemctl is-active --quiet nginx"
    interval 2
    fall 2
    rise 2
    weight -60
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

Read it from the top. `vrrp_script` defines the health check: it runs `systemctl is-active --quiet nginx` every 2 seconds, treats the node as failed after 2 bad results (`fall`) and as healthy again after 2 good ones (`rise`). While the check is failing, `weight -60` subtracts 60 from the node's priority, so the master drops from 150 to 90, below the backup's 100. Without a `weight`, the default of 0 puts the whole VRRP instance into a failed state instead, which also releases the address. `vrrp_instance` defines the group: this node starts as `MASTER` with priority 150 on `eth0`, sends advertisements every 1 second (`advert_int`), and owns the address `192.0.2.100/24`. `track_script` ties the health check to this group.

The second node has the same file with `state BACKUP` and a lower `priority`, such as 100. Everything else, including `virtual_router_id`, stays identical.

Start it on both nodes and see who holds the address:

```bash
sudo systemctl enable --now keepalived
ip -brief address show eth0
```

The node that is master lists `192.0.2.100` among its addresses; the other does not. To test, stop nginx on the master with `sudo systemctl stop nginx`, wait a few seconds, and look again: the address should now appear on the second node. Read `journalctl -u keepalived` on both to see the state changes. Then start nginx again and see whether the first node takes the address back, which depends on its priority and your settings.

### Common mistakes

- Forgetting the firewall rule that allows VRRP (IP protocol 112) between the nodes, so each thinks it is alone.
- Different `virtual_router_id` values on the two nodes, so they never see each other.
- Testing only by powering off a server and never by failing the service, so a broken health check goes unnoticed.
- Assuming failover also protects the data.

### Key ideas

- A virtual IP lets clients keep one address while the server behind it changes.
- VRRP elects a master by priority; the master advertises, and the backup takes over when the advertisements stop.
- keepalived implements VRRP on Linux and adds health check scripts that lower priority when a service fails.
- Both nodes need the same data and configuration; keepalived moves only the address.
- Split brain, where both nodes claim the address, is avoided with a reliable network and matching settings.
- High availability is not a backup.

### Key terms

- **VRRP**: a protocol that shares a virtual IP between servers.
- **Virtual IP**: an address that moves between nodes.
- **Health check**: a test that decides whether a node is fit to serve.
- **Split brain**: both nodes acting as master at the same time.

## Lesson 5: Runbooks

By now you can design backups and failover. The remaining risk is people. At 3 a.m. the person on call may not be the one who built the system, may never have restored it, and will be tired and stressed. A **runbook** is the written procedure that lets that person succeed. This lesson explains what a good runbook contains, how to write one so a stranger can follow it, and how to keep it correct as systems change.

### Why memory is not a plan

Knowledge that lives in one administrator's head is a single point of failure, just like a single disk. That person can be on holiday, ill or gone. Even when they are available, memory fails under stress: steps get skipped and details get mixed up, and a procedure you last performed eight months ago in a calm afternoon feels very different when the shop is down and a manager is asking for updates every ten minutes. Writing the procedure down turns recovery from a skill into a checklist anyone can follow, and it also exposes what you did not know you knew, such as which order the services must start in or which password lives in which vault. Writing a runbook is therefore also the best way to find out whether you understand your own system.

### What goes in a runbook

A runbook for a recovery task has a predictable shape. Start with who owns it and when it was last tested, because an untested runbook cannot be trusted. State *when to use it*, so the reader can tell whether this is the right document. List what is needed before starting: which accounts and tools are required, and *where* the credentials are kept (never the credentials themselves).

Then come the **numbered steps**, each with the exact command, not a description. "Restore the database" is not a step; `gunzip -c /backup/appdb-2026-12-16.sql.gz | sudo -u postgres psql appdb` is. After steps that can go wrong, say **how to confirm** they worked, such as "the command prints `1` row" or "the page loads". Finish with how to verify the whole recovery and how to **roll back** if it goes badly.

### Decision points and who to call

Real recoveries branch. Write those branches in: "If the restore fails with a checksum error, go to step 9 and use the previous day's backup." "If the new VM does not get an address within five minutes, call the network team on this number." Without decision points the reader has to improvise exactly when improvisation is most likely to go wrong. Include the contact route for the people who hold what the runbook cannot give: the person who can approve extra spending, the supplier, the manager to inform.

### Write for the tired colleague

The reader is a capable colleague who has never done this task. Use short sentences and the real names of servers and paths. Avoid shortcuts that depend on context, such as "the usual way". Put the commands in code blocks so they can be copied accurately. A good test is to imagine handing the page to someone on their first week and asking whether they could finish without calling you. Say what each command is for in a few words, because a person who understands why they are typing something notices when the output looks wrong. Also name the expected result, such as "you should see 200 OK", so that the reader never has to guess whether a step worked. Anything that can destroy data deserves a plain warning in the step itself, such as "this overwrites the target directory; check the host name first".

### Keep it reachable and current

A runbook stored only on the server that has failed is useless. Keep it where the team can reach it when primary systems are down: a wiki hosted elsewhere, a repository on another service, and for the most critical procedures a printed or offline copy. Storing runbooks as plain text or Markdown in version control is a good habit, because every change is recorded and you can see who changed what.

Then **test it**. The strongest test is to have someone else follow it in a drill, without help, and mark every place they got stuck. Fix those places. Do not step in and explain; if you have to speak, the page failed, and the point of the drill is to find that out while nothing is at stake. Version and date the runbook, and review it after every incident and every infrastructure change, because the day a server is replaced or a path is renamed, the old steps quietly become wrong.

### In practice

A skeleton to start from. Notice that it names an owner, a test date, the RTO from lesson 1, exact commands and a rollback:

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

In step 4, `curl -I` asks only for the response headers; a `200 OK` line means the web server is answering. After a drill, add what you learned, for example "step 3 takes 40 minutes for 200 GB; start it first".

### Common mistakes

- Writing the runbook once and never testing or updating it.
- Steps such as "restore the database" with no command or location.
- Keeping the only copy on the server that is down.
- Putting passwords in the runbook. Say where the secret is stored instead.

### Key ideas

- A runbook turns recovery from one person's memory into a procedure anyone can follow.
- It states owner, purpose, prerequisites, numbered steps with exact commands, confirmation checks, verification and rollback.
- Decision points and contacts cover the branches a real recovery has.
- Store it where it is reachable when primary systems are down, ideally in version control plus an offline copy.
- Test it by having someone else follow it, and review it after every incident and change.

### Key terms

- **Runbook**: step-by-step instructions for a routine or recovery task.
- **Decision point**: a step where the next action depends on a result.
- **Rollback**: the steps that undo a change.
- **Drill**: a rehearsal of a procedure to test it.

## Lesson 6: Backup immutability and database-consistent snapshots

Two questions decide whether a backup survives a bad day: can an attacker who has taken over the server delete it, and will the data inside it open when you restore it? This lesson covers both. The first is about protecting the backup itself, the second about capturing databases correctly, and the two together are what separate a backup that exists from a backup that works.

### Attackers go for the backups first

Think about what an intruder with administrator access to your server wants to do before encrypting your files for ransom. They look for backups and destroy them, because backups are what make a ransom unnecessary. If the server can delete its own backups, then anyone who controls the server can delete them too. Putting backups on the same machine, or on a share the server can write to and delete from, gives an attacker the same power you have.

The defence is to make the backup something the protected machine cannot erase. Several techniques do this, and they work at different levels.

### Ways to make a backup hard to delete

**Immutable** means a copy cannot be changed or deleted until a retention period ends. One source of immutability is object storage with **Object Lock**, a write-once-read-many (WORM) feature: once an object is written, the storage service refuses to alter or remove it until the retention date, even for the account owner. Another is an **append-only** repository, which accepts new data but refuses deletes and overwrites. A third, older method is offline media, such as a tape or a disk that is only connected during the backup and then unplugged or stored away.

A second protection is to reverse who starts the transfer. In a **pull** backup, the backup server connects to the protected server and fetches the data. The protected server holds no credentials for the backup system, so a compromise of it does not hand over the keys to the backups. If you must **push** from the server, give it an account that can add data but not delete it, with separate keys per server.

You may also see `chattr +i` suggested, which sets the *immutable attribute* on a file so that even deleting it fails. It is useful against accidents, but root can simply remove the attribute with `chattr -i`, so it does not stop an attacker who has taken over the machine. Treat it as a guard against mistakes.

Finally, set the retention period longer than the time it takes you to notice a compromise. If attackers sit quietly for 30 days and your immutable copies only last 14, the last clean copy has already expired.

### The consistency problem

The second question is whether the data will be usable. A database is constantly rewriting files. If you copy those files at an arbitrary moment, you may capture some of the files from before a change and some from after, and the result may be corrupt.

There are two levels of consistency. A **crash-consistent** copy is what the disk would hold if power failed at that exact instant. Most databases are designed to recover from that state when they start, by replaying a log of recent changes, so a crash-consistent copy usually works, but it is not guaranteed for every application. An **application-consistent** copy is taken after the application has written all pending data to disk and paused writes, or by using the application's own backup tool. It is the safer choice for anything important.

### Taking a snapshot of a busy volume

Snapshots are a fast way to get a stable picture to copy from. With **LVM**, you create a snapshot of the logical volume that holds the data. LVM briefly freezes the file system while it does so, which gives you a crash-consistent view. You mount that snapshot read-only, copy from it, then delete it. Two cautions apply. An LVM snapshot has a fixed size set at creation, and if changes to the original fill it, the snapshot becomes invalid. And while a snapshot exists, writes cost more, so do not leave it in place for days.

When the snapshot is taken somewhere you cannot control, for example by a hypervisor, you can freeze the file system yourself around it using `fsfreeze`, then thaw it. Keep the freeze short, because all writes block while it lasts.

Whatever method you use, remember that a snapshot on the same storage protects against a bad change, not against losing the storage: if the disk or the site is lost, the snapshot goes with it. Copy the data to a different system as well, as the 3-2-1 rule in lesson 2 says, and test a restore from that copy.

For stronger guarantees, use the database's own tools. `pg_dump` makes a logical export of a PostgreSQL database, `pg_basebackup` copies a running cluster in a consistent way, and `mysqldump --single-transaction` takes a consistent dump of MySQL InnoDB tables without locking them. MariaDB offers `mariadb-backup`.

### In practice

Make a restic repository append-only by serving it with the REST server. Clients can add snapshots but cannot delete them, and pruning is done from the backup side with separate credentials:

```bash
rest-server --path /srv/restic --append-only
restic -r rest:http://backup01:8000/web01 backup /etc /srv/data
```

Restrict a BorgBackup key so the client can only append to its own repository. In `~/.ssh/authorized_keys` on the backup server, the `command=` option forces the connection to run only `borg serve` limited to one path, and `restrict` turns off other SSH features:

```text
command="borg serve --append-only --restrict-to-path /srv/borg/web01",restrict ssh-ed25519 AAAA... web01-backup
```

Take a snapshot of a database volume with LVM, copy it out, then remove it. `--size 5G` is the space reserved for changes, `mount -o ro` keeps the snapshot read-only, and `nouuid` is needed for XFS only, because the snapshot has the same UUID as the original. Check the snapshot's fill level with `lvs` while it exists:

```bash
sudo lvcreate --size 5G --snapshot --name dbsnap /dev/vg0/dbdata
sudo mount -o ro,nouuid /dev/vg0/dbsnap /mnt/dbsnap
sudo rsync -a /mnt/dbsnap/ backup@backup01:/backup/db01/
sudo umount /mnt/dbsnap
sudo lvremove -y /dev/vg0/dbsnap
```

For PostgreSQL, with data and write-ahead log files on the same volume, this crash-consistent copy recovers like a restart after a crash. To freeze a file system yourself around a snapshot taken elsewhere, run `sudo fsfreeze -f /srv/db`, take the snapshot, then `sudo fsfreeze -u /srv/db`.

Check backups from the backup side. `restic check` verifies the repository structure, and `restic check --read-data-subset=10%` also reads a sample of the actual data. Then do a real restore into a scratch database, as in lesson 3, because only a restore proves the data is usable.

### Common mistakes

- Giving the backed-up server an account that can delete or overwrite its own backups.
- Believing `chattr +i` or a read-only mount stops an attacker who has root.
- Copying live database files with `cp` or `rsync` and no snapshot, freeze or database tool.
- Letting an LVM snapshot fill up, which invalidates it, or leaving it in place for days so it slows writes.
- Setting an immutability period shorter than the time it takes to notice a compromise.

### Key ideas

- Intruders target backups first, so the protected server must not be able to delete its own backups.
- Immutability comes from Object Lock or WORM storage, append-only repositories or offline media; pull backups and add-only accounts keep backup credentials off the server.
- `chattr +i` guards against mistakes, not against root.
- A crash-consistent copy matches a sudden power loss; an application-consistent copy is taken after flushing writes or with the application's own tool.
- LVM snapshots give a stable view to copy from, but must be sized, watched and removed.
- A snapshot protects against a bad change, not against losing the storage; copy it elsewhere.

### Key terms

- **Immutable backup**: a copy that cannot be changed or deleted before its retention period ends.
- **Append-only**: a repository mode that accepts new data but refuses deletes and overwrites.
- **Crash-consistent**: matches the state of a disk after sudden power loss.
- **Application-consistent**: taken after the application has flushed and paused writes, or with its own backup tool.
