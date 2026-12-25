# Module 63: Database Administration Basics

Sooner or later an application owner asks for "a database". As a Linux administrator you are not usually the person who designs the tables, but you install the server, secure it, give the application the access it needs and nothing more, and make sure the data can be restored. This module uses PostgreSQL and MariaDB, the two open source servers you will meet most often on Linux. It covers what a database server is, installing and securing it, users and privileges, backups and restores, and basic monitoring. Package names and paths below follow Debian and Ubuntu, with the RHEL family noted where it differs.

## Lesson 1: Database basics

Imagine the shop's web application. Customers place orders, and the application has to remember them: who ordered what, what is in stock, what has shipped. The application's own memory disappears when it restarts, and plain text files break down once two customers order at the same moment. A database server exists to solve this. It is a service whose only job is to store data safely, find it quickly and let many programs use it at once. After this lesson you will know what a database server is made of, how applications reach it, where it keeps its data, and what part of the work belongs to you as the Linux administrator.

### What a relational database stores

Both servers in this module are **relational databases**. They keep data in **tables**, which look like spreadsheets: each table has named columns, such as `customer_id`, `name` and `email`, and each row is one record. A shop might have a `customers` table, an `orders` table and a `products` table, and rows in one table refer to rows in another by an ID number. That is the "relation".

Programs and people work with the data through **SQL** (Structured Query Language). A statement such as `SELECT name, email FROM customers WHERE city = 'Leeds';` asks for two columns from the rows that match a condition. Another, `INSERT INTO ...`, adds a row. You do not need to write application queries as an administrator, but you do need to read a little SQL, because the server's administration commands are also SQL statements.

One running server holds many separate **databases**, and each database holds its own tables. The shop's data might live in a database called `shopdb`, while a wiki on the same server keeps its pages in `wikidb`. Access is controlled per identity: PostgreSQL calls an identity a **role**, and MariaDB calls it a **user**. The next lessons show how to create them.

### The two servers

This module uses **PostgreSQL** and **MariaDB**. MariaDB is a community-developed fork of MySQL, and most commands that work on MySQL work on MariaDB. Both are free, packaged by every major distribution, and run as ordinary systemd services, so the tools from the services modules apply: `systemctl`, `journalctl` and unit files. Their commands and settings have different names, but the ideas are the same, and learning them side by side shows which ideas are general and which are product details. When this module says "the server" without a name, the statement holds for both. When a command is specific to one of them, the text says which.

### How applications connect

A database server is a normal network service. It listens on a **TCP port**: **5432** for PostgreSQL and **3306** for MariaDB. An application on another server opens a connection to that port, proves who it is, and then sends SQL.

When the application and the database are on the same machine, they can skip the network and use a **Unix socket**, a special file that programs on one machine use to talk to each other. The socket never leaves the host, so it needs no open port and no firewall rule. Local administration uses it too, which is why `sudo -u postgres psql` works on a server with no network exposure at all.

The first question to ask when someone says "the app cannot reach the database" is therefore which route it uses: the socket, `localhost` on the TCP port, or a remote address. Each can fail for different reasons.

### Where the data lives

Databases keep their data in a **data directory** on disk, for example `/var/lib/postgresql/` and `/var/lib/mysql/` on Debian and Ubuntu, or `/var/lib/pgsql/` on the RHEL family. Inside are many files that only the server understands: tables, indexes and logs of recent changes. The server keeps recent changes in memory and keeps these files consistent as it works.

That last point shapes how you handle the directory. If you copy it while the server is running, you capture files from different moments, and the copy may be damaged in ways nobody notices until a restore fails. The same goes for editing the files. Treat the data directory as the server's private space. To copy data safely, ask the server to do it with its own backup tools, which Lesson 4 covers. The data directory is also owned by a service account (`postgres` or `mysql`) rather than root, and the server runs as that account.

### What belongs to you

The division of labour matters, because it tells you what a request is really asking. Developers design the tables and write the SQL. You run the server. In practice that means five jobs: install the right version, secure it so only the right clients connect, create accounts with the access each application needs, back it up and prove the backup restores, and watch its health. The remaining lessons follow that order.  Keep that division in mind when a request arrives. "The report is slow" may be a missing index, which is a developer's fix, or a full disk, which is yours. Knowing the line saves you from tuning a server to hide a query that should be rewritten.

### In practice

- A ticket says "the new app cannot connect to the database". First find out whether a server runs at all and which ports are listening:

```bash
systemctl status postgresql
systemctl status mariadb
ss -tlnp | grep -E '5432|3306'
```

`systemctl status` shows `active (running)` for a healthy service. `ss -tlnp` lists listening TCP sockets with the owning process. If `5432` appears bound only to `127.0.0.1`, the server accepts connections from this machine alone, which explains why a remote application fails.

- Find where a server keeps its data, for example before checking disk space:

```bash
sudo -u postgres psql -c 'SHOW data_directory;'
sudo mariadb -e 'SELECT @@datadir;'
```

### Common mistakes

- Treating the data directory like ordinary files and copying it while the service is running. The copy is usually inconsistent and may not start.
- Opening the database port to the whole network when only one application server needs it.
- Confusing the operating system user with the database user. They are separate lists, even when the names match.

### Key ideas

- A relational database stores data in tables of rows and columns, and programs use SQL to read and change it.
- PostgreSQL and MariaDB are both packaged for Linux and run as systemd services. One server holds many databases, and access goes to roles or users.
- Clients connect over TCP (5432 for PostgreSQL, 3306 for MariaDB) or through a local Unix socket.
- The data directory belongs to the server. Use its backup tools, never file copies from a running system.
- The administrator runs the server. Developers design the tables.

### Key terms

- **Relational database**: a database that stores data in related tables.
- **SQL**: the language used to query and change data in a relational database.
- **Role / user**: an identity inside the database that can own objects and hold privileges.
- **Data directory**: where the server keeps its files on disk.
- **Socket**: a local file that clients on the same machine use instead of a network port.

## Lesson 2: Installing and securing

A new database server holds the most valuable data in the company, so how it is installed matters from the first minute. The goal of this lesson is a server that runs, starts at boot, listens only where it should and lets in only the clients that need it. You will install each server, learn how local administrator access works so you are not locked out, understand why the defaults are safer than they look, and open exactly one door to exactly one application server.

### Installing from the distribution

Use the distribution's own repositories. Packages there are tested with your release, receive security updates through the normal update process from Module 44, and need no extra setup. On Debian and Ubuntu, one command installs and starts each server:

```bash
sudo apt install postgresql
sudo apt install mariadb-server
```

On the RHEL family, the package names are `postgresql-server` and `mariadb-server` and nothing starts automatically. Red Hat also offers several PostgreSQL versions as module streams, so on RHEL 9 you choose one with a command such as `sudo dnf module install postgresql:16/server` instead of installing the plain package. PostgreSQL there also needs a one-time initialisation of its data directory before it can start: `sudo postgresql-setup --initdb`. Then enable the service so it comes back after a reboot, and start it in the same step:

```bash
sudo systemctl enable --now postgresql
sudo systemctl enable --now mariadb
```

Both packages create a service account (`postgres` and `mysql`) that owns the data and runs the server. The server does not run as root, which limits the damage if it is ever compromised.

### How you get in locally

Right after installation you will want to run a SQL statement, and you have not created a password. The packages handle this with local identity checks instead of passwords.

PostgreSQL on Debian and Ubuntu uses **peer authentication** for local connections: the server asks the kernel which operating-system user is on the other end of the socket, and lets that user in as the database role of the same name. So the OS user `postgres` is the database superuser, and you reach it with `sudo -u postgres psql`. MariaDB on Debian and Ubuntu does something similar: the operating-system root user connects to the database root account through the Unix socket, so `sudo mariadb` works with no password. A remote attacker has neither of these OS identities, so no password is needed and none can be guessed.

### Where the server listens

By default neither server accepts network connections from other machines. PostgreSQL's `listen_addresses` setting in `postgresql.conf` defaults to `localhost`, and MariaDB on Debian and Ubuntu binds to `127.0.0.1`. That is the right starting point for an application on the same host. Change it only when remote clients really need to connect, and then list the specific address the server should listen on instead of using every interface.

Changes to `listen_addresses` or `bind-address` need a **restart** of the service, not a reload, because the server opens its listening sockets at startup.

### Who may connect: pg_hba.conf

Listening is only the first gate. PostgreSQL has a second one, in the file `pg_hba.conf` ("host-based authentication"). Each line says: for this connection type, this database, this role and this client address, use this authentication method. The server reads the lines from top to bottom and uses the **first one that matches**. If none match, the connection is refused.

```ini
# TYPE  DATABASE  USER     ADDRESS        METHOD
host    appdb     appuser  10.0.0.20/32   scram-sha-256
```

This line lets role `appuser` reach database `appdb` from the single address `10.0.0.20`, and the client must give a password, checked with `scram-sha-256`, the recommended password method. `/32` means exactly one address. Because the order matters, a broad line placed above a narrow one makes the narrow one pointless. A change to `pg_hba.conf` takes effect with a reload, not a restart.

### Hardening MariaDB

Older MariaDB installs came with conveniences that are dangerous on a real server: accounts with no name that anyone can use, and a `test` database that anyone can write to. The script `mariadb-secure-installation` (older name `mysql_secure_installation`) walks you through the clean-up. It confirms how the root account authenticates, removes the anonymous users, can remove remote root access, and drops the test database. Run it once on every new server and answer each question deliberately instead of pressing Enter. The script is interactive and is safe to run again later, so you can use it to check that a server you inherited was cleaned up.

