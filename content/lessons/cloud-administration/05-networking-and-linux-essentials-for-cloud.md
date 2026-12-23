# Module 5: Networking and Command-Line Essentials for the Cloud

Almost every cloud task rests on a few basics: knowing what an address and a port are, how a name turns into an address, how to log on to a server, and how to read the commands and data that tools give you back. This module covers those basics in the form you will meet them in Azure and AWS. It is a quick tour, not a full networking course. Network Engineering goes much deeper.

## Lesson 1: IP addresses, CIDR and ports

Almost every cloud problem that begins "I cannot reach the server" comes down to an address, a port or a firewall rule. Every device on a network has an **IP address**, and every service running on that device listens on a **port**. To reach a cloud server you need both, and you need to know whether the address you hold can be reached from where you are. By the end of this lesson you should be able to read an address and a block written in CIDR notation, say how many addresses a block holds, tell public from private, and explain what a security group does.

### What an IP address is

A network delivers messages the way a postal service delivers letters: it needs an address on the envelope. An IPv4 address is four numbers from 0 to 255 separated by dots, such as `10.0.1.4`. Behind the dots it is really one 32-bit number, a row of 32 ones and zeros, which is written in four groups of eight for people to read. Each group is called an **octet**, since it is eight bits, and the largest value eight bits can hold is 255. That is why no part of an address can be 256 or more.

An address has two jobs. One part says which network a device is on, and the other part says which device it is on that network, like a street name followed by a house number. The next section shows how the split is written down.

### Public and private addresses

Not every address can be reached from the internet. Three ranges are set aside as **private addresses**, meaning they work only inside a network and are never routed across the public internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Because of this, the same private address can be used in thousands of different company networks without conflict. A **public address** is unique across the internet and can be reached from outside.

A cloud server usually has both. Inside its virtual network, the private network you create in the cloud, it has a private address such as `10.0.1.4`, and other servers in that network use it. If you also assign a public address, the internet can reach it, such as `203.0.113.25`. Suppose a developer says "the web server is at 10.0.1.4". From her home laptop that address leads nowhere, because it exists only inside the virtual network. She needs a route into it, such as a VPN, a managed gateway such as Azure Bastion, or a public address.

The addresses in this module's examples that start `203.0.113`, `198.51.100` and `192.0.2` are reserved for documentation, so they are safe to show in examples and they are not real servers.

### Reading CIDR notation

Cloud networks are carved into blocks, and a block is written in **CIDR notation**: an address, a slash and a number, such as `10.0.1.0/24`. The number after the slash is the **prefix length**, and it counts how many of the 32 bits at the start are fixed and identify the network. The remaining bits are free and identify devices inside it.

Work through `10.0.1.0/24`. The first 24 bits, which are the three octets `10.0.1`, are fixed. Only the last octet varies, from 0 to 255, so the block holds 2 to the power of 8, which is 256 addresses. A `/16` fixes only 16 bits, leaving 16 free and so 65,536 addresses, and a `/32` fixes all 32 bits and means exactly one address. The rule to remember is that a smaller number after the slash means a bigger block.

A block is also called a **subnet** when you split a larger network into smaller parts. Contoso might create a virtual network `10.0.0.0/16` and cut it into subnets `10.0.1.0/24` for web servers and `10.0.2.0/24` for databases, so that each tier can have different rules.

Sizing needs one more fact. Azure and AWS both reserve five addresses in every subnet for their own use, such as the network address, the gateway and the broadcast address. A `/24` therefore offers 251 usable addresses, not 256, and a `/28` with 16 addresses offers only 11. Azure also forbids subnets smaller than `/29`.

### Ports and services

An address gets a message to the right machine, but that machine runs many services, such as a website, a remote-login service and a database. A **port** is a number from 0 to 65,535 that identifies which service a message is for, like an apartment number inside the building. The combination, for example `203.0.113.25:443`, names one service on one machine.

Some ports are standard, and you will use them daily: 22 for SSH, the remote command-line service for Linux, 3389 for RDP, the Windows remote desktop, 80 for HTTP, which is ordinary web traffic, 443 for HTTPS, which is encrypted web traffic, and 53 for DNS, which the next lesson explains. Follow the diagram to see how a request carries both an address and a port, and how the address picks the machine while the port picks the service.

