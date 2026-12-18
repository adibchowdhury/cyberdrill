# Module 61: Cloud Security Fundamentals

Moving to the cloud changes who runs what, not whether security matters. The provider secures its data centres and platform; you secure what you put on it and how you configure it. Most cloud breaches come from mistakes in that second part. This module covers the shared responsibility model, common misconfigurations, network and storage security, posture management and benchmarks, and cloud-specific threats. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and the defensive view only.

## Lesson 1: The shared responsibility model

Every cloud provider splits security duties with its customers. Knowing the line tells you what you must do yourself.

### Key ideas
- The provider is responsible for security **of** the cloud: physical facilities, hardware, the virtualisation layer and the core services. The customer is responsible for security **in** the cloud: their data, identities, configuration and, depending on the service, their operating systems and applications.
- The line moves with the service type. With **IaaS** (virtual machines), you patch and harden the operating system. With **PaaS** (managed databases, app platforms), the provider handles the OS and runtime, and you handle the application, data and access. With **SaaS** (email, CRM), you mainly manage identities, data sharing settings and configuration.
- **Data, identity and access are always the customer's responsibility**, whichever model is used. No provider can decide who in your company should read a storage bucket.
- Providers publish their own versions: AWS, Microsoft Azure and Google Cloud each document the model for their services, and reports such as SOC 2 and ISO 27001 attestations describe the provider's side (module 81).
- The model also applies to incident response: the provider will tell you about a platform problem, but detecting misuse of your own account is your job (module 66).

### In practice
- Build a responsibility table for each service you use, with columns: task, provider, you. Include patching, network rules, identity, encryption, logging and backup.
- Ask "who patches this?" for each service. If the answer is unclear, find the provider's documentation before go-live.

### Common mistakes
- Assuming "the cloud is secure" and skipping configuration review.
- Assuming the provider backs up your data. Many do not, by default (module 65).
- Applying the IaaS checklist to a SaaS product, or the reverse.

### Key terms
- **Shared responsibility model**: the division of security duties between provider and customer.
- **IaaS / PaaS / SaaS**: infrastructure, platform and software as a service.
- **Tenant**: one customer's isolated environment in a provider's platform.
- **Attestation**: an independent report on a provider's controls.

## Lesson 2: Common cloud misconfigurations

Most cloud incidents trace back to settings that were wrong, not clever attacks.

### Key ideas
- **Publicly exposed storage**: buckets or blobs set to allow anonymous access have leaked many companies' data. Providers now block public access by default in many places, but older or changed settings remain.
- **Overly permissive identities**: users and roles with `*` (all actions on all resources), unused accounts and long-lived access keys (module 62).
- **Open network rules**: security groups allowing SSH (port 22) or RDP (port 3389) from `0.0.0.0/0`, or databases reachable from the internet.
- **Missing logging and monitoring**: audit logs not enabled, or not kept, so an incident cannot be investigated.
- **Unencrypted data and unmanaged secrets**: storage without encryption, or keys and passwords placed in code and images (modules 54 and 60).
- **Default settings and forgotten resources**: test servers left running, default passwords, and snapshots shared by mistake.
- The pattern is the same as on premises: weak defaults plus speed. Cloud makes it easier to create resources and to expose them.

### In practice
- Review a new account against a short checklist: public access blocked, MFA on the root and admin accounts, no wide network rules, logging on, encryption on.
- Searching your own account for exposed storage is a normal audit task. For example, AWS CLI can list a bucket's public access block (only in accounts you are authorised to review):

```bash
aws s3api get-public-access-block --bucket example-reports-bucket
```

### Common mistakes
- Opening a port "temporarily" and never closing it.
- Relying on obscurity: an unguessable bucket name is not access control.
- Treating a development account as unimportant. Attackers reach production through it.

### Key terms
- **Misconfiguration**: a setting that exposes a system or data without anyone intending it.
- **Public access block**: a setting that stops storage being made public.
- **Security group**: a cloud firewall rule set for a resource.
- **Long-lived credential**: an access key that does not expire.

## Lesson 3: Network and storage security in the cloud

Cloud networks and storage are controlled by settings, so the same ideas as on premises apply: segment, restrict and encrypt.

