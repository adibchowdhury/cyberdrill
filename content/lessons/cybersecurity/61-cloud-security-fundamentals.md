# Module 61: Cloud Security Fundamentals

Moving to the cloud changes who runs what, not whether security matters. The provider secures its data centres and platform; you secure what you put on it and how you configure it. Most cloud breaches come from mistakes in that second part. This module covers the shared responsibility model, common misconfigurations, network and storage security, posture management and benchmarks, cloud-specific threats, and two problems that appear again and again in breach reports: public storage and the metadata service. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and the defensive view only.

## Lesson 1: The shared responsibility model

Imagine the managing director of Corp Example announcing that the web application will move to the cloud next quarter, and adding, "so security is the provider's problem now." Half of that is true, and the half that is not is where breaches happen. By the end of this lesson you should be able to say which security jobs the provider does and which stay with you, explain why the line moves between virtual machines, managed platforms and finished software, and build a responsibility table for a real service.

### Two halves of one job

Every major cloud provider divides security with its customers, and the usual phrase is security **of** the cloud versus security **in** the cloud. Security **of** the cloud is the provider's: the data centre buildings, the guards and power, the physical servers and network, the virtualisation software that divides servers into virtual machines (VMs), and the core services built on top. You cannot visit those buildings, and you could not improve them if you did. Security **in** the cloud is yours: your data, the identities that can reach it, how you configure each service and, depending on the service, your operating systems and applications.

Think of renting an office in a managed building. The landlord looks after the walls, the front door, the lifts and the fire alarms. You decide who gets a key to your own office, whether the filing cabinets are locked and whether the visitor book is kept. If a former employee still has a working key and walks out with files, the landlord did nothing wrong.

### How the line moves with the service type

The line sits in a different place for each kind of service. With **infrastructure as a service (IaaS)**, such as a plain virtual machine, the provider gives you the machine and you do the rest: you install operating system updates, harden the configuration, run antivirus and look after the application. With **platform as a service (PaaS)**, such as a managed database or an application platform, the provider also looks after the operating system and the runtime, and you remain responsible for the application, the data and who can access them. With **software as a service (SaaS)**, such as hosted email or a customer relationship management product, the provider runs everything but the service's settings: you manage the users, the permissions, how data is shared and what is switched on.

As you move from IaaS toward SaaS, you hand over more of the technical work. But your list never reaches zero, and one part is always yours whichever model you use: **data, identity and access**. No provider can decide which people in your company should read a storage bucket, or whether a departed employee's account should still work.

### Reading the provider's own version

The major providers each publish their own version of the model, in slightly different words. AWS, Microsoft Azure and Google Cloud each document which tasks fall to them and which to you for each service. When you evaluate a service, read that page. The provider's side is also described by independent reports, such as SOC 2 and ISO 27001 attestations (module 81): these tell you how well the provider does its part, but they say nothing about whether yours is done.

The same split applies to incident response. A provider will tell you about a problem with its platform. It will not tell you that an administrator's account is signing in from another country, because from its side that looks like a legitimate user. Noticing misuse of your own account is your job (module 66).

### Turning the model into a table

A practical way to use the model is a **responsibility table** for each service you adopt, with columns for task, provider and you. Fill the rows with patching, network rules, identity and access, encryption, logging and monitoring, and backup. For a VM you will write "you" in most cells. For a managed database, patching the engine is the provider's, but the firewall rules and the users are yours. The rows that nobody can answer are the dangerous ones. If you cannot say who backs up the data, assume nobody does until you have read the provider's documentation, because many services do not back up your data in the way you expect (module 65). A managed database, for example, usually protects against a failed disk, which is the provider's job, but not against an employee running a command that deletes the wrong table, which is yours. Keep the finished table with the project papers and review it when the design changes.

### In practice

