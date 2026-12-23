# Module 63: Database Administration Basics

Sooner or later an application owner asks for "a database". As a Linux administrator you are not usually the person who designs the tables, but you install the server, secure it, give the application the access it needs and nothing more, and make sure the data can be restored. This module uses PostgreSQL and MariaDB, the two open source servers you will meet most often on Linux. It covers what a database server is, installing and securing it, users and privileges, backups and restores, basic monitoring, and replication with point-in-time recovery. Package names and paths below follow Debian and Ubuntu, with the RHEL family noted where it differs. One example runs through the whole module: a web shop whose application server, at `10.0.0.20`, needs a database called `appdb` on a database server at `10.0.0.5`.

## Lesson 1: Database basics

The developers of the shop have finished the application and ask you for "a database for it". Before you install anything you need a picture of what you are being asked to run. A database server is a service that stores structured data and answers questions about it from applications, and it has to do so quickly, for many users at once, without losing or mixing up their changes. By the end of this lesson you should be able to say what a relational database is, how a client reaches the server, where the data lives and which parts of the job are yours.

### What a relational database stores

Imagine a spreadsheet for the shop's customers: one row for each customer, and columns for the name, the email address and the date they joined. A second spreadsheet holds orders, with a column that says which customer each order belongs to. A **relational database** is this idea made strict and fast. Data lives in **tables** made of rows and columns, tables are linked by shared values, and each column has a defined type, such as number, text or date. Applications and administrators ask for data in **SQL**, the Structured Query Language. A sentence such as "give me every order from customer 42 placed this month" becomes a short SQL statement, and the server works out how to find the answer.

The server also guarantees that changes behave sensibly. If an order is saved together with its items, either all of it is stored or none of it, even if the power fails halfway. This property, called a **transaction**, is why you use a database server instead of text files in a folder.

### PostgreSQL and MariaDB

You will meet two free database servers most often on Linux. **PostgreSQL** is known for strict standards and a rich feature set. **MariaDB** is a community fork of MySQL, created by MySQL's original developers, and is the default MySQL-compatible server in most Linux distributions. Both run as ordinary systemd services and are packaged by every major distribution. Their commands differ, and this module shows both, but the ideas are the same: one server process, many databases, and access controlled by accounts inside the database.

One server holds many **databases**, and each database holds tables. Do not confuse the two: the server is the running service and a database is a named collection inside it. Access is granted to **roles** in PostgreSQL and to **users** in MariaDB. These accounts exist only inside the database server. They are not Linux accounts, even when the names match.

### How clients connect

Clients reach the server in one of two ways. Over the network, they connect to a TCP port: **5432** for PostgreSQL and **3306** for MariaDB. On the same machine they can use a **Unix socket**, a special file that works like a local phone line and involves no network at all. The socket is why `sudo -u postgres psql` works on a server that accepts no remote connections. Which clients may use which route is a security decision, covered in lesson 2.

### Where the data lives

The server keeps its data in a **data directory**, for example `/var/lib/postgresql/` for PostgreSQL and `/var/lib/mysql/` for MariaDB. It writes there constantly and holds many changes in memory before they reach the disk. Copying the directory while the server is running therefore gives you a set of files from different moments, and a server that may refuse to start from them. Always use the server's own tools to back up (lesson 4), and never edit files in the data directory by hand.

### Choosing between the two servers

Often the choice has already been made by the application. Some software supports only one of the two, and the vendor's documentation says which. When you do have a choice, either works for a small shop. PostgreSQL is usually preferred when the data model is complex, when strict correctness matters or when the team wants advanced features. MariaDB is common for web applications built on the MySQL family, and many administrators already know it. Pick one, run it well, and avoid running both without a reason, because each one doubles what you must patch, back up and monitor. Whichever you choose, install the version that your distribution packages, because it gets security fixes through the normal update channel.

### What is your job

The split of work is usually clear. Developers design the tables and write the queries. You run the server: install it, keep it patched, secure it, create accounts, make backups and prove they can be restored, and watch its health. When the application is slow, you often find the cause with the monitoring in lesson 5 and pass the evidence to the developers, who decide how to change the query or the table. The boundary is not always sharp, and a good administrator learns enough SQL to read a query and recognise an obvious problem, such as a table scanned in full on every page view. But if a fix means changing a table or the application's code, say so and let the owners decide, because you do not know what else depends on it.

### In practice

- You are asked whether the new shop server already has a database. Check for the services and for anything listening on their ports:

```bash
systemctl status postgresql
systemctl status mariadb
ss -tlnp | grep -E '5432|3306'
```

`systemctl status` shows `active (running)` for a running service and `could not be found` if the package is missing. In the `ss` output, a local address of `127.0.0.1:5432` means the server accepts connections only from the same machine, and `0.0.0.0:5432` means it accepts them from the network.

- Find out where a running server keeps its data, which is the first thing to know before sizing a disk or a backup:

```bash
sudo -u postgres psql -c 'SHOW data_directory;'
sudo mariadb -e 'SELECT @@datadir;'
```

### Common mistakes

- Treating the data directory like ordinary files and copying it while the service is running. The copy is usually inconsistent and may not start.
- Opening the database port to the whole network when only one application server needs it.
- Confusing the operating system user with the database user. They are separate lists, even when the names match.

### Key ideas

- A relational database stores data in tables of rows and columns and is queried with SQL. Transactions make a group of changes succeed or fail as one.
- PostgreSQL and MariaDB are free, run as systemd services and use similar ideas with different commands.
- One server holds many databases. Access goes to roles (PostgreSQL) or users (MariaDB), which are separate from Linux accounts.
- Clients connect on TCP port 5432 (PostgreSQL) or 3306 (MariaDB), or through a local Unix socket.
- The data directory is managed by the server. Use its backup tools, not file copies. The administrator runs the server, and developers design the tables.

### Key terms

- **SQL**: the language used to query and change data in a relational database.
- **Transaction**: a group of changes that is stored completely or not at all.
- **Role / user**: an identity inside the database that can own objects and hold privileges.
- **Data directory**: where the server keeps its files on disk.
- **Socket**: a local file that clients on the same machine use instead of a network port.

## Lesson 2: Installing and securing

You have the request, and `appdb` has to exist by Friday. A freshly installed database server is a service that holds the company's data, so what you leave open at install time matters. The task has three parts: install the server from the distribution's repositories, learn how you, the administrator, get in, and then limit who else can connect. By the end of this lesson you should be able to install either server, explain how the first login works, and open the network to exactly one client.

### Installing and starting

On Debian and Ubuntu, `apt install postgresql` or `apt install mariadb-server` installs the server and starts it at once. On the RHEL family you use `dnf install postgresql-server` or `dnf install mariadb-server`, and the services are not started or enabled for you. PostgreSQL there also needs a one-time `sudo postgresql-setup --initdb` to create its data directory before the first start. Enable the service so it comes back after a reboot with `systemctl enable --now postgresql` or `systemctl enable --now mariadb`.

The packages create a service account, `postgres` or `mysql`, that owns the data files. The server runs as that account, never as root, so a flaw in the server exposes only the database files and not the whole machine.

### How the administrator gets in first

A new server has no accounts you created, so how do you log in? Both servers use the operating system for the first login. On Debian and Ubuntu, PostgreSQL uses **peer authentication** for local connections: the server asks the kernel which Linux user is on the other end of the socket, and lets that user in as the database role with the same name. So `sudo -u postgres psql` works because you became the Linux user `postgres`, which maps to the database superuser, and no password is needed. MariaDB works the same way for root: `sudo mariadb` connects as the Linux root user through the socket and is accepted as the database root. This is convenient and safe for local administration, because only people who already have root or the service account can use it.

### Who may connect over the network

By default neither server is reachable from other machines. PostgreSQL's `listen_addresses` in `postgresql.conf` defaults to `localhost`. On Debian and Ubuntu, MariaDB binds to `127.0.0.1`, set by `bind-address` in its configuration. Only change these when a remote client really needs access, and then list the single address of the database host's own network interface, such as `10.0.0.5`, in place of `0.0.0.0`, which would listen on every interface.

Listening is only half of the decision. PostgreSQL also has `pg_hba.conf` (host-based authentication), a file where each line says which database, which user and which client address may connect, and how they must prove who they are. The file is read from the top down and the **first matching line wins**, so a broad rule above a narrow one makes the narrow one useless. A line allowing `appuser` to reach `appdb` from the application server at `10.0.0.20` only, using the `scram-sha-256` password method, is the pattern to copy. SCRAM is the current recommended method, and older ones such as `md5` are weaker. Finally, a firewall rule on the database host that allows port 5432 from `10.0.0.20` only gives a second layer if the configuration is ever wrong.

### Keeping the server patched