### Opening the door for one application

Here is the full sequence for letting the application server `10.0.0.20` reach PostgreSQL on the database host `10.0.0.5`. First set the listening address, then add the `pg_hba.conf` line shown above, then restart because of the address change, then allow the port in the firewall for that one client only:

```ini
# postgresql.conf
listen_addresses = 'localhost,10.0.0.5'
```

```bash
sudo systemctl restart postgresql
sudo ufw allow from 10.0.0.20 to any port 5432 proto tcp
```

The server listens, the file allows that role from that address, and the firewall passes only that client. Test it from the application server with `pg_isready -h 10.0.0.5`, which prints `accepting connections` when all three layers agree.

### In practice

- Install and verify PostgreSQL: `sudo apt install postgresql`, `sudo systemctl enable --now postgresql`, `sudo -u postgres psql -c 'SELECT version();'`, then `pg_isready`.
- Install and harden MariaDB: `sudo apt install mariadb-server`, `sudo systemctl enable --now mariadb`, `sudo mariadb-secure-installation`, then `sudo mariadb -e 'SELECT VERSION();'`.
- A remote application is refused. Check in order: does `ss -tlnp` show the server listening on a non-local address, does `pg_hba.conf` allow this role from that address, does the firewall pass the port? The first failing layer is your answer.

### Common mistakes

- Listening on `0.0.0.0` with a broad `pg_hba.conf` rule such as `0.0.0.0/0`, which exposes the database to everyone who can reach the host.
- Changing `listen_addresses` or `bind-address` and forgetting that a restart, not a reload, is needed for them to take effect.
- Skipping the hardening step on MariaDB and leaving anonymous users or the test database in place.
- Putting a broad rule above a narrow one in `pg_hba.conf` and forgetting that the first match wins.

### Key ideas

- Install from the distribution, enable the service, and let the service account own the data. The server never runs as root.
- Local admin access uses peer authentication or the socket, so no password is needed for `sudo -u postgres psql` or `sudo mariadb`.
- Both servers listen only on localhost by default. Change that only for a real need, and restart afterwards.
- `pg_hba.conf` is read top to bottom and the first matching line wins.
- Run `mariadb-secure-installation` on every new MariaDB server.

### Key terms

- **Peer authentication**: PostgreSQL trusts the operating system's user name for local connections.
- **`pg_hba.conf`**: the PostgreSQL file that lists which users may connect to which databases from which addresses, and how they prove who they are.
- **`scram-sha-256`**: the recommended PostgreSQL password authentication method.
- **`bind-address`**: the MariaDB setting for which address the server listens on.

## Lesson 3: Users and privileges

The shop's web application needs to read and write orders. The easy way to give it access is to hand it the superuser password, and that is the most dangerous thing you can do: a single flaw in the application, such as an SQL injection, then gives an attacker complete control over every database on the server. This lesson teaches the alternative. Each application gets its own database and its own account, with only the access it needs, so one compromised application cannot read the others' data. By the end you can create and review accounts in both servers and withdraw access when it is no longer needed.

### The principle of least privilege

**Least privilege** means giving an account only the access its job requires, and nothing more. For a database, that results in a simple pattern. Create one database per application. Create one account per application, and let it connect only from the address its application runs on. Grant that account the actions the application performs, and no others.

A **privilege**, also called a grant, permits one action on one object. `SELECT` on a table lets you read it, `INSERT` lets you add rows, and `ALL PRIVILEGES` on a database allows everything inside it. The wider the grant, the more a stolen password is worth.

### Creating an account in PostgreSQL

PostgreSQL uses one concept, the **role**, for both users and groups. A role that can sign in is created with `LOGIN`. The simplest approach for an application is to create a login role and make it the **owner** of its own database, so it can create tables and change them there, and nowhere else.

```bash
sudo -u postgres createuser --login appuser
sudo -u postgres createdb --owner=appuser appdb
sudo -u postgres psql -c '\password appuser'
sudo -u postgres psql -c '\du'
```

`createuser` and `createdb` are small wrapper programs for the matching SQL statements. `\password appuser` prompts for the password twice and stores it hashed, so it never appears in your shell history or the process list. `\du` lists the roles, and `\l` lists the databases with their owners. The role can now connect, provided `pg_hba.conf` allows it as shown in Lesson 2.

### Creating an account in MariaDB

MariaDB identifies an account by two parts: a name and the **host** it connects from, written `'name'@'host'`. These are different accounts: `'appuser'@'localhost'` and `'appuser'@'10.0.0.20'`. A host of `'%'` means any address, which you should avoid when one fixed address will do.

```sql
CREATE DATABASE appdb CHARACTER SET utf8mb4;
CREATE USER 'appuser'@'10.0.0.20' IDENTIFIED BY 'use-a-long-random-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON appdb.* TO 'appuser'@'10.0.0.20';
SHOW GRANTS FOR 'appuser'@'10.0.0.20';
```