{{visual:address-and-port}}

### Firewalls in the cloud

Reaching a server also requires that nothing blocks the port. Cloud providers filter traffic with a **security group**: in Azure it is called a **network security group (NSG)**, and in AWS a **security group**. Both hold a list of rules, each saying which protocol, port and source addresses are allowed. Anything not allowed is dropped. A new server therefore starts out reachable by no one from the internet, and you open exactly what you need.

Each rule names its sources in CIDR notation too. `203.0.113.10/32` means one address, such as the office router, and `0.0.0.0/0` means every address on the internet. Opening a management port such as 22 or 3389 to `0.0.0.0/0` is dangerous, because automated scanners find open ports within minutes and try passwords continuously. Allow your own address, and use a managed route in when you can.

### In practice

- A developer says "the server is at 10.0.1.4" and cannot connect from home. You recognise a private address and ask how she reaches the virtual network, instead of looking for a fault in the server.
- Find the addresses of an Azure VM. `--show-details` adds the network information to the result, and `--query` picks the two fields:

```bash
az vm show --show-details --resource-group rg-web --name vm-web-1 \
  --query "{private:privateIps, public:publicIps}" --output table
```

An empty `public` column means the VM has no public address.

- Find the addresses of an AWS EC2 instance:

```bash
aws ec2 describe-instances --instance-ids i-0123456789abcdef0 \
  --query "Reservations[].Instances[].[PrivateIpAddress,PublicIpAddress]" --output text
```

- Allow SSH from one office address only, using a documentation address as the example:

```bash
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 \
  --protocol tcp --port 22 --cidr 203.0.113.10/32
```

`ingress` means traffic coming in, and `/32` limits the rule to a single address.

### Common mistakes

- Trying to connect to a private address from outside the network.
- Opening a management port such as 22 or 3389 to `0.0.0.0/0` when one address would do.
- Choosing overlapping address ranges for two networks you may later need to connect.
- Forgetting that the provider reserves five addresses in each subnet when sizing it.

### Key ideas

- An IPv4 address is a 32-bit number written as four octets, and it identifies a device on a network.
- Private ranges work only inside a network, while public addresses are reachable from the internet.
- CIDR notation gives a block as an address and a prefix length; a smaller prefix number means a larger block.
- A port picks the service on a machine, and the address picks the machine.
- Security groups allow only the traffic you permit, so open the narrowest range that does the job.

### Key terms

- **IP address**: the number that identifies a device on a network.
- **Private address**: an address that only works inside a network.
- **CIDR**: notation for a block of addresses, such as `10.0.0.0/16`.
- **Subnet**: a smaller block carved out of a larger network.
- **Port**: a number that identifies a service on a host.
- **Security group / network security group**: a cloud firewall that allows or denies traffic by address and port.

## Lesson 2: DNS in one page

People use names such as `shop.example.com`, and networks use addresses such as `198.51.100.20`. The **Domain Name System (DNS)** translates one into the other, and a surprising number of "the server is down" reports turn out to be DNS problems. By the end of this lesson you should be able to describe what happens when a name is looked up, name the common record types, explain why a DNS change is not instant, and run the commands that show what a name resolves to.

### The problem DNS solves

Addresses are hard for people to remember and they change. If Contoso moves its website to a new server, the address changes, but customers must still be able to type `www.contoso.example` and arrive. DNS provides this layer of indirection. The name stays fixed, and a table maps it to whatever the address currently is. Change the table and every user follows, with no need to tell them anything.

Think of it as a phone book that is spread over many servers instead of kept in one place. No single computer holds every name. Each organisation looks after the entries for its own domain, and the system knows how to find the right one.

### How a lookup works

Follow what happens when a laptop wants `www.example.com`. The laptop asks a **recursive resolver**, a server that looks names up on behalf of others. At home it is usually run by your internet provider, and in a cloud virtual network it is a built-in service. The resolver first checks whether it already remembers the answer, and if so replies immediately.