Both servers receive security updates through the normal package updates, and a database that is never updated slowly becomes a known target. Apply minor updates regularly, because they fix bugs and security flaws without changing how the data is stored. A minor update restarts the service, which briefly disconnects the application, so schedule it in a quiet period and check afterwards with `pg_isready` or `mariadb-admin ping`. A major version upgrade, for example PostgreSQL 15 to 16, is different: it changes the on-disk format, so it needs a planned procedure with a tested backup, and it is never done by an unattended update.

### Hardening MariaDB

A MariaDB install comes with a few leftovers meant for ease of testing: a sample database called `test`, and in older setups accounts with no name. The script `mariadb-secure-installation` (called `mysql_secure_installation` before MariaDB 10.4) walks through removing them, confirms how root logs in and can remove remote root access. Run it once after installing. It asks questions, so read each before answering. The first one is usually about how root authenticates. On Debian and Ubuntu the socket method already described is the right answer, and you should not switch to a root password just because the script offers it. Say yes to removing anonymous users, yes to disallowing root login from the network, and yes to removing the test database. Afterwards, check with `SELECT User, Host FROM mysql.user;` that only the accounts you expect remain.

### In practice

- Install PostgreSQL and confirm it works. `pg_isready` reports whether the server accepts connections:

```bash
sudo apt install postgresql
sudo systemctl enable --now postgresql
sudo -u postgres psql -c 'SELECT version();'
pg_isready
```

A healthy server answers `accepting connections`.

- Install and harden MariaDB:

```bash
sudo apt install mariadb-server
sudo systemctl enable --now mariadb
sudo mariadb-secure-installation
sudo mariadb -e 'SELECT VERSION();'
```

- Let the application server at `10.0.0.20` reach PostgreSQL on the database host at `10.0.0.5`. In `postgresql.conf` set `listen_addresses = 'localhost,10.0.0.5'`, then add one line to `pg_hba.conf`. A change to `listen_addresses` needs a restart, while a reload is enough for `pg_hba.conf`:

```ini
# TYPE  DATABASE  USER     ADDRESS        METHOD
host    appdb     appuser  10.0.0.20/32   scram-sha-256
```

```bash
sudo systemctl restart postgresql
sudo ufw allow from 10.0.0.20 to any port 5432 proto tcp
```

The `/32` means one single address. From any other machine, the connection is refused before a password is even asked.

### Common mistakes

- Listening on `0.0.0.0` with a broad `pg_hba.conf` rule such as `0.0.0.0/0`, which exposes the database to everyone who can reach the host.
- Changing `listen_addresses` or `bind-address` and forgetting that a restart, not a reload, is needed for them to take effect.
- Skipping the hardening step on MariaDB and leaving anonymous users or the test database in place.

### Key ideas

- Install from the distribution packages and enable the service. The RHEL family needs a one-time `postgresql-setup --initdb`.
- The server runs as `postgres` or `mysql`, not root. The local administrator gets in through the Unix socket, with `sudo -u postgres psql` or `sudo mariadb`.
- `listen_addresses` and `bind-address` decide where the server listens, and default to the local machine only. Change them to specific addresses and restart.
- `pg_hba.conf` is read from the top and the first matching line wins. Use `scram-sha-256` and a single-address rule.
- `mariadb-secure-installation` removes the test database and anonymous users.

### Key terms

- **Peer authentication**: PostgreSQL trusts the operating system's user name for local connections.
- **`pg_hba.conf`**: the PostgreSQL file that lists which users may connect to which databases from which addresses, and how they prove who they are.
- **`scram-sha-256`**: the recommended PostgreSQL password authentication method.
- **`bind-address`**: the MariaDB setting for which address the server listens on.

## Lesson 3: Users and privileges

The server is up and the network rule is in place. The next question is the one that decides how bad a future incident will be: what can the shop application do once it is connected? The lazy answer is to give it the superuser account, because that is the account that is certain to work. That would let a single bug in the shop, such as a SQL injection flaw, drop every database on the server. Instead you give the application its own account with just enough access. This is the principle of **least privilege**. By the end of this lesson you should be able to create a database and an account for one application, grant it the right privileges, and review and remove access.

### One database and one account per application

Create a separate database and a separate account for each application. If the shop is compromised, the attacker reaches only the shop's data, not the database of the payroll system on the same server. It also makes life simpler: you can back up, move or delete one application's data without touching the others, and the account list tells you at a glance which application uses what. Name accounts after the application, such as `shop_app`, not after a person, so that the account outlives staff changes and its purpose is clear to whoever reviews the list in a year.

### What a privilege is

