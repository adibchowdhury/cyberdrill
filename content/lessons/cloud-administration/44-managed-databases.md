# Module 44: Managed Databases: Relational and NoSQL

A database on a virtual machine means you patch the operating system, patch the database engine, schedule backups and build high availability yourself. A managed database moves most of that work to the provider. This module covers what you hand over, how to size and choose a service, how NoSQL services differ, how backups and replicas protect data, and how to keep connections private.

## Lesson 1: Databases as a service

A managed database, also called a platform-as-a-service (PaaS) database, runs the engine for you. You create a database and connect to it, and the provider looks after the servers underneath.

### Key ideas
- With a database on a VM (**IaaS**) you manage the operating system, engine patches, backups, failover and disk sizing. With a managed service the provider handles **operating system and engine patching**, automated backups and built-in high availability.
- You still own the data, the schema, users and permissions, query performance, network access rules and cost. This is the shared responsibility model from module 2 applied to databases.
- Azure offers **Azure SQL Database** (one database, or an elastic pool of many), **Azure SQL Managed Instance** (nearly full SQL Server compatibility, useful for lift-and-shift) and managed MySQL and PostgreSQL. AWS offers **Amazon RDS** for MySQL, PostgreSQL, MariaDB, Oracle, SQL Server and Db2, plus **Amazon Aurora**.
- Managed services limit what you can do. You get no operating system login, and some features, such as certain SQL Server Agent jobs or file system access, are missing or work differently. Check **compatibility** before a migration.
- A managed service usually costs more per hour than a bare VM, but it can cost less overall once you count your own time, licences and the cost of failures.

### In practice
- Compare the options for a SQL Server on a VM: Azure SQL Managed Instance if the application needs instance-level features, Azure SQL Database if it needs one database only, and Amazon RDS for SQL Server on AWS.
- Microsoft's Data Migration Assistant and the Azure Database Migration Service can assess a database and report features that will not move.
- List what your team does by hand today, such as patching, backups and failover tests, and mark each one as handled or not handled by the service.

### Common mistakes
- Assuming a managed database needs no administration. Users, indexes, queries and cost still need attention.
- Skipping the compatibility check and finding a missing feature during the cutover.
- Comparing only the hourly price and ignoring the staff time saved.
- Choosing the wrong service, such as a single-database service for an application that needs cross-database queries.

### Key terms
- **Managed database (PaaS)**: a database engine run and patched by the provider.
- **Lift and shift**: moving a workload with as few changes as possible.
- **Compatibility**: how closely a managed service behaves like the engine you run today.
- **Elastic pool**: a set of Azure SQL databases that share one pool of resources.

## Lesson 2: Azure SQL, RDS and sizing

Sizing means choosing how much compute, memory and storage the database gets. You can change it later, but a good first choice avoids waste and slow queries.

### Key ideas
- Azure SQL Database has two purchasing models. The **vCore** model lets you choose virtual cores and the **service tier**: **General Purpose** (balanced, remote storage), **Business Critical** (local SSD, replicas, low latency) and **Hyperscale** (very large databases). The older **DTU** model bundles compute, memory and I/O into one unit.
- The **serverless** compute tier for Azure SQL Database scales between a minimum and a maximum number of vCores and can **auto-pause** when idle, so it suits development and occasional workloads. A paused database takes a moment to resume on the first connection.
- On RDS you pick a **DB instance class** (for example `db.t3.medium`), a storage type and an allocated size. **Multi-AZ** places a standby copy in another availability zone for automatic failover.
- Start from measured demand: CPU, memory, I/O and connection counts on the current server. Do not copy the VM size.
- Both providers can scale up later. Scaling can cause a short disconnect, so do it in a quiet period.
- Use the pricing calculators (module 8) to compare tiers before you commit.

### In practice
- Create an Azure SQL logical server and a General Purpose database:

```bash
az sql server create --name sql-orders01 --resource-group rg-data \
  --location uksouth --admin-user sqladmin --admin-password "$SQL_ADMIN_PASSWORD"
az sql db create --resource-group rg-data --server sql-orders01 \
  --name orders --edition GeneralPurpose --family Gen5 --capacity 2
```

- Create an RDS PostgreSQL instance with the master password held in AWS Secrets Manager:

```bash
aws rds create-db-instance --db-instance-identifier orders-db \
  --engine postgres --db-instance-class db.t3.medium --allocated-storage 20 \
  --master-username dbadmin --manage-master-user-password \
  --multi-az --no-publicly-accessible --storage-encrypted
```

- Read the metrics for a week before you resize, and set an alert for high CPU and low free storage.

### Common mistakes
- Putting a password in a script or a ticket. Use a variable, Key Vault or Secrets Manager.
- Oversizing "to be safe" and paying for idle capacity for months.
- Choosing a tier without checking its storage and region limits.
- Forgetting that some settings, such as RDS storage encryption, are chosen at creation and cannot simply be switched on later.

