# Module 5: Networking and Command-Line Essentials for the Cloud

Almost every cloud task rests on a few basics: knowing what an address and a port are, how a name turns into an address, how to log on to a server, and how to read the commands and data that tools give you back. This module covers those basics in the form you will meet them in Azure and AWS. It is a quick tour, not a full networking course. Network Engineering goes much deeper.

## Lesson 1: IP addresses, CIDR and ports

Every device on a network has an **IP address**, and every service on that device listens on a **port**. To reach a cloud server you need both, and you need to know whether the address is public or private.

{{visual:address-and-port}}

### Key ideas
- An IPv4 address is four numbers from 0 to 255, such as `10.0.1.4`. It is really a 32-bit number written in four parts.
- **Private addresses** only work inside a network and are not reachable from the internet. The private ranges are `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`.
- **Public addresses** are reachable from the internet. A cloud server often has both: a private address inside its virtual network and, if you assign one, a public address.
- **CIDR notation** writes a block of addresses as an address and a prefix length, such as `10.0.1.0/24`. The prefix says how many leading bits are fixed. The rest identify hosts.
- `/24` holds 256 addresses, `/16` holds 65,536, and `/32` is exactly one address. A smaller number after the slash means a bigger block.
- Azure and AWS both reserve 5 addresses in every subnet for their own use, so a `/24` subnet gives you 251 usable addresses.
- A **port** is a number from 0 to 65,535 that identifies a service on a host. Common ones are 22 (SSH), 3389 (RDP), 80 (HTTP), 443 (HTTPS) and 53 (DNS).
- Cloud firewalls decide which ports are reachable. In Azure this is a network security group, and in AWS a security group.

### In practice
- A developer says "the server is at 10.0.1.4". That is a private address, so it cannot be reached from their home laptop without a VPN or another route into the network. A public address, or a service such as Azure Bastion, is needed first.
- Find the addresses of an Azure VM:

```bash
az vm show --show-details --resource-group rg-web --name vm-web-1 \
  --query "{private:privateIps, public:publicIps}" --output table
```

- Find the addresses of an AWS EC2 instance:

```bash
aws ec2 describe-instances --instance-ids i-0123456789abcdef0 \
  --query "Reservations[].Instances[].[PrivateIpAddress,PublicIpAddress]" --output text
```

- Allow SSH from one office address only, using a documentation address as an example:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 \
  --protocol tcp --port 22 --cidr 203.0.113.10/32
```

### Common mistakes
- Trying to connect to a private address from outside the network.
- Opening a management port such as 22 or 3389 to `0.0.0.0/0` (the whole internet) when one address would do.
- Choosing overlapping address ranges for two networks you may later need to connect.
- Forgetting that the provider reserves 5 addresses in each subnet when sizing it.

### Key terms
- **IP address**: the number that identifies a device on a network.
- **Private address**: an address that only works inside a network.
- **CIDR**: notation for a block of addresses, such as `10.0.0.0/16`.
- **Port**: a number that identifies a service on a host.
- **Security group / network security group**: a cloud firewall that allows or denies traffic by address and port.

## Lesson 2: DNS in one page

People use names such as `shop.example.com`. Networks use addresses. The **Domain Name System (DNS)** translates one into the other, and a lot of cloud problems that look like "the server is down" are really DNS problems.

### Key ideas
- A DNS **record** maps a name to data. An **A record** maps a name to an IPv4 address, and an **AAAA record** maps it to an IPv6 address.
- A **CNAME** record makes one name an alias of another name. A **MX** record says where email for a domain goes. A **TXT** record holds text, often used to prove you own a domain.
- A **zone** is the set of records for a domain, and a name server holds the zone. **NS** records say which name servers are in charge of it.
- Every record has a **TTL** (time to live): how many seconds other servers may keep the answer cached. After you change a record, old answers can linger until the TTL runs out.
- A **recursive resolver**, usually run by your ISP or cloud network, looks names up on your behalf and caches the answers.
- Azure DNS and Amazon Route 53 host public zones. Both also offer private zones, which resolve names only inside your virtual networks.
- Cloud virtual networks provide a built-in resolver, so servers can find each other by name without you running a DNS server.
- Public cloud services have their own names, for example an Azure storage account answers on `<account>.blob.core.windows.net`.

### In practice
- A developer moves a site to a new server. You change the A record to the new address and set a short TTL beforehand, so users switch over within minutes.
- Look up a name on Windows:

```powershell
Resolve-DnsName www.example.com -Type A
```

- Look up a name on Linux or macOS:

```bash
dig www.example.com A +short
nslookup www.example.com
```

- Create an A record in an Azure DNS zone, using a documentation address:

```bash
az network dns record-set a add-record --resource-group rg-dns \
  --zone-name example.com --record-set-name www --ipv4-address 198.51.100.20