If not, it works down from the top. It asks a **root server** where to find `.com`, then asks the `.com` servers where the servers for `example.com` are, and finally asks those servers, which hold the real answer: `www.example.com` is `198.51.100.20`. The resolver passes this to the laptop and keeps a copy for a while. The laptop then connects to the address, never knowing the lookup happened. The whole thing usually takes a few milliseconds.

The servers that hold the actual records for a domain are **authoritative name servers**. The set of records for a domain is its **zone**, and **NS records** in the parent zone say which name servers are in charge of it.

### Record types

A zone is a list of **records**, and each record has a type that says what kind of data it holds. These are the ones you will meet most:

| Record | Meaning | Example |
| --- | --- | --- |
| A | Name to an IPv4 address | `www` to `198.51.100.20` |
| AAAA | Name to an IPv6 address | `www` to `2001:db8::20` |
| CNAME | Alias of another name | `shop` to `www.example.com` |
| MX | Where email for the domain goes | `mail.example.com` |
| TXT | Free text, often used to prove domain ownership | `v=spf1 ...` |
| NS | Which name servers are in charge | `ns1.example.net` |

Use an A record when you know the address, and a CNAME when a name should simply follow another name, for example when a cloud service gives you its own hostname and you want `shop.example.com` to point at it. A CNAME cannot sit at the root of a domain (`example.com` itself), because DNS requires other records there. Azure DNS and Route 53 therefore offer alias records for that case.

### TTL and why changes take time

Every record has a **TTL**, time to live, a number of seconds that says how long a resolver may keep the answer before it asks again. A TTL of 3600 means one hour. Caching makes DNS fast and keeps load off the name servers, but it has a consequence: after you change a record, resolvers that cached the old answer keep giving it out until their copy expires.

The practical rule is to plan changes. If you will move a website on Saturday, lower the TTL to 300 seconds a day or two earlier, make the change, check it and then raise the TTL again. Users then switch over within minutes. Without that step, some of them reach the old server for hours, which looks like an intermittent fault.

### DNS in the cloud

Azure DNS and Amazon Route 53 host public zones, so the records for your domain are held on the provider's name servers. Both also offer **private zones**, whose names resolve only inside your virtual networks. A company can then call a database `db.contoso.internal` and have that name work for its servers and for nobody else. Every virtual network also has a built-in resolver, so servers can find each other by name without you running a DNS server.

Cloud services have their own public names too. An Azure storage account answers on `<account>.blob.core.windows.net`, and an AWS bucket on a name under `s3.amazonaws.com`. When an application cannot reach a service, first check that the name resolves, and to what.

### In practice

- Contoso moves its website to a new server. Beforehand you reduce the TTL on the A record, then change the address, and customers follow within minutes.
- Look up a name on Windows. `-Type A` asks for the A record:

```powershell
Resolve-DnsName www.example.com -Type A
```

- Look up a name on Linux or macOS. `+short` prints just the answer, and `nslookup` shows which server answered:

```bash
dig www.example.com A +short
nslookup www.example.com
```

If the answer is an old address, the cause is caching or an outdated record, not the server.

- Create an A record in an Azure DNS zone, using a documentation address:

```bash
az network dns record-set a add-record --resource-group rg-dns \
  --zone-name example.com --record-set-name www --ipv4-address 198.51.100.20
```

### Common mistakes

- Changing a record and expecting the whole world to see it instantly. Caches follow the TTL.
- Testing from one machine only. A cached or private-zone answer can differ from what users see.
- Putting a CNAME at the root of a domain. Standard DNS does not allow it, so use an alias record.
- Blaming the server when the name points at an old address.

### Key ideas

- DNS maps names to addresses, so the name can stay the same when the address changes.
- A resolver looks names up for you and caches the answers; authoritative servers hold the real records.
- A, AAAA, CNAME, MX, TXT and NS records hold different kinds of data.
- TTL controls how long answers are cached, so lower it before a planned change.
- Private zones resolve names only inside your virtual networks.

### Key terms