### Key terms
- **vCore**: a virtual core, the unit of compute in the vCore model.
- **Service tier**: a level of performance, availability and price.
- **Serverless**: compute that scales with load and can pause when idle.
- **Multi-AZ**: a standby copy in another availability zone for automatic failover.

## Lesson 3: NoSQL databases: Cosmos DB and DynamoDB

Relational databases store rows in tables with a fixed schema. NoSQL databases store data in other shapes, such as documents or key-value items, and are built to scale across many servers.

### Key ideas
- **Azure Cosmos DB** is a globally distributed NoSQL service. Its main API stores JSON documents, and it also offers MongoDB, Cassandra, Gremlin (graph) and Table APIs.
- **Amazon DynamoDB** is a key-value and document service with single-digit millisecond reads and writes at scale.
- Both spread data across **partitions** using a **partition key** you choose. A good key spreads reads and writes evenly. A poor key creates a **hot partition** that slows down or throttles.
- Capacity is measured differently. Cosmos DB uses **request units per second (RU/s)** and DynamoDB uses **read and write capacity units**. Both offer a provisioned mode and a pay-per-request style (**serverless** in Cosmos DB, **on-demand** in DynamoDB).
- Cosmos DB offers five **consistency levels**, from strong to eventual. Weaker levels give lower latency and cost, but a reader may briefly see older data.
- Both can replicate data to several regions (Cosmos DB multi-region, DynamoDB **global tables**).
- Choose NoSQL for flexible schemas, huge scale or very low latency. Choose relational for complex joins, transactions across tables and existing SQL applications.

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

- For a table of orders, `OrderId` or `CustomerId` usually spreads load better than `OrderDate`, because many orders share one date.
- Review the access patterns first. NoSQL designs start from the queries, not from the tables.

### Common mistakes
- Moving a relational application to NoSQL "because it scales" without redesigning the data.
- Picking a partition key such as a date or a status with only a few values.
- Leaving provisioned capacity high after a load test.
- Expecting SQL features such as joins and foreign keys.

### Key terms
- **Partition key**: the value that decides which partition stores an item.
- **Request unit (RU)**: Cosmos DB's measure of the cost of an operation.
- **Consistency level**: how up to date a read is guaranteed to be.
- **Global table**: a DynamoDB table replicated across regions.

## Lesson 4: Backups, restore and replicas

Managed databases back themselves up. You decide how long the backups are kept, test the restore and add replicas where the business needs them.

### Key ideas
- Azure SQL Database takes **automated backups**: a full backup weekly, differentials every 12 or 24 hours and transaction log backups roughly every 10 minutes. **Point-in-time restore (PITR)** keeps them for 1 to 35 days (7 by default). **Long-term retention (LTR)** can keep weekly, monthly or yearly backups for up to 10 years.
- RDS takes a daily snapshot and keeps transaction logs, so you can restore to any second inside the **backup retention period** (1 to 35 days; 0 turns automated backups off). **Manual snapshots** stay until you delete them.
- A restore never overwrites the original. It creates a **new** database or instance, which you then check and switch applications to.
- A **read replica** is a copy that serves read-only queries to spread load. In RDS, a replica can sit in another region and can be promoted. Azure SQL offers **active geo-replication** and **auto-failover groups** for a secondary region.
- A Multi-AZ standby (RDS) or zone redundancy (Azure SQL) is for **availability**, not a backup. If you delete data, every copy is deleted.
- Deleting a server can delete its automated backups, so keep a final snapshot or use LTR for data you must keep.

### In practice
- Restore an Azure SQL database to a new name at a point in time, and do the same in RDS:

```bash
az sql db restore --resource-group rg-data --server sql-orders01 \
  --name orders --dest-name orders-restored --time "2026-12-16T09:00:00Z"

aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier orders-db \
  --target-db-instance-identifier orders-db-restored \
  --restore-time 2026-12-16T09:00:00Z
```

- Create a read replica in RDS:

```bash
aws rds create-db-instance-read-replica \
  --db-instance-identifier orders-db-replica \
  --source-db-instance-identifier orders-db
```

- Write down how long the restore took. That is evidence for your recovery time, and module 45 goes further.

### Common mistakes
- Leaving retention at the default without asking how far back the business needs to go.
- Treating Multi-AZ or a replica as a backup.
- Never restoring a backup until the day you need it.
- Deleting a database or server without a final snapshot.

### Key terms
- **Point-in-time restore (PITR)**: recreating a database as it was at a chosen moment.
- **Long-term retention (LTR)**: keeping backups for months or years.
- **Read replica**: a read-only copy that spreads query load.
- **Failover group**: a set of databases that fail over together to a secondary region.

## Lesson 5: Securing connections

A managed database is only as safe as the network path and the credentials that reach it. Most database breaches start with a database open to the internet or a password left in code.