```

### Common mistakes
- Changing a record and expecting the whole world to see it instantly. Caches follow the TTL.
- Testing from one machine only. A cached or private-zone answer can differ from what users see.
- Putting a CNAME at the root of a domain (`example.com`). Standard DNS does not allow it, and providers offer alias records for this case.
- Blaming the server when the name points at an old address.

### Key terms
- **DNS**: the system that turns names into addresses.
- **A record**: maps a name to an IPv4 address.
- **CNAME**: an alias from one name to another.
- **TTL**: how long an answer may be cached, in seconds.
- **Private DNS zone**: names that resolve only inside your virtual networks.

## Lesson 3: Connecting with SSH and RDP

To manage a server you log on to it. **SSH** is the standard for Linux, and **RDP** is the standard for Windows. Choosing the wrong one, or leaving its port closed, is the most common reason a new server cannot be reached.

### Key ideas
- **SSH (Secure Shell)** gives you an encrypted command-line session. It uses TCP port 22.
- **RDP (Remote Desktop Protocol)** gives you a graphical Windows desktop. It uses TCP port 3389.
- A Linux server is reached with SSH and a Windows server with RDP. This is the first thing to check.
- SSH normally uses a **key pair**. The private key stays with you and the public key is placed on the server. This is safer than a password, which can be guessed.
- Never share or commit a private key. Protect it with the correct file permissions, because the SSH client refuses a key that others can read.
- The user name depends on the image: for example `azureuser` is a common name you choose on Azure, and `ec2-user` or `ubuntu` are defaults on AWS images. Check the image's documentation.
- Opening port 22 or 3389 to the whole internet invites constant automated attacks. Restrict them to known addresses or use a managed route in.
- Managed options avoid public management ports: Azure Bastion (browser-based RDP and SSH through the portal) and AWS Systems Manager Session Manager.
- Before you blame the software, test whether the port is reachable at all.

### In practice
- Create a key pair, then connect to a Linux server at a documentation address:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab
ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25
```

- Connect to a Windows server from a Windows PC:

```powershell
mstsc /v:203.0.113.30
```

- Test whether the port answers from Windows PowerShell:

```powershell
Test-NetConnection -ComputerName 203.0.113.25 -Port 22
```

- If `TcpTestSucceeded` is `False`, check the firewall rule, the server's public address and whether the server is running. If it is `True`, the problem is the user name, the key or the server's own login settings.

### Common mistakes
- Using RDP for a Linux server or SSH for a Windows server.
- Logging on as the wrong user name, then assuming the key is broken.
- Leaving the private key readable by other users, so SSH refuses to use it.
- Opening the port in the operating system's firewall but not in the cloud security group, or the other way round. Both must allow it.
- Using the server's private address from outside the network.

### Key terms
- **SSH**: encrypted command-line access, on port 22.
- **RDP**: remote Windows desktop access, on port 3389.
- **Key pair**: a private key you keep and a public key the server holds.
- **Bastion**: a managed or hardened way into a private network.
- **Port test**: a check that a port answers, such as `Test-NetConnection`.

## Lesson 4: Linux and PowerShell basics you will use daily

Cloud servers are mostly Linux, and cloud administrators from a Windows background also use PowerShell. You need a small set of commands in both to look around a server and read what it is doing.

### Key ideas
- Linux works with files and text. Almost everything, from settings to logs, is a file you can read.
- `pwd` shows where you are, `ls` lists files, `cd` moves, `cat` and `less` read a file, and `grep` searches text.
- `sudo` runs one command with administrator rights. Prefer it to staying logged on as `root`.
- Linux file permissions say who can read, write or run a file. `chmod` changes them, and `ls -l` shows them.
- Modern Linux uses `systemctl` to start, stop and check services, and `journalctl` to read their logs.
- `ip addr` shows addresses and `ss -tlnp` shows which ports are listening.
- PowerShell commands are named **Verb-Noun**, such as `Get-Service` and `Get-ChildItem`.
- PowerShell passes **objects**, not plain text, through the pipeline (`|`). You can filter and pick properties with `Where-Object` and `Select-Object`.
- `Get-Command` finds commands and `Get-Help` explains them. PowerShell 7 runs on Linux and macOS as well as Windows.
- The Azure CLI and AWS CLI work in a Linux shell, in PowerShell and in Cloud Shell, so these skills carry over.

