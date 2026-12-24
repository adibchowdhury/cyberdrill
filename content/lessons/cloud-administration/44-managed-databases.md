# Module 44: Managed Databases: Relational and NoSQL

A database on a virtual machine means you patch the operating system, patch the database engine, schedule backups and build high availability yourself. A managed database moves most of that work to the provider. This module covers what you hand over, how to size and choose a service, how NoSQL services differ, how backups and replicas protect data, how to keep connections private, and how to design for an outage. The running example is Northwind Shop, an online store whose orders are kept in a database called `orders`.

## Lesson 1: Databases as a service

Almost every business application keeps its data in a **database**: a program whose job is to store information in an organised way and answer questions about it, such as "which orders did this customer place last month?". The program is called a **database engine**, and well-known engines include SQL Server, MySQL and PostgreSQL. By the end of this lesson you should be able to explain what a managed database does for you, what it does not do, and which Azure or AWS service to look at first for a given application.

### The work behind a database on a virtual machine

Northwind Shop's developers have an orders application and need somewhere to run its database. The obvious first move, which you learned in module 1, is to create a virtual machine, install SQL Server on it and point the application at it. That works, but the database is now a small project of its own. Someone has to install operating system updates and reboot at a time that suits the shop. Someone has to install the engine's own security patches and version upgrades. Someone has to schedule backups, store them somewhere safe and check that they can be restored. Someone has to decide what happens when the VM dies at night, which means building a second server, copying data to it and writing the steps for switching over. Finally, someone has to watch the disk, because a database that fills its disk stops.

None of this work is the shop's business, yet all of it is needed. When you run the database yourself on a VM, the service model is **infrastructure as a service** (IaaS): the provider supplies the virtual hardware and you manage everything from the operating system upwards.

### What a managed database takes over

A **managed database**, also called a **platform as a service** (PaaS) database, changes the deal. You ask the provider for a database and receive a connection address. Behind that address the provider runs the servers, installs operating system and engine patches, takes backups automatically, and arranges for a standby copy to take over if the primary fails. You never sign in to the underlying machine and you never see its operating system.

The following table shows who does what in the Northwind example.

| Task | Database on a VM | Managed database |
| --- | --- | --- |
| Operating system patching | You | Provider |
| Database engine patching | You | Provider |
| Backups | You build and test them | Provider takes them, you set retention |
| Failover to a standby | You build it | Built in, you choose the level |
| Tables, indexes and queries | You | You |
| Users and permissions | You | You |
| Who may reach it on the network | You | You |

The bottom three rows are why a managed database is not "no administration". It is the shared responsibility model from module 2 applied to data. The provider protects the platform. You still own the data, the **schema** (the design of the tables and columns), the people and applications allowed in, the network rules that decide who can connect, the performance of your queries and the bill.

### Which service to look at

Both providers offer several services, and the choice mostly depends on how much of a full database server your application expects.

On Azure, **Azure SQL Database** gives you one database, or an **elastic pool**, which lets many databases share one allowance of compute so that a quiet database does not waste what a busy one could use. **Azure SQL Managed Instance** is closer to a whole SQL Server: it offers close to 100 per cent compatibility with SQL Server and supports instance-level features such as cross-database queries and SQL Server Agent jobs, so it is the usual landing place when you move an existing SQL Server application with as few changes as possible. That approach is called **lift and shift**. Azure also offers managed MySQL and PostgreSQL through Azure Database for MySQL and Azure Database for PostgreSQL.

On AWS, **Amazon RDS** (Relational Database Service) runs MySQL, PostgreSQL, MariaDB, Oracle, SQL Server and Db2 for you, and **Amazon Aurora** is AWS's own MySQL- and PostgreSQL-compatible engine built for cloud storage. A useful rule of thumb: pick the service whose engine your application already speaks, because changing the engine means changing the application.

### The trade-off: control for convenience

Because you cannot sign in to the machine, some things are unavailable. You cannot install a custom agent, read files from the server's disk, or use a feature that depends on the operating system. Some SQL Server features exist in a managed service only in changed form, or not at all. This is why the first question in any migration is one of **compatibility**: does the managed service support every feature the application relies on? Migration tools can scan a database and report features that will not move. Microsoft's older Data Migration Assistant did this, but it was retired on 16 July 2025, so check Microsoft's current "Migration overview: From SQL Server" page for the assessment tools to use, and note that Azure Database Migration Service handles the move itself, including at scale. Doing the scan before the project starts is far cheaper than discovering a missing feature on the night of the cutover.

On price, a managed database usually costs more per hour than a VM of similar size. The comparison that matters is the total: the VM needs an engine licence, a second server for failover, backup storage and the hours of someone's time, and its failures cost the shop sales. For most small teams the managed service is cheaper overall and safer. For a large team with unusual requirements, a VM can still be the right answer.