- **DNS**: the system that turns names into addresses.
- **Resolver**: a server that looks names up on behalf of others and caches the answers.
- **Zone**: the set of DNS records for a domain.
- **A record**: maps a name to an IPv4 address.
- **CNAME**: an alias from one name to another.
- **TTL**: how long an answer may be cached, in seconds.
- **Private DNS zone**: names that resolve only inside your virtual networks.

## Lesson 3: Connecting with SSH and RDP

A new server is useless until you can log on to it, and failing to do so is the most common first problem in the cloud. **SSH** is the standard way into a Linux server and **RDP** is the standard way into a Windows server. By the end of this lesson you should be able to choose the right one, connect with each, explain how key pairs work, and work out systematically why a connection fails.

### Two protocols for two kinds of server

**SSH (Secure Shell)** gives you an encrypted command-line session on a remote machine. Whatever you type is sent to the server, the output comes back, and anyone watching the network sees only scrambled data. It uses TCP port 22. **RDP (Remote Desktop Protocol)** gives you the full graphical Windows desktop, with a mouse and windows, and uses TCP port 3389.

The choice follows the operating system. A Linux server is managed with SSH and a Windows server with RDP. That sounds obvious, but trying RDP against a Linux machine, which does not listen on 3389, produces a timeout that looks like a fault somewhere else. Check the operating system first.

### How SSH key pairs work

You can sign in to SSH with a password, but the better method is a **key pair**: two linked files created together. The **private key** stays on your computer and must never be shared. The **public key** is not secret and is placed on the server. When you connect, the server uses the public key to challenge you and your computer answers using the private key, proving you hold it without ever sending it. A password can be guessed by anyone who tries long enough, whereas a key cannot realistically be guessed.

You create a pair with `ssh-keygen`. When you create a Linux VM, Azure and AWS ask for the public key, or create a pair for you, and place the public key on the server. Guard the private key as you would a master key to the building. Never email it, never paste it into a chat and never commit it to a code repository. The SSH client also refuses to use a private key file that other users on your computer can read, and it prints a warning about "unprotected private key file". The fix is to restrict the file permissions so that only you can read it, for example with `chmod 600`.

### The right user name

An SSH or RDP connection needs a user name as well as a key or password, and the right one depends on how the server was created. On Azure you choose the administrator name when you create the VM, and `azureuser` is a common choice in examples. AWS images come with default names that differ by image: `ec2-user` for Amazon Linux and `ubuntu` for Ubuntu images, for instance. A wrong user name produces a "permission denied" error that looks exactly like a bad key, which leads many people to regenerate keys needlessly. When a login is refused, check the user name first.

### Keeping the doors narrow

Port 22 and port 3389 are the most attacked ports on the internet, and a server that exposes them to everyone will start collecting failed login attempts within minutes. There are two sensible responses. The first is to restrict the security group rule to known addresses, such as the office, as the previous lesson showed. The second is to avoid public management ports entirely with a managed service. **Azure Bastion** gives browser-based RDP and SSH through the Azure portal, reaching the VM over its private address, and **AWS Systems Manager Session Manager** gives a shell on an instance through AWS itself, with no inbound port at all. Both also keep an audit record of who connected.

### When a connection fails

Work from the network inwards, as the order matters. First, is the server running and does it have the address you are using? A stopped VM or a private address from outside the network cannot answer. Second, does the port answer at all? A test of the port separates network problems from login problems: if the port does not answer, the cause is a firewall rule or a wrong address, and the key or password is irrelevant. Third, are both firewalls open? The cloud security group and the firewall inside the operating system must each allow the port, since either can block it. Only when the port answers do the user name, the key and the server's login settings become the suspects.

### In practice