Read the `GRANT` statement as: allow these four actions on all tables (`*`) in `appdb`, to this account. Notice what is missing: `DROP`, `CREATE` and `ALTER`. The running application can work with data but cannot destroy tables. `SHOW GRANTS` prints what an account may do, which you use to confirm the result. In current MariaDB versions `CREATE USER` and `GRANT` take effect immediately; `FLUSH PRIVILEGES` is only needed after you edit the privilege tables directly, which you should not do.

### Two accounts for two jobs

Applications run with a small set of rights, but developers sometimes need to change the table structure when a new version of the application is released. Giving the running application the extra rights "just in case" undoes the point. A cleaner design uses two accounts: a restricted one that the running application uses every day, and a separate, more powerful one used only during deployments to change the schema. If the application is compromised, the attacker holds the restricted account.

### Passwords

The database password has to reach the application somehow, and where it is stored matters. Keep it in a secret store, or at least in a configuration file readable only by the application's service account, as Module 12 on sudo and Module 10 on permissions explain. Never put it in a script that is stored in version control or in a ticket. Passwords given on the command line show up in the process list and in shell history, which is why `\password` is better than typing `ALTER ROLE ... PASSWORD '...'`.

### Reviewing and removing access

Accounts accumulate. Someone leaves, a project ends, and the account stays with its password. Review what exists on a schedule: `\du` and `\l` in `psql`, and `SELECT User, Host FROM mysql.user;` in MariaDB. Remove what is no longer used, or narrow it:

```sql
REVOKE DELETE ON appdb.* FROM 'appuser'@'10.0.0.20';
DROP USER 'olduser'@'localhost';
```

`REVOKE` withdraws one privilege and `DROP USER` removes the account. Check whether anything still depends on an account before you drop it, because the application using it will fail at its next connection. A safer habit is to lock the account first (PostgreSQL: `ALTER ROLE olduser NOLOGIN;`), wait a few days for complaints, and drop it only when nobody has noticed.

### In practice

- A developer asks for access to production data "to debug something". Instead of sharing the application's account, you create a separate account with `SELECT` only on the tables they need, and remove it when the work is done.
- An application stops working after you tightened its grants. The log shows `permission denied` for a table. `SHOW GRANTS` or `\dp tablename` in `psql` shows which privilege is missing, and you add that one privilege rather than widening everything.
- During an audit, `SELECT User, Host FROM mysql.user;` shows `'olduser'@'%'`. You confirm nothing uses it and drop it.

### Common mistakes

- Giving the application the superuser or `root` account because "it just works".
- Using `'user'@'%'` (any host) when one fixed address would do.
- Forgetting that a developer who needs schema changes may need more privileges than the running application does. Use two accounts, not one broad one.
- Leaving accounts of finished projects in place with working passwords.

### Key ideas

- Create one database and one account per application, so a compromise stays inside one application.
- A privilege allows one action on one object. Grant the smallest set that works.
- PostgreSQL uses roles with `LOGIN`. MariaDB accounts are a name plus the host they connect from.
- Use a restricted account for the running application and a separate one for schema changes.
- Review accounts regularly and use `REVOKE` and `DROP USER` to remove unused access.

### Key terms

- **Least privilege**: giving an account only the access it needs for its job.
- **`GRANT` / `REVOKE`**: the SQL statements that add and remove privileges.
- **Role**: PostgreSQL's single concept for users and groups.
- **Host part**: the client address a MariaDB account is allowed to connect from.

## Lesson 4: Backups and restores

At 09:15 a developer drops the wrong table on the production database. Everyone looks at you. Whether the next hour is a calm restore or a disaster depends entirely on decisions made weeks earlier: what you backed up, where you stored it, and whether you ever tried to restore it. This lesson teaches how database backups work, which kind to use, how to schedule and store them, and how to prove they work. It focuses on the dependable approach for small and medium servers: a logical backup, copied away from the host and restored on a schedule.

### Why a file copy is not a backup

You already know from Lesson 1 that copying the data directory of a running server gives an inconsistent copy. The server keeps parts of the data in memory and writes files in an order that is only consistent as a whole. For that reason, database backups are made by the database's own tools, which read the data through the server and produce something that is consistent at a single moment. Think of photographing a busy shop: a photo taken in one instant is accurate, but walking through the shop and sketching each shelf in turn captures a different moment on every shelf.

### Logical backups

A **logical backup** is an export of the data, as SQL statements or an archive that can recreate it. The tool does the equivalent of reading every table and writing out what is needed to rebuild it. Logical backups have three practical strengths: they work across server versions, they are easy to restore into a different server, and you can restore one database without touching the others. Their weakness is time: on a very large database both the dump and the restore are slow, because the server has to rebuild every index.