- Build the table for the web application's cloud move. Take one service at a time, for example a VM, a managed database and a storage account, and for each write who patches it, who sets the network rules, who controls access, who encrypts, who logs and who backs up.
- Ask "who patches this?" for every service. If the answer is unclear, find the provider's documentation before go-live, and record the page so that the next person can check.
- Check which parts of your list the cloud tools can verify for you, such as encryption on or off, and plan to review them regularly (lesson 4).

### Common mistakes

- Assuming "the cloud is secure" and skipping configuration review.
- Assuming the provider backs up your data. Many do not, by default (module 65).
- Applying the IaaS checklist to a SaaS product, or the reverse.

### Key ideas

- The provider secures the cloud itself; the customer secures what they put in it and how it is configured.
- The line moves with the service: you do the most with IaaS, less with PaaS and least with SaaS.
- Data, identity and access are always the customer's responsibility.
- Providers publish the model for each service, and attestation reports describe the provider's side only.
- A responsibility table makes the split concrete and exposes tasks nobody owns.

### Key terms

- **Shared responsibility model**: the division of security duties between provider and customer.
- **IaaS**: infrastructure as a service, where you get a machine and manage everything above it.
- **PaaS**: platform as a service, where the provider also runs the operating system and runtime.
- **SaaS**: software as a service, where the provider runs the application and you manage settings and access.
- **Tenant**: one customer's isolated environment in a provider's platform.
- **Attestation**: an independent report on a provider's controls.

## Lesson 2: Common cloud misconfigurations

Open the report of almost any cloud incident and the cause is rarely a brilliant attack. It is an ordinary mistake: a storage bucket left open, a firewall rule that was meant to be temporary, logging that was never switched on. Cloud makes it very fast to create resources, which is its great benefit, and equally fast to create them wrongly. By the end of this lesson you should be able to name the most common misconfigurations, explain why each is dangerous, and review a new cloud account against a short checklist.

### Why the cloud makes mistakes cheap to make

On premises, putting a server on the internet needed a purchase, a cable and a firewall change that somebody reviewed. In the cloud, one tick box or one line in a template does the same, in seconds, and the person doing it may never have worked on networks. Defaults can also change over time, so an account created years ago may not have the safer defaults that new accounts get today. The pattern is the same as on premises, weak defaults plus speed, but the speed is much higher and the exposure goes straight to the whole internet.

### Exposed data and over-powerful identities

The best-known mistake is **publicly exposed storage**: a bucket or container configured to allow anonymous reading, so that anyone who finds the address can download its contents. Providers have moved to blocking public access by default in many places, but older storage, changed settings and copied policies mean it still occurs (lesson 6 covers it in detail).

The second is **overly permissive identities**. A cloud permission policy names actions and resources, and a policy that allows everything on everything, written `*`, is a full-control key. Users and roles end up with it because the first policy someone wrote failed with "access denied", and widening it was the fastest way to make the error go away. Related problems are accounts that are no longer used but still work, and **long-lived access keys**, which are credentials that never expire and so can be used by anyone who finds them months later (module 62).

### Open networks and missing logs

The third is **open network rules**. A cloud firewall rule, called a security group on AWS, lists which traffic may reach a resource. A rule that allows SSH (port 22) or Remote Desktop (port 3389) from `0.0.0.0/0`, which means from every address on the internet, invites constant password guessing, and a database reachable from the internet is worse. The source should be your office or a VPN address range, not everyone. A useful habit is to read a rule aloud as a sentence: "anyone on the internet may try to log in to this server's administration port." Said that way, the problem is obvious in a way the notation never is.

The fourth is **missing logging and monitoring**. Audit logs record who did what in your account. If they were never enabled, or are kept for a week, you cannot tell afterwards what an intruder touched, and you may not even learn there was one.

### Secrets, defaults and leftovers