- Create a key pair and connect to a Linux server at a documentation address. `-t ed25519` selects a modern key type, `-f` names the file, and `-i` tells `ssh` which private key to use:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab
ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25
```

The first command creates `cloud-lab`, the private key, and `cloud-lab.pub`, the public key you give to the VM.

- Connect to a Windows server from a Windows PC. `mstsc` is the Remote Desktop client, and `/v:` names the server:

```powershell
mstsc /v:203.0.113.30
```

- Test whether the port answers from Windows PowerShell:

```powershell
Test-NetConnection -ComputerName 203.0.113.25 -Port 22
```

If `TcpTestSucceeded` is `False`, check the firewall rule, the server's address and whether the server is running. If it is `True`, look at the user name, the key and the server's own login settings.

### Common mistakes

- Using RDP for a Linux server or SSH for a Windows server.
- Logging on as the wrong user name, then assuming the key is broken.
- Leaving the private key readable by other users, so SSH refuses to use it.
- Opening the port in the operating system's firewall but not in the cloud security group, or the other way round. Both must allow it.
- Using the server's private address from outside the network.

### Key ideas

- SSH (port 22) manages Linux servers and RDP (port 3389) manages Windows servers.
- A key pair keeps a private key with you and a public key on the server, and is safer than a password.
- The user name depends on the image, and a wrong one looks like a bad key.
- Avoid open management ports by restricting source addresses or using Azure Bastion or Session Manager.
- Test the port before you blame the credentials.

### Key terms

- **SSH**: encrypted command-line access, on port 22.
- **RDP**: remote Windows desktop access, on port 3389.
- **Key pair**: a private key you keep and a public key the server holds.
- **Bastion**: a managed or hardened way into a private network.
- **Port test**: a check that a port answers, such as `Test-NetConnection`.

## Lesson 4: Linux and PowerShell basics you will use daily

Most cloud servers run Linux, while administrators coming from Windows already know PowerShell and use it with the cloud tools. You do not need to master either to be useful on day one. You need a small set of commands to look around a server and to read what it is doing. By the end of this lesson you should be able to move around a Linux server, read a file and a log, check a service and the ports it listens on, and run the matching checks in PowerShell.

### The shell and the way Linux works

A **shell** is the program that reads the commands you type and runs them. On Linux, nearly everything is a file, from settings to logs, and nearly every command prints text. That makes the shell good at searching, and it is why the commands below are all short.

You find your way with a few of them. `pwd` prints your current folder, `ls` lists what is in it (`ls -l` adds sizes, owners and permissions), and `cd` moves to another folder. To read a file, `cat` prints it whole and `less` lets you page through a long one. To search, `grep` prints the lines of a file that contain a pattern, which is how you find one error in a log of thousands of lines.

### Rights and permissions

Linux has a user called `root` who can do anything, and running everything as root is dangerous because one typo can destroy the system. The habit to build is to log in as an ordinary user and prefix a single command with `sudo`, which runs just that command with administrator rights and records that you did.

Each file has permissions saying who may **read** it, **write** it or **execute** it, set separately for the owner, the owner's group and everyone else. `ls -l` shows them as a string such as `-rw-r--r--`, and `chmod` changes them. A common pitfall is `chmod 777`, which gives everyone full rights to make an error vanish. It solves the symptom and creates a security hole, so look for the proper owner or group instead.

### Services, logs and ports on Linux

Modern Linux distributions use **systemd** to run background programs, called services. You control them with `systemctl`: `systemctl status nginx` shows whether the web server is running, and `start`, `stop` and `restart` change it. Their messages are collected in the journal, which you read with `journalctl`. To see only one service's messages, add `-u` and its name.

To see the network side, `ip addr` lists the machine's addresses, and `ss -tlnp` lists the ports that are listening. The letters mean TCP, listening, numeric and process, and `ss` is the modern replacement for the older `netstat`. If a web server is running but nothing is listening on port 443, you have found the problem without leaving the keyboard.

Linux commands take **options**, which change what they do, written after a dash: `ls -l` is the long listing and `ls -la` also shows hidden files, whose names begin with a dot. When you meet an unfamiliar command, run `man` followed by its name, for example `man grep`, to read its manual page, or add `--help` to the command for a shorter summary. Reading a command's manual before you run it is the safest habit in this lesson, and it is what separates an administrator from someone who copies commands. Pressing the Tab key completes file names and commands as you type, which saves time and prevents typing errors.

### PowerShell for the same jobs

PowerShell is Microsoft's shell, and it differs from Linux shells in one fundamental way. Its commands, called **cmdlets**, are named **Verb-Noun**, such as `Get-Service` or `Get-ChildItem`, so they can be guessed, and they pass **objects** and not plain text through the pipeline, which is the `|` that sends the output of one command to the next. An object has named properties, so you can filter and select with `Where-Object` and `Select-Object` without cutting up text.

The same jobs look like this: `Get-Service` lists services, `Get-NetTCPConnection -State Listen` lists listening ports, and `Get-WinEvent` reads the Windows event logs. Two helpers teach you the rest: `Get-Command` finds commands by name, and `Get-Help` explains one. PowerShell 7 also runs on Linux and macOS, so the same skills work on any machine.

The Azure CLI and AWS CLI work in a Linux shell, in PowerShell and in the browser-based Cloud Shell that both providers offer. Spend time on these basics and every cloud command becomes easier to read.

### In practice

- A web server on a Linux VM is not answering. Check the service, read its recent log lines and see whether it is listening:

```bash
sudo systemctl status nginx
sudo journalctl -u nginx --since "1 hour ago"
ss -tlnp
```

`status` shows running or failed and the last few log lines. `--since` limits the journal to the period you care about.

- Search a log for failed logins, a common check after suspicious activity:

```bash
sudo grep "Failed password" /var/log/auth.log
```

`/var/log/auth.log` is the file on Debian and Ubuntu. Red Hat and Amazon Linux use `/var/log/secure` or the journal.

- Do the same kind of check on a Windows server:

```powershell
Get-Service -Name W3SVC
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort
Get-WinEvent -LogName System -MaxEvents 20
```

The first checks the IIS web service, the second keeps only two properties of each listening connection, and the third shows the 20 most recent system events. (Older guides use `Get-EventLog` for this, but Microsoft now marks it as deprecated and points to `Get-WinEvent`.)

### Common mistakes

- Copying a command without reading what it does, especially anything with `sudo` or `rm`.
- Typing Linux commands in PowerShell, or the other way round, and assuming the server is broken.
- Editing a file as `root` and leaving it owned by the wrong user.
- Forgetting that Linux file names and commands are case-sensitive.
- Running `chmod 777` to make a permissions error go away.

### Key ideas

- On Linux nearly everything is a file, so you navigate with `pwd`, `ls` and `cd` and read with `cat`, `less` and `grep`.
- Use `sudo` for single commands that need administrator rights instead of staying logged in as root.
- `systemctl` and `journalctl` manage services and read their logs, and `ss -tlnp` shows listening ports.
- PowerShell cmdlets are named Verb-Noun and pass objects through the pipeline.
- The cloud CLIs run in either shell, so these skills carry across.

### Key terms

- **Shell**: the program that reads the commands you type.
- **sudo**: runs a command with administrator rights.
- **systemctl**: the Linux command that manages services.
- **Pipeline**: passing the output of one command to the next with `|`.
- **Cmdlet**: a PowerShell command, named Verb-Noun.

## Lesson 5: Reading JSON and YAML

Cloud tools speak in structured text. The CLI prints JSON, deployment templates are written in JSON or YAML, and pipelines and containers are configured in YAML. You do not need to program to work in the cloud, but you do need to read these formats, find a value in them and spot the small mistake that breaks a file. By the end of this lesson you should be able to read a JSON or YAML document, write a small one, pick values out of CLI output and recognise the usual errors.

### Why structured text exists

When you create a virtual machine you provide many facts: its name, region, size, network and tags. A tool needs them in a form it can read without guessing, and you need to read them too. Structured text formats solve this by giving data a fixed shape. The same shape lets a template describe a whole environment that a tool can build repeatedly, and lets a command return results that another command can process.

Two formats cover almost everything you will meet, and they hold the same kinds of data in different clothes.

### JSON

**JSON** stores data in two building blocks. An **object** is a set of named values inside braces, written as `"name": value` pairs. An **array** is an ordered list of values inside square brackets. A value can be a string in double quotes, a number, `true`, `false`, `null`, or another object or array, so the blocks can be nested as deep as needed.

JSON is strict, and its strictness is the source of most beginner errors. Names and strings need double quotes, and single quotes are not allowed. Items are separated by commas, and a trailing comma after the last item is an error. Comments are not allowed at all. A missing bracket or a stray comma makes the entire file invalid, and the tool that reads it usually names the line and character where it gave up, which is where you should start looking.

Here is a virtual machine described in JSON. The object has four names, and one of them, `tags`, holds another object while `ports` holds an array:

```json
{
  "name": "vm-web-1",
  "location": "uksouth",
  "tags": { "owner": "web-team", "env": "test" },
  "ports": [22, 443]
}
```

### YAML

**YAML** shows the same data using indentation instead of braces and brackets. A name and its value are separated by a colon, a list item starts with `- `, and a comment starts with `#`. People find it easier to read, which is why tools that humans edit often, such as GitHub Actions pipelines and Kubernetes files, use it. This is the same virtual machine as above:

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