The tools are `pg_dump` for one PostgreSQL database, `pg_dumpall` for every database in the cluster (add `--globals-only` to save just roles and other cluster-wide objects that `pg_dump` skips), and `mariadb-dump` (older name `mysqldump`) for MariaDB. For PostgreSQL, the custom format selected with `-Fc` produces a compressed archive that `pg_restore` can restore selectively. For MariaDB, add `--single-transaction`, which makes the dump read all InnoDB tables as they were at one moment without locking the application out.

### Physical backups

A **physical backup** copies the data files themselves, taken through the server's own mechanism, for example `pg_basebackup` for PostgreSQL. It is faster for large databases and it is the starting point for point-in-time recovery, which Lesson 6 covers. But it can only be restored to the same major version of the server. For a small server, begin with logical backups. A physical backup of a running PostgreSQL server also has to be taken through the server's backup mechanism, so that the copied files and the log of changes made during the copy can be put back together, which is what `pg_basebackup` handles for you.

### A complete example

Here is a PostgreSQL backup and restore for `appdb`. Output is piped into `sudo tee` because the `>` redirect would run as your own user, who cannot write to `/var/backups`:

```bash
sudo -u postgres pg_dump -Fc appdb | sudo tee /var/backups/appdb-$(date +%F).dump > /dev/null
sudo -u postgres createdb appdb_test
sudo -u postgres pg_restore --dbname=appdb_test /var/backups/appdb-2026-12-17.dump
sudo -u postgres psql -d appdb_test -c '\dt'
```

The first line dumps the database to a file named with today's date (`date +%F` prints `2026-12-17`). The second creates an empty scratch database, the third loads the backup into it, and the fourth lists its tables, which is your proof that the backup contains data. The MariaDB version has the same shape:

```bash
sudo mariadb-dump --single-transaction appdb | gzip | sudo tee /var/backups/appdb-$(date +%F).sql.gz > /dev/null
sudo mariadb -e 'CREATE DATABASE appdb_test;'
gunzip -c /var/backups/appdb-2026-12-17.sql.gz | sudo mariadb appdb_test
```

### Scheduling, retention and credentials

A backup that depends on someone remembering is not a backup. Run it from a **systemd timer** or from cron (Module 18). Here is a cron entry that backs up every night at 02:30. A percent sign has a special meaning in a crontab, so each one must be written `\%`:

```bash
# /etc/cron.d/appdb-backup  (runs at 02:30 every day)
30 2 * * * postgres pg_dump -Fc appdb > /var/backups/postgresql/appdb-$(date +\%F).dump
```

The line runs as the `postgres` user, so the target directory has to be writable by that user. Unattended jobs also need credentials without typing a password. PostgreSQL reads `~/.pgpass`, and MariaDB reads `~/.my.cnf`. Protect these with `chmod 600`.

**Retention** is the rule that decides how long to keep backups, for example seven daily copies. Without one, backups fill the disk, and a full disk stops the database. A simple rule can be enforced with `find`:

```bash
find /var/backups -name 'appdb-*.dump' -mtime +7 -delete
```

Test the `find` command without `-delete` first, so you see which files it would remove.

### Keep them elsewhere, and test them

Backups on the same disk as the database die with it. Copy them to another host or a storage service, which Module 27 covers. Then test. A **restore test** means loading the latest backup into a scratch database and checking the result, on a schedule, not just once. A job can fail silently for months, for instance because it ran as the wrong user and wrote an error message into the dump file. Checking the exit status and the file size catches the obvious cases. Only a restore tells you the data is usable.

### In practice

- After the 09:15 incident, you restore last night's dump into `appdb_test`, copy out the one dropped table, and load it into production, which leaves everything else untouched. This is the main practical advantage of a logical backup.
- A backup file is 0 bytes. `ls -l /var/backups` shows it, and the cron log shows `pg_dump` ran as a user without access. You fix the user and check the exit status in the job.
- Before a large upgrade you take a manual dump and restore it on a spare VM to confirm the procedure.

### Common mistakes

- Keeping the only backup on the same disk as the database.
- Never testing a restore, then discovering that the file is empty or the dump failed halfway.
- Dumping with the wrong user, so the job writes an error message to the dump file or produces an empty file. Check the exit status and the file size.
- Copying `/var/lib/postgresql` or `/var/lib/mysql` from a running server and calling it a backup.
- Forgetting roles: `pg_dump` alone does not save them.

### Key ideas

- Make backups with the database's own tools. A file copy of a running server is not a backup.
- A logical backup (`pg_dump`, `mariadb-dump`) is portable and restores one database easily. A physical backup is faster for large data.
- Use `-Fc` for PostgreSQL and `--single-transaction` for MariaDB InnoDB dumps.
- Automate with timers or cron, protect credentials with `chmod 600`, and apply a retention rule.
- Store copies off the host and prove them with regular restore tests.