### In practice

- Northwind runs SQL Server on a VM today. You run a migration assessment with Microsoft's current tooling. The report shows it uses SQL Server Agent jobs and cross-database queries, so you shortlist Azure SQL Managed Instance and rule out single-database Azure SQL Database.
- A second application uses only one PostgreSQL database and needs nothing exotic, so Azure Database for PostgreSQL, or Amazon RDS for PostgreSQL on AWS, is the natural choice.
- Before the migration, list every chore your team does by hand today, such as patching, backup checks and failover tests. Mark each as handled by the service, still yours or no longer needed. The list becomes the new runbook.

### Common mistakes

- Assuming a managed database needs no administration. Users, indexes, slow queries and cost still need attention.
- Skipping the compatibility check and finding a missing feature during the cutover.
- Comparing only the hourly price and ignoring the staff time and failure risk the service removes.
- Choosing a single-database service for an application that needs queries across databases.

### Key ideas

- With a database on a VM (IaaS) you patch the operating system and engine, run backups and build failover. A managed service (PaaS) does that for you.
- You still own the data, schema, users, network access rules, query performance and cost.
- Azure SQL Database suits one database, Managed Instance suits lift and shift, and RDS or Azure's managed MySQL and PostgreSQL suit those engines.
- Managed services limit what you can do on the server, so check compatibility before migrating.
- Compare total cost, not the hourly price alone.

### Key terms

- **Database engine**: the program that stores data and answers queries, such as SQL Server or PostgreSQL.
- **Managed database (PaaS)**: a database engine run and patched by the provider.
- **Schema**: the design of a database's tables, columns and relationships.
- **Lift and shift**: moving a workload with as few changes as possible.
- **Compatibility**: how closely a managed service behaves like the engine you run today.
- **Elastic pool**: a set of Azure SQL databases that share one pool of resources.

## Lesson 2: Azure SQL, RDS and sizing

Once you have chosen a service, you have to say how big it should be. **Sizing** means choosing how much compute (processing power), memory and storage the database gets, and how it is billed. Too small and the shop's checkout page waits on slow queries. Too large and Northwind pays every hour for capacity nobody uses. This lesson shows how each provider describes size, how to work out the right starting point from evidence, and how to create the database from the command line.

### How Azure SQL Database describes size

Azure SQL Database offers two purchasing models. The **vCore** model lets you choose the number of **virtual cores** (vCores), which are units of processing power, and a **service tier** that sets the shape of the underlying design. **General Purpose** is the balanced default: compute and data are separate, with data on remote storage. **Business Critical** keeps data on fast local SSD storage and runs replicas of the database alongside the primary, giving lower latency and quicker failover for a higher price. **Hyperscale** is built for very large databases that grow beyond the other tiers' limits. The older **DTU** model bundles compute, memory and input/output into a single blended unit called a database transaction unit. It is simpler to read but harder to tune, so new designs usually start with vCore.

Within the vCore model there is a further choice between provisioned and serverless compute. **Provisioned** compute gives you a fixed number of vCores, billed every hour whether or not queries arrive. **Serverless** compute, available in the General Purpose and Hyperscale tiers of the vCore model (not Business Critical or DTU), lets you set a minimum and a maximum number of vCores, and the database moves between them as load changes. It is billed per second, where provisioned compute is billed per hour. For General Purpose, it can also **auto-pause**: after a period with no activity (15 minutes at the shortest, 60 minutes by default) the database pauses and compute billing stops, leaving only storage charges. Because the resume after a pause is predictable, Microsoft says applications that use serverless must have retry logic. The next connection resumes it, which takes a short while, so the first query after a quiet spell is slow. That trade-off suits a development database used a few hours a day and does not suit the live shop's checkout.

### How RDS describes size

On Amazon RDS you choose a **DB instance class**, which names a bundle of vCPUs and memory, such as `db.t3.medium`. You also choose a **storage type** and an **allocated size** in gibibytes. Instance families signal their purpose: the `t` family has burstable CPU for light, variable workloads, while the `m` and `r` families give steady CPU and more memory per core. The provider's **Multi-AZ** option places a standby copy in a different availability zone and fails over to it automatically. Choosing it adds the cost of a second instance, so it belongs on production databases and usually not on test ones.

### Size from evidence, not from the old server

The most common sizing error is copying the VM. A VM was sized for a database, an operating system, a backup agent and some headroom, so a managed database of the same size is usually bigger than needed. Instead, measure the current system for a representative period, a week at least and ideally one that includes the busiest day. Four numbers matter: peak and average CPU, memory in use, disk reads and writes per second, and the number of simultaneous connections. Pick a size whose limits sit comfortably above the peaks, then let the first weeks in production confirm it.

