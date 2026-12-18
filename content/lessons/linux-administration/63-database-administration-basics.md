# Module 63: Database Administration Basics

Sooner or later an application owner asks for "a database". As a Linux administrator you are not usually the person who designs the tables, but you install the server, secure it, give the application the access it needs and nothing more, and make sure the data can be restored. This module uses PostgreSQL and MariaDB, the two open source servers you will meet most often on Linux. It covers what a database server is, installing and securing it, users and privileges, backups and restores, and basic monitoring. Package names and paths below follow Debian and Ubuntu, with the RHEL family noted where it differs.

## Lesson 1: Database basics

A database server is a service that stores structured data and answers queries from applications. The application talks to it over a network socket or a local Unix socket, and the server reads and writes files on disk.

### Key ideas
- A **relational database** stores data in **tables** of rows and columns. Applications and administrators ask questions in **SQL** (Structured Query Language).
- **PostgreSQL** and **MariaDB** (a community fork of MySQL) are both free, run as systemd services and are packaged by every major distribution. Their commands differ, but the ideas are the same.
- One server holds many **databases**. Each database holds tables. Access is granted to **roles** (PostgreSQL) or **users** (MariaDB).
- The server listens on a TCP port: **5432** for PostgreSQL and **3306** for MariaDB. Both can also be reached through a local Unix socket without any network at all.
- The data lives in a **data directory**, for example `/var/lib/postgresql/` or `/var/lib/mysql/`. Never copy or edit these files while the server is running: use the server's own backup tools.
- Your job as administrator is the server: install it, secure it, give access, back it up, watch it. Table design belongs to the developers.

### In practice
- See whether a database server is already installed and running:

```bash
systemctl status postgresql
systemctl status mariadb
ss -tlnp | grep -E '5432|3306'
```

- Find the data directory on a running server:

```bash
sudo -u postgres psql -c 'SHOW data_directory;'
sudo mariadb -e 'SELECT @@datadir;'
```

### Common mistakes
- Treating the data directory like ordinary files and copying it while the service is running. The copy is usually inconsistent and may not start.
- Opening the database port to the whole network when only one application server needs it.
- Confusing the operating system user with the database user. They are separate lists, even when the names match.

### Key terms
- **SQL**: the language used to query and change data in a relational database.
- **Role / user**: an identity inside the database that can own objects and hold privileges.
- **Data directory**: where the server keeps its files on disk.
- **Socket**: a local file that clients on the same machine use instead of a network port.

## Lesson 2: Installing and securing

A new database server should be installed from the distribution's repositories, started, and then limited to the access it really needs.

### Key ideas
- On Debian and Ubuntu, `apt install postgresql` or `apt install mariadb-server` installs the server and starts it. On the RHEL family, use `dnf install postgresql-server` or `dnf install mariadb-server`; PostgreSQL there also needs a one-time `sudo postgresql-setup --initdb` before the first start.
- Enable the service so it starts at boot: `systemctl enable --now postgresql` or `systemctl enable --now mariadb`.
- The packages create a service account (`postgres` or `mysql`) that owns the data. The server does not run as root.
- **Authentication for local admin.** On Debian and Ubuntu, PostgreSQL maps the operating system user `postgres` to the database superuser (peer authentication), so you reach it with `sudo -u postgres psql`. MariaDB lets the operating system root user in as the database root through the Unix socket, so `sudo mariadb` works with no password.
- **Network exposure.** PostgreSQL's `listen_addresses` in `postgresql.conf` defaults to `localhost`. MariaDB on Debian and Ubuntu binds to `127.0.0.1` by default. Only change these if remote clients truly need to connect.
- PostgreSQL decides who may connect from where in `pg_hba.conf`. It is read top to bottom and the first matching line wins.
- MariaDB ships `mariadb-secure-installation` (older name `mysql_secure_installation`), which sets or confirms root authentication, removes anonymous users, and removes the test database.