A **privilege**, also called a grant, permits one kind of action on one object: `SELECT` to read a table, `INSERT` to add rows, `UPDATE` and `DELETE` to change and remove them, `CREATE` to make new objects, and `ALL PRIVILEGES` for everything on a database. `GRANT` adds a privilege and `REVOKE` takes it away. The aim is the smallest set that lets the application do its job. A web shop at runtime reads and writes rows, so it needs `SELECT`, `INSERT`, `UPDATE` and `DELETE` and nothing that changes the table structure.

Changing structure is a different job. When the developers release a version that adds a column, someone must run a migration with the right to alter tables. Use a second account for that, used only during releases, instead of giving the everyday account those rights all the time.

### PostgreSQL and MariaDB differ in the details

In PostgreSQL, `CREATE ROLE` and `CREATE USER` make the same thing, and `CREATE USER` simply adds the `LOGIN` right so the role can connect. The simplest design is to create the account and make it the **owner** of its database, so it can create tables there without receiving rights anywhere else. In current PostgreSQL releases, from version 15, ordinary users can no longer create objects in the shared `public` schema of a database they do not own, so ownership is also the practical way to give the application its working area.

In MariaDB, an account name has two parts: the user and the host it may connect from. `'appuser'@'10.0.0.20'` and `'appuser'@'localhost'` are two different accounts, with their own passwords and privileges. This is a useful security feature, because you can create the account so that it works only from the application server. A host of `'%'` means any host, which you should avoid unless there is no fixed address.

### Passwords and reviewing access

Never put a password in a script, a ticket or a command line. A password given as a command-line argument is visible to every user in the process list and stays in the shell history. In `psql`, the `\password` command prompts for it and sends it already hashed. Keep application passwords in the application's protected configuration or a secret store, long and random.

Review what exists from time to time. In `psql`, `\du` lists roles and `\l` lists databases. In MariaDB, `SELECT User, Host FROM mysql.user;` lists accounts and `SHOW GRANTS FOR 'appuser'@'10.0.0.20';` shows what one may do. An account for a developer who left the company, or for an application that was shut down, is a door nobody watches. Make the review a habit, for example every quarter, and compare the list with what the application owners say they use. Anything nobody can explain is first locked, by revoking its `LOGIN` right or its grants, and removed only after a few weeks pass without a complaint. Dropping an account outright can also fail when it still owns objects, and PostgreSQL then refuses until you reassign them with `REASSIGN OWNED`, which is a reminder to know what each account owns before you remove it.

### In practice

- PostgreSQL: create the user and its own database, set the password without leaving it in history, and check the result:

```bash
sudo -u postgres createuser --login appuser
sudo -u postgres createdb --owner=appuser appdb
sudo -u postgres psql -c '\password appuser'
sudo -u postgres psql -c '\du'
```

`\du` shows `appuser` with no special attributes: it is not a superuser and cannot create other roles.

- MariaDB: create the database and an account usable only from the application server, with only the data privileges, and check them:

```sql
CREATE DATABASE appdb CHARACTER SET utf8mb4;
CREATE USER 'appuser'@'10.0.0.20' IDENTIFIED BY 'use-a-long-random-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON appdb.* TO 'appuser'@'10.0.0.20';
SHOW GRANTS FOR 'appuser'@'10.0.0.20';
```

`FLUSH PRIVILEGES` is not needed after `GRANT`, because the server applies it at once. It is needed only if you edit the grant tables directly, which you should not.

- Remove access that is no longer needed:

```sql
REVOKE DELETE ON appdb.* FROM 'appuser'@'10.0.0.20';
DROP USER 'olduser'@'localhost';
```

### Common mistakes

- Giving the application the superuser or `root` account because "it just works".
- Using `'user'@'%'` (any host) when one fixed address would do.
- Forgetting that a developer who needs schema changes may need more privileges than the running application does. Use two accounts, not one broad one.

### Key ideas

- Create one database and one account for each application, so a compromise stays inside it.
- A privilege allows one action on one object. `GRANT` adds it and `REVOKE` removes it. Grant only what the job needs.
- PostgreSQL gives an account its own database by making it the owner. A MariaDB account is a user and a host together.
- Keep passwords out of scripts and command lines, and review accounts and grants regularly.
- Use a separate account for schema changes.

### Key terms

- **Least privilege**: giving an account only the access it needs for its job.
- **`GRANT` / `REVOKE`**: the SQL statements that add and remove privileges.
- **Role**: PostgreSQL's single concept for users and groups.
- **Host part**: the client address a MariaDB account is allowed to connect from.
- **Owner**: the PostgreSQL role that controls a database or object.