Scaling later is possible on both services, and you should rely on that instead of oversizing in fear. Changing the tier or class can cause a brief disconnection while the service moves to the new size, so applications need to retry failed connections, and you should schedule the change for a quiet period. Use the pricing calculators from module 8 to compare options before committing. A change that looks small in compute can be large in cost once Multi-AZ, backup storage and licences are included.

### Creating the databases

Northwind's orders database starts as a General Purpose database with two vCores. In Azure SQL, a **logical server** is the named container that holds databases, their login settings and firewall; you create it first and then the database inside it. Notice that the administrator password is read from an environment variable instead of being typed in the command, which would store it in shell history.

```bash
az sql server create --name sql-orders01 --resource-group rg-data \
  --location uksouth --admin-user sqladmin --admin-password "$SQL_ADMIN_PASSWORD"
az sql db create --resource-group rg-data --server sql-orders01 \
  --name orders --edition GeneralPurpose --family Gen5 --capacity 2
```

The `--edition` option selects the service tier, `--family Gen5` names the hardware generation and `--capacity 2` is the vCore count. The equivalent on AWS creates an RDS PostgreSQL instance:

```bash
aws rds create-db-instance --db-instance-identifier orders-db \
  --engine postgres --db-instance-class db.t3.medium --allocated-storage 20 \
  --master-username dbadmin --manage-master-user-password \
  --multi-az --no-publicly-accessible --storage-encrypted
```

Here `--manage-master-user-password` tells RDS to generate the master password and keep it in AWS Secrets Manager, so nobody ever types or sees it. `--no-publicly-accessible` keeps the instance off the internet, and `--storage-encrypted` encrypts its disks. That last option matters because encryption at rest for RDS must be chosen when you create the instance, and cannot simply be switched on afterwards.

### In practice

- A week after launch, you open the database's metrics and see CPU never exceeding 25 per cent. You scale from four vCores to two during a quiet evening and set an alert for CPU above 80 per cent and for low free storage.
- The development team's test database sits idle at night. You move it to serverless with a 60-minute auto-pause delay, and the overnight compute charge disappears.
- Before approving the production request, you ask for the measured peak connections. If the number is larger than the chosen size allows, the database refuses new connections even when CPU looks fine.

### Common mistakes

- Putting a password in a script or a ticket. Use a variable, Azure Key Vault or AWS Secrets Manager.
- Oversizing "to be safe" and paying for idle capacity for months.
- Choosing a tier without checking its storage and region limits.
- Forgetting that some settings, such as RDS storage encryption, are fixed at creation.
- Using serverless auto-pause for a live service where a slow first query is unacceptable.

### Key ideas

- Azure SQL Database sizes by vCores and service tier (General Purpose, Business Critical, Hyperscale), or by the older DTU bundle.
- Serverless compute scales between a minimum and maximum and can auto-pause, which suits occasional workloads.
- RDS sizes by instance class and allocated storage, and Multi-AZ adds a standby in another zone.
- Size from measured CPU, memory, input/output and connections, not from the old VM.
- Scaling later causes a short disconnect, so do it when quiet and let applications retry.

### Key terms

- **vCore**: a virtual core, the unit of compute in the vCore model.
- **Service tier**: a level of performance, availability and price.
- **DTU**: a blended unit of compute, memory and input/output in Azure SQL's older purchasing model.
- **Logical server**: the Azure SQL container that holds databases and their login and firewall settings.
- **Serverless**: compute that scales with load and can pause when idle.
- **DB instance class**: the RDS name for a bundle of vCPUs and memory.
- **Multi-AZ**: a standby copy in another availability zone for automatic failover.

## Lesson 3: NoSQL databases: Cosmos DB and DynamoDB

The databases in the last two lessons are **relational**: they keep data in tables of rows and columns, with a fixed schema and relationships between tables, and you query them with SQL. Relational databases are excellent for orders, invoices and accounts, and they remain the default choice. But some workloads fit badly. Imagine Northwind adds a shopping basket service that must answer in a few milliseconds for millions of shoppers, with each basket looking a little different. A **NoSQL** database ("not only SQL") stores data in other shapes and is designed to spread across many servers. This lesson explains how that works, how Azure Cosmos DB and Amazon DynamoDB differ from a relational database, and how to decide between the two kinds.

### Documents and items instead of rows

In a relational database a customer's basket might be spread over three tables, joined together at query time. In a **document database** the whole basket is stored as one **document**, usually in JSON, which is a text format of named values:

```json
{ "basketId": "b-1042", "customerId": "c-77",
  "items": [ { "sku": "mug-blue", "qty": 2 }, { "sku": "cap-red", "qty": 1 } ] }
```

One read returns the whole basket, with no joins. Two baskets can have different fields without any change to a schema. **Azure Cosmos DB** stores documents like this in its main API, and also offers MongoDB, Cassandra, Gremlin (for graph data) and Table APIs for applications written for those systems. **Amazon DynamoDB** stores **items** (the same idea) in a table where each item is found by its key, and so is called a key-value and document service.