### Key ideas
- Prefer **private access**. Azure SQL and Cosmos DB support **private endpoints** (module 37), and you can turn **public network access** off. RDS instances should use `--no-publicly-accessible` and be placed in private subnets, with a **security group** that allows the database port only from the application's security group.
- If you must allow public access, use **firewall rules** with specific address ranges, never `0.0.0.0` to `255.255.255.255`.
- Use **TLS** for connections. Both providers support encrypted connections, and you can require them.
- Encryption at rest is on by default for Azure SQL (**transparent data encryption**) and available for RDS with a KMS key, which you choose at creation. Module 42 covers keys.
- Prefer identity-based sign-in to shared passwords: **Microsoft Entra authentication** for Azure SQL, **managed identities** (module 14) from applications, and **IAM database authentication** for RDS.
- Keep any remaining secrets in **Azure Key Vault** or **AWS Secrets Manager**, rotate them, and enable auditing and threat protection so you can see who connected.

### In practice
- Turn off public access on an Azure SQL logical server, then confirm it:

```bash
az sql server update --name sql-orders01 --resource-group rg-data \
  --enable-public-network false
az sql server show --name sql-orders01 --resource-group rg-data \
  --query publicNetworkAccess
```

- Check that RDS is not public:

```bash
aws rds describe-db-instances --db-instance-identifier orders-db \
  --query "DBInstances[0].PubliclyAccessible"
```

- Test from an application subnet and from your laptop. The first should connect, and the second should fail.

### Common mistakes
- Opening the database to all addresses "just to test" and forgetting to close it.
- Using one admin account for every application.
- Storing connection strings with passwords in source code or tickets.
- Securing the database but leaving its backups and exports open.

### Key terms
- **Private endpoint**: a private IP address for a service inside your virtual network.
- **Firewall rule**: an allow list of client IP addresses.
- **Transparent data encryption (TDE)**: encryption of database files at rest.
- **IAM database authentication**: signing in to RDS with an AWS identity token instead of a password.

## Lesson 6: High availability, failover groups and Entra authentication for databases

A managed database already handles patching, but it does not make your application survive an outage by itself. You choose how much redundancy to pay for, and you choose how applications prove who they are.

### Key ideas
- Start with two numbers from the business: **RTO** (how long the database may be down) and **RPO** (how much recent data may be lost). They decide the design.
- **Zone redundancy** keeps copies of the database in more than one Availability Zone in the same region. A zone failure is handled by the service, and the connection name stays the same.
- **Azure SQL failover groups** link a primary server and a secondary server in another region. They give two listener names, a read-write one (`<group>.database.windows.net`) and a read-only one (`<group>.secondary.database.windows.net`), so the application does not change its connection string after a failover. Copying to the secondary is asynchronous, so a forced failover can lose a little recent data.
- A failover can be **planned** (data is synchronised first, no loss) or **forced** (the primary is gone, some loss is possible). You can set the policy to automatic, with a grace period, or to manual.
- **Amazon RDS Multi-AZ** keeps a standby copy in another zone and fails over automatically, and the database endpoint name stays the same. A **read replica** is a separate copy for reading, and it can be promoted if you need it in another region.
- A secondary region protects against a regional outage, but it also doubles the cost. The application, DNS and secrets must work in that region too, so rehearse it.
- **Entra authentication** lets people and applications sign in to Azure SQL with their Entra identity instead of a SQL password. An application running with a managed identity gets a token and needs no password in its configuration. Set an Entra user or group as the server's admin, then create database users from external providers.
- On AWS, **IAM database authentication** does the same job for supported RDS engines.

### In practice
- Create a failover group between two servers and test a planned failover:

```bash
az sql failover-group create --name fog-orders --resource-group rg-data \
  --server sql-orders01 --partner-server sql-orders02 \
  --add-db orders --failover-policy Manual
az sql failover-group set-primary --name fog-orders --resource-group rg-data \
  --server sql-orders02
```

- Set an Entra group as the SQL admin (this command group may be renamed in newer CLI versions, so check `az sql server --help`):

```bash
az sql server ad-admin create --resource-group rg-data --server-name sql-orders01 \
  --display-name "SQL Admins" --object-id <group-object-id>
```

- Give a web app's managed identity access inside the database:

```sql
CREATE USER [app-orders-web] FROM EXTERNAL PROVIDER;
ALTER ROLE db_datareader ADD MEMBER [app-orders-web];
```

- On RDS Multi-AZ, rehearse a failover and watch the events:

```bash
aws rds reboot-db-instance --db-instance-identifier orders-db --force-failover
```

### Common mistakes
- Believing a backup is high availability. A restore takes time, and a failover group is faster.
- Pointing the application at the primary server name instead of the failover group listener.
- Never practising a failover, then finding at 2 a.m. that the application cannot reach the new primary.
- Leaving a SQL password login enabled for the admin after moving to Entra authentication.
- Forgetting that the secondary region needs its own firewall rules and private endpoints.

### Key terms
- **RTO / RPO**: the longest acceptable downtime, and the largest acceptable data loss.
- **Failover group**: a set of databases that fail over together, with stable listener names.
- **Multi-AZ**: an RDS option with a standby copy in a second zone.
- **Managed identity**: an identity for an Azure resource, with no password to store.
- **Contained database user**: a user defined inside the database, such as one created from Entra.