Fifth, **unencrypted data and unmanaged secrets**: storage without encryption, or passwords and keys pasted into code, scripts or machine images, where every person with access to the code can read them (modules 54 and 60). Sixth, **defaults and forgotten resources**: a test server left running with its default password, an old snapshot of a disk shared with another account by mistake, a development environment nobody remembers. Each is a path in that nobody is watching, and each keeps costing money, which is often how they are finally noticed.

An important point for a defender: these are not rare edge cases. A new account that has been used for a few months almost always contains several of them, so a review finds something nearly every time.

It also helps to understand why the mistakes survive. Each individual one looks harmless when it is made. A developer opens port 22 to the world because their home address changes daily, intending to close it on Friday. Another widens a policy because the deployment failed at midnight. A third creates a snapshot for a vendor and forgets it. None of them is careless on purpose, and each fix takes a minute, so the real defence is a routine that looks for these things regularly and makes the safe way the easy way, which the next lesson and lesson 4 turn into practice.

### In practice

- Review a new account against a short checklist: public access blocked, multi-factor authentication (MFA) on the root and admin accounts, no wide network rules, logging on, encryption on, and no unused access keys.
- Searching your own account for exposed storage is a normal audit task. The AWS command-line tool can show a bucket's public access block settings (only in accounts you are authorised to review):

```bash
aws s3api get-public-access-block --bucket example-reports-bucket
```

The command asks S3 for the four public-access-block settings of the named bucket; any that read `false` leave a way for public access to be granted.
- Search for rules that allow management ports from everywhere. In every provider's console, filter the firewall rules for source `0.0.0.0/0` and ports 22 and 3389, and ask the owner of each result why it exists.

### Common mistakes

- Opening a port "temporarily" and never closing it.
- Relying on obscurity: an unguessable bucket name is not access control.
- Treating a development account as unimportant. Attackers reach production through it.

### Key ideas

- Most cloud incidents trace to wrong settings, not clever attacks, and the cloud makes both creating and exposing resources fast.
- The common mistakes are public storage, over-permissive identities, open network rules, missing logging, unencrypted data and exposed secrets, and forgotten defaults and resources.
- A policy with `*` on everything is a full-control key; long-lived keys are credentials that never expire.
- A short checklist reviewed regularly finds most of these.

### Key terms

- **Misconfiguration**: a setting that exposes a system or data without anyone intending it.
- **Public access block**: a setting that stops storage being made public.
- **Security group**: a cloud firewall rule set for a resource.
- **Long-lived credential**: an access key that does not expire.
- **`0.0.0.0/0`**: the address range that means every address on the internet.

## Lesson 3: Network and storage security in the cloud

Corp Example's web application has three parts: a website, an application that does the work and a database that holds customer orders. The website must be reachable by customers. The database must not be reachable by anyone except the application. In the cloud that difference is not a cable or a room, it is settings, so you must know which settings to use. By the end of this lesson you should be able to lay out a cloud network in layers, write firewall rules that allow only what is needed, and lock down storage so that only the right identities can read it.

### Building a private network inside the cloud

A **virtual network** is your own private address space inside the provider's platform: a VPC on AWS and Google Cloud, a VNet on Azure. Nothing outside can reach into it unless you allow it. You divide it into **subnets**, which are smaller address ranges, and decide for each whether it faces the internet. A **public subnet** has a route to the internet and should hold only what must face customers, usually a load balancer, which receives the visitors' requests and passes them on. A **private subnet** has no direct route from the internet and holds the application servers and the database (module 4 and the network defence modules before this).

Draw the picture for the web application and the rule becomes clear. Customers reach the load balancer in the public subnet. The load balancer reaches the application in a private subnet. The application reaches the database in a second private subnet. Customers never reach the database at all, even if someone makes a mistake on the web server, because there is no route.

### Filtering traffic with security groups and network ACLs

Within the network, filtering rules decide which traffic is allowed. A **security group** (AWS) or **network security group** (Azure) attaches to a resource and lists allowed sources, ports and protocols. A **network ACL** filters at the subnet level. Both follow the same principle as an on-premises firewall: allow only the ports and sources required and deny the rest.