### Partitions and the partition key

To handle huge volumes, these services split data across many servers. Each slice is a **partition**, and a value you choose, the **partition key**, decides which partition holds each item. Every item must have one, such as `customerId` for baskets. When the application asks for the basket of customer `c-77`, the service hashes that value, goes straight to the right partition and returns the answer in milliseconds, however large the table is.

The choice of key is the most important design decision in NoSQL. A good key has many different values and spreads reads and writes evenly. A poor key sends most traffic to one partition, called a **hot partition**, which becomes the bottleneck while the rest sit idle, and the service **throttles** requests (rejects them for a moment). If Northwind used the order date as the key, every order placed today would land on one partition. Using `customerId` or `orderId` spreads them across many.

### How capacity and billing work

Relational services are sized in vCores. NoSQL services are sized in units of work. Cosmos DB uses **request units per second** (RU/s), a single measure that blends CPU, memory and input/output: reading a small item by its key and partition costs about one RU, and larger or more complex requests cost more. DynamoDB uses **read capacity units** and **write capacity units**, where one read unit covers one strongly consistent read per second of an item up to 4 KB (an eventually consistent read costs half a unit, and a transactional read two), and one write unit covers one write per second of an item up to 1 KB (a transactional write costs two). Sizes are rounded up, so reading a 3,500-byte item costs the same as reading 4 KB.

Each service gives two billing styles. In **provisioned** mode you reserve a rate and pay for it constantly, which is cheapest for steady load. In the pay-per-request style, called **serverless** in Cosmos DB and **on-demand** in DynamoDB, you pay only for the requests you make, which suits unpredictable or occasional traffic. Provisioned capacity left high after a load test is a classic source of waste.

### Consistency and global replication

Spreading data over servers and regions raises a question: after one user writes, does everyone immediately see the new value? Cosmos DB lets you choose among five **consistency levels**, which you can set as a default for the account and override for a single request, from **strong** (every reader sees the latest write, at the cost of higher latency) through bounded staleness, session and consistent prefix to **eventual** (a reader may briefly see older data, but latency and cost are lowest). **Session** guarantees that a user sees their own writes, within one client session, and is the most widely used level, which is enough for most applications. Strong and bounded staleness read from two replicas, so the same reads cost about twice as many request units, and an account with several write regions cannot use strong consistency. DynamoDB reads are eventually consistent by default and you can request strongly consistent reads at a higher cost.

Both can copy data to several regions to place it near users and to survive a regional outage: Cosmos DB through multi-region replication and DynamoDB through **global tables**.

### Choosing NoSQL or relational

Choose NoSQL when the data is naturally one self-contained document, when you need a flexible schema, enormous scale or very low latency at predictable cost per request. Choose relational when you need joins across tables, transactions that change several tables together, ad hoc reporting queries, or you are moving an existing SQL application. Designing for NoSQL also starts from the opposite end: you list the queries the application will run, and shape the data and partition key to answer them, instead of designing neutral tables first.

### In practice

- Create a Cosmos DB account with session consistency, and a DynamoDB table billed on demand:

```bash
az cosmosdb create --name cosmos-orders01 --resource-group rg-data \
  --default-consistency-level Session

aws dynamodb create-table --table-name Orders \
  --attribute-definitions AttributeName=OrderId,AttributeType=S \
  --key-schema AttributeName=OrderId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

The first command creates only the account, and databases and containers come after it. In the second, `KeyType=HASH` marks `OrderId` as the partition key, and `AttributeType=S` says it is a string.

- For a table of orders, `OrderId` or `CustomerId` usually spreads load better than `OrderDate`, because many orders share one date.
- A throttling alert on a table that is otherwise lightly used usually points to a hot partition and a poor key, and the fix is a redesign, not more capacity.

### Common mistakes

- Moving a relational application to NoSQL "because it scales" without redesigning the data.
- Picking a partition key with few values, such as a date or a status.
- Leaving provisioned capacity high after a load test.
- Expecting SQL features such as joins and foreign keys.

### Key ideas

- NoSQL services store documents or key-value items and scale by spreading data over partitions.
- The partition key decides where an item lives. A good key spreads load, and a bad one creates a hot partition.
- Cosmos DB measures work in RU/s and DynamoDB in read and write capacity units, each with provisioned and pay-per-request modes.
- Cosmos DB has five consistency levels, trading freshness for latency and cost.
- Choose NoSQL for flexible schema and massive scale, and relational for joins and transactions.

### Key terms

- **Document**: a self-contained record, usually JSON, stored as one unit.
- **Partition key**: the value that decides which partition stores an item.
- **Hot partition**: a partition that receives far more traffic than the others.
- **Request unit (RU)**: Cosmos DB's measure of the cost of an operation.
- **Consistency level**: how up to date a read is guaranteed to be.
- **Global table**: a DynamoDB table replicated across regions.

## Lesson 4: Backups, restore and replicas

Sooner or later something goes wrong with data: a developer runs a delete without a filter, a bad release corrupts a column, or a whole server is lost. A backup is the only thing that brings the data back, and a managed database takes backups for you. What it cannot do is decide how far back you need to go, or prove that a restore works. By the end of this lesson you should know how each provider backs up, how to restore to a chosen moment, what replicas are for, and why none of the availability features count as a backup.

### How automatic backups work

A database cannot simply be copied while it is changing, so providers combine three kinds of backup. A **full backup** copies everything. A **differential backup** copies only what changed since the last full one. A **transaction log backup** copies the running record of every change, in small pieces. Together they let the service rebuild the database as it stood at almost any moment: start from the last full backup, apply the latest differential, then replay log records forward to the exact time requested.

Azure SQL Database does this without being asked. It takes a full backup weekly, differential backups every 12 or 24 hours (you can choose), and transaction log backups approximately every 10 minutes, depending on compute size and activity. You cannot change this schedule or switch it off. Because the log backups are so frequent, you can lose very little data. The first full backup runs right after a database is created, and point-in-time restore becomes possible once the first log backup after it exists. **Point-in-time restore** (PITR) rebuilds the database as it was at any moment inside the retention window, which you can set from 1 to 35 days (7 by default; Basic-tier databases allow 1 to 7). For backups you must keep longer, **long-term retention** (LTR) copies full backups, chosen weekly, monthly or yearly, into separate storage for up to 10 years, which is the way to meet a rule such as "keep seven years of financial records".

Amazon RDS follows the same idea. It takes a daily snapshot during a backup window you choose and continuously stores transaction logs, so you can restore to any second inside the **backup retention period**. That period is 1 to 35 days, and setting it to 0 turns automated backups off, which is almost never what you want. A **manual snapshot** is one you take yourself; it never expires until you delete it, so take one before risky changes.

### A restore creates something new

The most important behaviour to understand is that a restore never overwrites the original. In Azure SQL, a point-in-time restore creates a new database on the same server with a different name, and a deleted database can be restored only onto the server it was on. In RDS it always creates a **new** instance. Either way the result has a new name. That is deliberate. You can look at the restored copy, check that the missing rows are present, copy the damaged tables back, or point the application at the new database and retire the old one. It also means a restore is a project, not a button: the new database needs its own connection address, firewall rules and permissions, and the application must be told about it.

Suppose a Northwind developer deletes yesterday's orders at 09:05. You restore to 09:00 under a new name and then inspect it.

### Replicas are for reading and for moving

A **read replica** is a continuously updated copy that answers read-only queries. Northwind's reporting dashboards run heavy queries, and sending those to a replica keeps them off the primary database that handles customer orders. In RDS, a replica can also sit in another region and can be **promoted** to become a standalone database, which makes it useful for moving a workload or for recovering from a regional problem. Azure SQL offers **active geo-replication**, which keeps readable secondary databases in other regions, and **auto-failover groups**, which manage failover for a set of databases and are covered in lesson 6.

### Availability is not backup

Two features are often confused with backups. In RDS, **Multi-AZ** keeps a standby in another availability zone. In Azure SQL, **zone redundancy** spreads a database across zones. Both protect against hardware or zone failure, and both copy every change instantly. If someone deletes the orders table, that deletion is copied to every standby within moments. Only a backup holds the data as it was before the mistake. Keep the two ideas apart: availability keeps the service running, backup lets you go back in time.

One more risk is the final deletion. In Azure SQL, deleting a database keeps its point-in-time backups for the retention period, so you can still restore it onto the same server, but deleting the logical server deletes its databases and that restore is no longer possible. Only long-term retention backups survive a server deletion. In RDS, automated backups are deleted with the instance unless you choose to retain them, while manual and final snapshots remain. Before deleting anything that held real data, keep a **final snapshot** in RDS, or long-term retention in Azure SQL.

### In practice

- Restore an Azure SQL database to a new name at a point in time, and do the same in RDS. The `--time` and `--restore-time` values are in UTC:

```bash
az sql db restore --resource-group rg-data --server sql-orders01 \
  --name orders --dest-name orders-restored --time "2026-12-16T09:00:00Z"

aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier orders-db \
  --target-db-instance-identifier orders-db-restored \
  --restore-time 2026-12-16T09:00:00Z
```

Here `orders` is the source and `orders-restored` is the new database to be created.

- Create a read replica in RDS for reporting:

```bash
aws rds create-db-instance-read-replica \
  --db-instance-identifier orders-db-replica \
  --source-db-instance-identifier orders-db