## Lesson 4: Backups and restores

On a Tuesday morning a developer runs a clean-up script against the wrong database and the shop's order history is gone. Whether this is a bad hour or a crisis is decided by one question: is there a backup, and has anyone ever restored it? A backup you have never restored is only a hope. This lesson teaches the two kinds of backup, the commands for each server, how to schedule and store them, and how to test them. By the end you should be able to set up a nightly backup of `appdb`, restore it somewhere else, and explain why a file copy of the data directory is not a backup.

### Two kinds of backup

A **logical backup** asks the server to write out its data as SQL statements or an archive, using the server's own tool. `pg_dump` and `mariadb-dump` (called `mysqldump` before MariaDB 10.5) do this. A logical backup is readable, works across server versions, and lets you restore a single database or table. It takes longer to restore on very large data, because the server must rebuild everything.

A **physical backup** copies the data files themselves, using a tool that makes the copy consistent, such as `pg_basebackup` for PostgreSQL. It is faster for big databases and is the base for point-in-time recovery in lesson 6, but it works only for the same server version and platform. Start with logical backups for small and medium servers, and add physical ones when size or recovery needs require.

### The PostgreSQL tools

`pg_dump` backs up one database. Its default output is a plain SQL text file, but the custom format, chosen with `-Fc`, is compressed and is restored with `pg_restore`, which can restore only part of it and in parallel. `pg_dump` does not save roles, because roles belong to the whole server. `pg_dumpall --globals-only` saves those, so a complete plan saves both. While `pg_dump` runs, the database stays usable: it takes a consistent snapshot, so the backup shows the database as of one moment.

### The MariaDB tool

`mariadb-dump` writes SQL statements. The option `--single-transaction` makes it read all InnoDB tables, the default table type, from one consistent snapshot without locking them for the whole run. Without it, the dump may lock tables and block the application, or capture tables from different moments. Pipe the output through `gzip` to keep it small. To restore a dump you feed the file back into the `mariadb` client, naming the target database, as the examples below do. The dump contains the `CREATE TABLE` statements as well as the rows, so restoring into an empty database rebuilds both the structure and the data. If the target already contains tables with the same names, the restore replaces them, so aim it at a test database first.

### Where backups go and for how long

A backup on the same disk as the database disappears with the disk. Store backups on another host or a storage service, and decide a **retention** rule: for example seven daily copies and four weekly ones, deleted automatically after that. Remember that backups contain every row, including personal data, so protect them like the database itself: restrict who can read them, and encrypt them if they leave your network. A directory of dumps readable by every user on the host is a second, unguarded copy of the database. Set the directory to mode `700`, owned by the account that makes the backups, and make sure the copy on remote storage has equally limited access. Remote storage also has to survive its own failures, so keep at least one copy somewhere an attacker or a mistake on the database host cannot delete.

### Scheduling and credentials

Run backups from cron or a systemd timer, never by hand. The job must log in without a person typing a password, so give it credentials from a protected file: `~/.pgpass` for PostgreSQL or `~/.my.cnf` for MariaDB, both with `chmod 600`. For the local `postgres` user on the database host, peer authentication means no file is needed. For a job that runs from another host, create a dedicated account that can only read the data, such as a `backup` role in PostgreSQL, and store its password in that host's `.pgpass` file, whose lines have the form `host:port:database:user:password`. PostgreSQL ignores the file if its permissions are looser than `600`. A systemd timer is an alternative to cron that records each run in the journal, so `journalctl -u` shows whether last night's backup ran, how long it took and whether it failed.

### Proving a backup works

A **restore test** loads the backup into a scratch database, ideally on another machine, and checks that the data is there. Do it when you set up the job, and then on a schedule. A backup job can run happily for a year while writing empty files, because a password changed, a disk was full, or a command printed an error into the file. The test is the only thing that finds out. Checking the size of the file and the exit status of the command each night catches the cheap failures, and the scheduled restore test catches the rest. Write down how long the restore took, because that figure is how long the shop will be down if you ever need it for real, and the owners should know it in advance.

### In practice

- Back up and restore a PostgreSQL database. The `> file` redirect runs as your own user, not under `sudo`, and `/var/backups` is owned by root, so the examples pipe into `sudo tee` instead:

```bash
sudo -u postgres pg_dump -Fc appdb | sudo tee /var/backups/appdb-$(date +%F).dump > /dev/null
sudo -u postgres createdb appdb_test
sudo -u postgres pg_restore --dbname=appdb_test /var/backups/appdb-2026-12-17.dump
sudo -u postgres psql -d appdb_test -c '\dt'
```

The `\dt` at the end lists the restored tables. Compare a row count with the original to be sure the data came across.

- Back up and restore a MariaDB database:

```bash
sudo mariadb-dump --single-transaction appdb | gzip | sudo tee /var/backups/appdb-$(date +%F).sql.gz > /dev/null
sudo mariadb -e 'CREATE DATABASE appdb_test;'
gunzip -c /var/backups/appdb-2026-12-17.sql.gz | sudo mariadb appdb_test
```

- Schedule it with cron. Percent signs must be escaped as `\%` inside a crontab line, and the target directory must exist and be writable by `postgres`:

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

### Key ideas

- A logical backup (`pg_dump`, `mariadb-dump`) is portable and restores single databases. A physical backup (`pg_basebackup`) is faster for large data but tied to the server version.
- `pg_dump -Fc` is restored with `pg_restore`. `pg_dumpall --globals-only` saves roles. `mariadb-dump --single-transaction` gives a consistent dump without long locks.
- Keep backups on other storage with a retention rule, and protect them like the database.
- Schedule with cron or a systemd timer, and use a protected credentials file with `chmod 600`.
- Test restores on a schedule. An untested backup is a hope.

### Key terms

- **Logical backup**: an export of the data as SQL or an archive, made by the database's own tool.
- **Physical backup**: a copy of the server's data files.
- **Retention**: how long backups are kept before they are deleted.
- **Restore test**: loading a backup into a spare database to prove it works.

## Lesson 5: Basic monitoring

The shop has been live for a month when a developer reports that checkout is slow on some afternoons. You cannot fix what you cannot see. A database that is slow or full usually warns you first, and a handful of checks tell you whether the service is up, who is connected, what they are asking, whether the disk is filling, and whether the server is sized sensibly. By the end of this lesson you should be able to run those checks, read what they say, and know what to tune and what to hand to the developers.

### Is it running and reachable

Start with the simplest question. `systemctl status postgresql` tells you whether the service is running, and `pg_isready` goes further by asking whether it accepts connections, which is what the application needs. For MariaDB, `mariadb-admin ping` does the same job. Run these from the application server as well as from the database host, since a check that passes only on the database host proves nothing about the path the application takes: a database that is healthy locally but unreachable from the network points to the firewall, `listen_addresses` or `pg_hba.conf` from lesson 2, not to the database.

### Who is connected and what are they doing

A slow database is often busy with something specific. In PostgreSQL the view `pg_stat_activity` lists every session with its user, state and the query it is running. In MariaDB, `SHOW FULL PROCESSLIST` does the same. Look for a query that has been running for minutes, many sessions waiting on each other, or a very large number of idle connections. A long-running query that blocks others is the classic reason an application stalls while the server's CPU looks quiet. For the shop's slow afternoons, the first thing to do is look while the problem is happening, not afterwards, because most of this information is a snapshot of the present moment. If a session has been `idle in transaction` for an hour, it holds locks the whole time, and the fix is in the application, which opened a transaction and forgot to finish it.

### Disk space and logs

A database that cannot write stops working, and the usual cause is a full disk. Watch the filesystem holding the data directory with `df -h`, and check which databases are big using the size functions in SQL. The growth often comes from sources besides data: logs, old dumps kept on the same disk, or, in lesson 6, archived change logs that nobody removes. The server's own logs are the next stop. On Debian and Ubuntu, PostgreSQL logs under `/var/log/postgresql/`, and `journalctl -u postgresql` or `journalctl -u mariadb` shows the same service messages through systemd. Errors about too many connections, permission failures and crashes all appear there.

### Memory and tuning

Databases are fast when the data they need is already in memory. PostgreSQL's `shared_buffers` and MariaDB's `innodb_buffer_pool_size` control how much the server caches in its own memory. Their defaults are small and cautious, chosen so the server starts on almost any machine. On a dedicated database server you raise them, commonly towards a quarter of the memory for PostgreSQL and more for the MariaDB buffer pool, but do it in steps, measure the effect, and never go beyond the memory the machine can spare after the operating system and other services. A setting that makes the server swap is worse than the default. Read the documentation for your version before changing numbers.

### Connection limits and slow queries