The price of readability is that **indentation is the structure**. Use spaces, never tabs, and keep each level consistent, because a line indented one space too far belongs to a different parent and the file means something else, or fails to load. YAML also guesses types: an unquoted `no` or `on` may be read as false or true by some parsers, so put quotes around values that you mean as text.

When you write or edit a file by hand, check it before you use it. Most editors highlight JSON and YAML mistakes as you type, and a linter or a validation command will catch many more. A thirty-second check is far cheaper than a failed deployment that has already created half of your resources.

### Where you meet them

The Azure CLI and AWS CLI print results in JSON by default. Azure Resource Manager (ARM) templates are JSON files, and AWS CloudFormation templates can be JSON or YAML. Bicep, Azure's own template language, is a third format that is neither. Pipelines for GitHub Actions and files for Kubernetes are YAML. Knowing both formats means you can read nearly any cloud configuration.

Never put a secret, such as a password or an access key, into a template file, because the file is usually saved in a shared repository where many people can read it.

### Picking values out of output

A command like `az vm list` returns pages of JSON, and most of the time you want two fields from it. Both CLIs accept `--query` followed by a **JMESPath** expression, a small language for selecting values from JSON. `[].name` means "the name of every item in the list", and `[].{name:name, location:location}` builds a new object with just those two fields. Then `--output table` prints a readable table and `--output tsv` prints plain values separated by tabs, which suits scripts.