```

- Time your test restore and write the number down. It is your evidence for how long recovery really takes, which module 45 builds on.

### Common mistakes

- Leaving retention at the default without asking how far back the business needs to go.
- Treating Multi-AZ or a replica as a backup.
- Never restoring a backup until the day you need it.
- Deleting a database or server without a final snapshot.
- Forgetting that a restored database is new and has none of the original's access settings.

### Key ideas

- Backups combine full, differential and transaction log backups, which allows restoring to a chosen moment.
- Azure SQL keeps point-in-time backups for 1 to 35 days and long-term retention for up to 10 years. RDS retains 1 to 35 days and manual snapshots until deleted.
- A restore creates a new database and never overwrites the original.
- A read replica spreads read load and can be promoted, but it is not a backup.
- Multi-AZ and zone redundancy give availability, and only backups let you go back in time.

### Key terms

- **Point-in-time restore (PITR)**: recreating a database as it was at a chosen moment.
- **Long-term retention (LTR)**: keeping backups for months or years.
- **Transaction log**: the running record of every change made to a database.
- **Snapshot**: a stored copy of an instance's data at one moment.
- **Read replica**: a read-only copy that spreads query load.
- **Promote**: turn a replica into a standalone database.

## Lesson 5: Securing connections

A managed database holds the most valuable thing the business owns, its data, and it is reached over a network by programs that sign in with credentials. So there are two questions to answer: who can reach the database, and who can sign in once they do? Most database breaches come from getting one of those wrong, such as a database reachable from the whole internet or a password sitting in source code. This lesson shows the layers you apply to Northwind's orders database, from network to identity to monitoring.

### Layer one: keep the network path private

Every managed database has a connection address on a public endpoint. A new Azure SQL logical server blocks all access to it until you add a firewall rule, but once a rule exists that address is reachable over the public internet from the allowed range. The strongest protection is to remove the public path altogether. You will remember **private endpoints** from module 37: a private endpoint gives a service a private IP address inside your virtual network, so the application connects over the private network and the database needs no public exposure. Azure SQL Database and Cosmos DB both support them, and once one exists you can set **public network access** to disabled, so that a request arriving from the internet is refused before any password is tried.

On AWS, the same result comes from placement and **security groups**. An RDS instance created with `--no-publicly-accessible` gets no public address. You place it in private subnets and attach a security group that allows the database port, for example 5432 for PostgreSQL, only from the application's own security group. The rule reads "traffic from the web tier may reach the database", which is stronger than naming an address range, because it keeps working when the application's addresses change.

### When you must allow some public access

Sometimes a database must be reachable from outside, for example for a developer's laptop for a short time. Azure SQL uses **firewall rules**: an allow list of client IP address ranges, kept at server level (up to 256) or database level (up to 256 per database, and only creatable with T-SQL). Microsoft's advice is to prefer database-level rules and to keep server-level rules for administrators. Changes can take up to five minutes to apply. Keep each rule as narrow as possible, one address or one office range. Never open `0.0.0.0` to `255.255.255.255`, which lets the entire internet try to sign in. A special rule from `0.0.0.0` to `0.0.0.0` in Azure SQL, switched on in the portal as "Allow Azure services and resources to access this server", lets any Azure resource with outbound access attempt a connection, including resources in other customers' subscriptions, so avoid it for sensitive data and use service endpoints or private endpoints instead. Whatever you open, write down who asked and when it closes, and remove it on time.

### Layer two: encrypt the traffic and the data

**TLS** (Transport Layer Security) encrypts the connection between the application and the database, so anyone watching the network sees only unreadable data. Both providers support TLS and can require it, and you should require it. **Encryption at rest** protects the files and backups on disk if storage is ever copied or lost. Azure SQL turns on **transparent data encryption** (TDE) by default for new databases, using a key the service manages unless you supply your own. RDS encryption at rest uses an AWS KMS key that you choose when the instance is created. Module 42 explains the keys, and the point to remember here is that RDS cannot add it later.

### Layer three: prove identity without shared passwords

A password shared between five applications cannot be rotated without breaking all five, and cannot show which application did what. Identity-based sign-in fixes both. Azure SQL supports **Microsoft Entra authentication**, so people sign in with their work account, and an application running in Azure uses a **managed identity** (module 14), a secret-free identity the platform provides, to obtain a token instead of a password. RDS supports **IAM database authentication** for engines such as MySQL and PostgreSQL: the caller asks AWS for a short-lived authentication token, using its IAM role, and presents the token instead of a password. Each application then gets its own identity with only the permissions it needs.

Where a password cannot be avoided, keep it out of code and tickets. Store it in **Azure Key Vault** or **AWS Secrets Manager**, let applications fetch it at run time, and rotate it on a schedule.

### Layer four: watch who connects

Security controls are only as useful as your ability to see them fail. Turn on **auditing** so that sign-ins and statements are written to a log, and enable the provider's threat detection, Microsoft Defender for SQL on Azure or the audit and log exports of RDS. A burst of failed logins from an address never seen before is the kind of event an alert should catch. Also protect what the database creates: backups, exports and snapshots need the same care as the live database, and an exported file left in a publicly readable storage account defeats every other layer.

### In practice

- Turn off public access on an Azure SQL logical server, then confirm it. The first command changes the setting and the second reads it back:

```bash
az sql server update --name sql-orders01 --resource-group rg-data \
  --enable-public-network false