### Key ideas
- A **virtual network** (AWS VPC, Azure VNet) is your private address space. Divide it into **subnets**: public ones hold only what must face the internet, such as a load balancer, and private ones hold application servers and databases (module 4 and the network defence phase).
- **Security groups** and **network ACLs** (or Azure network security groups) filter traffic. Allow only the ports and sources required, and deny the rest. Never expose management ports to the whole internet; use a VPN, a bastion host or the provider's managed access service.
- **Private endpoints** let services reach cloud storage and databases without crossing the public internet.
- For **storage**: block public access, grant access through identities and roles rather than shared keys, enable **versioning** and deletion protection, turn on server-side encryption (module 60) and require TLS.
- Use **logging** of storage access and network flow logs so you can see who touched what.
- Time-limited shared links (pre-signed URLs or shared access signatures) are safer than permanent public links, but treat them like secrets.

### In practice
- Draw the architecture before you build: internet, load balancer, application subnet, database subnet. Check that the database has no route from the internet.
- Document each rule with an owner and a reason. Rules with none are candidates for removal.

### Common mistakes
- Putting a database in a public subnet "for convenience".
- Using one big flat network for everything.
- Leaving default allow-all rules in place.

### Key terms
- **VPC / VNet**: a customer's private virtual network in the cloud.
- **Subnet**: a segment of a virtual network.
- **Bastion host**: a hardened server used as a controlled entry point.
- **Pre-signed URL**: a temporary link that grants access to a storage object.

## Lesson 4: Posture management and benchmarks

You cannot check hundreds of settings by hand. Benchmarks say what good looks like; posture tools check it continuously.

### Key ideas
- A **benchmark** is an agreed list of secure settings. The **CIS Benchmarks** include versions for AWS, Azure and Google Cloud. Providers also publish their own best-practice frameworks, such as the AWS Well-Architected Framework's security pillar and Microsoft's cloud security benchmark.
- **Cloud security posture management (CSPM)** tools scan accounts for misconfigurations and compare them to benchmarks and regulations, then rank findings. Examples include Microsoft Defender for Cloud, AWS Security Hub and Google Security Command Center, as well as third-party products.
- Findings need triage like any vulnerability (module 49): fix public exposure of sensitive data first, then excess permissions, then lower-risk items.
- A **landing zone** is a pre-built, secure starting setup for new accounts or subscriptions: separate accounts for production and development, central logging, baseline policies and guardrails. It stops each team inventing its own settings.
- **Policy as code** (for example AWS Config rules, Azure Policy) can block or flag bad settings automatically, such as an unencrypted disk. Infrastructure as code can be scanned before it is deployed (module 51).

### In practice
- Pick one benchmark and use it as your target. Record exceptions with an owner and an expiry date, as in module 16.
- Run the CSPM weekly and track the number of open high findings over time. Report trends, not just lists.

### Common mistakes
- Turning on a scanner and ignoring the results.
- Chasing a 100% score while a critical exposure sits unfixed.
- Allowing teams to build outside the landing zone.

### Key terms
- **CSPM**: a tool that checks cloud settings against benchmarks.
- **CIS Benchmark**: a published list of secure configuration settings.
- **Landing zone**: a pre-configured secure foundation for new cloud accounts.
- **Policy as code**: automated rules that enforce settings.

## Lesson 5: Cloud-specific threats

Attackers target the cloud's own features. Knowing the patterns tells you what to watch.

### Key ideas
- **Stolen credentials and access keys** are the most common route in. Keys committed to public code repositories are found by automated scanners within minutes (module 54). MFA and short-lived credentials limit the damage.
- **Account takeover** of a console user, often through phishing (module 9), lets an attacker create resources, read data or change settings.
- **Abuse of resources**: attackers who gain access often start virtual machines to mine cryptocurrency, which appears as a surprise bill and unusual compute activity.
- **Exposed management interfaces and APIs**: a cloud's control plane is an API. Anyone with valid credentials can reach it from anywhere, so identity is the new perimeter.
- **Metadata service abuse**: from a compromised server, an attacker may query the instance metadata service for temporary credentials. Using the newer, session-based **IMDSv2** on AWS, and limiting the permissions of instance roles, reduces this risk.
- **Data exfiltration and ransomware**: attackers copy data out, or delete and encrypt cloud storage and backups. Immutable backups and versioning help (module 65).
- MITRE ATT&CK has a **Cloud matrix** that maps these techniques (module 40).

### In practice
- Alert on actions defenders care about: console sign-in without MFA, access keys created, logging disabled, new regions used and large data downloads (module 62).
- Set a budget alert. A sudden cost spike is often the first sign of misuse.