Network and storage rules fail in the same way: somebody adds an allow rule for a good reason and nobody removes it. That is why each rule needs an owner. Choose sources carefully. A rule for the database that allows port 5432 from the application's security group, and nothing else, means that only the application can connect. Never expose management ports such as SSH or Remote Desktop to the whole internet. Administrators should come through a VPN, a **bastion host** (a hardened server that is the single controlled entry point) or the provider's managed access service, which opens a session without any inbound port.

Where services such as storage and databases are provider-run, **private endpoints** (the names differ by provider) let your servers reach them through addresses inside your own network, so the traffic never crosses the public internet and you can switch off the public address.

### Locking down storage

Cloud storage is usually reached by a web address and an identity check, so it is the part most often exposed by accident, and the part where a mistake costs most, because it holds the data that attackers want. Work through five settings. First, **block public access**, at the account level where the provider offers it. Second, grant access through **identities and roles**, not through shared keys that anyone holding them can use, so each access can be traced to a person or program and removed. Third, turn on **versioning** and deletion protection, so an overwritten or deleted object can be recovered, which also helps against ransomware (module 65). Fourth, turn on **server-side encryption** (module 60) and require **TLS** so data is protected in transit. Fifth, enable **logging** of storage access and **network flow logs**, which record which addresses talked to which, so you can answer "who touched what".

Sometimes you must share an object with someone outside the company. A **time-limited link**, called a pre-signed URL on AWS and a shared access signature on Azure, grants access to one object for a short period. It is much safer than a permanent public link, but treat it like a password: anyone who has the link can use it until it expires, so keep the lifetime short and do not post it in a ticket or chat channel.

### In practice

- Draw the architecture before you build: internet, load balancer, application subnet, database subnet. Check that the database subnet has no route to the internet gateway, and that its security group names the application's group as the only source.
- Document each rule with an owner and a reason. Rules with neither are candidates for removal, and finding them is a good use of a quiet afternoon.
- For a storage review, take one bucket or container and answer the five settings above, writing "yes", "no" or "not applicable". Anything "no" for sensitive data becomes a ticket.

### Common mistakes

- Putting a database in a public subnet "for convenience".
- Using one big flat network for everything, so one compromised server can reach all the others.
- Leaving default allow-all rules in place.
- Sharing a storage access key between several applications, so nobody can tell which one used it.

### Key ideas

- A virtual network is divided into public subnets for internet-facing parts and private subnets for applications and databases.
- Security groups and network ACLs should allow only needed ports from needed sources; management ports never face the whole internet.
- Private endpoints keep traffic to cloud services off the public internet.
- Storage should block public access, use identities and roles, keep versions, be encrypted in storage and transit, and be logged.
- Time-limited shared links beat permanent public links, but are secrets until they expire.

### Key terms

- **VPC / VNet**: a customer's private virtual network in the cloud.
- **Subnet**: a segment of a virtual network.
- **Bastion host**: a hardened server used as a controlled entry point.
- **Private endpoint**: a private address inside your network for reaching a provider service.
- **Pre-signed URL**: a temporary link that grants access to a storage object.
- **Flow logs**: records of which addresses communicated with which.

## Lesson 4: Posture management and benchmarks

By now you have seen dozens of settings that could be wrong in one cloud account. A real company may have hundreds of accounts and tens of thousands of resources, and teams create new ones every day. Nobody can check that by hand. This lesson explains how to define what good looks like and how to check it continuously. By the end you should be able to explain what a benchmark is, what a posture management tool does with it, how to decide which findings to fix first, and why a landing zone prevents many problems before they begin.

### Benchmarks: a shared definition of good