az sql server show --name sql-orders01 --resource-group rg-data \
  --query publicNetworkAccess
```

The second should print `"Disabled"`.

- Check that RDS is not public. The query picks out one field of the long JSON answer and should print `false`:

```bash
aws rds describe-db-instances --db-instance-identifier orders-db \
  --query "DBInstances[0].PubliclyAccessible"
```

- Test both sides. From a VM in the application subnet the connection should succeed, and from your laptop it should fail. A failure from the application subnet means a missing private DNS entry or security rule, so read that as a fault in your setup and not as a success.

### Common mistakes

- Opening the database to all addresses "just to test" and forgetting to close it.
- Using one admin account for every application.
- Storing connection strings with passwords in source code or tickets.
- Securing the database but leaving its backups and exports open.
- Turning off public access before the private endpoint and its DNS work, which locks the application out.

### Key ideas

- Prefer private access: private endpoints in Azure, and private subnets with narrow security groups in AWS. Disable public network access where you can.
- If public access is needed, use narrow firewall rules and never the full address range.
- Require TLS, and use encryption at rest. TDE is on by default in Azure SQL, and RDS encryption must be chosen at creation.
- Prefer identity-based sign-in (Entra, managed identities, IAM authentication) over shared passwords.
- Keep unavoidable secrets in Key Vault or Secrets Manager, and turn on auditing and threat detection.

### Key terms

- **Private endpoint**: a private IP address for a service inside your virtual network.
- **Security group**: a stateful AWS firewall attached to a resource, with allow rules only.
- **Firewall rule**: an allow list of client IP addresses.
- **TLS**: the protocol that encrypts data travelling between client and server.
- **Transparent data encryption (TDE)**: encryption of database files at rest.
- **IAM database authentication**: signing in to RDS with an AWS identity token instead of a password.

## Lesson 6: High availability, failover groups and Entra authentication for databases

A managed database patches itself, but it does not make your application survive an outage on its own. You choose how much redundancy to pay for, and you choose how applications prove who they are. This lesson turns the ideas of the last lessons into a design: how to decide what level of protection the business needs, how Azure SQL failover groups and RDS Multi-AZ behave when something fails, and how to replace SQL passwords with Entra identities. Northwind's orders database is the example again.

### Start with the business, not the technology

Before choosing a feature, ask two questions of the people who own the application. How long can the database be unavailable before the shop loses serious money or trust? That limit is the **recovery time objective** (RTO). How much recent data can be lost, measured in time, before it hurts? That limit is the **recovery point objective** (RPO). Northwind might answer "an hour of downtime in a regional disaster is acceptable, but losing paid orders is not", which is an RTO of one hour and an RPO of a few minutes. Every design below is a way of buying a smaller RTO and RPO, and every step down costs more, so the numbers decide how far to go.

### Three levels of protection

The first level protects against a failed server inside one data centre, and the provider mostly does it for you. The second protects against the loss of a whole availability zone. The third protects against the loss of a whole region.

**Zone redundancy** keeps copies of the database in more than one availability zone of the same region. If a zone fails, the service moves to a copy elsewhere automatically and the connection name stays the same, so the application only notices a short interruption. **Amazon RDS Multi-AZ** works the same way: a standby copy lives in a second zone, receives every change, and takes over automatically, with the database endpoint name unchanged.

For a regional outage you need a copy in another region. In Azure SQL a **failover group** links a primary server in one region to a secondary server in another and manages a chosen set of databases together. It gives two stable names built from the group's name: a read-write listener, `<group>.database.windows.net`, and a read-only listener, `<group>.secondary.database.windows.net`. Applications connect to the listener names and not to a server name, so after a failover they reconnect to the new primary without changing their connection string. The listeners are DNS records with a 30-second time to live, so clients switch once their DNS cache refreshes. The secondary server must be in a different region, and the group name must be unique across `database.windows.net`. In RDS, a **read replica** in another region can be promoted for the same purpose, but it is a separate database with its own address, so the application or DNS must be changed.

### Planned and forced failover

A failover can be **planned** or **forced**. In a planned failover, the service synchronises the secondary completely before switching, so no data is lost; you use it for tests, maintenance or moving the workload on purpose. A forced failover is for when the primary is gone: the secondary becomes primary immediately, and because copying to the secondary is **asynchronous** (the primary does not wait for the secondary to confirm each change), some of the latest transactions can be lost. That loss is your real RPO for a regional disaster, and it is why you ask for the number before promising one.

A failover group has one of two policies. With the **customer-managed** policy (called `manual` in the command line), you decide when to fail over, and Microsoft recommends it. With the **Microsoft-managed** policy (`automatic`), Microsoft fails over every affected group in a region only in a widespread regional outage and only after a **grace period** that cannot be shorter than one hour, and the timing can vary a lot. Microsoft says not to rely on it. The grace period exists because a short outage is usually better waited out than answered with a switch that risks data loss.

### The rest of the region has to be ready

A database in a second region is only part of a working second site. The application servers must also exist there. DNS must point to them, secrets such as connection details must be available, and firewall rules and private endpoints must be in place for the secondary server, because those settings belong to each server and are not copied for you. The same goes for the Microsoft Entra administrator: it must be set on both the primary and the secondary server, or Entra sign-ins fail with a connection error after a failover. Secondary databases created by a failover group also do not get zone redundancy automatically (except in Hyperscale), so enable it afterwards if you need it. The cost also rises, since you pay for a second set of compute and storage. The only way to know the whole arrangement works is to rehearse it, which is why the first step in practice below is a planned failover in a test.

### Identity: Entra authentication for Azure SQL

Passwords were covered in lesson 5. Entra authentication goes a step further for Azure SQL: people and applications sign in with their **Microsoft Entra ID** identity, so there is no SQL password to leak and the sign-in is covered by the organisation's conditional access and multifactor rules. An application running with a **managed identity** requests a token from Azure and presents it, and its configuration holds no secret at all.

The setup has two steps. First, set an Entra user or group as the server's **administrator**, using a group so that membership can change without touching the server. The server has one Entra administrator, which is a single property, not a list, and removing it stops every Entra sign-in to that server. Second, inside each database, create a **contained database user** for each identity, which is a user defined within the database itself and not tied to a server login. The command that creates it names the Entra identity as an external provider. Then grant only the database roles the application needs. Entra sign-in does not use Azure roles, so the identity must exist as a user in each database it needs. Once Entra authentication works, you can turn on **Microsoft Entra-only authentication**, which disables SQL authentication completely, including the SQL admin login, so there is only one way in.

### In practice

- Create a failover group between two servers in different regions, with manual failover, and test a planned failover to the second server:

```bash
az sql failover-group create --name fog-orders --resource-group rg-data \
  --server sql-orders01 --partner-server sql-orders02 \
  --add-db orders --failover-policy Manual