### Key terms

- **Logical backup**: an export of the data as SQL or an archive, made by the database's own tool.
- **Physical backup**: a copy of the server's data files.
- **Retention**: how long backups are kept before they are deleted.
- **Restore test**: loading a backup into a spare database to prove it works.

## Lesson 5: Basic monitoring

A database rarely fails without warning. It gets slower first, or its disk fills, or it runs out of connections, and users notice before you do unless you look. This lesson gives you a small set of checks that answer the questions you are asked in an incident: is the server up, who is using it, is it running out of space, and is it sized sensibly. You will also learn the two most common settings that administrators tune and when to leave them alone.

### Is it up?

The first check is whether the service runs and answers. `systemctl status postgresql` shows the service state, and the programs `pg_isready` and `mariadb-admin ping` ask the server itself. A running service can still refuse connections while it recovers after a crash, so prefer the application-level check when you need to know whether users can connect:

```bash
pg_isready
mariadb-admin ping
```

`pg_isready` prints `accepting connections` and exits with status `0` when healthy. `mariadb-admin ping` prints `mysqld is alive`. If the check fails, read the log before restarting anything: a restart during crash recovery only makes the server begin recovery again and hides the message that explains why it crashed.

### Who is connected and what are they doing?

When the server is slow, look at its sessions. PostgreSQL exposes them in the view `pg_stat_activity`, and MariaDB in the process list:

```bash
sudo -u postgres psql -c 'SELECT pid, usename, state, query FROM pg_stat_activity;'
sudo mariadb -e 'SHOW FULL PROCESSLIST;'
```

Read the output for three things: many sessions in the same state, one session running for a very long time, and sessions waiting on others. Sessions marked `idle` are connected but doing nothing, and a large pile of them is a sign that the application opens connections and never closes them. The state `idle in transaction` is worse: the session has started a transaction and then stopped, which holds locks that block other sessions and prevents the server from cleaning up old data.

### Disk space and size

A database that cannot write to disk stops accepting changes. Watch the free space of the filesystem that holds the data directory with `df -h /var/lib`, and find out which databases are growing:

```bash
sudo -u postgres psql -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database;"
sudo mariadb -e "SELECT table_schema, ROUND(SUM(data_length + index_length)/1024/1024) AS size_mb FROM information_schema.tables GROUP BY table_schema;"
```

Databases are rarely the only thing on the disk. Local backups, log files and old dumps often fill it, so check them first when space disappears. Growth over time matters more than one reading, so record the size of each database weekly, in a file or a monitoring system, and you can tell steady growth from a sudden jump and predict when the disk will fill.

### Logs

The server writes its errors and warnings to a log. On Debian and Ubuntu PostgreSQL logs under `/var/log/postgresql/`, and MariaDB logs to the journal or to `/var/log/mysql/`. Because both run under systemd, `journalctl -u postgresql --since "1 hour ago" --no-pager` is a good start. Look for `FATAL` and `ERROR` lines in PostgreSQL and for crash-recovery messages after a restart. In MariaDB, the equivalent signs are lines containing `[ERROR]` and messages about InnoDB recovery. The log also records failed login attempts, so a sudden burst of them from one address is worth a look.

### Memory and connections

Two groups of settings decide how well a server uses the machine. The first is memory for caching. PostgreSQL's `shared_buffers` and MariaDB's `innodb_buffer_pool_size` set how much data the server keeps in memory so it does not read the disk each time. The defaults are small and cautious, because the server cannot know how much memory it may use. On a dedicated database server, raise the value in steps, read the documentation for your version, and measure after each change. Never set it above the memory the machine can spare, because the operating system also needs memory for its own cache and for client sessions, and a server that starts swapping becomes far slower than one with a small cache.

The second group is the connection limit, `max_connections`. It caps how many clients can be connected at the same moment. Each connection costs memory, so raising the limit makes the server hungrier and rarely fixes the cause. When an application reports "too many connections", it is usually opening more connections than it needs, and the proper cure is a **connection pool**: a small set of connections that the application's requests share.

Memory and connection settings need a restart in PostgreSQL. Change one with `ALTER SYSTEM`, which writes it to `postgresql.auto.conf`, restart, and check:

```bash
sudo -u postgres psql -c "ALTER SYSTEM SET shared_buffers = '512MB';"
sudo systemctl restart postgresql
sudo -u postgres psql -c 'SHOW shared_buffers;'
```

### Finding slow queries

When users say "the app is slow", the cause is often a handful of queries. Both servers can log queries that take longer than a threshold: `log_min_duration_statement` in PostgreSQL and `slow_query_log` with `long_query_time` in MariaDB. Turn it on, collect a day of data, and hand the list to the developers. Fixing a slow query is their job, and the log gives them evidence instead of a guess. Choose a threshold that fits your system, for example one second, because logging every statement would itself slow the server and fill the disk with log files.