A **benchmark** is an agreed list of secure settings, each with a reason and a way to check it. The **CIS Benchmarks**, written by the Center for Internet Security, include versions for AWS, Azure and Google Cloud. Providers also publish their own guidance: the security pillar of the AWS Well-Architected Framework, and Microsoft's cloud security benchmark. Choosing a benchmark saves you inventing a list and gives auditors a standard to compare against (module 81).

You do not need to meet every item on day one. Pick one benchmark as the target, apply it, and record an exception, with an owner and an end date, for each item you decide not to meet (module 16 shows the exception process). That record is better evidence than silence.

### Cloud security posture management

**Cloud security posture management (CSPM)** tools connect to your cloud accounts, read their configuration through the provider's API and compare it with the benchmark. Examples are Microsoft Defender for Cloud, AWS Security Hub CSPM and Google Security Command Center, as well as products from other vendors. Each finding says what is wrong, on which resource, and how serious it is. They run continuously, so a bucket made public on Thursday afternoon appears in the list the same day, not at the next annual audit.

The word **posture** is deliberate. The tool does not look for intruders; it looks at how well your account is set up to resist them. It complements, and does not replace, detection of attacks (lesson 5). A tool can also be wrong about your situation. It may flag a bucket as public that is meant to hold your public website images, or a rule that exists for a reason you recorded. Decide those cases once, record the decision as an exception with an expiry date, and the tool stops raising the same alarm every week.

### Deciding what to fix first

A new scan can return thousands of findings, which is useless unless you rank them. Many are the same finding repeated across hundreds of resources, so group them by cause first: "storage encryption is off" may be one setting in one template that created two hundred buckets, and fixing the template fixes them all. Treat them like any vulnerability list (module 49): ask how bad the result would be and how likely it is. Public exposure of sensitive data comes first, then excessive permissions, especially on identities that face the internet, then missing logging, then lower-risk items such as naming rules. Chasing a perfect score while a critical exposure sits unfixed is a common failure. A score of 82 per cent with no public data is safer than 95 per cent with one open bucket.

Reporting should show **trends**, such as the number of open high-severity findings each week, and not only a list. A falling trend shows the control works; a flat one shows the findings are being ignored.

### Landing zones, policy as code and fixing it at the source

It is cheaper to prevent a mistake than to find it. A **landing zone** is a pre-built, secure starting point for new accounts or subscriptions. It separates production from development, sends logs to a central account that application teams cannot change, applies baseline policies and sets guardrails such as "no public buckets". A team that builds inside the landing zone inherits those controls without having to think about them.

**Policy as code** goes one step further. Tools such as AWS Config rules and Azure Policy express a rule, for example "disks must be encrypted", in a form that the platform can check automatically, and can flag or even block a resource that breaks it. When the infrastructure itself is written as code, the code can be scanned before it is deployed, so the mistake never reaches the account (module 51).

### In practice

- Pick one benchmark and use it as your target. Record exceptions with an owner and an expiry date.
- Run the CSPM weekly, triage the new high-severity findings, and track the number of open high findings over time. Report the trend to the person who owns the risk.
- Ask each new project team to start from the landing zone. If a team asks to build outside it, find out why; the reason is often a missing capability you can add.

### Common mistakes

- Turning on a scanner and ignoring the results.
- Chasing a 100 per cent score while a critical exposure sits unfixed.
- Allowing teams to build outside the landing zone and fixing their accounts afterwards.
- Scanning only production, when development accounts hold real data and real credentials.

### Key ideas

- A benchmark is a published list of secure settings; CIS Benchmarks exist for the major clouds and providers publish their own frameworks.
- CSPM tools read your configuration continuously and report differences from the benchmark.
- Rank findings by impact and likelihood: public exposure of sensitive data first, then excess permissions, then the rest.
- A landing zone and policy as code prevent mistakes at the start; scanning infrastructure code catches them before deployment.
- Track the trend of open high findings, with exceptions recorded and dated.

### Key terms