`max_connections` caps the number of clients connected at once. Raising it costs memory, because each connection uses some, and it usually hides the real cause: an application that opens a new connection for every request and does not close them. The remedy is a **connection pool**, a small set of reused connections shared by the application, and that is a conversation with the developers. The same goes for slow queries. Turn on slow query logging (`log_min_duration_statement` in PostgreSQL, `slow_query_log` in MariaDB) with a threshold such as one second, and you get a list of the exact statements that need attention. That list, not "the database is slow", is what you hand to the developers. Keep a record of normal values too: the usual number of connections, the usual database size and the usual response time. A figure only means something compared with the normal one, and a short note kept from a quiet week lets you tell, in the middle of an incident, whether 80 connections is ordinary or a sign of trouble. Disk growth is the easiest of these to predict. If the database grows by 2 GB a week and 40 GB are free, you have roughly twenty weeks, and that is a date to put in the calendar.

### In practice

- Quick health checks:

```bash
pg_isready
mariadb-admin ping
df -h /var/lib
journalctl -u postgresql --since "1 hour ago" --no-pager
```

`pg_isready` prints `accepting connections` when all is well and `no response` when the server is down or unreachable.

- See the current sessions and the size of each database in PostgreSQL:

```bash
sudo -u postgres psql -c 'SELECT pid, usename, state, query FROM pg_stat_activity;'
sudo -u postgres psql -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database;"
```

A row with `state` of `idle in transaction` for a long time is a session holding a transaction open, which can block others.

- The same in MariaDB:

```bash
sudo mariadb -e 'SHOW FULL PROCESSLIST;'
sudo mariadb -e "SELECT table_schema, ROUND(SUM(data_length + index_length)/1024/1024) AS size_mb FROM information_schema.tables GROUP BY table_schema;"
```

- Change a PostgreSQL setting safely, then check it. Memory settings need a restart:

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

### Key ideas

- Check in this order: is the service up and accepting connections, who is connected and doing what, is the disk filling, and what do the logs say.
- `pg_stat_activity` and `SHOW PROCESSLIST` show sessions and queries.
- The most useful tuning setting is the memory cache, `shared_buffers` or `innodb_buffer_pool_size`. Raise it gradually and never past the memory you can spare.
- A very high connection count is a sign of an application problem. A pool, not a larger `max_connections`, is the fix.
- Slow query logging turns "it is slow" into a list of statements for the developers.

### Key terms

- **`pg_stat_activity`**: the PostgreSQL view that lists current sessions and their queries.
- **Buffer pool**: the memory a database uses to cache data pages.
- **Connection pool**: a small set of reused connections shared by an application.
- **Slow query log**: a log of queries that took longer than a chosen time.

## Lesson 6: Replication basics and point-in-time recovery

Two things can go wrong with the shop's database, and they need different cures. The first is that the database server fails, its disk dies or its hardware breaks, and the shop is down until someone restores last night's dump on new hardware, losing the day's orders. The second is that the server is fine but someone runs `DROP TABLE orders` at 14:32 on a Wednesday. This lesson covers the two tools: replication, which keeps a second server up to date so a failure costs seconds, and point-in-time recovery, which rewinds a database to just before a mistake. By the end you should be able to explain why replication is not a backup, set up a PostgreSQL standby, and describe how to recover to a chosen moment.

### Replication: a second copy that follows the first

In **replication**, one server, the **primary**, sends every change it makes to one or more **replicas**, also called standbys. The replica applies the changes and so stays almost identical to the primary, usually within a fraction of a second. If the primary fails, you promote a replica to take over, and you lose almost nothing. Replicas can also answer read-only queries, which takes load off the primary for reports.

Replication does not protect against mistakes. If someone drops a table on the primary, that change is sent to the replica too, and the table disappears from both within moments. A replica protects against hardware failure, a backup protects against human error, and you need both.

### How PostgreSQL does it

PostgreSQL records every change in a **write-ahead log (WAL)** before changing the data files, so it can recover after a crash. **Streaming replication** sends this log to the standby as it is written, and the standby replays it. The primary needs a role with the `REPLICATION` attribute, a line in `pg_hba.conf` that lets that role connect for replication from the standby's address, and enough `max_wal_senders` slots. The setting `wal_level = replica`, which the log needs to carry replication data, is already the default in current releases.

The standby starts from a copy of the primary's data directory taken with `pg_basebackup`. The `-R` option does two helpful things: it writes the connection details to `postgresql.auto.conf` as `primary_conninfo`, and creates an empty file `standby.signal`, which tells PostgreSQL to start in standby mode instead of as a normal server.

### How MariaDB does it