### In practice

- The application times out. `pg_isready` says the server accepts connections, so you look at `pg_stat_activity` and see 100 sessions `idle in transaction`, all from the application server, which points the developers at a connection leak.
- At 03:00 an alert says the disk is 95% full. `df -h /var/lib` confirms it, and `du -sh /var/backups/*` shows old dumps never deleted. The retention rule from Lesson 4 was missing.
- After a reboot, `journalctl -u postgresql` shows the server replaying its log, which explains why connections failed for a minute.

### Common mistakes

- Tuning blindly from a blog post without measuring before and after.
- Letting the data disk fill with backups, logs or old dumps, which then crashes the database.
- Raising `max_connections` to hide an application that leaks connections.
- Killing a long query without finding out what it was doing and who is waiting for it.

### Key ideas

- Check that the service is up with `systemctl`, `pg_isready` or `mariadb-admin ping`.
- `pg_stat_activity` and `SHOW PROCESSLIST` show who is connected and what they are running.
- A full disk stops the database, so watch free space and the size of every database.
- Memory settings (`shared_buffers`, `innodb_buffer_pool_size`) are the main tuning lever. Change them in steps, within the memory you have, and measure.
- Fix connection problems with a connection pool, not a bigger `max_connections`. Use slow-query logs to give developers evidence.

### Key terms

- **`pg_stat_activity`**: the PostgreSQL view that lists current sessions and their queries.
- **Buffer pool**: the memory a database uses to cache data pages.
- **Connection pool**: a small set of reused connections shared by an application.
- **Slow query log**: a log of queries that took longer than a chosen time.

## Lesson 6: Replication basics and point-in-time recovery

A nightly dump can only bring you back to last night. That is not enough when the database takes orders all day: if a table is dropped at 14:32, restoring the 02:30 dump loses twelve hours of orders. A second problem is that a single server is a single point of failure, so a dead disk means an outage. Two techniques address these, and they solve different problems. **Replication** keeps a second, live copy of the database. **Point-in-time recovery** (PITR) lets you rewind to a moment just before a mistake. After this lesson you will understand how each works, what it needs, how to set it up on PostgreSQL, and why replication is never a substitute for a backup.

### Replication: a live copy

In **replication**, one server, the **primary**, sends every change it makes to one or more **replicas**, also called standbys. A replica applies the same changes, so it stays almost identical to the primary. This protects against a failed server, because you can switch to the replica, and it lets read-only queries such as reports run on the replica instead of the primary.

Replication does not protect against mistakes. A `DROP TABLE` on the primary is a change like any other and reaches the replica within moments. Replication is not a backup.

### How PostgreSQL does it

PostgreSQL records every change in a **write-ahead log** (WAL) before it changes the data files. The log exists so that the server can recover after a crash, and the same log is what replication sends. With **streaming replication**, a standby connects to the primary and receives the WAL as it is written, then replays it.

A standby needs a starting point: a copy of the primary's data directory. `pg_basebackup` makes that copy over the network. The primary needs three things: a role with the `REPLICATION` attribute, a line in `pg_hba.conf` that allows that role to connect to the special database called `replication` from the standby's address, and enough WAL sender processes (`max_wal_senders`, which defaults to 10). The `wal_level` setting must be at least `replica`, and that is already the default in current releases.

### Setting up a standby

On the primary (`10.0.0.11`), create the role and allow the standby (`10.0.0.12`):

```bash
sudo -u postgres psql -c "CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'change-me';"
# add to pg_hba.conf (path /etc/postgresql/16/main/ on Debian and Ubuntu; the version number varies):
# host  replication  replicator  10.0.0.12/32  scram-sha-256
sudo systemctl reload postgresql
```

On the standby, stop PostgreSQL, empty the data directory, and copy the primary into it:

```bash
sudo -u postgres pg_basebackup -h 10.0.0.11 -U replicator \
  -D /var/lib/postgresql/16/main -R -P
sudo systemctl start postgresql
```

The `-R` option writes the connection details into `postgresql.auto.conf` as `primary_conninfo` and creates an empty file named `standby.signal`. The presence of that file tells PostgreSQL to start as a standby and keep following the primary instead of opening for writes. `-P` shows progress.

Check it from both sides. On the primary, `pg_stat_replication` lists connected standbys and how far they have replayed:

```bash
sudo -u postgres psql -c 'SELECT client_addr, state, sent_lsn, replay_lsn FROM pg_stat_replication;'
sudo -u postgres psql -c 'SELECT pg_is_in_recovery();'
```

Run the second statement on the standby: it prints `t` (true) because a standby is permanently "in recovery", replaying changes. If `sent_lsn` and `replay_lsn` are close together, the standby keeps up.

### MariaDB replication in outline