- **CSPM**: a tool that checks cloud settings against benchmarks.
- **CIS Benchmark**: a published list of secure configuration settings.
- **Posture**: how well a configuration resists attack.
- **Landing zone**: a pre-configured secure foundation for new cloud accounts.
- **Policy as code**: automated rules that enforce settings.

## Lesson 5: Cloud-specific threats

Attackers study the cloud as carefully as defenders do, and they target its own features: the API that manages everything, the access keys that unlock it, the compute that anyone with a card can rent. By the end of this lesson you should be able to describe the main ways cloud accounts are attacked, say what each looks like to a defender, and name the controls that reduce the damage. The central idea to carry through is that in the cloud, identity is the new perimeter.

### Identity is the perimeter

In an office network, the perimeter was a firewall and the building. A cloud account has no such edge. Everything is managed through the **control plane**, a web API and console that anyone with valid credentials can reach from any country. A password, or an access key, is therefore the only thing between an attacker and your account, and stolen credentials are the most common way in.

Credentials leak in several ways. Developers commit access keys to code repositories; if the repository is public, automated scanners find the keys within minutes (module 54). Staff are phished for their console password (module 9), and **account takeover** of a console user lets an attacker create resources, read data and change settings with that person's rights. Malware on a laptop steals saved keys. Picture a developer at Corp Example who pushes a script to a public code site on Friday evening with an access key inside it. By Friday night a scanner has copied the key, and by Saturday morning forty large servers are running in a region the company has never used. Nothing was hacked in a technical sense; a key was simply found. The controls are the same in each case: **multi-factor authentication**, **short-lived credentials** that expire without anyone remembering to rotate them (module 62), and alerts when something unusual happens.

### What attackers do once inside

Attackers who reach a cloud account usually do one of three things. The first is **resource abuse**. They start many large virtual machines to mine cryptocurrency, a practice called **cryptojacking**. It earns them money and costs you a surprise bill, which is why it is often the first sign of a break-in: your cost chart suddenly climbs, and compute is busy in a region you never use.

The second is **data theft and extortion**. They copy data out of storage and databases, called **exfiltration**, and may threaten to publish it. The third is **destruction or ransomware**: they delete or encrypt storage and backups. Backups in the same account as the data can be removed by the same stolen credential, so versioning, deletion protection and **immutable** backups kept in a separate account matter (module 65).

### Reaching further: metadata and misused trust

A compromised server gives an attacker more than its own data. A cloud server can ask a local service, the **metadata service**, for temporary credentials belonging to the role attached to it, and an attacker who controls the server, or who can make it send a request, can ask too. Lesson 6 explains this in detail. If the role has broad permissions, the attacker moves from one server to the whole account.

Cloud accounts also trust each other in ways that can be misused. A role in your account may be allowed to be assumed by another account, a vendor or a tool. If that trust is wide, or the other side is breached, the attacker arrives through a door you opened. List and review the trusts, and know which outside accounts can act in yours.

### Mapping threats to detection

MITRE ATT&CK has a **Cloud matrix** that lists these techniques by stage, from initial access to impact (module 40). Use it as a checklist when you plan detections. For each technique you choose, write down where the evidence lives: the provider's audit log of control plane calls, the storage access log, the network flow log. If you cannot name the log, you cannot detect the technique, and the gap is itself a finding. It also tells you what is missing: if your logs cannot show a technique, you have a gap to close. Do not try to watch everything; choose the actions that are rare in normal work and serious when they happen: a console sign-in without MFA, creation of a new access key, logging being turned off, activity in a region you never use, a large download from storage and a new trust being added to a role (module 62).

### In practice

- Write alert rules for the actions above and test each one in a lab account. For example, create a harmless access key on a test user and confirm that an alert reaches the person on call within minutes.
- Set a **budget alert** on every account. A sudden cost spike is often the first and cheapest warning of misuse, and it works even when the attacker disables logging.
- Make a list of the regions you actually use and block or alert on the rest, using the provider's policy features. An attacker mining coins in a distant region then triggers an alert on their first command.
- Review who and what can assume roles in your account at least every quarter.
- Keep one account whose only purpose is to hold logs and backups, with very few people able to sign in to it. Even if an attacker takes over a production account, they cannot erase the evidence that is stored somewhere else.