### Common mistakes
- Defending only the network edge and ignoring identity.
- Giving server roles broad permissions "so it just works".
- Not knowing which regions and accounts you actually use.

### Key terms
- **Control plane**: the API and console used to manage cloud resources.
- **Metadata service**: a local service that gives an instance its identity and credentials.
- **Cryptojacking**: using stolen compute to mine cryptocurrency.
- **Exfiltration**: copying data out of an environment without permission.

## Lesson 6: Public storage exposure and metadata service abuse

Two cloud problems show up again and again in breach reports: storage that anyone on the internet can read, and a server's own credentials being handed to whoever can make it send a request. Both are easy to check for and cheap to fix, so defenders should look for them before an attacker does.

### Key ideas
- **Public storage exposure** means a bucket or container allows anonymous reads, or reads by any signed-in cloud user. It is almost always a settings mistake, not a hack: someone shared a link, copied a permissive policy or tested something and forgot it.
- Each provider has a layered switch to stop it. On AWS, **S3 Block Public Access** can be set on the account and on each bucket, and new buckets have it on by default. On Azure, the storage account setting **Allow Blob anonymous access** (and each container's public access level) controls it. On Google Cloud, **public access prevention** blocks `allUsers` and `allAuthenticatedUsers` grants.
- The **instance metadata service (IMDS)** is a link-local web service at `169.254.169.254` that a virtual machine can query for facts about itself, including temporary credentials for the role attached to it. Only the instance itself should be able to reach it.
- **Metadata service abuse** happens when an attacker gets a vulnerable application on the server to make a request for them, a flaw called **server-side request forgery (SSRF)**. If the metadata service answers simple requests, the attacker receives the role's credentials and can use them from anywhere. The 2019 Capital One breach is the best-known example.
- **IMDSv2** on AWS closes the easy route. The caller must first send a `PUT` request to get a session token, then send that token on every request. Simple SSRF flaws and open proxies usually cannot do this. Azure and Google Cloud require a fixed header (`Metadata: true` and `Metadata-Flavor: Google`) as a lighter guard.
- The blast radius depends on the role's permissions. A role that can only read one queue is a small loss. A role with `*` permissions is a full account compromise.

### In practice
- Check a bucket and turn on the protections on your own account:
  ```bash
  aws s3api get-bucket-policy-status --bucket example-reports
  aws s3api get-public-access-block --bucket example-reports
  aws s3api put-public-access-block --bucket example-reports \
    --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  ```
  The first command reports `"IsPublic": true` or `false`. For Azure, `az storage account update --name examplestore --resource-group rg-example --allow-blob-public-access false` turns anonymous access off for the account.
- Require IMDSv2 on an instance you own, then confirm that the old style of request is refused:
  ```bash
  aws ec2 modify-instance-metadata-options --instance-id i-0123456789abcdef0 \
    --http-tokens required --http-endpoint enabled
  curl -s -o /dev/null -w "%{http_code}\n" http://169.254.169.254/latest/meta-data/
  ```
  Run the `curl` on the instance. A `401` means a request without a token no longer works.
- Watch for the signs of misuse. AWS GuardDuty has a finding for instance credentials used from outside AWS (`UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS`). Turn on object-level (data event) logging for sensitive buckets, because CloudTrail does not record object reads by default.
- Give each server role only the access the application needs, and use account-wide tools such as IAM Access Analyzer or your posture tool (lesson 4) to list every public resource.

### Common mistakes
- Fixing one bucket and not setting the account-level block, so the next new bucket repeats the mistake.
- Treating "private" as a label on a bucket's name or folder instead of checking the policy and access settings.
- Leaving IMDSv1 enabled on older instances "because something might break", with no test to find out what.
- Putting secrets in user data or instance tags, where anything with metadata access can read them.
- Having no object-level logging, so after a public exposure nobody can say what was downloaded.

### Key terms
- **Block Public Access**: S3 settings that override any policy or ACL that would make data public.
- **Anonymous access**: reading a resource without signing in.
- **IMDS**: the instance metadata service, reachable only from the instance at `169.254.169.254`.
- **IMDSv2**: the session-token version of the AWS metadata service.
- **SSRF**: a flaw that lets an attacker make a server send requests on their behalf.
- **Blast radius**: how much an attacker can reach with one stolen credential.