MariaDB replicates through the **binary log**, a record of data changes kept on the primary. The primary needs `log_bin` switched on and a unique `server_id`. The replica gets a different `server_id`, is pointed at the primary with `CHANGE MASTER TO`, and begins with `START SLAVE`. MariaDB 10.5 and later also accept the `REPLICA` spellings of these commands. The replica must start from a consistent copy of the primary's data, normally a recent full backup taken with `--master-data` so that it records which position in the binary log the copy matches. From that position the replica reads the log over the network and applies each change. `SHOW SLAVE STATUS` on the replica shows whether its two worker threads are running and how many seconds it lags behind. Unlike PostgreSQL streaming replication, this works at the level of changes to rows or statements, which makes it more flexible but also means a replica can drift if something goes wrong, so check it regularly.

### Failing over, and what can go wrong

When the primary fails, **promoting** a standby means telling it to stop following and accept writes. In PostgreSQL, the SQL function `pg_promote()`, or `pg_ctl promote` (on Debian and Ubuntu, `pg_ctlcluster <version> main promote`), does this. Two risks need care. First, a replica may be slightly behind, so changes in the last moments before the failure can be lost. Second, if the old primary comes back while the promoted standby is already accepting writes, two servers think they are the primary and the data diverges, which is called split brain. Make sure the old primary is stopped, and keep it from restarting by itself, before you promote. Real deployments use tools such as Patroni to handle this automatically, but you must understand the steps they perform.

### Point-in-time recovery

**Point-in-time recovery (PITR)** is the answer to the dropped table. It needs two ingredients: a **base backup**, which is a full physical copy of the database, and an unbroken series of change logs from that backup onward. You restore the base backup, then replay the logs and stop just before the mistake. In PostgreSQL the logs are the WAL files, which the server copies to a safe place as each one completes. This is called archiving, switched on with `archive_mode = on` and an `archive_command`. To recover, you restore the base backup, set `restore_command` so the server can fetch archived segments, set a target such as `recovery_target_time`, and create an empty `recovery.signal` file before starting. In MariaDB the equivalent is to restore the last full backup and replay the binary logs up to the chosen time with `mariadb-binlog`.

The archive must have no gaps. A base backup with a missing log segment restores only as far as the gap, and you find this out when you need it. Check that the files arrive, and rehearse the recovery.

### In practice

- Prepare a PostgreSQL primary at `10.0.0.5` for a standby at `10.0.0.12`. The names are examples, and the password belongs in a secret store:

```bash
sudo -u postgres psql -c "CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'change-me';"
# /etc/postgresql/16/main/pg_hba.conf  (Debian and Ubuntu path; the version number varies)
# host  replication  replicator  10.0.0.12/32  scram-sha-256
sudo systemctl reload postgresql
```

- Build the standby on the second server, with PostgreSQL stopped and its data directory empty:

```bash
sudo -u postgres pg_basebackup -h 10.0.0.5 -U replicator \
  -D /var/lib/postgresql/16/main -R -P
sudo systemctl start postgresql
```

Use the primary's address in `-h`. `-P` prints progress.

- Check replication from the primary and the standby:

```bash
sudo -u postgres psql -c 'SELECT client_addr, state, sent_lsn, replay_lsn FROM pg_stat_replication;'
sudo -u postgres psql -c 'SELECT pg_is_in_recovery();'   # t on the standby
```

On the primary, a row with `state` of `streaming` and equal `sent_lsn` and `replay_lsn` means the standby is caught up.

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

### Key ideas

- Replication copies every change from a primary to replicas, so a server failure costs little. It is not a backup, because mistakes are copied too.
- PostgreSQL streams its WAL to a standby built with `pg_basebackup -R`. MariaDB replicates through the binary log.
- PITR needs a base backup and an unbroken archive of change logs, replayed up to a chosen time.
- Archive WAL with `archive_mode` and `archive_command`, and recover with `restore_command`, `recovery_target_time` and `recovery.signal`.
- Test the recovery, and watch the archive for gaps and for a disk that fills up.

### Key terms

- **Replication**: continuously copying changes from a primary database server to one or more replicas.
- **WAL (write-ahead log)**: PostgreSQL's record of every change, used for crash recovery, replication and PITR.
- **Binary log**: MariaDB's record of data changes, used for replication and point-in-time recovery.
- **Base backup**: a full copy of the data directory that PITR starts from.
- **PITR (point-in-time recovery)**: restoring a base backup and replaying logs up to a chosen moment.