### Common mistakes

- Defending only the network edge and ignoring identity.
- Giving server roles broad permissions "so it just works".
- Not knowing which regions and accounts you actually use.
- Keeping backups in the same account, with the same credentials, as the data they protect.

### Key ideas

- The cloud's control plane is an API reachable from anywhere, so identity is the perimeter and stolen credentials are the main way in.
- Credentials leak through public code, phishing, malware and account takeover; MFA and short-lived credentials limit the damage.
- Typical attacker aims are mining cryptocurrency, stealing data and destroying or encrypting data and backups.
- A compromised server can be used to obtain its role's temporary credentials, so roles need minimum permissions.
- Choose a few meaningful alerts, from MITRE's cloud matrix, and set budget alerts.

### Key terms

- **Control plane**: the API and console used to manage cloud resources.
- **Metadata service**: a local service that gives an instance its identity and credentials.
- **Cryptojacking**: using stolen compute to mine cryptocurrency.
- **Exfiltration**: copying data out of an environment without permission.
- **Immutable backup**: a copy that cannot be changed or deleted for a set time.

## Lesson 6: Public storage exposure and metadata service abuse

Two cloud problems show up again and again in breach reports: storage that anyone on the internet can read, and a server's own credentials being handed to whoever can make it send a request. Both are easy to check for and cheap to fix, so defenders should look for them before an attacker does. By the end of this lesson you should be able to explain how each problem happens, check for it and fix it in your own account, and say what logs show if it has already been misused.

### How storage becomes public

**Public storage exposure** means a bucket or container allows reading without signing in (**anonymous access**), or by any signed-in cloud user. It is almost always a settings mistake, not a hack. Someone shared a link to one file and opened the whole bucket, copied a permissive policy from a web page, or switched access on for a test and forgot.

Each provider has a layered switch to stop it. On AWS, **S3 Block Public Access** can be set on the whole account and on each bucket, and it overrides any policy or ACL that would otherwise make data public; new buckets have public access blocked by default. On Azure, the storage account setting **Allow Blob anonymous access** and each container's public access level control it; Microsoft documents that new storage accounts disallow it by default. On Google Cloud, **public access prevention** blocks grants to `allUsers` and `allAuthenticatedUsers`. The best practice is to set the account-level block once, so the next new bucket cannot repeat the mistake, and then check the individual settings. If something genuinely has to be public, such as the images of a public website, keep it in its own clearly named bucket in a separate account, with an owner, so that the exception does not weaken the rule for everything else.

Do not trust a name or a folder structure. A bucket called `internal-reports` with an unguessable name is still public if its policy says so, and search tools that scan for open buckets work by guessing names constantly.

### What the metadata service is

A virtual machine often needs to know facts about itself, such as its own instance ID, and needs credentials to use other cloud services, for example to read a file from storage. The provider gives it a local web service, the **instance metadata service (IMDS)**, at the link-local address `169.254.169.254`. A program on the machine asks `http://169.254.169.254/...` and gets the answer, including **temporary credentials** for the **role** attached to the instance. The credentials rotate automatically and nothing is stored on disk, which is a good design. The assumption is that only the instance itself can reach this address.

### How an attacker abuses it

The assumption fails when an application on the server can be made to send a request for the attacker. This flaw is called **server-side request forgery (SSRF)**: the attacker provides a web address, for example an image URL to fetch, and the server fetches it, including addresses on its own machine. If the attacker supplies `http://169.254.169.254/latest/meta-data/iam/security-credentials/`, a metadata service that answers simple requests returns the role's credentials, which the attacker copies and uses from anywhere. The 2019 Capital One breach is the best-known public example of this pattern. The size of the loss then depends on the **blast radius**: a role that can read one queue is a small loss, and a role with `*` permissions is a full account compromise.