### In practice
- Check a web server on a Linux VM:

```bash
sudo systemctl status nginx
sudo journalctl -u nginx --since "1 hour ago"
ss -tlnp
```

- Search a log for failed logins:

```bash
sudo grep "Failed password" /var/log/auth.log
```

- Do the same kind of check on Windows:

```powershell
Get-Service -Name W3SVC
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort
Get-EventLog -LogName System -Newest 20
```

- Note that `/var/log/auth.log` is the file on Debian and Ubuntu. Other distributions, such as Red Hat and Amazon Linux, use `/var/log/secure` or the journal.

### Common mistakes
- Copying a command without reading what it does, especially anything with `sudo` or `rm`.
- Typing Linux commands in PowerShell, or the other way round, and assuming the server is broken.
- Editing a file as `root` and leaving it owned by the wrong user.
- Forgetting that Linux file names and commands are case-sensitive.
- Running `chmod 777` to make a permissions error go away. It lets everyone change the file.

### Key terms
- **Shell**: the program that reads the commands you type.
- **sudo**: runs a command with administrator rights.
- **systemctl**: the Linux command that manages services.
- **Pipeline**: passing the output of one command to the next with `|`.
- **Cmdlet**: a PowerShell command, named Verb-Noun.

## Lesson 5: Reading JSON and YAML

Cloud tools speak in structured text. The CLI prints JSON, templates are written in JSON or YAML, and pipelines and containers are configured in YAML. You do not need to program, but you do need to read these formats and spot a mistake.

### Key ideas
- **JSON** stores data as **objects** in braces `{ }` holding `"name": value` pairs, and **arrays** in brackets `[ ]` holding lists.
- JSON values are strings in double quotes, numbers, `true`, `false`, `null`, objects or arrays.
- JSON is strict: names and strings need double quotes, items are separated by commas, a trailing comma is an error, and comments are not allowed.
- **YAML** shows the same kinds of data using indentation instead of braces. A list item starts with `- `, and a comment starts with `#`.
- In YAML, indentation is meaning. Use spaces, never tabs, and keep each level consistent.
- Azure Resource Manager (ARM) templates and AWS CloudFormation templates can be written in JSON, and CloudFormation also supports YAML. Bicep, Azure's template language, is neither. GitHub Actions and Kubernetes files use YAML.
- The Azure CLI and AWS CLI both accept `--query` with JMESPath, a small language for picking values out of JSON. `--output table` and `--output tsv` change how results are printed.
- PowerShell turns JSON into objects with `ConvertFrom-Json`, and `jq` does a similar job in Linux shells.

### In practice
- A JSON object describing a virtual machine:

```json
{
  "name": "vm-web-1",
  "location": "uksouth",
  "tags": { "owner": "web-team", "env": "test" },
  "ports": [22, 443]
}
```

- The same data as YAML:

```yaml
name: vm-web-1
location: uksouth
tags:
  owner: web-team
  env: test
ports:
  - 22
  - 443
```

- Pick one value from CLI output:

```bash
az vm list --query "[].{name:name, location:location}" --output table
```

- Read a JSON file in PowerShell:

```powershell
$vm = Get-Content .\vm.json -Raw | ConvertFrom-Json
$vm.tags.owner
```

### Common mistakes
- Using single quotes or leaving a trailing comma in JSON.
- Mixing tabs and spaces in YAML, or indenting a line by one space too many.
- Writing `no` or `on` in YAML and being surprised that some parsers read them as true or false. Quote values you mean as text.
- Pasting a secret, such as a key, into a template file that is then saved in a shared repository.
- Reading only the first line of an error. Parsers usually name the line and character of the mistake.

### Key terms
- **JSON**: a strict text format of objects and arrays.
- **YAML**: a text format that shows structure with indentation.
- **Object**: a set of named values.
- **Array**: an ordered list of values.
- **JMESPath**: the query language behind `--query` in the Azure CLI and AWS CLI.