In PowerShell you can turn JSON into an object with `ConvertFrom-Json` and read properties with dots, and on Linux `jq` does a similar job. Choose whichever fits the shell you are in.

### In practice

- Pick two fields from the list of VMs and show them as a table:

```bash
az vm list --query "[].{name:name, location:location}" --output table
```

The result has one row per VM with a name column and a location column, instead of the whole JSON.

- Read the JSON file shown earlier in PowerShell and print one value from inside the nested `tags` object:

```powershell
$vm = Get-Content .\vm.json -Raw | ConvertFrom-Json
$vm.tags.owner
```

`-Raw` reads the whole file as one text block, which `ConvertFrom-Json` needs. The second line prints `web-team`.

- A deployment fails with an error pointing at line 12 of a template. Open the file at that line and look at the line before it as well: a missing comma at the end of line 11 is reported on line 12.

### Common mistakes

- Using single quotes or leaving a trailing comma in JSON.
- Mixing tabs and spaces in YAML, or indenting a line by one space too many.
- Writing `no` or `on` in YAML and being surprised that some parsers read them as true or false. Quote values you mean as text.
- Pasting a secret, such as a key, into a template file that is then saved in a shared repository.
- Reading only the first line of an error. Parsers usually name the line and character of the mistake.

### Key ideas

- JSON is built from objects in braces and arrays in brackets, and it is strict about quotes, commas and comments.
- YAML holds the same data using indentation, `- ` for list items and `#` for comments.
- In YAML the indentation is the structure, so use spaces consistently.
- `--query` with JMESPath, together with `--output table` or `tsv`, trims CLI output to what you need.
- Keep secrets out of template files.

### Key terms

- **JSON**: a strict text format of objects and arrays.
- **YAML**: a text format that shows structure with indentation.
- **Object**: a set of named values.
- **Array**: an ordered list of values.
- **JMESPath**: the query language behind `--query` in the Azure CLI and AWS CLI.