### In practice
- Install, enable and check PostgreSQL:

```bash
sudo apt install postgresql
sudo systemctl enable --now postgresql
sudo -u postgres psql -c 'SELECT version();'
pg_isready
```

- Install and harden MariaDB:

```bash
sudo apt install mariadb-server
sudo systemctl enable --now mariadb
sudo mariadb-secure-installation
sudo mariadb -e 'SELECT VERSION();'
```

- Allow one application server to reach PostgreSQL. In `postgresql.conf` set `listen_addresses = 'localhost,10.0.0.5'` (the database host's own address), then add a line to `pg_hba.conf` for that one client. A change to `listen_addresses` needs a restart; a reload is enough only for `pg_hba.conf`:

```ini
# TYPE  DATABASE  USER     ADDRESS        METHOD
host    appdb     appuser  10.0.0.20/32   scram-sha-256
```

```bash
sudo systemctl restart postgresql
sudo ufw allow from 10.0.0.20 to any port 5432 proto tcp
```

### Common mistakes
- Listening on `0.0.0.0` with a broad `pg_hba.conf` rule such as `0.0.0.0/0`, which exposes the database to everyone who can reach the host.
- Changing `listen_addresses` or `bind-address` and forgetting that a restart, not a reload, is needed for them to take effect.
- Skipping the hardening step on MariaDB and leaving anonymous users or the test database in place.

### Key terms
- **Peer authentication**: PostgreSQL trusts the operating system's user name for local connections.
- **`pg_hba.conf`**: the PostgreSQL file that lists which users may connect to which databases from which addresses, and how they prove who they are.
- **`scram-sha-256`**: the recommended PostgreSQL password authentication method.
- **`bind-address`**: the MariaDB setting for which address the server listens on.

## Lesson 3: Users and privileges

An application should never connect as the database superuser. Give it its own user, its own database and only the privileges it needs. This is the principle of least privilege.

### Key ideas
- Create one database and one user per application. If one application is compromised, the others stay safe.
- A **privilege** (or grant) allows an action on an object, such as `SELECT` on a table or `ALL PRIVILEGES` on a database. Grant the smallest set that works.
- In PostgreSQL, `CREATE ROLE` or `CREATE USER` makes the identity. A role created with `LOGIN` can connect. Give the role ownership of its own database so it can create tables there.
- In MariaDB, `CREATE USER 'name'@'host'` ties the user to the client address it connects from. `'appuser'@'localhost'` and `'appuser'@'10.0.0.20'` are different accounts.
- Review what exists with `\du` and `\l` in `psql`, or `SELECT User, Host FROM mysql.user;` and `SHOW GRANTS FOR ...;` in MariaDB.
- Passwords belong in a secret store or a protected file, not in a script or a ticket. Command-line passwords also show up in the process list and shell history.

### In practice
- PostgreSQL: create a database and a user that owns it. `\password` prompts for the password so it never appears in history:

```bash
sudo -u postgres createuser --login appuser
sudo -u postgres createdb --owner=appuser appdb
sudo -u postgres psql -c '\password appuser'
sudo -u postgres psql -c '\du'
```

- MariaDB: create a database and a user restricted to the application server:

```sql
CREATE DATABASE appdb CHARACTER SET utf8mb4;
CREATE USER 'appuser'@'10.0.0.20' IDENTIFIED BY 'use-a-long-random-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON appdb.* TO 'appuser'@'10.0.0.20';
FLUSH PRIVILEGES;
SHOW GRANTS FOR 'appuser'@'10.0.0.20';
```

- Remove access that is no longer needed:

```sql
REVOKE DELETE ON appdb.* FROM 'appuser'@'10.0.0.20';
DROP USER 'olduser'@'localhost';
```

### Common mistakes
- Giving the application the superuser or `root` account because "it just works".
- Using `'user'@'%'` (any host) when one fixed address would do.
- Forgetting that a developer who needs schema changes may need more privileges than the running application does. Use two accounts, not one broad one.

### Key terms
- **Least privilege**: giving an account only the access it needs for its job.
- **`GRANT` / `REVOKE`**: the SQL statements that add and remove privileges.
- **Role**: PostgreSQL's single concept for users and groups.
- **Host part**: the client address a MariaDB account is allowed to connect from.

## Lesson 4: Backups and restores

A backup you have never restored is only a hope. Plan the backup, automate it, and prove it works by restoring it somewhere else.

### Key ideas
- A **logical backup** is a text or archive file of SQL statements and data produced by the server's own tool. It works across versions and is easy to restore a single database from. Tools: `pg_dump`, `pg_dumpall`, `mariadb-dump` (older name `mysqldump`).
- A **physical backup** copies the data files, for example with `pg_basebackup` for PostgreSQL. It is faster for large data and supports point-in-time recovery, but is tied to the server version. Start with logical backups for small servers.
- `pg_dump` backs up one database. `pg_dumpall` also saves roles and other cluster-wide objects. The custom format (`-Fc`) is compressed and is restored with `pg_restore`.
- `mariadb-dump --single-transaction` takes a consistent snapshot of InnoDB tables without locking them for the whole dump.
- Store backups away from the database disk, preferably on another host or storage service, with a retention rule (for example, keep 7 daily copies).
- A **restore test** means loading the backup into a scratch database and checking the data, on a schedule. Untested backups fail when you need them most.
- Run backups from a **systemd timer** or **cron**. Give the job credentials from a protected file such as `~/.pgpass` or `~/.my.cnf`, with `chmod 600`.

### In practice
- Back up and restore a PostgreSQL database. The `> file` redirect runs as your own user, not under `sudo`, and `/var/backups` is owned by root, so the examples pipe into `sudo tee` instead:

```bash
sudo -u postgres pg_dump -Fc appdb | sudo tee /var/backups/appdb-$(date +%F).dump > /dev/null
sudo -u postgres createdb appdb_test
sudo -u postgres pg_restore --dbname=appdb_test /var/backups/appdb-2026-12-17.dump
sudo -u postgres psql -d appdb_test -c '\dt'
```

- Back up and restore a MariaDB database:

```bash
sudo mariadb-dump --single-transaction appdb | gzip | sudo tee /var/backups/appdb-$(date +%F).sql.gz > /dev/null
sudo mariadb -e 'CREATE DATABASE appdb_test;'
gunzip -c /var/backups/appdb-2026-12-17.sql.gz | sudo mariadb appdb_test
```

- Schedule it with cron. Percent signs must be escaped as `\%` inside a crontab line:

```bash
# /etc/cron.d/appdb-backup  (runs at 02:30 every day)
30 2 * * * postgres pg_dump -Fc appdb > /var/backups/postgresql/appdb-$(date +\%F).dump
```

- Delete old backups with a retention rule:

```bash
find /var/backups -name 'appdb-*.dump' -mtime +7 -delete
```

### Common mistakes
- Keeping the only backup on the same disk as the database.
- Never testing a restore, then discovering that the file is empty or the dump failed halfway.
- Dumping with the wrong user, so the job writes an error message to the dump file or produces an empty file. Check the exit status and the file size.
- Copying `/var/lib/postgresql` or `/var/lib/mysql` from a running server and calling it a backup.

### Key terms
- **Logical backup**: an export of the data as SQL or an archive, made by the database's own tool.
- **Physical backup**: a copy of the server's data files.
- **Retention**: how long backups are kept before they are deleted.
- **Restore test**: loading a backup into a spare database to prove it works.

## Lesson 5: Basic monitoring

A database that is slow or full will usually warn you first. A few checks tell you whether the service is up, who is connected, whether the disk is filling and whether the server is sized sensibly.

### Key ideas
- **Is it up?** Use `systemctl status`, `pg_isready` for PostgreSQL and `mariadb-admin ping` for MariaDB.
- **Who is connected and what are they doing?** PostgreSQL's `pg_stat_activity` view lists sessions and queries. In MariaDB use `SHOW PROCESSLIST;`.
- **Disk space.** A full disk stops a database from writing. Watch the data directory's filesystem with `df -h` and the sizes of databases with SQL.
- **Logs.** On Debian and Ubuntu PostgreSQL logs under `/var/log/postgresql/`; MariaDB logs to the journal or `/var/log/mysql/`. On systemd systems also try `journalctl -u postgresql` or `journalctl -u mariadb`.
- **Tuning is mostly about memory.** PostgreSQL's `shared_buffers` and MariaDB's `innodb_buffer_pool_size` set how much data the server caches. The defaults are small and conservative. Raise them gradually on a dedicated database server, after reading the documentation, and measure the result. Never set them above the memory the machine actually has to spare.
- **Connection limits.** `max_connections` caps simultaneous clients. Raising it costs memory; an application that opens too many connections usually needs a connection pool instead.
- Slow query logging (`log_min_duration_statement` in PostgreSQL, `slow_query_log` in MariaDB) shows which queries need attention. Pass that list to the developers.

### In practice
- Quick health checks:

```bash
pg_isready
mariadb-admin ping
df -h /var/lib
journalctl -u postgresql --since "1 hour ago" --no-pager
```

- See the current sessions and database sizes in PostgreSQL:

```bash
sudo -u postgres psql -c 'SELECT pid, usename, state, query FROM pg_stat_activity;'
sudo -u postgres psql -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database;"
```

- The same in MariaDB:

```bash
sudo mariadb -e 'SHOW FULL PROCESSLIST;'
sudo mariadb -e "SELECT table_schema, ROUND(SUM(data_length + index_length)/1024/1024) AS size_mb FROM information_schema.tables GROUP BY table_schema;"
```

- Change a PostgreSQL setting safely, then check it. Memory and connection settings need a restart:

```bash
sudo -u postgres psql -c "ALTER SYSTEM SET shared_buffers = '512MB';"
sudo systemctl restart postgresql
sudo -u postgres psql -c 'SHOW shared_buffers;'
```

### Common mistakes
- Tuning blindly from a blog post without measuring before and after.
- Letting the data disk fill with backups, logs or old dumps, which then crashes the database.
- Raising `max_connections` to hide an application that leaks connections.
- Killing a long query without finding out what it was doing and who is waiting for it.

### Key terms
- **`pg_stat_activity`**: the PostgreSQL view that lists current sessions and their queries.
- **Buffer pool**: the memory a database uses to cache data pages.
- **Connection pool**: a small set of reused connections shared by an application.
- **Slow query log**: a log of queries that took longer than a chosen time.

## Lesson 6: Replication basics and point-in-time recovery

A nightly dump can only bring you back to last night. Replication keeps a second copy of the database up to date, and point-in-time recovery (PITR) lets you rewind to just before a mistake, such as a `DROP TABLE` run at 14:32. They solve different problems, so most production databases use both.

### Key ideas
- **Replication** sends every change from a **primary** to one or more **replicas** (standbys). It protects against a failed server and lets replicas serve read-only queries. It does not protect against a bad `DELETE`, because the mistake is copied to the replica within moments. Replication is not a backup.
- PostgreSQL ships its **write-ahead log** (WAL), the record of every change, to the standby. This is **streaming replication**. The primary needs a role with the `REPLICATION` attribute, an entry for it in `pg_hba.conf`, and enough `max_wal_senders`. `wal_level = replica` is already the default in current releases.
- A standby starts from a copy of the primary's data directory taken with `pg_basebackup`. The `-R` option writes `primary_conninfo` into `postgresql.auto.conf` and creates an empty `standby.signal` file, which tells PostgreSQL to start as a standby.
- MariaDB replicates through the **binary log**. The primary needs `log_bin` enabled and a unique `server_id`. The replica gets its own `server_id`, is pointed at the primary with `CHANGE MASTER TO`, and is started with `START SLAVE` (MariaDB 10.5 and later also accept the `REPLICA` spellings).
- **Point-in-time recovery** needs two things: a **base backup** and an unbroken series of change logs from that backup onward (archived WAL files in PostgreSQL, binary logs in MariaDB). You restore the base backup, then replay the logs and stop at a chosen moment.
- PostgreSQL archives WAL with `archive_mode = on` and an `archive_command` that copies each finished segment somewhere safe. To recover, you set `restore_command` to fetch segments back, set a target such as `recovery_target_time`, and create a `recovery.signal` file before starting the server.
- Test the recovery, not just the backup. A base backup with a gap in its archived logs restores only as far as the gap.

### In practice
- Prepare a PostgreSQL primary for a standby (names are examples; use a strong password from a secret store):

```bash
sudo -u postgres psql -c "CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'change-me';"
# /etc/postgresql/16/main/pg_hba.conf  (Debian and Ubuntu path; the version number varies)
# host  replication  replicator  10.0.0.12/32  scram-sha-256
sudo systemctl reload postgresql
```

- Build the standby on the second server, with PostgreSQL stopped and its data directory empty (Debian and Ubuntu use `pg_basebackup` through the `postgres` user):

```bash
sudo -u postgres pg_basebackup -h 10.0.0.11 -U replicator \
  -D /var/lib/postgresql/16/main -R -P
sudo systemctl start postgresql
```

- Check replication from the primary and the standby:

```bash
sudo -u postgres psql -c 'SELECT client_addr, state, sent_lsn, replay_lsn FROM pg_stat_replication;'
sudo -u postgres psql -c 'SELECT pg_is_in_recovery();'   # t on the standby
```

- Turn on WAL archiving for PITR in `postgresql.conf`, then restart. Real systems usually use a tool such as pgBackRest or WAL-G rather than a bare `cp`, but the idea is the same:

```ini
archive_mode = on
archive_command = 'test ! -f /backup/wal/%f && cp %p /backup/wal/%f'
```

- Recover to a moment just before the mistake. With the server stopped and a restored base backup in the data directory, add these to `postgresql.conf` (or `postgresql.auto.conf`), create the signal file and start:

```bash
# restore_command = 'cp /backup/wal/%f "%p"'
# recovery_target_time = '2026-12-18 14:31:00'
sudo -u postgres touch /var/lib/postgresql/16/main/recovery.signal
sudo systemctl start postgresql
```

PostgreSQL replays WAL up to the target and then pauses by default. Check that the data is what you expect, then run `SELECT pg_wal_replay_resume();` to finish recovery and open the database for writes.

- MariaDB equivalent: restore the last full backup, then replay the binary logs up to the chosen time:

```bash
sudo mariadb-binlog --stop-datetime="2026-12-18 14:31:00" /var/lib/mysql/mysql-bin.000012 | sudo mariadb
```

### Common mistakes
- Treating a replica as a backup. A dropped table disappears from the replica a moment after the primary.
- Turning on WAL archiving or the binary log but never checking that the files arrive, or never deleting old ones until the disk fills.
- Never testing a PITR restore until the day it is needed, then finding a gap in the archive.
- Putting the replication password in a world-readable file, or allowing `replication` connections from every address in `pg_hba.conf`.
- Promoting a standby without making sure the old primary is stopped, which leaves two servers accepting writes.

### Key terms
- **Replication**: continuously copying changes from a primary database server to one or more replicas.
- **WAL (write-ahead log)**: PostgreSQL's record of every change, used for crash recovery, replication and PITR.
- **Binary log**: MariaDB's record of data changes, used for replication and point-in-time recovery.
- **Base backup**: a full copy of the data directory that PITR starts from.
- **PITR (point-in-time recovery)**: restoring a base backup and replaying logs up to a chosen moment.