MariaDB works on the same principle with a different mechanism. The primary writes every change to its **binary log**, which needs `log_bin` enabled and a unique `server_id`. The replica gets its own `server_id`, is told where the primary is with `CHANGE MASTER TO`, and begins with `START SLAVE`. MariaDB 10.5 and later also accept the newer spellings that use `REPLICA`. As with PostgreSQL, the replica needs a starting copy of the data from a consistent backup, taken together with the primary's binary log position.

### Point-in-time recovery

PITR answers the 14:32 problem. It needs two ingredients. The first is a **base backup**, a full physical copy taken at some time. The second is an unbroken series of change logs from that moment onward: archived WAL files in PostgreSQL, binary logs in MariaDB. To recover, you restore the base backup and then replay the logs forward, stopping just before the mistake.

PostgreSQL archives WAL by running a command for every finished log segment:

```ini
archive_mode = on
archive_command = 'test ! -f /backup/wal/%f && cp %p /backup/wal/%f'
```

`%p` is the path of the segment and `%f` is its file name. The `test ! -f` part refuses to overwrite a file that already exists. Real systems normally use a tool such as pgBackRest or WAL-G rather than a bare `cp`, because they check, compress and track the archive, but the idea is identical. Changing `archive_mode` needs a restart.

To recover, stop the server and restore the base backup into the data directory. Then tell PostgreSQL how to fetch archived segments and where to stop, and create the signal file `recovery.signal`:

```bash
# in postgresql.conf or postgresql.auto.conf:
# restore_command = 'cp /backup/wal/%f "%p"'
# recovery_target_time = '2026-12-18 14:31:00'
sudo -u postgres touch /var/lib/postgresql/16/main/recovery.signal
sudo systemctl start postgresql
```

PostgreSQL replays the log until the target time, then **pauses** by default. Look at the data. If the dropped table is back, run `SELECT pg_wal_replay_resume();` to finish recovery and open the database for writes. If it is not the right moment, shut the server down and set a later target to carry on replaying. A target earlier than the point already reached cannot be used, so for that you restore the base backup again and start the replay over.

For MariaDB, restore the last full backup and replay the binary logs up to the chosen moment. The replay must begin at the binary log position the backup was taken at, so write that position down when you make each backup (`mariadb-dump` can record it in the dump with its `--master-data` option, whose name differs in newer versions). The command below shows only the stopping point:

```bash
sudo mariadb-binlog --stop-datetime="2026-12-18 14:31:00" /var/lib/mysql/mysql-bin.000012 | sudo mariadb
```

### Test the recovery, not just the backup

A base backup with a gap in its archived logs restores only as far as the gap. The archive can stop quietly, for example when the destination disk fills. Check regularly that new segments arrive, remove old ones by a rule, and, above all, practise a full PITR on a spare server. The day you need it is the wrong day to learn the procedure. Write the steps down as you practise, including the target-time format and the paths, so the person on call during a real incident can follow them without guessing.

### In practice

- A colleague deletes a customer table at 14:32. You restore the weekend base backup on a spare server, set `recovery_target_time` to 14:31:00, and replay the archive. After checking the table, you export it and import it into production.
- Monitoring warns that the standby is 30 minutes behind. `pg_stat_replication` shows `replay_lsn` falling behind `sent_lsn`, so the standby cannot apply changes fast enough, which points to its slow disk.
- Failover: the primary has failed. Before promoting the standby, you confirm the old primary is stopped, so that two servers do not accept writes at the same time.

### Common mistakes

- Treating a replica as a backup. A dropped table disappears from the replica a moment after the primary.
- Turning on WAL archiving or the binary log but never checking that the files arrive, or never deleting old ones until the disk fills.
- Never testing a PITR restore until the day it is needed, then finding a gap in the archive.
- Putting the replication password in a world-readable file, or allowing `replication` connections from every address in `pg_hba.conf`.
- Promoting a standby without making sure the old primary is stopped, which leaves two servers accepting writes.

### Key ideas

- Replication copies each change from a primary to replicas. It protects against a failed server, not against mistakes.
- PostgreSQL streams its write-ahead log. A standby starts from `pg_basebackup -R`, which creates `standby.signal`.
- MariaDB replicates through the binary log, with a unique `server_id` on each server.
- PITR needs a base backup plus an unbroken archive of logs. Restore, replay to a target time, check, then resume.
- Monitor the archive and practise recovery on a spare server.

### Key terms

- **Replication**: continuously copying changes from a primary database server to one or more replicas.
- **WAL (write-ahead log)**: PostgreSQL's record of every change, used for crash recovery, replication and PITR.
- **Binary log**: MariaDB's record of data changes, used for replication and point-in-time recovery.
- **Base backup**: a full copy of the data directory that PITR starts from.
- **PITR (point-in-time recovery)**: restoring a base backup and replaying logs up to a chosen moment.