az sql failover-group set-primary --name fog-orders --resource-group rg-data \
  --server sql-orders02
```

After the second command, `sql-orders02` is the primary and the listener name now points to it.

- Set an Entra group as the SQL admin (this command group may be renamed in newer CLI versions, so check `az sql server --help`):

```bash
az sql server ad-admin create --resource-group rg-data --server-name sql-orders01 \
  --display-name "SQL Admins" --object-id <group-object-id>
```

- Run this in the database, signed in as the Entra admin, to give a web app's managed identity read access. The name in brackets must match the identity's name:

```sql
CREATE USER [app-orders-web] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [app-orders-web];
```

- On RDS Multi-AZ, rehearse a failover and then read the instance's events to see it happen:

```bash
aws rds reboot-db-instance --db-instance-identifier orders-db --force-failover
```

### Common mistakes

- Believing a backup is high availability. A restore takes time, and a failover group is faster.
- Pointing the application at the primary server name instead of the failover group listener.
- Never practising a failover, then finding at 2 a.m. that the application cannot reach the new primary.
- Leaving a SQL password login enabled for the admin after moving to Entra authentication.
- Forgetting that the secondary region needs its own firewall rules and private endpoints.

### Key ideas

- RTO and RPO come from the business and decide how much redundancy to buy.
- Zone redundancy and RDS Multi-AZ protect against a zone failure and keep the connection name.
- A failover group protects against a regional outage with stable listener names. Forced failover can lose a little data because copying is asynchronous.
- A secondary region needs the application, DNS, secrets and network rules as well. Rehearse the failover.
- Entra authentication and managed identities remove passwords from Azure SQL, and IAM authentication does the same on RDS.

### Key terms

- **RTO (recovery time objective)**: the longest acceptable downtime.
- **RPO (recovery point objective)**: the largest acceptable data loss, measured in time.
- **Failover group**: a set of databases that fail over together, with stable listener names.
- **Asynchronous replication**: copying that does not wait for the secondary to confirm each change.
- **Multi-AZ**: an RDS option with a standby copy in a second zone.
- **Managed identity**: an identity for an Azure resource, with no password to store.
- **Contained database user**: a user defined inside the database, such as one created from Entra.