### Closing the easy route

AWS's answer is **IMDSv2**. The caller must first send a `PUT` request to get a session token, then send that token on every following request. A simple SSRF flaw, which can usually only make a `GET` request, and a misconfigured proxy usually cannot do the first step. Unless you change it, AWS lets an instance accept either version, so you have to require IMDSv2 yourself: on the instance, or as an account-level default for new instances in each Region. Azure and Google Cloud use a lighter guard, requiring a fixed header (`Metadata: true` on Azure, `Metadata-Flavor: Google` on Google Cloud), which a simple URL fetch does not add. None of these protections replaces fixing the SSRF flaw itself (module 50) or limiting what the role can do. The application-side fix is to refuse requests to internal and link-local addresses and to fetch only from an allowlist of known sites; the permission-side fix is to give the role the narrowest policy that lets the application work, so that a stolen credential is worth little. Do both, because each one covers the other's failure.

### In practice

- Check a bucket and turn on the protections, in your own account. The first command reports whether the bucket's policy makes it public, the second shows its block settings, and the third sets all four to true:

```bash
aws s3api get-bucket-policy-status --bucket example-reports
aws s3api get-public-access-block --bucket example-reports
aws s3api put-public-access-block --bucket example-reports \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

The first reports `"IsPublic": true` or `false`. For Azure, `az storage account update --name examplestore --resource-group rg-example --allow-blob-public-access false` turns anonymous access off for the account.
- Require IMDSv2 on an instance you own, then confirm that a request without a token is refused:

```bash
aws ec2 modify-instance-metadata-options --instance-id i-0123456789abcdef0 \
  --http-tokens required --http-endpoint enabled
curl -s -o /dev/null -w "%{http_code}\n" http://169.254.169.254/latest/meta-data/
```

`--http-tokens required` means IMDSv2 only. Run the `curl` on the instance itself; it prints the status code, and `401` means a request without a token no longer works. Test applications before changing a production fleet: some old software uses the old method.
- Watch for misuse. AWS GuardDuty has a finding for instance credentials used from outside AWS (`UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS`). Turn on object-level (data event) logging for sensitive buckets, because CloudTrail does not record object reads by default, so without it you cannot say what was downloaded.
- Give each server role only the access the application needs, and use account-wide tools such as IAM Access Analyzer, or your posture tool from lesson 4, to list every public resource.

### Common mistakes

- Fixing one bucket and not setting the account-level block, so the next new bucket repeats the mistake.
- Treating "private" as a label on a bucket's name or folder instead of checking the policy and access settings.
- Leaving IMDSv1 enabled on older instances "because something might break", with no test to find out what.
- Putting secrets in user data or instance tags, where anything with metadata access can read them.
- Having no object-level logging, so after a public exposure nobody can say what was downloaded.

### Key ideas

- Public storage exposure is almost always a settings mistake; providers offer account-level switches that stop it, and they should be on.
- The metadata service gives a VM its temporary credentials at `169.254.169.254`, on the assumption that only the VM can reach it.
- SSRF lets an attacker make a server query the metadata service for them, and the role's permissions set the blast radius.
- IMDSv2 requires a session token, which stops simple SSRF; it must be required, because AWS accepts both unless you change it.
- Object-level logging and finding alerts tell you whether exposure was used.

### Key terms

- **Block Public Access**: S3 settings that override any policy or ACL that would make data public.
- **Anonymous access**: reading a resource without signing in.
- **IMDS**: the instance metadata service, reachable only from the instance at `169.254.169.254`.
- **IMDSv2**: the session-token version of the AWS metadata service.
- **SSRF**: a flaw that lets an attacker make a server send requests on their behalf.
- **Blast radius**: how much an attacker can reach with one stolen credential.
